import { useRef } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { PurchaseThumb } from '@/components/purchases/purchase-thumb';
import { Icon, type MenuAnchor, PressScale, measureAnchor, radius, usePalette } from '@/design';
import { usePendingPhoto } from '@/features/purchases/queries';
import type { PurchaseRow } from '@/lib/database.types';

const TILE = 56;
const PHOTO = 96;
const BADGE = 26;

/**
 * The top of the purchase detail: the product's photo when it has one, or
 * its category icon. Tapping a photo opens it (`onOpen`); tapping the icon
 * adds one (`onAdd`, with where it sits, for a menu to open from), which a
 * small camera badge says.
 */
export function ProductPhoto({
  purchase,
  busy,
  onOpen,
  onAdd,
}: {
  purchase: PurchaseRow;
  busy: boolean;
  onOpen: () => void;
  onAdd: (anchor: MenuAnchor) => void;
}) {
  const p = usePalette();
  const ref = useRef<View>(null);
  const pending = usePendingPhoto(purchase.id);
  const photo = Boolean(pending === undefined ? purchase.image_path : pending);
  const size = photo ? PHOTO : TILE;

  return (
    <View ref={ref} collapsable={false} style={styles.anchor}>
      <PressScale
        onPress={() => (photo ? onOpen() : measureAnchor(ref, onAdd))}
        scaleTo={0.95}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel={photo ? 'Product photo. Open it' : 'Add a photo of the product'}
        style={[styles.root, { width: size, height: size }]}>
        <PurchaseThumb purchase={purchase} size={size} onWell={false} />
        {busy ? (
          <View style={[styles.busy, { borderRadius: photo ? radius.card : radius.tile }]}>
            <ActivityIndicator color="#FFFFFF" />
          </View>
        ) : null}
        {photo ? null : (
          <View style={[styles.badge, { backgroundColor: p.ink, borderColor: p.bg }]}>
            <Icon name="camera" size={13} color={p.bg} strokeWidth={2} />
          </View>
        )}
      </PressScale>
    </View>
  );
}

const styles = StyleSheet.create({
  anchor: {
    alignSelf: 'flex-start',
  },
  root: {},
  busy: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    right: -6,
    bottom: -6,
    width: BADGE,
    height: BADGE,
    borderRadius: BADGE / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
