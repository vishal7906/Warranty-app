import { useEffect, useState } from 'react';
import { ActivityIndicator, type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { LabelSwap } from './Button';
import { haptics } from './haptics';
import { usePalette } from './palette';
import { duration, ease, radius, type } from './tokens';

/** Long enough that it can't happen by accident, short enough not to feel like a punishment. */
const HOLD_FOR = 1500;
/** How long "Keep holding" stays after letting go too soon. */
const NUDGE_FOR = 1800;

/**
 * A danger button that only fires once held for HOLD_FOR: for steps that
 * can't be undone. Red fills in from the left while held and drains back if
 * let go early. A screen reader's double-tap is already deliberate, so it
 * confirms straight away.
 */
export function HoldButton({
  title,
  onConfirm,
  busy = false,
  disabled = false,
  accessibilityLabel,
}: {
  /** Says to hold, e.g. "Hold to delete account". */
  title: string;
  onConfirm: () => void;
  /** Fills solid with a spinner. */
  busy?: boolean;
  disabled?: boolean;
  /** What it does, for a screen reader, which taps rather than holds. */
  accessibilityLabel?: string;
}) {
  const p = usePalette();
  const [nudge, setNudge] = useState(0);
  const progress = useSharedValue(0);
  const pressed = useSharedValue(0);
  const width = useSharedValue(0);
  // Set once the hold completes, so the release after it isn't taken as early.
  const fired = useSharedValue(false);
  const inactive = disabled || busy;

  useEffect(() => {
    if (!nudge) return;
    const timer = setTimeout(() => setNudge(0), NUDGE_FOR);
    return () => clearTimeout(timer);
  }, [nudge]);

  const confirm = () => {
    haptics.commit();
    setNudge(0);
    onConfirm();
  };
  const nudgeAgain = () => setNudge((n) => n + 1);

  const hold = Gesture.LongPress()
    .minDuration(HOLD_FOR)
    .enabled(!inactive)
    .onBegin(() => {
      fired.set(false);
      pressed.set(withTiming(1, { duration: duration.press, easing: ease.out }));
      // Linear, so the fill tracks the time left honestly.
      progress.set(withTiming(1, { duration: HOLD_FOR, easing: Easing.linear }));
    })
    .onStart(() => {
      fired.set(true);
      progress.set(1);
      scheduleOnRN(confirm);
    })
    .onFinalize((_event, success) => {
      pressed.set(withTiming(0, { duration: duration.release, easing: ease.out }));
      progress.set(withTiming(0, { duration: duration.release, easing: ease.out }));
      if (!success && !fired.get()) scheduleOnRN(nudgeAgain);
    });

  const scaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(pressed.get(), [0, 1], [1, 0.97]) }],
  }));
  // The fill slides in from the left; its label slides back the other way,
  // so it stays put and only the red edge moves across it.
  const fillStyle = useAnimatedStyle(() => {
    const left = (busy ? 0 : 1 - progress.get()) * width.get();
    return { opacity: width.get() > 0 ? 1 : 0, transform: [{ translateX: -left }] };
  });
  const fillLabelStyle = useAnimatedStyle(() => {
    const left = (busy ? 0 : 1 - progress.get()) * width.get();
    return { transform: [{ translateX: left }] };
  });

  const text = nudge ? 'Keep holding' : title;
  const label = (color: string) => (
    <View style={styles.content}>
      {busy ? (
        <ActivityIndicator size="small" color={color} />
      ) : (
        <LabelSwap text={text} style={[type.headline, { color }]} />
      )}
    </View>
  );

  return (
    <GestureDetector gesture={hold}>
      <Animated.View
        onLayout={(e: LayoutChangeEvent) => width.set(e.nativeEvent.layout.width)}
        accessible
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        accessibilityState={{ disabled: inactive, busy }}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'activate' && !inactive) confirm();
        }}
        style={[
          styles.button,
          { backgroundColor: p.dangerFill, borderRadius: radius.control },
          disabled && styles.dimmed,
          scaleStyle,
        ]}>
        {busy ? null : label(p.danger)}
        <Animated.View pointerEvents="none" style={[styles.fill, { backgroundColor: p.dangerSolid }, fillStyle]}>
          <Animated.View style={[StyleSheet.absoluteFill, fillLabelStyle]}>{label(p.onSolid)}</Animated.View>
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 52,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  fill: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  content: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  dimmed: {
    opacity: 0.48,
  },
});
