import { onlineManager, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { createPurchase, deletePurchase, setPurchasePhoto, updatePurchase } from '@/features/purchases/api';
import { purchaseKeys } from '@/features/purchases/keys';
import { discard, markFailed, nextChange, storedReceipt, useOutbox, type Change } from '@/features/purchases/outbox';
import { uploadReceipt } from '@/features/receipts/api';
import { receiptKeys } from '@/features/receipts/queries';
import type { PurchaseRow } from '@/lib/database.types';
import { describeError, isTransient, logError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/auth-provider';

/**
 * Sends the outbox to the server, oldest change first, one at a time.
 *
 * Runs when the app starts, when the connection comes back, when the app
 * returns to the foreground, and after every new change. A network failure
 * stops the run and leaves the change queued for the next one (with a backoff
 * retry while the app stays open). A change the server refuses is marked
 * failed and the run moves on to other purchases.
 */

export type Outcome = { status: 'synced' } | { status: 'queued' } | { status: 'rejected'; error: unknown };

/** How long a save waits for the server before it is left to sync in the background. */
const WAIT_MS = 8_000;
const RETRY_FIRST_MS = 5_000;
const RETRY_MAX_MS = 60_000;

const waiters = new Map<string, (outcome: Outcome) => void>();
let running: Promise<void> | null = null;
let again = false;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let retryDelay = 0;

function settle(key: string, outcome: Outcome) {
  const resolve = waiters.get(key);
  if (!resolve) return;
  waiters.delete(key);
  resolve(outcome);
}

function scheduleRetry(client: QueryClient) {
  if (retryTimer) return;
  retryDelay = retryDelay ? Math.min(retryDelay * 2, RETRY_MAX_MS) : RETRY_FIRST_MS;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    void syncNow(client);
  }, retryDelay);
}

/** Writes a confirmed row into the cached list, so it doesn't blink out between the queue and the refetch. */
function putRow(client: QueryClient, row: PurchaseRow) {
  client.setQueryData<PurchaseRow[]>(purchaseKeys.list(), (rows) =>
    rows ? (rows.some((r) => r.id === row.id) ? rows.map((r) => (r.id === row.id ? row : r)) : [...rows, row]) : rows
  );
  client.setQueryData(purchaseKeys.detail(row.id), row);
}

async function send(client: QueryClient, change: Change) {
  switch (change.op) {
    case 'create':
      putRow(client, await createPurchase(change.row, change.values));
      return;
    case 'update':
      putRow(client, await updatePurchase(change.purchaseId, change.values));
      return;
    case 'delete':
      await deletePurchase(change.purchaseId);
      client.setQueryData<PurchaseRow[]>(purchaseKeys.list(), (rows) => rows?.filter((r) => r.id !== change.purchaseId));
      return;
    case 'attach':
      await uploadReceipt(change.purchaseId, storedReceipt(change.file), { key: change.key });
      void client.invalidateQueries({ queryKey: receiptKeys.list(change.purchaseId) });
      void client.invalidateQueries({ queryKey: receiptKeys.owners() });
      return;
    case 'photo':
      putRow(client, await setPurchasePhoto(change.purchaseId, change.userId, change.file && storedReceipt(change.file)));
      return;
  }
}

/** Works through the queue until it is empty or something stops it. */
async function drain(client: QueryClient): Promise<{ changed: boolean; stopped: boolean }> {
  let changed = false;
  for (;;) {
    if (!onlineManager.isOnline()) return { changed, stopped: true };

    // Reads (and if needed refreshes) the session, so nothing is sent without one.
    const { data, error } = await supabase.auth.getSession();
    const userId = data.session?.user.id;
    if (error || !userId) {
      if (error) {
        logError('sync/session', error);
        if (isTransient(describeError(error).kind)) scheduleRetry(client);
      }
      return { changed, stopped: true };
    }

    const change = nextChange(useOutbox.getState().changes, userId);
    if (!change) return { changed, stopped: false };

    useOutbox.setState({ sending: change.key });
    try {
      await send(client, change);
      useOutbox.setState({ sending: null });
      discard(change.key);
      changed = true;
      retryDelay = 0;
      settle(change.key, { status: 'synced' });
    } catch (cause) {
      useOutbox.setState({ sending: null });
      logError(`sync/${change.op}`, cause);
      const failure = describeError(cause);
      if (isTransient(failure.kind) || failure.kind === 'auth') {
        // Not the change's fault: keep it and try again later.
        if (failure.kind !== 'auth') scheduleRetry(client);
        return { changed, stopped: true };
      }
      markFailed(change.key, failure);
      settle(change.key, { status: 'rejected', error: cause });
    }
  }
}

/** Starts a sync run, or folds into the one already running. */
export function syncNow(client: QueryClient): Promise<void> {
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    useOutbox.setState({ syncing: true });
    let changed = false;
    try {
      let stopped = false;
      do {
        again = false;
        const result = await drain(client);
        changed ||= result.changed;
        stopped = result.stopped;
      } while (again && !stopped);
    } finally {
      running = null;
      useOutbox.setState({ syncing: false });
      // Anyone still waiting is told their change is queued.
      for (const key of [...waiters.keys()]) settle(key, { status: 'queued' });
      if (changed) {
        void client.invalidateQueries({ queryKey: purchaseKeys.all });
        void client.invalidateQueries({ queryKey: receiptKeys.all });
      }
    }
  })();
  return running;
}

/**
 * Sends a just-queued change and waits briefly for the server's answer, so a
 * Save button can report a refusal. Offline, or when the server is slow, it
 * resolves as queued and the change syncs on its own later.
 */
export function sendAndWait(client: QueryClient, key: string | null, wait = WAIT_MS): Promise<Outcome> {
  if (!key) return Promise.resolve({ status: 'synced' });
  if (!onlineManager.isOnline()) return Promise.resolve({ status: 'queued' });
  settle(key, { status: 'queued' });
  const outcome = new Promise<Outcome>((resolve) => {
    waiters.set(key, resolve);
    setTimeout(() => {
      if (waiters.get(key) === resolve) settle(key, { status: 'queued' });
    }, wait);
  });
  void syncNow(client);
  return outcome;
}

/** Whether the device has a connection, as the query client sees it. */
export function useOnline(): boolean {
  return useSyncExternalStore(
    (listener) => onlineManager.subscribe(listener),
    () => onlineManager.isOnline()
  );
}

/** Keeps the outbox syncing while someone is signed in. Mounted once, at the root. */
export function PurchaseSync() {
  const client = useQueryClient();
  const hydrated = useOutbox((state) => state.hydrated);
  const userId = useAuth().session?.user.id;

  useEffect(() => {
    if (!hydrated || !userId) return;
    void syncNow(client);
    const unsubscribe = onlineManager.subscribe((online) => {
      if (online) void syncNow(client);
    });
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void syncNow(client);
    });
    return () => {
      unsubscribe();
      subscription.remove();
    };
  }, [client, hydrated, userId]);

  return null;
}
