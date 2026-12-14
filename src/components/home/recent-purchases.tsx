import { SYNC_LABEL } from '@/components/sync-notes';
import { CategoryTile } from '@/components/warranty/category-tile';
import { StatusPill, describeEnd } from '@/components/warranty/status';
import { Row, Section, rowInset } from '@/design';
import type { PendingState } from '@/features/purchases/outbox';
import { getWarrantyInfo } from '@/features/purchases/warranty';
import type { PurchaseRow } from '@/lib/database.types';

const TILE = 40;

/** The last few purchases added, as grouped rows that open their details. */
export function RecentPurchases({
  items,
  pending,
  total,
  onOpen,
  onSeeAll,
}: {
  items: PurchaseRow[];
  /** Purchases with changes not synced yet, marked in their subtitle. */
  pending: Map<string, PendingState>;
  total: number;
  onOpen: (id: string) => void;
  onSeeAll: () => void;
}) {
  if (items.length === 0) return null;
  return (
    <Section
      title="Recently added"
      action={total > items.length ? { label: `See all ${total}`, onPress: onSeeAll, accessibilityLabel: `See all ${total} purchases` } : undefined}
      inset={rowInset(TILE)}>
      {items.map((purchase) => {
        const info = getWarrantyInfo(purchase);
        const end = describeEnd(purchase, info);
        const sync = pending.get(purchase.id)?.state;
        const subtitle = [purchase.brand, sync ? SYNC_LABEL[sync] : end].filter(Boolean).join(' · ');
        return (
          <Row
            key={purchase.id}
            title={purchase.product_name}
            subtitle={subtitle}
            leading={<CategoryTile category={purchase.category} size={TILE} />}
            trailing={<StatusPill info={info} />}
            onPress={() => onOpen(purchase.id)}
          />
        );
      })}
    </Section>
  );
}
