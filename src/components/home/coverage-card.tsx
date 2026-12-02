import { StyleSheet, View } from 'react-native';

import type { StatusTone } from '@/components/warranty/status';
import { HeroCard, Icon, ON_HERO, PressScale, Txt, radius, usePalette } from '@/design';
import { formatMoney } from '@/features/purchases/format';
import type { WarrantySummary } from '@/features/purchases/summary';

export type CoverageFilter = 'all' | 'expiring' | 'expired';

/**
 * The home screen's one big number: what the user's warranties are worth,
 * with a bar splitting their purchases into covered, ending and ended. Each
 * part of the legend opens the purchases it counts, on the screen's hero card.
 */
export function CoverageCard({ summary, onShow }: { summary: WarrantySummary; onShow: (filter: CoverageFilter) => void }) {
  const p = usePalette();
  // Whole units: the total of many prices picks up float dust, and pennies
  // don't matter at this size. (Hermes has no compact notation to lean on.)
  const value = formatMoney(Math.round(summary.coveredValue), summary.currency);
  const covered = summary.activeCount - summary.expiringCount;
  const parts: { key: CoverageFilter; tone: Exclude<StatusTone, 'muted'>; count: number; label: string }[] = [
    { key: 'all', tone: 'ok', count: covered, label: 'Active' },
    { key: 'expiring', tone: 'warn', count: summary.expiringCount, label: 'Ending soon' },
    { key: 'expired', tone: 'danger', count: summary.expiredCount, label: 'Expired' },
  ];
  const total = parts.reduce((sum, part) => sum + part.count, 0);
  const active = summary.activeCount;

  return (
    <HeroCard style={styles.card}>
      <View
        accessible
        accessibilityLabel={`${value}${summary.hasOtherCurrencies ? ' plus purchases in other currencies' : ''} protected across ${active} active ${active === 1 ? 'warranty' : 'warranties'}`}
        style={styles.top}>
        <View style={styles.labelRow}>
          <Icon name="shield" size={16} color={p.onHero2} strokeWidth={1.8} />
          <Txt variant="label" style={{ color: p.onHero2 }}>
            Protected value
          </Txt>
        </View>
        <Txt variant="hero" tone="onSolid" numberOfLines={1} adjustsFontSizeToFit style={styles.value}>
          {value}
          {summary.hasOtherCurrencies ? (
            <Txt variant="title" style={{ color: p.onHero2 }}>
              {' '}+
            </Txt>
          ) : null}
        </Txt>
        <Txt variant="callout" style={{ color: p.onHero2 }}>
          {active === 0
            ? 'Nothing under warranty right now'
            : `Across ${active} active ${active === 1 ? 'warranty' : 'warranties'}`}
        </Txt>
      </View>

      <View style={styles.bar} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {total === 0 ? (
          <View style={[styles.segment, { flex: 1, backgroundColor: p.heroTrack }]} />
        ) : (
          parts
            .filter((part) => part.count > 0)
            .map((part) => (
              <View key={part.key} style={[styles.segment, { flex: part.count, backgroundColor: ON_HERO[part.tone] }]} />
            ))
        )}
      </View>

      <View style={styles.legend}>
        {parts.map((part) => (
          <PressScale
            key={part.key}
            onPress={() => onShow(part.key)}
            scaleTo={0.96}
            fill={[p.heroFill, p.heroFillPress]}
            accessibilityRole="button"
            accessibilityLabel={`${part.count} ${part.label}. Show them`}
            style={styles.cell}>
            <View style={styles.countRow}>
              <View style={[styles.dot, { backgroundColor: ON_HERO[part.tone] }]} />
              <Txt variant="headline" tone="onSolid" style={styles.count}>
                {part.count}
              </Txt>
            </View>
            <Txt variant="footnote" numberOfLines={1} adjustsFontSizeToFit style={{ color: p.onHero2 }}>
              {part.label}
            </Txt>
          </PressScale>
        ))}
      </View>
    </HeroCard>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 18,
  },
  top: {
    gap: 4,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  value: {
    fontVariant: ['tabular-nums'],
  },
  bar: {
    flexDirection: 'row',
    height: 8,
    gap: 3,
  },
  segment: {
    borderRadius: 4,
  },
  // Three equal cells, so the legend never wraps on a narrow phone.
  legend: {
    flexDirection: 'row',
    gap: 8,
  },
  cell: {
    flex: 1,
    gap: 2,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: radius.control,
    borderCurve: 'continuous',
  },
  countRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
