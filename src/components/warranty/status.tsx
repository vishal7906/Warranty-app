import { differenceInCalendarDays, parseISO } from 'date-fns';

import type { Palette } from '@/design';
import type { WarrantyStatus } from '@/features/purchases/warranty';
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

/** Share of the warranty still to run, from 1 on the day of purchase to 0 at its end. */
export function coverLeft(purchase: Pick<PurchaseRow, 'purchase_date' | 'warranty_end'>, now = new Date()): number {
  if (!purchase.warranty_end) return 0;
  const total = differenceInCalendarDays(parseISO(purchase.warranty_end), parseISO(purchase.purchase_date));
  if (total <= 0) return 0;
  const left = differenceInCalendarDays(parseISO(purchase.warranty_end), now);
  return Math.min(1, Math.max(0, left / total));
}
