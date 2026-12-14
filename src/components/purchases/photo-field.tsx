import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PhotoMenu } from '@/components/photo-menu';
import { PurchaseThumb } from '@/components/purchases/purchase-thumb';
import { Icon, type MenuAnchor, PressScale, Txt, measureAnchor, radius, usePalette } from '@/design';
import { usePendingPhoto } from '@/features/purchases/queries';
import type { PickedReceipt } from '@/features/receipts/pick';
import type { PurchaseRow } from '@/lib/database.types';

const THUMB = 48;

/**
 * The product photo in the add and edit forms. Tapping it opens the same menu
 * as the photo on the purchase: take one or choose one. A photo
 * can be replaced but not taken away, so there's no Remove.
 */
export function PhotoField({
  purchase,
  picked,
  onPicked,
}: {
  /** The purchase being edited, or what the new one has so far (its category, for the icon). */
  purchase: Pick<PurchaseRow, 'image_path' | 'category'> & { id?: string };
  picked: PickedReceipt | null;
  onPicked: (file: PickedReceipt) => void;
}) {
  const p = usePalette();
  const ref = useRef<View>(null);
  const [menu, setMenu] = useState<MenuAnchor | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pending = usePendingPhoto(purchase.id);
  const has = Boolean(picked || (pending === undefined ? purchase.image_path : pending));

  return (
    <View style={styles.root}>
      <Txt variant="label" tone="ink2">
        Photo
      </Txt>
      <View ref={ref} collapsable={false}>
        <PressScale
          onPress={() => {
            setError(null);
            measureAnchor(ref, setMenu);
          }}
          scaleTo={1}
          fill={[p.well, p.fillPress]}
          accessibilityRole="button"
          accessibilityLabel={has ? 'Product photo. Replace it' : 'Add a photo of the product'}
          style={styles.well}>
          <PurchaseThumb purchase={purchase} size={THUMB} picked={picked?.uri} />
          <View style={styles.text}>
            <Txt variant="body">{has ? 'Replace photo' : 'Add a photo'}</Txt>
            <Txt variant="footnote" tone="ink2">
              Shown instead of the category icon
            </Txt>
          </View>
          <Icon name="camera" size={20} color={p.ink2} strokeWidth={1.7} />
        </PressScale>
      </View>
      {error ? (
        <Txt variant="footnote" tone="danger">
          {error}
        </Txt>
      ) : null}
      <PhotoMenu anchor={menu} onClose={() => setMenu(null)} onPicked={onPicked} onError={setError} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 8,
  },
  well: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.control,
    borderCurve: 'continuous',
  },
  text: {
    flex: 1,
    gap: 1,
  },
});
