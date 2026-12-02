/**
 * Sends two kinds of reminder, at each user's chosen local hour:
 *
 * - Warranty: at the milestones the user picked in Settings (by default 30,
 *   7 and 1 day(s) before a warranty ends, and on the day).
 * - Return window: 2 days before the last day to return a purchase, and on
 *   that last day.
 *
 * Each milestone fires at most once per purchase and deadline.
 *
 * Runs hourly from a Supabase pg_cron job (see supabase/cron-setup.sql). A
 * user is only handled once their local time has reached `reminder_hour`, so
 * the hourly schedule is what lets every time zone get its reminder on time.
 * There's no user JWT on the cron call, so this function is deployed with
 * `--no-verify-jwt` and checks a shared secret instead
 * (`supabase secrets set CRON_SECRET=...`).
 *
 * Every delivered reminder is also written to `reminders` with its title and
 * body, which is what the in-app inbox reads — so a user with no registered
 * device still sees it there.
 */

import { createClient } from 'jsr:@supabase/supabase-js@2';

type ReminderInsert = {
  purchase_id: string;
  user_id: string;
  reminder_date: string;
  reminder_type: string;
  /** The deadline counted down to (the column predates return reminders). */
  warranty_end: string;
  is_sent: boolean;
  title: string | null;
  body: string | null;
};

type Preferences = {
  timezone: string;
  notifications_enabled: boolean;
  reminder_days: number[];
  reminder_hour: number;
};

type Purchase = {
  id: string;
  user_id: string;
  product_name: string;
  warranty_end: string | null;
  return_by: string | null;
};

type DeadlineKind = 'warranty' | 'return';

const CRON_SECRET = Deno.env.get('CRON_SECRET');
/** Mirrors the column defaults in schema.sql, for users without a profile row. */
const DEFAULT_PREFERENCES: Preferences = {
  timezone: 'UTC',
  notifications_enabled: true,
  reminder_days: [30, 7, 1, 0],
  reminder_hour: 9,
};
/** Largest warranty milestone a user can pick; bounds the purchases query. */
const MAX_WARRANTY_MILESTONE = 30;
/** Return windows are short (often 7–10 days), so two nudges are enough. */
const RETURN_MILESTONES = [2, 0];
const DAY_MS = 86_400_000;
const EXPO_PUSH_ENDPOINT = 'https://exp.host/--/api/v2/push/send';
const EXPO_PUSH_BATCH_SIZE = 100;

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
);

function toISODate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function daysFromNow(now: Date, days: number): string {
  return toISODate(new Date(now.getTime() + days * DAY_MS));
}

/** The calendar date and hour right now in `timeZone`, falling back to UTC for an unknown zone. */
function localNow(now: Date, timeZone: string): { date: string; hour: number } {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
  } catch {
    return { date: toISODate(now), hour: now.getUTCHours() };
  }
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return { date: `${part('year')}-${part('month')}-${part('day')}`, hour: Number(part('hour')) };
}

/** One `reminders.reminder_type` per kind and milestone, so each is recorded (and deduped) on its own. */
function milestoneType(kind: DeadlineKind, days: number): string {
  return kind === 'warranty' ? `warranty_expiry_${days}d` : `return_window_${days}d`;
}

function describe(kind: DeadlineKind, productName: string, days: number): { title: string; body: string } {
  if (kind === 'return') {
    if (days === 0) {
      return { title: 'Last day to return', body: `Today is the last day to return your ${productName}.` };
    }
    const left = days === 1 ? '1 day' : `${days} days`;
    return { title: 'Return window closing', body: `You have ${left} left to return your ${productName}.` };
  }
  if (days === 0) {
    return { title: 'Warranty expires today', body: `Your ${productName} warranty ends today.` };
  }
  const when = days === 1 ? 'tomorrow' : `in ${days} days`;
  return { title: 'Warranty expiring soon', body: `Your ${productName} warranty expires ${when}.` };
}

Deno.serve(async (req) => {
  if (!CRON_SECRET || req.headers.get('x-cron-secret') !== CRON_SECRET) {
    return new Response('Unauthorized', { status: 401 });
  }

  const now = new Date();
  // Padded by a day each side: local "today" can be a UTC day off either way.
  const from = daysFromNow(now, -1);
  const warrantyTo = daysFromNow(now, MAX_WARRANTY_MILESTONE + 1);
  const returnTo = daysFromNow(now, Math.max(...RETURN_MILESTONES) + 1);

  const { data: purchases, error: purchasesError } = await supabase
    .from('purchases')
    .select('id, user_id, product_name, warranty_end, return_by')
    .or(
      `and(warranty_end.gte.${from},warranty_end.lte.${warrantyTo}),` +
        `and(return_by.gte.${from},return_by.lte.${returnTo})`
    )
    .returns<Purchase[]>();
  if (purchasesError) return new Response(purchasesError.message, { status: 500 });
  if (!purchases?.length) return new Response(JSON.stringify({ sent: 0 }), { status: 200 });

  const userIds = [...new Set(purchases.map((p) => p.user_id))];
  const { data: profiles, error: profilesError } = await supabase
    .from('profiles')
    .select('id, timezone, notifications_enabled, reminder_days, reminder_hour')
    .in('id', userIds);
  if (profilesError) return new Response(profilesError.message, { status: 500 });
  const preferencesByUser = new Map<string, Preferences>(
    (profiles ?? []).map((p) => [p.id, { ...DEFAULT_PREFERENCES, ...p }])
  );

  const { data: alreadySent, error: sentError } = await supabase
    .from('reminders')
    .select('purchase_id, reminder_type, warranty_end')
    .or('reminder_type.like.warranty_expiry_%,reminder_type.like.return_window_%')
    .in(
      'purchase_id',
      purchases.map((p) => p.id)
    );
  // Without this the whole batch would look unsent and get pushed again.
  if (sentError) return new Response(sentError.message, { status: 500 });
  // Keyed on the deadline too: after a date is edited, the new date's
  // milestones are unsent even though the old date's went out.
  const sentKey = (purchaseId: string, type: string, deadline: string | null) =>
    `${purchaseId}:${type}:${deadline}`;
  const sent = new Set(
    (alreadySent ?? []).map((r) => sentKey(r.purchase_id, r.reminder_type, r.warranty_end))
  );

  // A deadline can be past several milestones at once — added with 5 days
  // left, or after missed runs. Only the nearest one is delivered; the rest
  // are recorded alongside it so they never fire late.
  const due = purchases.flatMap((purchase) => {
    const preferences = preferencesByUser.get(purchase.user_id) ?? DEFAULT_PREFERENCES;
    if (!preferences.notifications_enabled) return [];

    const local = localNow(now, preferences.timezone);
    if (local.hour < preferences.reminder_hour) return [];

    const deadlines: { kind: DeadlineKind; date: string | null; milestones: number[] }[] = [
      { kind: 'warranty', date: purchase.warranty_end, milestones: preferences.reminder_days },
      { kind: 'return', date: purchase.return_by, milestones: RETURN_MILESTONES },
    ];

    return deadlines.flatMap(({ kind, date, milestones }) => {
      if (!date) return [];
      const daysRemaining = Math.round((Date.parse(date) - Date.parse(local.date)) / DAY_MS);
      if (daysRemaining < 0) return [];

      const reached = milestones.filter((days) => daysRemaining <= days);
      if (!reached.length) return [];
      const nearest = Math.min(...reached);
      if (sent.has(sentKey(purchase.id, milestoneType(kind, nearest), date))) return [];
      return [{ purchase, kind, deadline: date, daysRemaining, reached, nearest, localDate: local.date }];
    });
  });
  if (!due.length) return new Response(JSON.stringify({ sent: 0 }), { status: 200 });

  const { data: tokenRows } = await supabase
    .from('device_push_tokens')
    .select('user_id, token')
    .in('user_id', [...new Set(due.map((d) => d.purchase.user_id))]);

  const tokensByUser = new Map<string, string[]>();
  for (const row of tokenRows ?? []) {
    tokensByUser.set(row.user_id, [...(tokensByUser.get(row.user_id) ?? []), row.token]);
  }

  const messages: Record<string, unknown>[] = [];
  const remindersToInsert: ReminderInsert[] = [];

  for (const { purchase, kind, deadline, daysRemaining, reached, nearest, localDate } of due) {
    const { title, body } = describe(kind, purchase.product_name, daysRemaining);

    for (const token of tokensByUser.get(purchase.user_id) ?? []) {
      messages.push({
        to: token,
        data: {
          type: kind === 'warranty' ? 'warranty_expiring' : 'return_window_closing',
          purchaseId: purchase.id,
          productName: purchase.product_name,
          daysRemaining,
          title,
          body,
        },
        // Data-only on purpose: any presentation field (title, body,
        // channelId, sound…) makes FCM show a blank notification itself while
        // the app is backgrounded or killed, and the app's task never runs.
        priority: 'high',
        _contentAvailable: true,
      });
    }

    for (const days of reached) {
      const delivered = days === nearest;
      remindersToInsert.push({
        purchase_id: purchase.id,
        user_id: purchase.user_id,
        reminder_date: localDate,
        reminder_type: milestoneType(kind, days),
        warranty_end: deadline,
        is_sent: true,
        title: delivered ? title : null,
        body: delivered ? body : null,
      });
    }
  }

  for (let i = 0; i < messages.length; i += EXPO_PUSH_BATCH_SIZE) {
    const chunk = messages.slice(i, i + EXPO_PUSH_BATCH_SIZE);
    const res = await fetch(EXPO_PUSH_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(chunk),
    });
    if (!res.ok) console.error('Expo push send failed', res.status, await res.text());
  }

  const { error: insertError } = await supabase
    .from('reminders')
    .upsert(remindersToInsert, {
      onConflict: 'purchase_id,reminder_type,warranty_end',
      ignoreDuplicates: true,
    });
  if (insertError) console.error('Failed to record reminders', insertError.message);

  return new Response(JSON.stringify({ sent: messages.length, reminders: due.length }), {
    status: 200,
  });
});
