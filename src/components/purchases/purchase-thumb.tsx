import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CategoryTile } from '@/components/warranty/category-tile';
import { radius, usePalette } from '@/design';
import { usePendingPhoto } from '@/features/purchases/queries';
import { useSignedUrl } from '@/features/receipts/queries';
import type { PurchaseRow } from '@/lib/database.types';

/**
 * A purchase's picture: its product photo, or its category icon when it has
 * none or the photo can't be loaded (offline, say). A photo picked but not yet
 * synced shows straight away from the phone.
 */
export function PurchaseThumb({
  purchase,
  size,
  onWell = true,
  picked,
}: {
  purchase: Pick<PurchaseRow, 'image_path' | 'category'> & { id?: string };
  size: number;
  /** What the thumbnail sits on, so its empty ground is the other one. */
  onWell?: boolean;
  /** A photo chosen in a form and not saved yet, shown in place of the purchase's own. */
  picked?: string;
}) {
  const p = usePalette();
  const pending = usePendingPhoto(purchase.id);
  const local = picked ?? pending ?? undefined;
  // A removal waiting to sync already shows the category icon.
  const path = local || pending === null ? null : purchase.image_path;
  const { data: signed, isError } = useSignedUrl(path);
  const key = local ?? path;
  // The source that failed to draw, so a new one gets its own try.
  const [failed, setFailed] = useState<string | null>(null);

  if (!key || isError || failed === key) return <CategoryTile category={purchase.category} size={size} onWell={onWell} />;

  const source = local ? { uri: local } : signed && path ? { uri: signed, cacheKey: path } : null;
  return (
    <View
      style={[
        styles.photo,
        { width: size, height: size, borderRadius: size >= 80 ? radius.card : size >= 40 ? radius.tile : radius.chip, backgroundColor: onWell ? p.tile : p.well },
      ]}>
      {source ? (
        <Image source={source} recyclingKey={key} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} onError={() => setFailed(key)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  photo: {
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
});
