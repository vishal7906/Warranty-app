import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from './icons';
import { usePalette } from './palette';
import { PressScale } from './PressScale';
import { Txt } from './Txt';

/**
 * A pill that filters what a list shows. Selected, it takes the brand's soft
 * tint and colour, or `tint` when it stands for something with a colour of
 * its own (a warranty state, a category); a `dot` marks what it stands for,
 * and `onClear` turns it into a removable chip.
 */
export function Chip({
  label,
  count,
  selected = false,
  dot,
  icon,
  tint,
  onPress,
  onClear,
}: {
  label: string;
  count?: number;
  selected?: boolean;
  dot?: string;
  /** Drawn before the label: a category's emoji. */
  icon?: ReactElement;
  /** The selected look: its text and ground. Defaults to the brand's. */
  tint?: { ink: string; fill: string };
  onPress: () => void;
  /** Shows a close glyph; tapping the chip clears it. */
  onClear?: () => void;
}) {
  const p = usePalette();
  const on = tint ?? { ink: p.solid, fill: p.accentSoft };
  const ink = selected ? on.ink : p.ink2;
  return (
    <PressScale
      onPress={onClear ?? onPress}
      scaleTo={0.95}
      fill={selected ? [on.fill, on.fill] : [p.well, p.fillPress]}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={onClear ? `${label}, remove filter` : count !== undefined ? `${label}, ${count}` : label}
      style={styles.chip}>
      {dot ? <View style={[styles.dot, { backgroundColor: dot }]} /> : null}
      {icon}
      <Txt variant={selected ? 'calloutStrong' : 'callout'} numberOfLines={1} maxFontSizeMultiplier={1.4} style={{ color: selected ? on.ink : p.ink }}>
        {label}
      </Txt>
      {count !== undefined ? (
        <Txt variant="callout" maxFontSizeMultiplier={1.4} style={[styles.count, { color: ink }]}>
          {count}
        </Txt>
      ) : null}
      {onClear ? <Icon name="close" size={14} color={ink} strokeWidth={2} /> : null}
    </PressScale>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  count: {
    fontVariant: ['tabular-nums'],
  },
});
