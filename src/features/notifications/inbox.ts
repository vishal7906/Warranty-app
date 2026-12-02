import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { ReminderRow } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';

/** The inbox is capped; older reminders are rarely useful and the list stays quick. */
const INBOX_LIMIT = 100;

export type InboxItem = Pick<
  ReminderRow,
  'id' | 'purchase_id' | 'reminder_type' | 'title' | 'body' | 'read_at' | 'created_at'
>;

// Only delivered reminders carry a title; the rest are bookkeeping for
// milestones that were skipped over and never reached the user.

async function listInbox(): Promise<InboxItem[]> {
  const { data, error } = await supabase
    .from('reminders')
    .select('id, purchase_id, reminder_type, title, body, read_at, created_at')
    .not('title', 'is', null)
    .order('created_at', { ascending: false })
    .limit(INBOX_LIMIT);
  if (error) throw error;
  return data ?? [];
}

/** Which deadline a reminder counts down to, from its `reminder_type` (`return_window_7`, `warranty_expiry_30`). */
export function reminderKind(item: Pick<InboxItem, 'reminder_type'>): 'return' | 'warranty' {
  return item.reminder_type.startsWith('return_window') ? 'return' : 'warranty';
}

async function countUnread(): Promise<number> {
  const { count, error } = await supabase
    .from('reminders')
    .select('id', { count: 'exact', head: true })
    .not('title', 'is', null)
    .is('read_at', null);
  if (error) throw error;
  return count ?? 0;
}

async function markAllRead(): Promise<void> {
  const { error } = await supabase
    .from('reminders')
    .update({ read_at: new Date().toISOString() })
    .not('title', 'is', null)
    .is('read_at', null);
  if (error) throw error;
}

export const inboxKeys = {
  all: ['inbox'] as const,
  list: () => [...inboxKeys.all, 'list'] as const,
  unread: () => [...inboxKeys.all, 'unread'] as const,
};

export function useInbox() {
  return useQuery({ queryKey: inboxKeys.list(), queryFn: listInbox });
}

export function useUnreadCount() {
  return useQuery({ queryKey: inboxKeys.unread(), queryFn: countUnread });
}

/**
 * Clears the unread badge. Leaves the open list alone, so its unread dots
 * stay visible for the visit in which they were first seen.
 */
export function useMarkAllRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: markAllRead,
    onSuccess: () => queryClient.setQueryData(inboxKeys.unread(), 0),
  });
}
