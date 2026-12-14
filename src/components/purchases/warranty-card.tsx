import { format, parseISO } from 'date-fns';
import { StyleSheet, View } from 'react-native';

import { Slip, SlipSpan } from '@/components/slip';
import { coverLeft } from '@/components/warranty/status';
import { Icon, Txt, usePalette } from '@/design';
import { countdown } from '@/features/purchases/deadlines';
import { formatDate, formatWarrantyDuration } from '@/features/purchases/format';
import { describeReturnWindow, getReturnInfo, getWarrantyInfo } from '@/features/purchases/warranty';
import type { PurchaseRow } from '@/lib/database.types';

/**
 * The purchase's cover as a slip, like the home screen's next deadline: how
 * long is left as the one big number, the length of cover and the end date
 * under it, then a stub with a bar from start to end and the return window
 * while it's open. Amber only when the end, or the last days of the return
 * window, are close.
 */
export function WarrantyCard({ purchase }: { purchase: PurchaseRow }) {
  const p = usePalette();
  const info = getWarrantyInfo(purchase);
  const returns = getReturnInfo(purchase);
  const cover = purchase.warranty_months ? `${formatWarrantyDuration(purchase.warranty_months)} cover` : null;
  const soon = info.status === 'expiring';
  const returnSoon = returns.open && (returns.daysLeft ?? 0) <= 3;

  let label: string;
  let value: string;
  let unit = '';
  let line: string;
  if (info.daysRemaining === null || !purchase.warranty_end) {
    label = 'Warranty';
    value = 'Not added';
    line = 'Edit the purchase to add how long it is covered.';
  } else if (info.daysRemaining < 0) {
    label = 'Warranty';
    value = 'Expired';
    line = [cover, `ended ${format(parseISO(purchase.warranty_end), 'EEE, d MMM yyyy')}`].filter(Boolean).join('  ·  ');
  } else {
    ({ value, unit } = countdown(info.daysRemaining));
    label = unit ? 'Warranty ends in' : 'Warranty ends';
    line = [cover, format(parseISO(purchase.warranty_end), 'EEE, d MMM yyyy')].filter(Boolean).join('  ·  ');
  }
  const ended = info.status === 'expired' || info.status === 'none';

  const stub =
    purchase.warranty_end || returns.open ? (
      <>
        {purchase.warranty_end ? (
          <SlipSpan
            gone={1 - coverLeft(purchase)}
            soon={soon}
            from={purchase.warranty_start ? `Started ${formatDate(purchase.warranty_start)}` : `Bought ${formatDate(purchase.purchase_date)}`}
            to={formatDate(purchase.warranty_end)}
          />
        ) : null}
        {returns.open && returns.returnBy ? (
          <View style={styles.returns}>
            <Icon name="returnBox" size={18} color={returnSoon ? p.warn : p.ink2} strokeWidth={1.7} />
            <Txt variant="callout" tone={returnSoon ? 'warn' : 'ink2'} style={styles.flex}>
              Return by {formatDate(purchase.return_by)} · {describeReturnWindow(returns)}
            </Txt>
          </View>
        ) : null}
      </>
    ) : undefined;

  return (
    <Slip stub={stub} accessibilityLabel={`${label} ${unit ? `${value} ${unit}` : value}. ${line}`}>
      <Txt variant="footnote" tone="ink2">
        {label}
      </Txt>
      <View style={styles.countdown}>
        <Txt variant="hero" tone={soon ? 'warn' : ended ? 'ink2' : 'ink'} style={styles.tabular}>
          {value}
        </Txt>
        {unit ? (
          <Txt variant="title" tone={soon ? 'warn' : 'ink2'}>
            {unit}
          </Txt>
        ) : null}
      </View>
      <Txt variant="footnote" tone="ink2" style={styles.line}>
        {line}
      </Txt>
    </Slip>
  );
}

const styles = StyleSheet.create({
  countdown: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  line: {
    marginTop: 6,
  },
  returns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  flex: {
    flex: 1,
  },
});
