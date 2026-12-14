import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import { StyleSheet, View } from 'react-native';

import { PurchaseThumb } from '@/components/purchases/purchase-thumb';
import { Slip, SlipSpan } from '@/components/slip';
import { Txt } from '@/design';
import { usePurchaseNotes } from '@/features/purchases/attention';
import { countdown, deadlineLabel, isSoon, type Deadline } from '@/features/purchases/deadlines';
import { formatDate } from '@/features/purchases/format';

/**
 * The nearest deadline as a slip: how long is left, big, over what it is
 * for (with the product's photo), then a tear line and a stub with the span from purchase to deadline.
 * The countdown takes the warning colour only when it is close.
 */
export function NextDeadline({ deadline, onOpen }: { deadline: Deadline; onOpen: (id: string) => void }) {
  const { purchase, kind, date, daysLeft } = deadline;
  const soon = isSoon(deadline);
  const { value, unit } = countdown(daysLeft);
  const where = purchase.seller ?? purchase.brand;
  const when = format(parseISO(date), 'EEE, d MMM yyyy');
  // A claim still open or a missing receipt matters most on the nearest deadline.
  const notes = usePurchaseNotes()(purchase.id);
  const line = [...notes, where, when].filter(Boolean).join('  ·  ');

  const span = differenceInCalendarDays(parseISO(date), parseISO(purchase.purchase_date));
  const gone = span > 0 ? 1 - daysLeft / span : 1;

  return (
    <Slip
      onPress={() => onOpen(purchase.id)}
      accessibilityLabel={`${deadlineLabel(kind)} ${unit ? `in ${value} ${unit}` : value.toLowerCase()}. ${[purchase.product_name, ...notes, when].join(', ')}.`}
      stub={<SlipSpan gone={gone} soon={soon} from={`Bought ${formatDate(purchase.purchase_date)}`} to={formatDate(date)} />}>
      <Txt variant="footnote" tone="ink2">
        {unit ? `${deadlineLabel(kind)} in` : deadlineLabel(kind)}
      </Txt>
      <View style={styles.countdown}>
        <Txt variant="hero" tone={soon ? 'warn' : 'ink'}>
          {value}
        </Txt>
        {unit ? (
          <Txt variant="title" tone={soon ? 'warn' : 'ink2'}>
            {unit}
          </Txt>
        ) : null}
      </View>
      <View style={styles.what}>
        <PurchaseThumb purchase={purchase} size={40} />
        <View style={styles.whatText}>
          <Txt variant="bodyStrong" numberOfLines={1}>
            {purchase.product_name}
          </Txt>
          <Txt variant="footnote" tone="ink2" numberOfLines={1}>
            {line}
          </Txt>
        </View>
      </View>
    </Slip>
  );
}

const styles = StyleSheet.create({
  countdown: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  what: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  whatText: {
    flex: 1,
    gap: 2,
  },
});
