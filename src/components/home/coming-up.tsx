import { format, parseISO } from 'date-fns';
import { Fragment } from 'react';
import { StyleSheet, View } from 'react-native';

import { PurchaseThumb } from '@/components/purchases/purchase-thumb';
import { PressScale, ROW_PRESS_DELAY, TextLink, Txt, radius, usePalette } from '@/design';
import { usePurchaseNotes } from '@/features/purchases/attention';
import { deadlineLabel, groupByMonth, shortCountdown, type Deadline } from '@/features/purchases/deadlines';
import { formatDate, formatMoney } from '@/features/purchases/format';

const ROW_PAD = 16;
const THUMB = 40;
const GAP = 12;

/**
 * The deadlines after the next one, as an agenda: a rounded group per month,
 * each row with the product's photo and name, and when it was bought on the
 * right; the month heading says when it ends. A claim still open or a
 * missing receipt is noted in the details, ahead of the seller. A warranty ending is the default, so only a return
 * window says what it is.
 */
export function ComingUp({
  deadlines,
  more,
  onOpen,
  onSeeAll,
}: {
  deadlines: Deadline[];
  /** Whether there are deadlines beyond these, which shows the link to all of them. */
  more: boolean;
  onOpen: (id: string) => void;
  onSeeAll: () => void;
}) {
  const p = usePalette();
  const notesFor = usePurchaseNotes();
  if (deadlines.length === 0) return null;
  return (
    <View style={styles.root}>
      {groupByMonth(deadlines).map((month) => (
        <View key={month.key} style={styles.month}>
          <Txt variant="section" tone="ink2" accessibilityRole="header" style={styles.monthTitle}>
            {month.title}
          </Txt>
          <View style={[styles.group, { backgroundColor: p.well }]}>
            {month.data.map((deadline, i) => (
              <Fragment key={`${deadline.purchase.id}-${deadline.kind}`}>
                {i > 0 ? <View style={[styles.hairline, { backgroundColor: p.line }]} /> : null}
                <DeadlineRow deadline={deadline} notes={notesFor(deadline.purchase.id)} onOpen={onOpen} />
              </Fragment>
            ))}
          </View>
        </View>
      ))}
      {more ? (
        <View style={styles.more}>
          <TextLink title="See all by end date" onPress={onSeeAll} chevron />
        </View>
      ) : null}
    </View>
  );
}

function DeadlineRow({ deadline, notes, onOpen }: { deadline: Deadline; notes: string[]; onOpen: (id: string) => void }) {
  const p = usePalette();
  const { purchase, kind } = deadline;
  const date = parseISO(deadline.date);
  const left = shortCountdown(deadline.daysLeft);
  const price = purchase.price === null ? null : formatMoney(purchase.price, purchase.currency);
  const where = purchase.seller ?? purchase.brand;
  const details = [kind === 'return' ? 'Return window' : null, price, ...notes, where].filter(Boolean).join('  ·  ');
  const bought = formatDate(purchase.purchase_date);

  return (
    <PressScale
      onPress={() => onOpen(purchase.id)}
      scaleTo={1}
      fill={[p.well, p.fillPress]}
      pressDelay={ROW_PRESS_DELAY}
      accessibilityRole="button"
      accessibilityLabel={`${purchase.product_name}. ${deadlineLabel(kind)} ${format(date, 'EEEE d MMMM')}, ${left === 'Today' ? 'today' : `${left} left`}. Bought ${bought}. ${[price, ...notes, where].filter(Boolean).join(', ')}`}
      style={styles.row}>
      <PurchaseThumb purchase={purchase} size={THUMB} />
      <View style={styles.text}>
        <Txt variant="bodyStrong" numberOfLines={1}>
          {purchase.product_name}
        </Txt>
        {details ? (
          <Txt variant="footnote" tone="ink2" numberOfLines={1} style={styles.tabular}>
            {details}
          </Txt>
        ) : null}
      </View>
      <Txt variant="footnote" tone="ink2" style={styles.tabular}>
        {bought}
      </Txt>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 24,
  },
  month: {
    gap: 10,
  },
  monthTitle: {
    paddingHorizontal: 4,
  },
  group: {
    borderRadius: radius.card,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: GAP,
    paddingHorizontal: ROW_PAD,
    paddingVertical: 12,
    minHeight: 64,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  text: {
    flex: 1,
    gap: 1,
  },
  hairline: {
    height: StyleSheet.hairlineWidth,
    marginLeft: ROW_PAD + THUMB + GAP,
  },
  more: {
    alignItems: 'flex-start',
    paddingHorizontal: 4,
  },
});
