import { getWarrantyInfo } from '@/features/purchases/warranty';
import type { PurchaseRow } from '@/lib/database.types';

export type WarrantySummary = {
  /** Purchases whose warranty hasn't ended yet, expiring ones included. */
  activeCount: number;
  /** What those purchases cost, in `currency`. */
  coveredValue: number;
  currency: string;
  /** Whether some covered purchases were left out of `coveredValue` for being in another currency. */
  hasOtherCurrencies: boolean;
  expiringCount: number;
  /** Purchases whose warranty has already ended. */
  expiredCount: number;
};

/**
 * Totals for the home screen. Amounts in different currencies can't be
 * added, so the value covers only purchases in `preferredCurrency`, falling
 * back to whichever currency most active purchases use.
 */
export function summarizeWarranties(
  purchases: PurchaseRow[],
  preferredCurrency: string | undefined,
  now: Date = new Date()
): WarrantySummary {
  const active = purchases.filter((purchase) => {
    const { status } = getWarrantyInfo(purchase, now);
    return status === 'active' || status === 'upcoming' || status === 'expiring';
  });

  const currencyCounts = new Map<string, number>();
  for (const purchase of active) {
    currencyCounts.set(purchase.currency, (currencyCounts.get(purchase.currency) ?? 0) + 1);
  }
  const mostCommon = [...currencyCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const currency =
    preferredCurrency && currencyCounts.has(preferredCurrency)
      ? preferredCurrency
      : (mostCommon ?? preferredCurrency ?? 'INR');

  const coveredValue = active
    .filter((purchase) => purchase.currency === currency && purchase.price !== null)
    .reduce((sum, purchase) => sum + Number(purchase.price), 0);

  return {
    activeCount: active.length,
    coveredValue,
    currency,
    hasOtherCurrencies: active.some((purchase) => purchase.currency !== currency),
    expiringCount: active.filter((purchase) => getWarrantyInfo(purchase, now).status === 'expiring').length,
    expiredCount: purchases.filter((purchase) => getWarrantyInfo(purchase, now).status === 'expired').length,
  };
}
