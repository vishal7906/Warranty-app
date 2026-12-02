import type { PurchaseRow } from '@/lib/database.types';

export type PurchaseSort = 'expiry' | 'recent' | 'purchase_date' | 'price' | 'name';

export const PURCHASE_SORTS: { key: PurchaseSort; label: string }[] = [
  { key: 'expiry', label: 'Warranty end' },
  { key: 'recent', label: 'Recently added' },
  { key: 'purchase_date', label: 'Purchase date' },
  { key: 'price', label: 'Price' },
  { key: 'name', label: 'Name' },
];

/** Missing values sort last whatever the direction, so blanks never lead the list. */
function compareNullable<T>(a: T | null, b: T | null, compare: (a: T, b: T) => number): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return compare(a, b);
}

const COMPARATORS: Record<PurchaseSort, (a: PurchaseRow, b: PurchaseRow) => number> = {
  // Soonest to expire first.
  expiry: (a, b) => compareNullable(a.warranty_end, b.warranty_end, (x, y) => x.localeCompare(y)),
  recent: (a, b) => b.created_at.localeCompare(a.created_at),
  purchase_date: (a, b) => b.purchase_date.localeCompare(a.purchase_date),
  // Highest first. Mixed currencies compare by amount alone.
  price: (a, b) => compareNullable(a.price, b.price, (x, y) => Number(y) - Number(x)),
  name: (a, b) => a.product_name.localeCompare(b.product_name),
};

export function sortPurchases(purchases: PurchaseRow[], sort: PurchaseSort): PurchaseRow[] {
  return [...purchases].sort(COMPARATORS[sort]);
}
