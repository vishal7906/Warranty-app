import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ClaimsSection } from '@/components/claims-section';
import { PhotoMenu } from '@/components/photo-menu';
import { ProductPhoto } from '@/components/purchases/product-photo';
import { WarrantyCard } from '@/components/purchases/warranty-card';
import { ReceiptGallery } from '@/components/receipt-gallery';
import { ReceiptSourceTray } from '@/components/receipt-source-tray';
import { PurchaseSyncNote } from '@/components/sync-notes';
import {
  ConfirmTray,
  EmptyState,
  type MenuAnchor,
  Note,
  Page,
  ROW_ICON_INSET,
  Row,
  RoundButton,
  Section,
  Skeleton,
  SkeletonGroup,
  Txt,
  haptics,
  radius,
  usePalette,
} from '@/design';
import { useClaims } from '@/features/claims/queries';
import { formatDate, formatMoney } from '@/features/purchases/format';
import { useAttachReceipt, useDeletePurchase, usePendingReceipts, usePurchase, useSetPurchasePhoto } from '@/features/purchases/queries';
import type { PickedReceipt } from '@/features/receipts/pick';
import { useDeleteReceipt, useReceipts } from '@/features/receipts/queries';
import type { ReceiptRow } from '@/lib/database.types';
import { describeError, errorMessage } from '@/lib/errors';

export default function PurchaseDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: purchase, isLoading, isPaused, error } = usePurchase(id);
  const remove = useDeletePurchase();
  const { data: receipts, isLoading: receiptsLoading } = useReceipts(id);
  const pendingReceipts = usePendingReceipts(id);
  const { data: claims } = useClaims(id);
  const upload = useAttachReceipt();
  const removeReceipt = useDeleteReceipt(id);
  const setPhoto = useSetPurchasePhoto();

  const [sourceOpen, setSourceOpen] = useState(false);
  const [photoMenu, setPhotoMenu] = useState<MenuAnchor | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [receiptToDelete, setReceiptToDelete] = useState<ReceiptRow | null>(null);
  const [receiptDeleteError, setReceiptDeleteError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const back = () => router.back();

  if (isLoading) {
    return (
      <Page onBack={back}>
        <DetailSkeleton />
      </Page>
    );
  }

  if (error || !purchase) {
    const missing = !error || describeError(error).kind === 'notFound';
    return (
      <Page onBack={back}>
        <EmptyState
          icon={isPaused ? 'globe' : missing ? 'search' : 'alert'}
          title={isPaused ? "You're offline" : missing ? 'Purchase not found' : "Couldn't load the purchase"}
          message={
            isPaused
              ? "This purchase isn't saved on this phone yet. It will load when you're back online."
              : error
                ? errorMessage(error)
                : 'It may have been deleted.'
          }
          action={{ label: 'Go back', kind: 'secondary', onPress: back }}
        />
      </Page>
    );
  }

  const meta = [purchase.brand, purchase.category].filter(Boolean).join(' · ');
  const receiptCount = receipts?.length ?? 0;
  const claimCount = claims?.length ?? 0;
  const deleteMessage = [
    "This can't be undone.",
    receiptCount ? `Its ${receiptCount === 1 ? 'receipt is' : `${receiptCount} receipts are`} deleted too.` : null,
    claimCount ? 'So is its claims history.' : null,
  ]
    .filter(Boolean)
    .join(' ');

  function deletePurchase() {
    if (!purchase) return;
    setDeleteError(null);
    // Offline the delete is queued and the purchase leaves the lists at once.
    remove.mutate(purchase, {
      onSuccess: () => {
        haptics.success();
        setConfirmingDelete(false);
        router.back();
      },
      onError: (cause) => {
        haptics.error();
        setDeleteError(errorMessage(cause, "Couldn't delete the purchase."));
      },
    });
  }

  function savePhoto(file: PickedReceipt) {
    if (!purchase) return;
    setPhotoError(null);
    setPhoto.mutate(
      { purchaseId: purchase.id, file },
      {
        onSuccess: () => haptics.success(),
        onError: (cause) => {
          haptics.error();
          setPhotoError(errorMessage(cause, "Couldn't save the photo."));
        },
      }
    );
  }

  function deleteReceipt() {
    if (!receiptToDelete) return;
    setReceiptDeleteError(null);
    removeReceipt.mutate(receiptToDelete, {
      onSuccess: () => {
        haptics.success();
        setReceiptToDelete(null);
      },
      onError: (cause) => {
        haptics.error();
        setReceiptDeleteError(errorMessage(cause, "Couldn't delete the receipt."));
      },
    });
  }

  return (
    <>
      <Page
        title={purchase.product_name}
        showLargeTitle={false}
        onBack={back}
        actions={
          <RoundButton
            icon="edit"
            label="Edit purchase"
            floating
            onPress={() => router.push({ pathname: '/edit-purchase/[id]', params: { id: purchase.id } })}
          />
        }>
        <View style={styles.hero}>
          <ProductPhoto
            purchase={purchase}
            busy={setPhoto.isPending}
            onOpen={() => router.push({ pathname: '/photo/[id]', params: { id: purchase.id } })}
            onAdd={(anchor) => {
              setPhotoError(null);
              setPhotoMenu(anchor);
            }}
          />
          <View style={styles.heroText}>
            <Txt variant="largeTitle" selectable accessibilityRole="header">
              {purchase.product_name}
            </Txt>
            {meta ? (
              <Txt variant="body" tone="ink2">
                {meta}
              </Txt>
            ) : null}
          </View>
        </View>

        {photoError ? <Note tone="danger">{photoError}</Note> : null}
        <PurchaseSyncNote purchaseId={purchase.id} onDiscardedPurchase={back} />

        <WarrantyCard purchase={purchase} />

        <Section title="Purchase" inset={ROW_ICON_INSET}>
          <Row title="Price" icon="wallet" value={formatMoney(purchase.price, purchase.currency)} />
          <Row title="Purchased" icon="calendar" value={formatDate(purchase.purchase_date)} />
          <Row title="Seller" icon="store" value={purchase.seller ?? '—'} />
          {purchase.return_by ? <Row title="Return by" icon="returnBox" value={formatDate(purchase.return_by)} /> : null}
        </Section>

        {purchase.invoice_number || purchase.serial_number ? (
          <Section title="Reference" inset={ROW_ICON_INSET} footer="Press and hold a number to copy it.">
            <Row title="Invoice" icon="receipt" value={purchase.invoice_number ?? '—'} valueSelectable />
            <Row title="Serial" icon="barcode" value={purchase.serial_number ?? '—'} valueSelectable />
          </Section>
        ) : null}

        {purchase.notes ? (
          <Section title="Notes">
            <NotesBlock text={purchase.notes} />
          </Section>
        ) : null}

        <ReceiptGallery
          receipts={receipts ?? []}
          pending={pendingReceipts}
          isLoading={receiptsLoading}
          isUploading={upload.isPending}
          error={receiptError}
          onOpen={(receipt) => router.push({ pathname: '/receipt/[id]', params: { id: receipt.id } })}
          onDelete={(receipt) => {
            haptics.tap();
            setReceiptDeleteError(null);
            setReceiptToDelete(receipt);
          }}
          onAdd={() => {
            setReceiptError(null);
            setSourceOpen(true);
          }}
        />

        <ClaimsSection purchase={purchase} />

        <Section>
          <Row
            title="Delete purchase"
            destructive
            chevron={false}
            onPress={() => {
              setDeleteError(null);
              setConfirmingDelete(true);
            }}
          />
        </Section>
      </Page>

      <ReceiptSourceTray
        visible={sourceOpen}
        onClose={() => setSourceOpen(false)}
        onError={setReceiptError}
        onPicked={(file) =>
          upload.mutate(
            { purchaseId: id, file },
            {
              onSuccess: () => haptics.success(),
              onError: (cause) => {
                haptics.error();
                setReceiptError(errorMessage(cause, "Couldn't add the receipt."));
              },
            }
          )
        }
      />
      <PhotoMenu anchor={photoMenu} onClose={() => setPhotoMenu(null)} onPicked={savePhoto} onError={setPhotoError} />
      <ConfirmTray
        visible={receiptToDelete !== null}
        onClose={() => setReceiptToDelete(null)}
        onConfirm={deleteReceipt}
        icon="trash"
        destructive
        busy={removeReceipt.isPending}
        error={receiptDeleteError}
        title="Delete this receipt?"
        message="The file is removed from storage too."
        confirmLabel="Delete receipt"
      />
      <ConfirmTray
        visible={confirmingDelete}
        onClose={() => setConfirmingDelete(false)}
        onConfirm={deletePurchase}
        icon="trash"
        destructive
        busy={remove.isPending}
        error={deleteError}
        title={`Delete ${purchase.product_name}?`}
        message={deleteMessage}
        confirmLabel="Delete purchase"
      />
    </>
  );
}

function NotesBlock({ text }: { text: string }) {
  return (
    <View style={styles.notes}>
      <Txt variant="body" selectable>
        {text}
      </Txt>
    </View>
  );
}

/** The detail's shape while it loads. */
function DetailSkeleton() {
  const p = usePalette();
  return (
    <SkeletonGroup style={styles.skeleton}>
      <View style={styles.hero}>
        <Skeleton width={56} height={56} radius={radius.tile} color={p.well} />
        <View style={styles.heroText}>
          <Skeleton width="70%" height={26} radius={8} />
          <Skeleton width="40%" height={14} />
        </View>
      </View>
      <View style={[styles.skeletonCard, { backgroundColor: p.well }]}>
        <Skeleton width={80} height={20} radius={10} />
        <Skeleton width={120} height={36} radius={8} />
        <Skeleton height={4} radius={2} />
      </View>
      <View style={[styles.skeletonCard, { backgroundColor: p.well }]}>
        <Skeleton width="80%" height={13} />
        <Skeleton width="60%" height={13} />
        <Skeleton width="70%" height={13} />
      </View>
    </SkeletonGroup>
  );
}

const styles = StyleSheet.create({
  hero: {
    gap: 14,
  },
  heroText: {
    gap: 4,
  },
  notes: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  skeleton: {
    gap: 28,
  },
  skeletonCard: {
    borderRadius: radius.surface,
    borderCurve: 'continuous',
    padding: 20,
    gap: 14,
  },
});
