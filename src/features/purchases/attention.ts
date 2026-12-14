import { useCallback, useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { useOpenClaimOwners } from '@/features/claims/queries';
import { useOutbox } from '@/features/purchases/outbox';
import { useReceiptOwners } from '@/features/receipts/queries';

/**
 * What about a purchase needs attention, as short notes for its row: a claim
 * still being worked on, and no receipt to prove the purchase. Nothing is
 * said until the server's answer is known, so a row is never wrongly flagged
 * while it loads; a receipt waiting to upload already counts.
 */
export function usePurchaseNotes(): (purchaseId: string) => string[] {
  const { data: receipts } = useReceiptOwners();
  const { data: claims } = useOpenClaimOwners();
  const uploading = useOutbox(useShallow((state) => state.changes.filter((c) => c.op === 'attach').map((c) => c.purchaseId)));

  const withReceipt = useMemo(() => (receipts ? new Set([...receipts, ...uploading]) : null), [receipts, uploading]);
  const withClaim = useMemo(() => (claims ? new Set(claims) : null), [claims]);

  return useCallback(
    (purchaseId: string) => {
      const notes: string[] = [];
      if (withClaim?.has(purchaseId)) notes.push('Claim open');
      if (withReceipt && !withReceipt.has(purchaseId)) notes.push('No receipt');
      return notes;
    },
    [withClaim, withReceipt]
  );
}
