import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, useReducedMotion } from 'react-native-reanimated';

import { Button } from './Button';
import { Icon, type IconName } from './icons';
import { usePalette } from './palette';
import { duration, ease, radius } from './tokens';
import { Txt } from './Txt';

/**
 * What a screen shows when it has nothing to show: a brand glyph on a soft badge,
 * a title, one line on how to fill it, and at most one action. It fades and
 * rises in once; Reduce Motion fades only.
 */
export function EmptyState({
  icon,
  title,
  message,
  action,
  tone = 'neutral',
}: {
  icon: IconName;
  title: string;
  message: string;
  action?: { label: string; onPress: () => void; icon?: IconName; kind?: 'primary' | 'secondary' };
  /** `danger` for errors: the badge turns red. */
  tone?: 'neutral' | 'danger';
}) {
  const p = usePalette();
  const reduceMotion = useReducedMotion();
  const entering = reduceMotion
    ? FadeIn.duration(duration.enter)
    : FadeInDown.duration(duration.enter).easing(ease.out);

  return (
    <Animated.View entering={entering} style={styles.root}>
      <View style={[styles.badge, { backgroundColor: tone === 'danger' ? p.dangerFill : p.accentSoft }]}>
        <View style={[styles.inner, { backgroundColor: tone === 'danger' ? p.dangerFill : p.tile }]}>
          <Icon name={icon} size={28} color={tone === 'danger' ? p.danger : p.solid} strokeWidth={1.6} />
        </View>
      </View>
      <View style={styles.copy}>
        <Txt variant="title" style={styles.center} accessibilityRole="header">
          {title}
        </Txt>
        <Txt variant="body" tone="ink2" style={styles.center}>
          {message}
        </Txt>
      </View>
      {action ? (
        <Button
          title={action.label}
          icon={action.icon}
          kind={action.kind ?? 'primary'}
          onPress={action.onPress}
          style={styles.action}
        />
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 32,
    gap: 20,
  },
  badge: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: {
    width: 64,
    height: 64,
    borderRadius: radius.surface,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    gap: 6,
    maxWidth: 320,
  },
  center: {
    textAlign: 'center',
  },
  action: {
    alignSelf: 'stretch',
    marginTop: 4,
  },
});
