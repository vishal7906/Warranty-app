import { addDays, differenceInCalendarDays, addMonths, format, parseISO } from 'date-fns';

import type { PurchaseRow } from '@/lib/database.types';

export type WarrantyStatus = 'expired' | 'expiring' | 'upcoming' | 'active' | 'none';

/** Days remaining at or below which a warranty counts as "expiring soon". */
export const EXPIRING_SOON_DAYS = 30;
/** Days remaining at or below which a warranty counts as "upcoming". */
export const UPCOMING_DAYS = 120;

export type WarrantyInfo = {
  status: WarrantyStatus;
  /** Negative once the warranty has lapsed. `null` when there is no warranty. */
  daysRemaining: number | null;
  endDate: Date | null;
};

export function toISODate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

/** Derives the warranty end date from a purchase date and a duration in months. */
export function computeWarrantyEnd(
  purchaseDate: string,
  warrantyMonths: number | null | undefined
): string | null {
  if (!warrantyMonths || warrantyMonths <= 0) return null;
  return toISODate(addMonths(parseISO(purchaseDate), warrantyMonths));
}

/** The last day a purchase can be returned, from its purchase date and the shop's window. */
export function computeReturnBy(
  purchaseDate: string,
  returnDays: number | null | undefined
): string | null {
  if (returnDays === null || returnDays === undefined || returnDays <= 0) return null;
  return toISODate(addDays(parseISO(purchaseDate), returnDays));
}

export type ReturnInfo = {
  /** True through the last return day itself. */
  open: boolean;
  /** Negative once the window has closed. `null` when there is no window. */
  daysLeft: number | null;
  returnBy: Date | null;
};

export function getReturnInfo(
  purchase: Pick<PurchaseRow, 'return_by'>,
  now: Date = new Date()
): ReturnInfo {
  if (!purchase.return_by) return { open: false, daysLeft: null, returnBy: null };
  const returnBy = parseISO(purchase.return_by);
  const daysLeft = differenceInCalendarDays(returnBy, now);
  return { open: daysLeft >= 0, daysLeft, returnBy };
}

/** "3 days left", "Last day today", "Closed". */
export function describeReturnWindow(info: ReturnInfo): string {
  if (info.daysLeft === null) return '';
  if (info.daysLeft < 0) return 'Closed';
  if (info.daysLeft === 0) return 'Last day today';
  return `${info.daysLeft} day${info.daysLeft === 1 ? '' : 's'} left`;
}

export function getWarrantyInfo(
  purchase: Pick<PurchaseRow, 'warranty_end'>,
  now: Date = new Date()
): WarrantyInfo {
  if (!purchase.warranty_end) {
    return { status: 'none', daysRemaining: null, endDate: null };
  }

  const endDate = parseISO(purchase.warranty_end);
  const daysRemaining = differenceInCalendarDays(endDate, now);

  let status: WarrantyStatus;
  if (daysRemaining < 0) status = 'expired';
  else if (daysRemaining <= EXPIRING_SOON_DAYS) status = 'expiring';
  else if (daysRemaining <= UPCOMING_DAYS) status = 'upcoming';
  else status = 'active';

  return { status, daysRemaining, endDate };
}

export const WARRANTY_STATUS_LABEL: Record<WarrantyStatus, string> = {
  expired: 'Expired',
  expiring: 'Expiring Soon',
  upcoming: 'Upcoming',
  active: 'Active',
  none: 'No Warranty',
};

/** Ordered as the home screen renders them. */
export const WARRANTY_SECTION_ORDER: WarrantyStatus[] = [
  'expiring',
  'upcoming',
  'active',
  'none',
  'expired',
];

/**
 * The purchases whose warranty runs out soonest, nearest first. Lapsed
 * warranties and purchases without one are left out — there is nothing left
 * to count down to.
 */
export function selectExpiringSoon<T extends Pick<PurchaseRow, 'warranty_end'>>(
  purchases: T[],
  limit = 5,
  now: Date = new Date()
): T[] {
  return purchases
    .map((purchase) => ({ purchase, daysRemaining: getWarrantyInfo(purchase, now).daysRemaining }))
    .filter((entry): entry is { purchase: T; daysRemaining: number } => (entry.daysRemaining ?? -1) >= 0)
    .sort((a, b) => a.daysRemaining - b.daysRemaining)
    .slice(0, limit)
    .map((entry) => entry.purchase);
}

export function describeRemaining(info: WarrantyInfo): string {
  if (info.status === 'none' || info.daysRemaining === null) return 'No warranty recorded';
  if (info.daysRemaining < 0) return `Expired ${Math.abs(info.daysRemaining)} days ago`;
  if (info.daysRemaining === 0) return 'Expires today';
  if (info.daysRemaining === 1) return 'Expires tomorrow';
  return `Expires in ${info.daysRemaining} days`;
}
