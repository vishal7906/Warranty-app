import { Image } from 'expo-image';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { GUTTER, Icon, PressScale, SectionHeader, Txt, radius, rgba, usePalette } from '@/design';
import { storedReceipt, type AttachChange } from '@/features/purchases/outbox';
import { isPdf } from '@/features/receipts/pick';
import { useSignedUrl } from '@/features/receipts/queries';
import type { ReceiptRow } from '@/lib/database.types';

const TILE = 104;

/**
 * A single stored receipt. The bucket is private, so the image source is a
 * signed URL fetched per file rather than a stable public path.
 */
export function ReceiptThumbnail({
  receipt,
  onPress,
  onLongPress,
}: {
  receipt: ReceiptRow;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const p = usePalette();
  const pdf = isPdf(receipt.file_type);
  // PDFs have no thumbnail to render, so don't spend a request signing one.
  const { data: url, isLoading, error } = useSignedUrl(pdf ? null : receipt.file_path);

  return (
    <PressScale
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={350}
      scaleTo={0.96}
      accessibilityRole="imagebutton"
      accessibilityLabel={pdf ? 'PDF receipt' : 'Receipt photo'}
      accessibilityHint="Opens it. Long press to delete."
      style={[styles.tile, { backgroundColor: p.well }]}>
      {pdf ? (
        <View style={styles.pdf}>
          <Icon name="document" size={28} color={p.ink2} strokeWidth={1.5} />
          <Txt variant="captionStrong" tone="ink2">
            PDF
          </Txt>
        </View>
      ) : url ? (
        <Image source={{ uri: url }} style={styles.image} contentFit="cover" transition={150} />
      ) : isLoading ? (
        <ActivityIndicator color={p.ink3} />
      ) : (
        <Txt variant="caption" tone="ink3">
          {error ? 'Unavailable' : '—'}
        </Txt>
      )}
    </PressScale>
  );
}

/** A receipt kept on the phone until it can upload, drawn from the device's copy. */
function PendingThumbnail({ change }: { change: AttachChange }) {
  const p = usePalette();
  const pdf = isPdf(change.file.mimeType);
  const failed = Boolean(change.failure);
  return (
    <View
      accessible
      accessibilityLabel={failed ? 'Receipt that couldn’t upload' : 'Receipt waiting to upload'}
      style={[styles.tile, { backgroundColor: p.well }]}>
      {pdf ? (
        <Icon name="document" size={28} color={p.ink3} strokeWidth={1.5} />
      ) : (
        <Image source={{ uri: storedReceipt(change.file).uri }} style={[styles.image, styles.waiting]} contentFit="cover" />
      )}
      <View style={[styles.badge, { backgroundColor: failed ? p.dangerFill : p.card }]}>
        <Icon name={failed ? 'alert' : 'clock'} size={14} color={failed ? p.danger : p.ink2} strokeWidth={1.8} />
      </View>
    </View>
  );
}

/** The receipts row on a purchase: thumbnails, then a tile to add another. */
export function ReceiptGallery({
  receipts,
  pending = [],
  isLoading,
  isUploading,
  error,
  onOpen,
  onDelete,
  onAdd,
}: {
  receipts: ReceiptRow[];
  /** Receipts added while offline, not uploaded yet. */
  pending?: AttachChange[];
  isLoading: boolean;
  isUploading: boolean;
  /** Why the last upload failed. */
  error?: string | null;
  onOpen: (receipt: ReceiptRow) => void;
  onDelete: (receipt: ReceiptRow) => void;
  onAdd: () => void;
}) {
  const p = usePalette();
  const waiting = pending.filter((change) => !change.failure).length;
  const empty = !isLoading && receipts.length === 0 && pending.length === 0 && !isUploading;

  return (
    <View style={styles.root}>
      <SectionHeader title={receipts.length ? `Receipts  ${receipts.length}` : 'Receipts'} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rail} contentContainerStyle={styles.railContent}>
        {receipts.map((receipt) => (
          <ReceiptThumbnail key={receipt.id} receipt={receipt} onPress={() => onOpen(receipt)} onLongPress={() => onDelete(receipt)} />
        ))}
        {pending.map((change) => (
          <PendingThumbnail key={change.key} change={change} />
        ))}
        {isLoading || isUploading ? (
          <View style={[styles.tile, { backgroundColor: p.well }]}>
            <ActivityIndicator color={p.ink3} />
          </View>
        ) : null}
        <PressScale
          onPress={onAdd}
          disabled={isUploading}
          scaleTo={0.96}
          fill={[p.accentSoft, rgba(p.solid, p.dark ? 0.3 : 0.16)]}
          accessibilityRole="button"
          accessibilityLabel="Add a receipt"
          style={[styles.tile, styles.add, { borderColor: rgba(p.solid, p.dark ? 0.55 : 0.4) }]}>
          <Icon name="add" size={24} color={p.solid} strokeWidth={1.8} />
          <Txt variant="captionStrong" tone="solid">
            Add
          </Txt>
        </PressScale>
      </ScrollView>
      {error ? (
        <Txt variant="footnote" tone="danger" style={styles.note} accessibilityLiveRegion="polite">
          {error}
        </Txt>
      ) : (
        <Txt variant="footnote" tone="ink3" style={styles.note}>
          {empty
            ? 'No receipt yet. Add a photo or PDF so the proof of purchase stays with the warranty.'
            : waiting
              ? `${waiting === 1 ? 'A receipt is' : `${waiting} receipts are`} saved on this phone and will upload when it can.`
              : 'Tap to view. Press and hold to delete.'}
        </Txt>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 10,
  },
  rail: {
    marginHorizontal: -GUTTER,
  },
  railContent: {
    gap: 10,
    paddingHorizontal: GUTTER,
  },
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: radius.control,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  add: {
    gap: 4,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  pdf: {
    alignItems: 'center',
    gap: 4,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  waiting: {
    opacity: 0.55,
  },
  badge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  note: {
    paddingHorizontal: 4,
  },
});
