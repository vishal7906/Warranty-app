import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PhotoMenu } from '@/components/photo-menu';
import { ON_STAGE, STAGE, StageBar, StageButton, StageMessage, StageNotice } from '@/components/stage';
import { ZoomableImage } from '@/components/zoomable-image';
import { ConfirmTray, type MenuAnchor, haptics, measureAnchor } from '@/design';
import { usePendingPhoto, usePurchase, useSetPurchasePhoto } from '@/features/purchases/queries';
import type { PickedReceipt } from '@/features/receipts/pick';
import { useSignedUrl } from '@/features/receipts/queries';
import { errorMessage } from '@/lib/errors';

/**
 * A purchase's product photo, full screen like a receipt, with the two things
 * you can do to it: replace it, or delete it so the category icon shows again.
 */
export default function PhotoViewerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: purchase, isLoading } = usePurchase(id);
  // A photo picked here shows from the phone until it has synced.
  const pending = usePendingPhoto(id);
  const path = pending === undefined ? (purchase?.image_path ?? null) : null;
  const { data: signed, isLoading: isSigning, error: signError } = useSignedUrl(path);
  const uri = pending ?? signed;
  const setPhoto = useSetPurchasePhoto();

  const replaceRef = useRef<View>(null);
  const [menu, setMenu] = useState<MenuAnchor | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // A notice (a failed replace) clears itself after a few seconds.
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  function replace(file: PickedReceipt) {
    setNotice(null);
    setPhoto.mutate(
      { purchaseId: id, file },
      {
        onSuccess: () => haptics.success(),
        onError: (cause) => {
          haptics.error();
          setNotice(errorMessage(cause, "Couldn't save the photo."));
        },
      }
    );
  }

  function deletePhoto() {
    setDeleteError(null);
    // Offline the removal is queued and the category icon shows at once.
    setPhoto.mutate(
      { purchaseId: id, file: null },
      {
        onSuccess: () => {
          haptics.success();
          setConfirmingDelete(false);
          router.back();
        },
        onError: (cause) => {
          haptics.error();
          setDeleteError(errorMessage(cause, "Couldn't delete the photo."));
        },
      }
    );
  }

  let body: React.ReactNode;
  if (uri) {
    body = (
      <ZoomableImage uri={uri} cacheKey={path ?? undefined} accessibilityLabel={`Photo of ${purchase?.product_name ?? 'the product'}`} />
    );
  } else if (isLoading || isSigning) {
    body = <ActivityIndicator color={ON_STAGE} style={styles.fill} />;
  } else if (signError) {
    body = <StageMessage icon="alert" title="Couldn't load the photo" message={errorMessage(signError)} />;
  } else {
    body = <StageMessage icon="image" title="No photo" message="This purchase shows its category icon." />;
  }

  return (
    // A full-screen modal is its own native window on iOS, so the zoom
    // gestures need a gesture root of their own here.
    <GestureHandlerRootView style={styles.root}>
      <StatusBar style="light" />
      <View style={[styles.fill, { paddingTop: insets.top + 64 }]}>{body}</View>

      <StageBar title={purchase?.product_name ?? 'Photo'} subtitle="Product photo" onClose={() => router.back()}>
        <View ref={replaceRef} collapsable={false}>
          <StageButton
            icon="camera"
            label="Replace photo"
            busy={setPhoto.isPending && !confirmingDelete}
            disabled={!purchase}
            onPress={() => {
              setNotice(null);
              measureAnchor(replaceRef, setMenu);
            }}
          />
        </View>
        <StageButton
          icon="trash"
          label="Delete photo"
          disabled={!uri || setPhoto.isPending}
          onPress={() => {
            setDeleteError(null);
            setConfirmingDelete(true);
          }}
        />
      </StageBar>

      <StageNotice>{notice}</StageNotice>

      <PhotoMenu anchor={menu} onClose={() => setMenu(null)} onPicked={replace} onError={setNotice} />

      <ConfirmTray
        visible={confirmingDelete}
        onClose={() => setConfirmingDelete(false)}
        onConfirm={deletePhoto}
        icon="trash"
        destructive
        busy={setPhoto.isPending}
        error={deleteError}
        title="Delete this photo?"
        message="The purchase shows its category icon instead."
        confirmLabel="Delete photo"
      />
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: STAGE,
  },
  fill: {
    flex: 1,
  },
});
