import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, {
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { haptics } from './haptics';
import { usePalette } from './palette';
import { spring } from './tokens';

const WIDTH = 50;
const HEIGHT = 30;
const INSET = 2;
const THUMB = HEIGHT - INSET * 2;
const TRAVEL = WIDTH - INSET * 2 - THUMB;
/** How much wider the thumb gets while held, as a share of its size. */
const STRETCH = 0.18;

/**
 * An on/off switch in the brand colour, drawn by the app so it is the same
 * on iOS and Android. The thumb rides a critically damped spring and
 * stretches a touch while held; a toggle is a real change, so it ticks.
 */
export function Switch({
  value,
  onValueChange,
  disabled = false,
  accessibilityLabel,
}: {
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const p = usePalette();
  const on = useSharedValue(value ? 1 : 0);
  const held = useSharedValue(0);

  useEffect(() => {
    on.set(withSpring(value ? 1 : 0, spring));
  }, [value, on]);

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(on.get(), [0, 1], [p.track, p.solid]),
  }));
  // Transform only: the stretch is a scaleX anchored to the thumb's resting
  // side, never a width change that would re-run layout.
  const thumbStyle = useAnimatedStyle(() => {
    const stretch = held.get() * STRETCH;
    const anchor = (THUMB * stretch) / 2;
    return {
      transform: [
        { translateX: interpolate(on.get(), [0, 1], [0, TRAVEL]) + interpolate(on.get(), [0, 1], [anchor, -anchor]) },
        { scaleX: 1 + stretch },
      ],
    };
  });

  return (
    <Pressable
      disabled={disabled}
      hitSlop={8}
      onPressIn={() => held.set(withSpring(1, spring))}
      onPressOut={() => held.set(withSpring(0, spring))}
      onPress={() => {
        haptics.selection();
        onValueChange(!value);
      }}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={accessibilityLabel}
      style={disabled && styles.disabled}>
      <Animated.View style={[styles.track, trackStyle]}>
        <Animated.View style={[styles.thumb, thumbStyle]} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    width: WIDTH,
    height: HEIGHT,
    borderRadius: HEIGHT / 2,
    padding: INSET,
  },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: '#FFFFFF',
    boxShadow: '0px 1px 3px rgba(0, 0, 0, 0.18)',
  },
  disabled: {
    opacity: 0.48,
  },
});
