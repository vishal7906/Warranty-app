import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { SYNC_LABEL } from '@/components/sync-notes';
import { CategoryTile } from '@/components/warranty/category-tile';
import { describeEnd, statusTone, toneColors } from '@/components/warranty/status';
import { Icon, PressScale, ROW_PRESS_DELAY, Txt, radius, usePalette } from '@/design';
import { formatMoney } from '@/features/purchases/format';
import { getWarrantyInfo, type WarrantyInfo } from '@/features/purchases/warranty';
import type { PurchaseRow } from '@/lib/database.types';

const TILE = 44;
/** Where the hairline between rows starts: past the tile, where the text does. */
export const LIST_ROW_INSET = 16 + TILE + 12;

/** "6 months left", "12 days left", "Ended 2 months ago". Empty without a warranty. */
function timeLeft(info: WarrantyInfo): string {
  const days = info.daysRemaining;
  if (days === null) return '';
  if (days < 0) {
    const ago = Math.abs(days);
    return ago < 60 ? `${ago} day${ago === 1 ? '' : 's'} ago` : `${Math.floor(ago / 30.4)} months ago`;
  }
  if (days === 0) return 'Last day';
  if (days < 60) return `${days} day${days === 1 ? '' : 's'} left`;
  return `${Math.floor(days / 30.4)} months left`;
}

/**
 * One purchase in the list, as a row of a rounded group: the first and last
 * rows of a group take its corners. Tap opens it; a long press offers to
 * delete it.
 */
export const PurchaseListRow = memo(function PurchaseListRow({
  purchase,
  sync,
  first,
  last,
  onOpen,
  onLongPress,
}: {
  purchase: PurchaseRow;
  /** Set while it has changes the server hasn't confirmed, or that it refused. */
  sync?: 'pending' | 'failed';
  first: boolean;
  last: boolean;
  onOpen: (id: string) => void;
  onLongPress: (purchase: PurchaseRow) => void;
}) {
  const p = usePalette();
  const info = getWarrantyInfo(purchase);
  const tone = statusTone(info.status);
  const end = describeEnd(purchase, info);
  const left = timeLeft(info);
  const price = purchase.price === null ? null : formatMoney(purchase.price, purchase.currency);
  const syncLabel = sync ? SYNC_LABEL[sync] : null;

  return (
    <View style={[styles.group, { backgroundColor: p.well }, first && styles.first, last && styles.last]}>
      <PressScale
        onPress={() => onOpen(purchase.id)}
        onLongPress={() => onLongPress(purchase)}
        delayLongPress={350}
        scaleTo={1}
        fill={[p.well, p.fillPress]}
        pressDelay={ROW_PRESS_DELAY}
        accessibilityRole="button"
        accessibilityLabel={[purchase.product_name, end, syncLabel ?? left, price].filter(Boolean).join(', ')}
        accessibilityHint="Opens the purchase. Long press to delete."
        accessibilityActions={[{ name: 'longpress', label: 'Delete' }]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'longpress') onLongPress(purchase);
        }}
        style={styles.row}>
        <CategoryTile category={purchase.category} size={TILE} status={tone} />
        <View style={styles.text}>
          {/* The price shares the name's line, so the dates below get the full width. */}
          <View style={styles.topLine}>
            <Txt variant="bodyStrong" numberOfLines={1} style={styles.name}>
              {purchase.product_name}
            </Txt>
            {price ? (
              <Txt variant="callout" tone="ink2" numberOfLines={1} style={styles.price}>
                {price}
              </Txt>
            ) : null}
          </View>
          <Txt variant="footnote" tone="ink2" numberOfLines={1}>
            {end}
            {syncLabel ? (
              // Takes the time-left slot: until it syncs, that is the news.
              <Txt variant="footnote" style={{ color: sync === 'failed' ? p.danger : p.ink3 }}>
                {`  ·  ${syncLabel}`}
              </Txt>
            ) : left ? (
              <Txt variant="footnote" style={{ color: tone === 'muted' ? p.ink3 : toneColors(p, tone).text }}>
                {`  ·  ${left}`}
              </Txt>
            ) : null}
          </Txt>
        </View>
        <Icon name="forward" size={16} color={p.ink3} strokeWidth={1.8} />
      </PressScale>
      {last ? null : <View style={[styles.hairline, { backgroundColor: p.line }]} />}
    </View>
  );
});

const styles = StyleSheet.create({
  group: {
    overflow: 'hidden',
  },
  first: {
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    borderCurve: 'continuous',
  },
  last: {
    borderBottomLeftRadius: radius.card,
    borderBottomRightRadius: radius.card,
    borderCurve: 'continuous',
  },
  row: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  topLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  name: {
    flex: 1,
  },
  price: {
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
  hairline: {
    height: StyleSheet.hairlineWidth,
    marginLeft: LIST_ROW_INSET,
  },
});
