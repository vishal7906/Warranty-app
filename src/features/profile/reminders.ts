/** Largest first, matching how they arrive. The server caps milestones at 30 days. */
export const REMINDER_MILESTONES: { days: number; label: string }[] = [
  { days: 30, label: '30 days before' },
  { days: 7, label: '7 days before' },
  { days: 1, label: '1 day before' },
  { days: 0, label: 'On the day it ends' },
];

/** Reminders go out hourly, so the choice is whole hours; early morning to late evening. */
export const REMINDER_HOURS = Array.from({ length: 17 }, (_, index) => index + 6);

/** "9:00 AM" or "09:00", following the device's locale. */
export function formatHour(hour: number): string {
  return new Date(2000, 0, 1, hour).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}
