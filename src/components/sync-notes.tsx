import { useQueryClient } from '@tanstack/react-query';
import { StyleSheet, View } from 'react-native';

import { Button, Note } from '@/design';
import { discard, discardPurchase, retry, useOutbox, type Change } from '@/features/purchases/outbox';
import { useOutboxSummary, usePendingPurchase } from '@/features/purchases/queries';
import { syncNow, useOnline } from '@/features/purchases/sync';

const FAILED: Record<Change['op'], string> = {
  create: "This purchase couldn't be saved.",
  update: "Your changes couldn't be saved.",
  delete: "This purchase couldn't be deleted.",
  attach: "A receipt couldn't be uploaded.",
  photo: "The product photo couldn't be saved.",
};

const DISCARD: Record<Change['op'], string> = {
  create: 'Discard purchase',
  update: 'Undo changes',
  delete: 'Keep purchase',
  attach: 'Remove receipt',
  photo: 'Undo photo change',
};

/** Short labels for a purchase's row in a list. */
export const SYNC_LABEL = { pending: 'Not synced yet', failed: "Couldn't sync" } as const;

const changes = (count: number) => (count === 1 ? '1 change' : `${count} changes`);

/**
 * What signing out means for changes not in the account yet, or null when
 * there are none. They stay queued for this user on this phone.
 */
export function unsyncedAtSignOut(count: number): string | null {
  if (count === 0) return null;
  return count === 1
    ? '1 change hasn’t reached your account yet. It stays on this phone until you sign in here again, so your other devices won’t see it until then.'
    : `${count} changes haven’t reached your account yet. They stay on this phone until you sign in here again, so your other devices won’t see them until then.`;
}

/**
 * On a purchase: says that its changes are only on this phone, or why the
 * server refused one, with a way to try again or drop it.
 */
export function PurchaseSyncNote({ purchaseId, onDiscardedPurchase }: { purchaseId: string; onDiscardedPurchase: () => void }) {
  const client = useQueryClient();
  const pending = usePendingPurchase(purchaseId);
  const syncing = useOutbox((state) => state.syncing);
  const online = useOnline();

  if (!pending) return null;

  if (pending.state === 'failed') {
    return (
      <View style={styles.failed}>
        <Note tone="danger">{`${FAILED[pending.op]} ${pending.message ?? ''}`.trim()}</Note>
        <View style={styles.actions}>
          <Button
            title="Try again"
            kind="secondary"
            size="small"
            style={styles.action}
            onPress={() => {
              retry(pending.key);
              void syncNow(client);
            }}
          />
          <Button
            title={DISCARD[pending.op]}
            kind="ghost"
            size="small"
            style={styles.action}
            onPress={() => {
              if (pending.op === 'create') {
                discardPurchase(purchaseId);
                onDiscardedPurchase();
              } else {
                discard(pending.key);
              }
            }}
          />
        </View>
      </View>
    );
  }

  // Mid-sync it will be gone in a moment; saying so would only flash.
  if (online && syncing) return null;
  if (!online) {
    return (
      <Note tone="info">
        {pending.op === 'attach'
          ? 'The receipt is saved on this phone. It will upload when you’re back online.'
          : 'Saved on this phone. It will sync when you’re back online.'}
      </Note>
    );
  }
  return <Note tone="info">Saved on this phone. Waiting to sync.</Note>;
}

/** Above a list of purchases: how many changes are waiting, or that some were refused. */
export function OutboxNote() {
  const { pending, failed, syncing } = useOutboxSummary();
  const online = useOnline();

  if (failed.length === 1) {
    const [change] = failed;
    const text =
      change.op === 'attach'
        ? 'A receipt couldn’t be uploaded. Open its purchase to see why.'
        : change.op === 'photo'
          ? 'A product photo couldn’t be saved. Open its purchase to see why.'
          : `“${change.row.product_name}” couldn’t be ${change.op === 'delete' ? 'deleted' : 'saved'}. Open it to see why.`;
    return <Note tone="danger">{text}</Note>;
  }
  if (failed.length > 1) {
    return <Note tone="danger">{`${changes(failed.length)} couldn’t be saved. Open the purchases marked “${SYNC_LABEL.failed}” to see why.`}</Note>;
  }
  if (pending === 0 || (online && syncing)) return null;
  return (
    <Note tone="info">
      {online
        ? `${changes(pending)} waiting to sync.`
        : `You’re offline. ${changes(pending)} will sync when you’re back online.`}
    </Note>
  );
}

const styles = StyleSheet.create({
  failed: {
    gap: 10,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  action: {
    flex: 1,
  },
});
