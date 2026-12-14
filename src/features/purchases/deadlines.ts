import { differenceInCalendarDays, format, parseISO } from 'date-fns';

import { EXPIRING_SOON_DAYS } from '@/features/purchases/warranty';
import type { PurchaseRow } from '@/lib/database.types';

/** A date a purchase has to be acted on by: its return window closing, or its warranty ending. */
export type Deadline = {
  purchase: PurchaseRow;
  kind: 'return' | 'warranty';
  /** ISO date, the last day that still counts. */
  date: string;
  /** 0 on the day itself. */
  daysLeft: number;
};

export type DeadlineMonth = { key: string; title: string; data: Deadline[] };

/**
 * Every deadline still ahead, nearest first: open return windows and
 * warranties that haven't ended. On the same day a return comes first,
 * since it is the one that can still undo the purchase.
 */
export function upcomingDeadlines(purchases: PurchaseRow[], now: Date = new Date()): Deadline[] {
  const deadlines: Deadline[] = [];
  for (const purchase of purchases) {
    const candidates: [Deadline['kind'], string | null][] = [
      ['return', purchase.return_by],
      ['warranty', purchase.warranty_end],
    ];
    for (const [kind, date] of candidates) {
      if (!date) continue;
      const daysLeft = differenceInCalendarDays(parseISO(date), now);
      if (daysLeft >= 0) deadlines.push({ purchase, kind, date, daysLeft });
    }
  }
  return deadlines.sort((a, b) => a.daysLeft - b.daysLeft || (a.kind === b.kind ? 0 : a.kind === 'return' ? -1 : 1));
}

/** Deadlines under month headings ("April 2027"), keeping their order. */
export function groupByMonth(deadlines: Deadline[]): DeadlineMonth[] {
  const months: DeadlineMonth[] = [];
  for (const deadline of deadlines) {
    const key = deadline.date.slice(0, 7);
    const last = months[months.length - 1];
    if (last?.key === key) last.data.push(deadline);
    else months.push({ key, title: format(parseISO(deadline.date), 'MMMM yyyy'), data: [deadline] });
  }
  return months;
}

/** Whether a deadline is close enough to be drawn in the warning colour. */
export function isSoon(deadline: Pick<Deadline, 'daysLeft'>): boolean {
  return deadline.daysLeft <= EXPIRING_SOON_DAYS;
}

/** "Warranty ends", "Return window closes". */
export function deadlineLabel(kind: Deadline['kind']): string {
  return kind === 'return' ? 'Return window closes' : 'Warranty ends';
}

/** A countdown split for display: "19" "days", "3" "months", "Today". */
export function countdown(daysLeft: number): { value: string; unit: string } {
  if (daysLeft <= 0) return { value: 'Today', unit: '' };
  if (daysLeft === 1) return { value: 'Tomorrow', unit: '' };
  if (daysLeft < 60) return { value: String(daysLeft), unit: 'days' };
  const months = Math.floor(daysLeft / 30.4);
  if (months < 24) return { value: String(months), unit: 'months' };
  return { value: String(Math.floor(months / 12)), unit: 'years' };
}

/** The same countdown, short, for a fixed-width column: "19 d", "3 mo", "2 yr", "Today". */
export function shortCountdown(daysLeft: number): string {
  if (daysLeft < 0) return 'Ended';
  if (daysLeft === 0) return 'Today';
  if (daysLeft < 60) return `${daysLeft} d`;
  const months = Math.floor(daysLeft / 30.4);
  if (months < 24) return `${months} mo`;
  return `${Math.floor(months / 12)} yr`;
}
