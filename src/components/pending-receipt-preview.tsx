import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, Txt, radius, usePalette } from '@/design';
import { isPdf, type PickedReceipt } from '@/features/receipts/pick';

function formatBytes(bytes: number | null): string | null {
  if (bytes === null) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * The receipt chosen on a previous step, shown at the top of the purchase
 * form. It is still a local file here: nothing is uploaded until the purchase
 * row exists to attach it to.
 */
export function PendingReceiptPreview({ receipt, onRemove }: { receipt: PickedReceipt; onRemove: () => void }) {
  const p = usePalette();
  const pdf = isPdf(receipt.mimeType);
  const size = formatBytes(receipt.size);

  return (
    <View style={[styles.card, { backgroundColor: p.well }]}>
      <View style={[styles.thumb, { backgroundColor: p.tile }]}>
        {pdf ? (
          <Icon name="document" size={24} color={p.ink2} strokeWidth={1.6} />
        ) : (
          <Image source={{ uri: receipt.uri }} style={styles.image} contentFit="cover" />
        )}
      </View>

      <View style={styles.text}>
        <Txt variant="bodyStrong">Receipt attached</Txt>
        <Txt variant="footnote" tone="ink2" numberOfLines={1}>
          {size ? `${receipt.name} · ${size}` : receipt.name}
        </Txt>
      </View>

      <Pressable
        onPress={onRemove}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel="Remove the attached receipt"
        style={({ pressed }) => pressed && styles.pressed}>
        <Txt variant="calloutStrong" tone="danger">
          Remove
        </Txt>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    paddingRight: 16,
    borderRadius: radius.card,
    borderCurve: 'continuous',
  },
  thumb: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: radius.control,
    borderCurve: 'continuous',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  text: {
    flex: 1,
    gap: 2,
  },
  pressed: {
    opacity: 0.55,
  },
});
