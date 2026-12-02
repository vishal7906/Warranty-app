import type { ReactNode } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';

import { Icon } from './icons';
import { usePalette } from './palette';
import { radius } from './tokens';

/** The warranty states, lifted so they hold up on the hero's blue. */
export const ON_HERO = {
  ok: '#5BE49B',
  warn: '#FFC46B',
  danger: '#FF8A84',
} as const;

/**
 * The one surface on a screen drawn in the brand colour, so the eye lands
 * there first: a deepened blue gradient lit from the top corner, with a
 * large faint shield half off that corner as texture. Text on it is white,
 * or `onHero2`; chips and tracks take `heroFill` and `heroTrack`.
 */
export function HeroCard({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const p = usePalette();
  return (
    <View
      style={[
        styles.card,
        {
          experimental_backgroundImage: `radial-gradient(circle at 100% 0%, rgba(255, 255, 255, 0.2), rgba(255, 255, 255, 0) 60%), linear-gradient(150deg, ${p.heroTop}, ${p.heroBottom})`,
          boxShadow: p.dark ? undefined : '0px 12px 28px -12px rgba(28, 79, 214, 0.6)',
        },
        style,
      ]}>
      <View style={styles.mark} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Icon name="warranty" size={176} color="rgba(255, 255, 255, 0.1)" strokeWidth={1.1} />
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.surface,
    borderCurve: 'continuous',
    padding: 20,
    overflow: 'hidden',
  },
  mark: {
    position: 'absolute',
    top: -34,
    right: -38,
    transform: [{ rotate: '12deg' }],
  },
});
