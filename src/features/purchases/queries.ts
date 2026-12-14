import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { getPurchase, listPurchases, purchaseFields } from '@/features/purchases/api';
import { purchaseKeys } from '@/features/purchases/keys';
import {
  applyPending,
  discard,
  enqueue,
  keepReceipt,
  isRow,
  pendingByPurchase,
  pendingPhotoUri,
  useOutbox,
  type AttachChange,
  type Change,
  type RowChange,
} from '@/features/purchases/outbox';
import type { PurchaseFormOutput } from '@/features/purchases/schema';
import { sendAndWait } from '@/features/purchases/sync';
import type { PickedReceipt } from '@/features/receipts/pick';
import type { PurchaseRow } from '@/lib/database.types';
import { FriendlyError } from '@/lib/errors';
import { uuid } from '@/lib/uuid';
import { useAuth } from '@/providers/auth-provider';

export { purchaseKeys };

/** How long adding a receipt waits for its upload before leaving it to sync. */
const UPLOAD_WAIT_MS = 30_000;

/** `synced`: the server has it. `queued`: saved on this device, syncing when it can. */
export type SaveStatus = 'synced' | 'queued';

function useUserId(): string | undefined {
  return useAuth().session?.user.id;
}

function requireUser(userId: string | undefined): string {
  if (!userId) throw new FriendlyError('Sign in again to save your changes.', 'auth');
  return userId;
}

/**
 * Waits for a queued change's first answer. A refusal of a change that was
 * new (not folded into an older one) is taken back, so the form that made it
 * shows the error and the lists don't keep a change that went nowhere.
 */
async function confirm(client: QueryClient, key: string | null, fresh: boolean, wait?: number): Promise<SaveStatus> {
  const outcome = await sendAndWait(client, key, wait);
  if (outcome.status === 'rejected') {
    if (fresh && key) discard(key);
    throw outcome.error;
  }
  return outcome.status;
}

/** The purchases list, with changes not yet synced already applied. */
export function usePurchases() {
  const userId = useUserId();
  const query = useQuery({ queryKey: purchaseKeys.list(), queryFn: listPurchases });
  const changes = useOutbox((state) => state.changes);
  const data = useMemo(() => {
    // Nothing cached yet (first launch offline): still show purchases made here.
    if (!query.data && !changes.some((change) => change.userId === userId && change.op === 'create')) return undefined;
    return applyPending(query.data ?? [], changes, userId);
  }, [query.data, changes, userId]);

  return {
    data,
    isLoading: query.isLoading,
    /** Waiting for a connection with nothing cached to show. */
    isPaused: query.isPaused && !data,
    error: query.error,
    refetch: query.refetch,
  };
}

/** Purchases with unsynced or refused changes, for marking rows. */
export function usePendingPurchases() {
  const userId = useUserId();
  const changes = useOutbox((state) => state.changes);
  return useMemo(() => pendingByPurchase(changes, userId), [changes, userId]);
}

/** One purchase's unsynced state, if it has any. */
export function usePendingPurchase(id: string) {
  return usePendingPurchases().get(id);
}

/** Receipts queued for a purchase, shown from the device's copy until they upload. */
export function usePendingReceipts(purchaseId: string): AttachChange[] {
  const userId = useUserId();
  const changes = useOutbox((state) => state.changes);
  return useMemo(
    () => changes.filter((change): change is AttachChange => change.op === 'attach' && change.purchaseId === purchaseId && change.userId === userId),
    [changes, purchaseId, userId]
  );
}

/** The user's unsynced changes, and which of them the server refused. */
export function useOutboxSummary() {
  const userId = useUserId();
  const changes = useOutbox((state) => state.changes);
  const syncing = useOutbox((state) => state.syncing);
  return useMemo(() => {
    const mine = changes.filter((change) => change.userId === userId);
    const failed = mine.filter((change) => change.failure);
    return { pending: mine.length - failed.length, failed, syncing };
  }, [changes, userId, syncing]);
}

export function usePurchase(id: string) {
  const client = useQueryClient();
  const userId = useUserId();
  const change = useOutbox((state) =>
    state.changes.findLast((c): c is RowChange => c.purchaseId === id && c.userId === userId && isRow(c))
  );
  const query = useQuery({
    queryKey: purchaseKeys.detail(id),
    queryFn: () => getPurchase(id),
    // Made on this device and not synced: the server doesn't have it yet.
    enabled: Boolean(id) && change?.op !== 'create',
    // Opens instantly, and offline, from the list it was tapped in.
    initialData: () => client.getQueryData<PurchaseRow[]>(purchaseKeys.list())?.find((purchase) => purchase.id === id),
    initialDataUpdatedAt: () => client.getQueryState(purchaseKeys.list())?.dataUpdatedAt,
  });
  // A queued delete still shows the purchase, so the screen doesn't blink on its way out.
  const data = change ? change.row : query.data;

  return {
    data,
    isLoading: !change && query.isLoading,
    isPaused: !data && query.isPaused,
    error: change ? null : query.error,
  };
}

export function useCreatePurchase() {
  const client = useQueryClient();
  const userId = useUserId();
  return useMutation({
    mutationFn: async (values: PurchaseFormOutput): Promise<{ id: string; status: SaveStatus }> => {
      const owner = requireUser(userId);
      const now = new Date().toISOString();
      const id = uuid();
      const row: PurchaseRow = { ...purchaseFields(values), image_path: null, id, user_id: owner, created_at: now, updated_at: now };
      const { key, fresh } = enqueue({ op: 'create', key: uuid(), userId: owner, purchaseId: id, queuedAt: now, values, row });
      return { id, status: await confirm(client, key, fresh) };
    },
  });
}

export function useUpdatePurchase() {
  const client = useQueryClient();
  const userId = useUserId();
  return useMutation({
    mutationFn: async ({ purchase, values }: { purchase: PurchaseRow; values: PurchaseFormOutput }): Promise<SaveStatus> => {
      const owner = requireUser(userId);
      const now = new Date().toISOString();
      const row: PurchaseRow = { ...purchase, ...purchaseFields(values), updated_at: now };
      const { key, fresh } = enqueue({ op: 'update', key: uuid(), userId: owner, purchaseId: purchase.id, queuedAt: now, values, row });
      return confirm(client, key, fresh);
    },
  });
}

export function useDeletePurchase() {
  const client = useQueryClient();
  const userId = useUserId();
  return useMutation({
    mutationFn: async (purchase: PurchaseRow): Promise<SaveStatus> => {
      const owner = requireUser(userId);
      const { key, fresh } = enqueue({ op: 'delete', key: uuid(), userId: owner, purchaseId: purchase.id, queuedAt: new Date().toISOString(), row: purchase });
      return confirm(client, key, fresh);
    },
  });
}

/**
 * Adds a receipt to a purchase. The file is copied into the app first, so
 * offline (or if the app closes mid-upload) it uploads later, after its
 * purchase is on the server.
 */
export function useAttachReceipt() {
  const client = useQueryClient();
  const userId = useUserId();
  return useMutation({
    mutationFn: async ({ purchaseId, file }: { purchaseId: string; file: PickedReceipt }): Promise<SaveStatus> => {
      const owner = requireUser(userId);
      const key = uuid();
      const change: Change = { op: 'attach', key, userId: owner, purchaseId, queuedAt: new Date().toISOString(), file: await keepReceipt(file, key) };
      const queued = enqueue(change);
      return confirm(client, queued.key, queued.fresh, UPLOAD_WAIT_MS);
    },
  });
}

/**
 * Sets or replaces a purchase's photo. Like a receipt, the file is kept on
 * the phone first and uploads after its purchase and earlier edits have
 * synced, so it works offline and on a purchase that was just made.
 */
export function useSetPurchasePhoto() {
  const client = useQueryClient();
  const userId = useUserId();
  return useMutation({
    /** `file: null` removes the photo. */
    mutationFn: async ({ purchaseId, file }: { purchaseId: string; file: PickedReceipt | null }): Promise<SaveStatus> => {
      const owner = requireUser(userId);
      const key = uuid();
      const stored = file ? await keepReceipt(file, key) : null;
      const change: Change = { op: 'photo', key, userId: owner, purchaseId, queuedAt: new Date().toISOString(), file: stored };
      const queued = enqueue(change);
      return confirm(client, queued.key, queued.fresh, UPLOAD_WAIT_MS);
    },
  });
}

/** A photo change for this purchase that hasn't synced yet, as `pendingPhotoUri` describes it. */
export function usePendingPhoto(purchaseId: string | undefined): string | null | undefined {
  return useOutbox((state) => (purchaseId ? pendingPhotoUri(state.changes, purchaseId) : undefined));
}
