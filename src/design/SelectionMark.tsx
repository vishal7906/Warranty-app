import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { Icon } from './icons';
import { usePalette } from './palette';
import { duration, ease, springPop } from './tokens';

/**
 * The mark for a chosen option: a filled brand circle with a white tick
 * that pops in on a small spring. Options not chosen show a quiet empty
 * ring, so the list reads as a set of choices. It starts where it already
 * is, so nothing animates when a screen opens.
 */
export function SelectionMark({ selected, size = 22 }: { selected: boolean; size?: number }) {
  const p = usePalette();
  const reduceMotion = useReducedMotion();
  const on = useSharedValue(selected ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) {
      on.set(selected ? 1 : 0);
      return;
    }
    on.set(selected ? withSpring(1, springPop) : withTiming(0, { duration: duration.exit, easing: ease.out }));
  }, [selected, reduceMotion, on]);

  const fillStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, on.get()),
    transform: [{ scale: interpolate(on.get(), [0, 1], [0.6, 1]) }],
  }));

  const round = { width: size, height: size, borderRadius: size / 2 };

  return (
    <View style={round} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <View style={[StyleSheet.absoluteFill, round, styles.ring, { borderColor: p.track }]} />
      <Animated.View style={[StyleSheet.absoluteFill, round, styles.fill, { backgroundColor: p.solid }, fillStyle]}>
        <Icon name="check" size={Math.round(size * 0.62)} color={p.onSolid} strokeWidth={2.6} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: {
    borderWidth: 1.5,
  },
  fill: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
