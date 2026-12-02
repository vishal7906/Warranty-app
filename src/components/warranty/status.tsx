import { differenceInCalendarDays, parseISO } from 'date-fns';
import { StyleSheet, View } from 'react-native';

import { type Palette, Txt, usePalette } from '@/design';
import { formatDate } from '@/features/purchases/format';
import type { WarrantyInfo, WarrantyStatus } from '@/features/purchases/warranty';
import type { PurchaseRow } from '@/lib/database.types';

export type StatusTone = 'ok' | 'warn' | 'danger' | 'muted';

/** The one colour a warranty state is drawn in: green while covered, amber when ending, red once over. */
export function statusTone(status: WarrantyStatus): StatusTone {
  if (status === 'expiring') return 'warn';
  if (status === 'expired') return 'danger';
  if (status === 'none') return 'muted';
  return 'ok';
}

export function toneColors(p: Palette, tone: StatusTone) {
  switch (tone) {
    case 'ok':
      return { text: p.ok, solid: p.okSolid, fill: p.okFill };
    case 'warn':
      return { text: p.warn, solid: p.warnSolid, fill: p.warnFill };
    case 'danger':
      return { text: p.danger, solid: p.dangerSolid, fill: p.dangerFill };
    default:
      return { text: p.ink2, solid: p.ink3, fill: p.fillRaised };
  }
}

/** How much cover is left, as a number and its unit: "12" "days left", "8" "months left". */
export function remainingParts(daysRemaining: number): { value: string; unit: string } {
  if (daysRemaining <= 0) return { value: 'Today', unit: 'last day of cover' };
  if (daysRemaining === 1) return { value: '1', unit: 'day left' };
  if (daysRemaining < 60) return { value: String(daysRemaining), unit: 'days left' };
  const months = Math.floor(daysRemaining / 30.4);
  if (months < 24) return { value: String(months), unit: 'months left' };
  const years = Math.floor(months / 12);
  return { value: String(years), unit: 'years left' };
}

/** "Ends 14 Dec 2026", "Ended 3 Jan 2026", "No warranty". */
export function describeEnd(purchase: Pick<PurchaseRow, 'warranty_end'>, info: WarrantyInfo): string {
  if (!purchase.warranty_end) return 'No warranty';
  return `${info.status === 'expired' ? 'Ended' : 'Ends'} ${formatDate(purchase.warranty_end)}`;
}

/** Share of the warranty still to run, from 1 on the day of purchase to 0 at its end. */
export function coverLeft(purchase: Pick<PurchaseRow, 'purchase_date' | 'warranty_end'>, now = new Date()): number {
  if (!purchase.warranty_end) return 0;
  const total = differenceInCalendarDays(parseISO(purchase.warranty_end), parseISO(purchase.purchase_date));
  if (total <= 0) return 0;
  const left = differenceInCalendarDays(parseISO(purchase.warranty_end), now);
  return Math.min(1, Math.max(0, left / total));
}

/** A warranty's state in a word or two: "Active", "12 days left", "Expired". */
export function statusLabel(info: WarrantyInfo): string {
  switch (info.status) {
    case 'expiring': {
      const days = info.daysRemaining ?? 0;
      return days <= 0 ? 'Ends today' : `${days} day${days === 1 ? '' : 's'} left`;
    }
    case 'upcoming':
      return `${Math.max(1, Math.floor((info.daysRemaining ?? 0) / 30.4))} mo left`;
    case 'active':
      return 'Active';
    case 'expired':
      return 'Expired';
    default:
      return 'No warranty';
  }
}

/** A warranty's state as a small tinted pill. */
export function StatusPill({ info }: { info: WarrantyInfo }) {
  const p = usePalette();
  const colors = toneColors(p, statusTone(info.status));
  return (
    <View style={[styles.pill, { backgroundColor: colors.fill }]}>
      <Txt variant="captionStrong" numberOfLines={1} maxFontSizeMultiplier={1.3} style={{ color: colors.text, fontVariant: ['tabular-nums'] }}>
        {statusLabel(info)}
      </Txt>
    </View>
  );
}

/**
 * A thin bar of how much cover is left, in the warranty's colour. `track`
 * and `color` suit it to a tinted card or the hero.
 */
export function CoverBar({ left, tone, track, color }: { left: number; tone: StatusTone; track?: string; color?: string }) {
  const p = usePalette();
  const colors = toneColors(p, tone);
  return (
    <View style={[styles.track, { backgroundColor: track ?? p.track }]}>
      <View style={[styles.fillBar, { width: `${Math.max(left, left > 0 ? 0.04 : 0) * 100}%`, backgroundColor: color ?? colors.solid }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  track: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  fillBar: {
    height: '100%',
    borderRadius: 2,
  },
});
