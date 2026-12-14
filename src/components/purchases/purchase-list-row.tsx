import { format } from 'date-fns';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { SYNC_LABEL } from '@/components/sync-notes';
import { PurchaseThumb } from '@/components/purchases/purchase-thumb';
import { PressScale, ROW_PRESS_DELAY, Txt, radius, usePalette } from '@/design';
import { shortCountdown } from '@/features/purchases/deadlines';
import { formatMoney } from '@/features/purchases/format';
import { getReturnInfo, getWarrantyInfo } from '@/features/purchases/warranty';
import type { PurchaseRow } from '@/lib/database.types';

const ROW_PAD = 16;
const TILE = 40;
const TILE_GAP = 12;
/** Wide enough for "11 mo" or "Ended", so the countdowns line up as a column. */
const LEFT_COL = 52;
/** Where the hairline between rows starts: past the tile, where the text does. */
export const LIST_ROW_INSET = ROW_PAD + TILE + TILE_GAP;

/**
 * One purchase in the list, as a row of a rounded group (the first and last
 * rows take its corners): its photo (or category icon), name, price and shop, and how long
 * its warranty has left in a column on the right. That column is the only
 * colour in the row, and only once the end is near. While the shop still
 * takes it back, that matters more than the shop's name, so it takes its
 * place. Tap opens it; a long press offers to delete it.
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
  const returns = getReturnInfo(purchase);
  const left = info.daysRemaining === null ? '—' : shortCountdown(info.daysRemaining);
  const soon = info.status === 'expiring';
  const ended = info.status === 'expired';
  const price = purchase.price === null ? null : formatMoney(purchase.price, purchase.currency);
  const where =
    returns.open && returns.returnBy ? `Return by ${format(returns.returnBy, 'd MMM')}` : (purchase.seller ?? purchase.brand);
  const syncLabel = sync ? SYNC_LABEL[sync] : null;
  const subtitle = [price, where].filter(Boolean).join('  ·  ');

  const spoken =
    info.daysRemaining === null ? 'no warranty' : ended ? 'warranty ended' : left === 'Today' ? 'warranty ends today' : `${left} of warranty left`;

  return (
    <View style={[styles.group, { backgroundColor: p.well }, first && styles.first, last && styles.last]}>
      {first ? null : <View style={[styles.hairline, { backgroundColor: p.line }]} />}
      <PressScale
        onPress={() => onOpen(purchase.id)}
        onLongPress={() => onLongPress(purchase)}
        delayLongPress={350}
        scaleTo={1}
        fill={[p.well, p.fillPress]}
        pressDelay={ROW_PRESS_DELAY}
        accessibilityRole="button"
        accessibilityLabel={[purchase.product_name, syncLabel, spoken, price, where].filter(Boolean).join(', ')}
        accessibilityHint="Opens the purchase. Long press to delete."
        accessibilityActions={[{ name: 'longpress', label: 'Delete' }]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'longpress') onLongPress(purchase);
        }}
        style={styles.row}>
        <PurchaseThumb purchase={purchase} size={TILE} />
        <View style={styles.text}>
          <Txt variant="bodyStrong" numberOfLines={1} tone={ended ? 'ink2' : 'ink'}>
            {purchase.product_name}
          </Txt>
          {syncLabel ? (
            // Until it syncs, that is the news.
            <Txt variant="footnote" numberOfLines={1} style={{ color: sync === 'failed' ? p.danger : p.ink3 }}>
              {syncLabel}
            </Txt>
          ) : subtitle ? (
            <Txt variant="footnote" tone="ink2" numberOfLines={1} style={styles.tabular}>
              {subtitle}
            </Txt>
          ) : null}
        </View>
        <Txt
          variant={soon ? 'calloutStrong' : 'callout'}
          tone={soon ? 'warn' : 'ink3'}
          numberOfLines={1}
          style={[styles.left, styles.tabular]}>
          {left}
        </Txt>
      </PressScale>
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
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: TILE_GAP,
    paddingHorizontal: ROW_PAD,
    paddingVertical: 12,
  },
  text: {
    flex: 1,
    gap: 1,
  },
  left: {
    width: LEFT_COL,
    textAlign: 'right',
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  hairline: {
    height: StyleSheet.hairlineWidth,
    marginLeft: LIST_ROW_INSET,
  },
});
