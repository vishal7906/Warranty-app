import { StyleSheet, View } from 'react-native';

import { PressScale, Txt, usePalette } from '@/design';
import { formatMoney } from '@/features/purchases/format';
import type { WarrantySummary } from '@/features/purchases/summary';

export type CoverageFilter = 'all' | 'expiring' | 'expired';

/**
 * The home screen's one big number, straight on the page: what the purchases
 * still under warranty cost. Under it a line counts the warranties covered,
 * ending soon and expired; a count opens the purchases it counts. Amber is
 * the only colour, and only while something is ending.
 */
export function CoverageSummary({ summary, onShow }: { summary: WarrantySummary; onShow: (filter: CoverageFilter) => void }) {
  const p = usePalette();
  // Whole units: the total of many prices picks up float dust, and pennies
  // don't matter at this size.
  const value = formatMoney(Math.round(summary.coveredValue), summary.currency);
  const parts: { key: CoverageFilter; count: number; label: string; ink?: string }[] = [
    { key: 'all', count: summary.activeCount - summary.expiringCount, label: 'covered' },
    { key: 'expiring', count: summary.expiringCount, label: 'ending soon', ink: p.warn },
    { key: 'expired', count: summary.expiredCount, label: 'expired' },
  ];
  const shown = parts.filter((part) => part.count > 0);

  return (
    <View style={styles.root}>
      <View
        accessible
        accessibilityLabel={`Covered right now, ${value}${summary.hasOtherCurrencies ? ' plus purchases in other currencies' : ''}.`}>
        <Txt variant="footnote" tone="ink2">
          Covered right now
        </Txt>
        <Txt variant="hero" numberOfLines={1}>
          {value}
          {summary.hasOtherCurrencies ? (
            <Txt variant="title" tone="ink3">
              {' +'}
            </Txt>
          ) : null}
        </Txt>
      </View>

      {shown.length > 0 ? (
        <View style={styles.legend}>
          {shown.map((part) => (
            <PressScale
              key={part.key}
              onPress={() => onShow(part.key)}
              scaleTo={0.95}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`${part.count} ${part.label}. Show them`}
              style={styles.item}>
              <Txt variant="calloutStrong" style={[styles.tabular, part.ink ? { color: part.ink } : null]}>
                {part.count}
              </Txt>
              <Txt variant="callout" tone="ink2">
                {part.label}
              </Txt>
            </PressScale>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    paddingHorizontal: 4,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 18,
    rowGap: 4,
    marginTop: 8,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
