import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { PurchaseFormOutput } from '@/features/purchases/schema';
import { extensionFor, type PickedReceipt } from '@/features/receipts/pick';
import type { PurchaseRow } from '@/lib/database.types';
import type { ErrorKind } from '@/lib/errors';

/**
 * Changes to purchases that the server hasn't confirmed yet, oldest first.
 * The lists show them straight away (see `applyPending`) and the sync engine
 * sends them in order. Kept on disk so a change survives the app closing.
 *
 * Ids: a purchase made offline gets its permanent UUID on the device and the
 * server stores that same id, so there is nothing to remap after a sync and
 * a link to it never breaks.
 *
 * Collapsing, per purchase, into its latest unsent change:
 *   create + edit   → create with the new details
 *   create + delete → nothing at all (the server never hears of it)
 *   edit   + edit   → one edit
 *   edit   + delete → delete
 * A change that is being sent is never rewritten; the next one queues after it.
 *
 * A change the server refuses (not a network problem) stays, marked failed,
 * so nothing typed offline is lost. Editing it again clears the mark and
 * retries; it can also be discarded. Later changes to the same purchase
 * wait behind it.
 */

type Base = {
  /** This change's own id. Also names a queued receipt's file on the server. */
  key: string;
  userId: string;
  purchaseId: string;
  queuedAt: string;
  /** Set once the server refused the change: why, in a sentence. */
  failure?: { kind: ErrorKind; message: string } | null;
};

export type RowChange =
  | (Base & { op: 'create'; values: PurchaseFormOutput; row: PurchaseRow })
  | (Base & { op: 'update'; values: PurchaseFormOutput; row: PurchaseRow })
  /** `row` is kept so a refused delete can show the purchase again. */
  | (Base & { op: 'delete'; row: PurchaseRow });

/**
 * A receipt to upload once its purchase is on the server. `stored` names the
 * app's own copy in the documents folder: the picker's file can be cleared
 * from the cache, and iOS moves the app's folder between updates, so only the
 * name is kept, not a full path.
 */
export type AttachChange = Base & { op: 'attach'; file: StoredFile };

/**
 * A product photo to set once its purchase is on the server, stored like a
 * queued receipt; `null` takes the photo away.
 */
export type PhotoChange = Base & { op: 'photo'; file: StoredFile | null };

type StoredFile = Omit<PickedReceipt, 'uri'> & { stored: string };

export type Change = RowChange | AttachChange | PhotoChange;

type OutboxState = {
  changes: Change[];
  /** The change being sent right now. Not persisted: after a restart nothing is in flight. */
  sending: string | null;
  /** True while the engine is working through the queue. */
  syncing: boolean;
  hydrated: boolean;
};

export const useOutbox = create<OutboxState>()(
  persist(
    (): OutboxState => ({ changes: [], sending: null, syncing: false, hydrated: false }),
    {
      name: 'warranty-app/outbox',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ changes }) => ({ changes }),
      onRehydrateStorage: () => () => useOutbox.setState({ hydrated: true }),
    }
  )
);

export const isRow = (change: Change): change is RowChange => change.op !== 'attach' && change.op !== 'photo';

const PENDING_RECEIPTS = 'pending-receipts';

/** The app's copy of a queued receipt or photo, as a file the uploader can read. */
export function storedReceipt({ stored, ...file }: StoredFile): PickedReceipt {
  return { ...file, uri: new File(Paths.document, PENDING_RECEIPTS, stored).uri };
}

/** Copies a picked receipt or photo somewhere the system won't clear, to upload later. */
export async function keepReceipt(file: PickedReceipt, key: string): Promise<StoredFile> {
  const folder = new Directory(Paths.document, PENDING_RECEIPTS);
  folder.create({ intermediates: true, idempotent: true });
  const stored = `${key}.${extensionFor(file)}`;
  await new File(file.uri).copy(new File(folder, stored), { overwrite: true });
  return { name: file.name, mimeType: file.mimeType, size: file.size, stored };
}

/** Removes the app's own copy of a queued receipt or photo. */
function dropFile(change: Change) {
  if (isRow(change) || !change.file) return;
  try {
    const file = new File(Paths.document, PENDING_RECEIPTS, change.file.stored);
    if (file.exists) file.delete();
  } catch {
    // Already gone; nothing to clean up.
  }
}

/** Merges `next` into `last`, both for the same purchase. `null` means the two cancel out. */
function merge(last: RowChange, next: RowChange): RowChange | null | undefined {
  if (last.op === 'create' && next.op === 'update') {
    // Keep the creation time, so "recently added" doesn't reshuffle.
    return { ...last, values: next.values, row: { ...next.row, created_at: last.row.created_at }, failure: null };
  }
  if (last.op === 'create' && next.op === 'delete') return null;
  if (last.op === 'update' && next.op === 'update') return { ...last, values: next.values, row: next.row, failure: null };
  if (last.op === 'update' && next.op === 'delete') return { ...next, key: last.key, failure: null };
  if (last.op === 'delete' && next.op === 'delete') return { ...last, failure: null };
  return undefined;
}

/**
 * Adds a change to the queue, collapsing it into the purchase's latest unsent
 * one. Returns the key of the change that now carries it (null when it
 * cancelled out) and whether that is a new entry rather than a merge.
 */
export function enqueue(next: Change): { key: string | null; fresh: boolean } {
  const { changes, sending } = useOutbox.getState();
  let result: { key: string | null; fresh: boolean } = { key: next.key, fresh: true };
  let list = changes;

  if (isRow(next)) {
    const at = list.findLastIndex((change) => change.purchaseId === next.purchaseId && isRow(change));
    const last = at >= 0 ? (list[at] as RowChange) : undefined;
    const merged = last && last.key !== sending ? merge(last, next) : undefined;
    if (merged === null) {
      list = list.filter((_, i) => i !== at);
      result = { key: null, fresh: false };
    } else if (merged) {
      list = list.map((change, i) => (i === at ? merged : change));
      result = { key: merged.key, fresh: false };
    } else {
      list = [...list, next];
    }

    // Receipts and photos waiting for a purchase that is being deleted will never be needed.
    if (next.op === 'delete') {
      const orphaned = list.filter((change) => !isRow(change) && change.purchaseId === next.purchaseId && change.key !== sending);
      orphaned.forEach(dropFile);
      list = list.filter((change) => !orphaned.includes(change));
    }
  } else {
    if (next.op === 'photo') {
      // A newer photo replaces one that hasn't been sent: only the last is wanted.
      const replaced = list.filter((change) => change.op === 'photo' && change.purchaseId === next.purchaseId && change.key !== sending);
      replaced.forEach(dropFile);
      list = list.filter((change) => !replaced.includes(change));
    }
    list = [...list, next];
  }

  useOutbox.setState({ changes: list });
  return result;
}

/** The change the engine should send next for this user: the oldest not blocked by a refused one. */
export function nextChange(changes: Change[], userId: string): Change | undefined {
  const blocked = new Set<string>();
  for (const change of changes) {
    if (change.userId !== userId) continue;
    if (change.failure) {
      blocked.add(change.purchaseId);
      continue;
    }
    if (!blocked.has(change.purchaseId)) return change;
  }
  return undefined;
}

/** Drops a change, with its receipt file if it had one. */
export function discard(key: string) {
  const { changes } = useOutbox.getState();
  const change = changes.find((c) => c.key === key);
  if (!change) return;
  dropFile(change);
  useOutbox.setState({ changes: changes.filter((c) => c.key !== key) });
}

/** Drops every change for a purchase: it was deleted, or its creation was abandoned. */
export function discardPurchase(purchaseId: string) {
  const { changes, sending } = useOutbox.getState();
  const gone = changes.filter((c) => c.purchaseId === purchaseId && c.key !== sending);
  gone.forEach(dropFile);
  useOutbox.setState({ changes: changes.filter((c) => !gone.includes(c)) });
}

/**
 * Marks a refused change, and folds later unsent changes to the same
 * purchase into it, so the purchase carries one failure to fix rather than a
 * chain of them.
 */
export function markFailed(key: string, failure: { kind: ErrorKind; message: string }) {
  const { changes, sending } = useOutbox.getState();
  const at = changes.findIndex((c) => c.key === key);
  if (at < 0) return;
  let failed: Change = { ...changes[at], failure };
  const rest: Change[] = [];
  for (const change of changes.slice(at + 1)) {
    if (isRow(failed) && isRow(change) && change.purchaseId === failed.purchaseId && change.key !== sending) {
      const merged = merge(failed, change);
      if (merged === null) {
        // Created, refused, then deleted: nothing left to send or show.
        discardPurchase(failed.purchaseId);
        return;
      }
      if (merged) {
        failed = { ...merged, failure };
        continue;
      }
    }
    rest.push(change);
  }
  useOutbox.setState({ changes: [...changes.slice(0, at), failed, ...rest] });
}

/** Clears a failure so the engine sends the change again. */
export function retry(key: string) {
  useOutbox.setState(({ changes }) => ({ changes: changes.map((c) => (c.key === key ? { ...c, failure: null } : c)) }));
}

/** The purchases as the user should see them: the server's, with their unsent changes on top. */
export function applyPending(rows: PurchaseRow[], changes: Change[], userId: string | undefined): PurchaseRow[] {
  const mine = changes.filter((change) => change.userId === userId && isRow(change)) as RowChange[];
  if (mine.length === 0) return rows;
  const byId = new Map(rows.map((row) => [row.id, row]));
  for (const change of mine) {
    if (change.op === 'delete') {
      // A refused delete shows the purchase again, marked.
      if (change.failure) byId.set(change.purchaseId, change.row);
      else byId.delete(change.purchaseId);
    } else {
      byId.set(change.purchaseId, change.row);
    }
  }
  return [...byId.values()];
}

export type PendingState = { state: 'pending' | 'failed'; op: Change['op']; key: string; message?: string };

/**
 * Each purchase with unsent changes: refused if any of them was, and named
 * after its row change (create, edit, delete) when it has one.
 */
export function pendingByPurchase(changes: Change[], userId: string | undefined): Map<string, PendingState> {
  const result = new Map<string, PendingState>();
  for (const change of changes) {
    if (change.userId !== userId) continue;
    const current = result.get(change.purchaseId);
    if (current?.state === 'failed') continue;
    if (change.failure) {
      result.set(change.purchaseId, { state: 'failed', op: change.op, key: change.key, message: change.failure.message });
    } else if (!current || current.op === 'attach' || current.op === 'photo') {
      result.set(change.purchaseId, { state: 'pending', op: change.op, key: change.key });
    }
  }
  return result;
}

/**
 * The newest unsent photo change for a purchase: the new photo as a local file
 * to show until it syncs, `null` when the photo is being taken away, or
 * `undefined` when nothing is waiting.
 */
export function pendingPhotoUri(changes: Change[], purchaseId: string): string | null | undefined {
  const change = changes.findLast((c): c is PhotoChange => c.op === 'photo' && c.purchaseId === purchaseId);
  if (!change) return undefined;
  return change.file ? storedReceipt(change.file).uri : null;
}
