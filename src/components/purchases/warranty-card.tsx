import { StyleSheet, View } from 'react-native';

import { CoverBar, coverLeft, remainingParts, statusLabel, statusTone } from '@/components/warranty/status';
import { HeroCard, Icon, ON_HERO, Txt, radius, usePalette } from '@/design';
import { formatDate, formatWarrantyDuration } from '@/features/purchases/format';
import { describeReturnWindow, getReturnInfo, getWarrantyInfo } from '@/features/purchases/warranty';
import type { PurchaseRow } from '@/lib/database.types';

/**
 * The purchase's cover at a glance, on the screen's hero card: its state,
 * how long is left as the one big number, a bar from the day it was bought
 * to the day the cover ends, and the return window while it's open. The
 * state's colour rides on the chip, the bar and, once it's urgent, the
 * number.
 */
export function WarrantyCard({ purchase }: { purchase: PurchaseRow }) {
  const p = usePalette();
  const info = getWarrantyInfo(purchase);
  const tone = statusTone(info.status);
  const stateColor = tone === 'muted' ? null : ON_HERO[tone];
  const returns = getReturnInfo(purchase);

  let value: string;
  let unit: string;
  if (info.status === 'none' || info.daysRemaining === null) {
    value = 'No warranty';
    unit = 'Edit the purchase to add how long it is covered.';
  } else if (info.daysRemaining < 0) {
    value = 'Expired';
    unit = `Cover ended on ${formatDate(purchase.warranty_end)}`;
  } else {
    ({ value, unit } = remainingParts(info.daysRemaining));
  }

  const urgent = tone === 'warn' || tone === 'danger';
  const returnSoon = returns.open && (returns.daysLeft ?? 0) <= 3;

  return (
    <HeroCard style={styles.card}>
      <View style={styles.top}>
        <View style={[styles.chip, { backgroundColor: p.heroFill }]}>
          {stateColor ? <View style={[styles.dot, { backgroundColor: stateColor }]} /> : null}
          <Txt variant="captionStrong" tone="onSolid" maxFontSizeMultiplier={1.3} style={styles.tabular}>
            {statusLabel(info)}
          </Txt>
        </View>
        {purchase.warranty_months ? (
          <Txt variant="footnote" style={{ color: p.onHero2 }}>
            {formatWarrantyDuration(purchase.warranty_months)} cover
          </Txt>
        ) : null}
      </View>

      <View accessible accessibilityLabel={`${value}, ${unit}`}>
        <Txt
          variant="hero"
          tone="onSolid"
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[styles.tabular, urgent && stateColor ? { color: stateColor } : null]}>
          {value}
        </Txt>
        <Txt variant="callout" style={{ color: p.onHero2 }}>
          {unit}
        </Txt>
      </View>

      {purchase.warranty_end ? (
        <View style={styles.timeline}>
          <CoverBar left={coverLeft(purchase)} tone={tone} track={p.heroTrack} color={stateColor ?? undefined} />
          <View style={styles.ends}>
            <Txt variant="footnote" style={{ color: p.onHero2 }}>
              {purchase.warranty_start ? `Started ${formatDate(purchase.warranty_start)}` : `Bought ${formatDate(purchase.purchase_date)}`}
            </Txt>
            <Txt variant="footnote" style={{ color: p.onHero2 }}>
              Ends {formatDate(purchase.warranty_end)}
            </Txt>
          </View>
        </View>
      ) : null}

      {returns.returnBy && returns.open ? (
        <View style={[styles.returns, { borderTopColor: p.heroTrack }]}>
          <Icon name="returnBox" size={18} color={returnSoon ? ON_HERO.warn : p.onHero2} strokeWidth={1.7} />
          <Txt variant="callout" style={[styles.flex, { color: returnSoon ? ON_HERO.warn : p.onHero2 }]}>
            Return by {formatDate(purchase.return_by)} · {describeReturnWindow(returns)}
          </Txt>
        </View>
      ) : null}
    </HeroCard>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 16,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  timeline: {
    gap: 8,
  },
  ends: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  returns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  flex: {
    flex: 1,
  },
});
