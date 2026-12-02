import { type ReactNode, useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { Icon } from './icons';
import { usePalette } from './palette';
import { duration, ease, radius } from './tokens';
import { Txt } from './Txt';

type Tone = 'danger' | 'info' | 'success';

const ICON = { danger: 'alert', info: 'info', success: 'checkCircle' } as const;

/**
 * One inline message in place of an alert: a save that failed, an export
 * that couldn't run. A new error shakes once, so it is noticed even when
 * the text barely changes.
 */
export function Note({ tone, children }: { tone: Tone; children: ReactNode }) {
  const p = usePalette();
  const reduceMotion = useReducedMotion();
  const x = useSharedValue(0);
  const danger = tone === 'danger';

  useEffect(() => {
    if (!danger || reduceMotion) return;
    const step = (to: number, ms: number) => withTiming(to, { duration: ms, easing: ease.inOut });
    x.set(withSequence(step(-6, 40), step(6, 80), step(-4, 80), step(4, 80), step(0, 40)));
  }, [children, danger, reduceMotion, x]);

  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const color = danger ? p.danger : tone === 'success' ? p.ok : p.ink;

  return (
    <Animated.View
      entering={FadeIn.duration(duration.swap)}
      exiting={FadeOut.duration(duration.exit)}
      accessibilityLiveRegion="polite"
      accessibilityRole={danger ? 'alert' : undefined}
      style={[
        styles.note,
        { backgroundColor: danger ? p.dangerFill : tone === 'success' ? p.okFill : p.well },
        shakeStyle,
      ]}>
      <Icon name={ICON[tone]} size={18} color={color} strokeWidth={1.8} />
      <Txt variant="callout" style={[styles.text, { color }]}>
        {children}
      </Txt>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radius.control,
    borderCurve: 'continuous',
  },
  text: {
    flex: 1,
  },
});
