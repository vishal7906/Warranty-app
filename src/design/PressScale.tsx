import {
  type GestureResponderEvent,
  Pressable,
  type PressableProps,
  type StyleProp,
  StyleSheet,
  type ViewStyle,
} from 'react-native';
import Animated, {
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { haptics } from './haptics';
import { duration, ease } from './tokens';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type PressScaleProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** Scale while held: 0.97 for buttons and cards, 0.92 for small round ones, 1 for rows. */
  scaleTo?: number;
  /** Background at rest and while held; eased with the press. */
  fill?: readonly [string, string];
  haptic?: 'tap' | 'selection' | 'none';
  /** Fades to 0.48. Defaults to `disabled`; a busy button stays full strength. */
  dimmed?: boolean;
  /** Shade eased in over a gradient while held, where `fill` can't reach. */
  overlay?: { color: string; radius: number };
  /**
   * Wait this long before showing the press. For rows inside scrolling
   * content: a scroll that starts on a row then never flashes it.
   */
  pressDelay?: number;
};

/**
 * Everything tappable eases down on press-in and back on release; a static
 * pressed state would jump. The haptic lands with the press itself.
 */
export function PressScale({
  style,
  scaleTo = 0.97,
  fill,
  haptic = 'none',
  disabled,
  dimmed = !!disabled,
  overlay,
  pressDelay,
  onPressIn,
  onPressOut,
  onPress,
  children,
  ...props
}: PressScaleProps) {
  const pressed = useSharedValue(0);
  const rest = fill?.[0];
  const held = fill?.[1];

  const animated = useAnimatedStyle(() => {
    const scale = interpolate(pressed.get(), [0, 1], [1, scaleTo]);
    if (rest === undefined || held === undefined) {
      return { transform: [{ scale }] };
    }
    return {
      transform: [{ scale }],
      backgroundColor: interpolateColor(pressed.get(), [0, 1], [rest, held]),
    };
  });

  const shade = useAnimatedStyle(() => ({ opacity: pressed.get() }));

  return (
    <AnimatedPressable
      {...props}
      unstable_pressDelay={pressDelay}
      disabled={disabled}
      onPressIn={(e: GestureResponderEvent) => {
        pressed.set(withTiming(1, { duration: duration.press, easing: ease.out }));
        onPressIn?.(e);
      }}
      onPressOut={(e: GestureResponderEvent) => {
        pressed.set(withTiming(0, { duration: duration.release, easing: ease.out }));
        onPressOut?.(e);
      }}
      onPress={(e: GestureResponderEvent) => {
        if (haptic !== 'none') haptics[haptic]();
        onPress?.(e);
      }}
      style={[style, animated, dimmed && styles.dimmed]}>
      {(state) => (
        <>
          {typeof children === 'function' ? children(state) : children}
          {overlay ? (
            <Animated.View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: overlay.color, borderRadius: overlay.radius },
                shade,
              ]}
            />
          ) : null}
        </>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  dimmed: { opacity: 0.48 },
});
