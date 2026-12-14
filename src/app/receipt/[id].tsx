import { File, Paths } from 'expo-file-system';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Pdf from 'react-native-pdf';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ZoomableImage } from '@/components/zoomable-image';
import { Button, ConfirmTray, GUTTER, Icon, type IconName, PressScale, Txt, duration, haptics, radius } from '@/design';
import { shareFile } from '@/features/export/share';
import { formatDate } from '@/features/purchases/format';
import { isPdf } from '@/features/receipts/pick';
import { useDeleteReceipt, useReceipt, useSignedUrl } from '@/features/receipts/queries';
import type { ReceiptRow } from '@/lib/database.types';
import { describeError, errorMessage, logError } from '@/lib/errors';

/** A photo viewer stays dark in both themes, so the receipt is what you see. */
const STAGE = '#0B0B0D';
const ON_STAGE = '#FFFFFF';
const ON_STAGE_2 = 'rgba(255, 255, 255, 0.64)';

export default function ReceiptViewerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: receipt, isLoading, error } = useReceipt(id);
  const { data: url, isLoading: isSigning, error: signError } = useSignedUrl(receipt?.file_path);
  // The purchase id only exists once the row has loaded; the hook needs a
  // stable key either way, so fall back to an empty string until then.
  const remove = useDeleteReceipt(receipt?.purchase_id ?? '');
  const [sharing, setSharing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // A notice (a failed share) clears itself after a few seconds.
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const pdf = receipt ? isPdf(receipt.file_type) : false;

  async function share() {
    if (!url || !receipt || sharing) return;
    setSharing(true);
    try {
      // The bucket is private, so the file is fetched to this device before
      // it can be handed to another app.
      const extension = pdf ? 'pdf' : (receipt.file_path.split('.').pop() ?? 'jpg');
      const file = await File.downloadFileAsync(url, new File(Paths.cache, `receipt-${receipt.id}.${extension}`), { idempotent: true });
      await shareFile(file.uri, pdf ? 'pdf' : 'image', 'Share receipt');
    } catch (cause) {
      haptics.error();
      logError('share receipt', cause);
      setNotice(errorMessage(cause, "Couldn't share the receipt."));
    } finally {
      setSharing(false);
    }
  }

  function deleteReceipt() {
    if (!receipt) return;
    setDeleteError(null);
    remove.mutate(receipt, {
      onSuccess: () => {
        haptics.success();
        setConfirmingDelete(false);
        router.back();
      },
      onError: (cause) => {
        haptics.error();
        setDeleteError(errorMessage(cause, "Couldn't delete the receipt."));
      },
    });
  }

  let body: React.ReactNode;
  if (isLoading || (receipt && isSigning)) {
    body = <ActivityIndicator color={ON_STAGE} style={styles.center} />;
  } else if (error || !receipt) {
    const missing = !error || describeError(error).kind === 'notFound';
    body = (
      <StageMessage
        icon={missing ? 'search' : 'alert'}
        title={missing ? 'Receipt not found' : "Couldn't load the receipt"}
        message={error ? errorMessage(error) : 'It may have been deleted.'}
      />
    );
  } else if (signError || !url) {
    body = (
      <StageMessage
        icon="alert"
        title="Couldn't load the file"
        message={signError ? errorMessage(signError) : 'Check your connection and try again.'}
      />
    );
  } else if (pdf) {
    body = <PdfReceipt receipt={receipt} url={url} bottom={insets.bottom} />;
  } else {
    body = <ZoomableImage uri={url} accessibilityLabel="Receipt photo" />;
  }

  return (
    // A full-screen modal is its own native window on iOS, so the zoom
    // gestures need a gesture root of their own here.
    <GestureHandlerRootView style={styles.root}>
      <StatusBar style="light" />
      <View style={[styles.stage, { paddingTop: insets.top + 64 }]}>{body}</View>

      {/* The bar sits over the receipt on a fade of the stage colour. */}
      <View
        pointerEvents="box-none"
        style={[
          styles.bar,
          {
            paddingTop: insets.top,
            experimental_backgroundImage: `linear-gradient(180deg, ${STAGE} 0%, ${STAGE} 70%, rgba(11, 11, 13, 0) 100%)`,
          },
        ]}>
        <View style={styles.barRow}>
          <StageButton icon="close" label="Close" onPress={() => router.back()} />
          <View style={styles.titleBlock} accessible accessibilityRole="header">
            <Txt variant="headline" numberOfLines={1} style={{ color: ON_STAGE }}>
              {pdf ? 'PDF receipt' : 'Receipt'}
            </Txt>
            {receipt ? (
              <Txt variant="caption" numberOfLines={1} style={{ color: ON_STAGE_2 }}>
                Added {formatDate(receipt.created_at.slice(0, 10))}
              </Txt>
            ) : null}
          </View>
          <View style={styles.actions}>
            <StageButton icon="share" label="Share receipt" busy={sharing} disabled={!url} onPress={() => void share()} />
            <StageButton
              icon="trash"
              label="Delete receipt"
              disabled={!receipt}
              onPress={() => {
                setDeleteError(null);
                setConfirmingDelete(true);
              }}
            />
          </View>
        </View>
      </View>

      {notice ? (
        <Animated.View
          entering={FadeIn.duration(duration.swap)}
          exiting={FadeOut.duration(duration.exit)}
          pointerEvents="none"
          style={[styles.notice, { bottom: insets.bottom + 24 }]}>
          <Txt variant="footnote" style={{ color: ON_STAGE }} accessibilityLiveRegion="polite">
            {notice}
          </Txt>
        </Animated.View>
      ) : null}

      <ConfirmTray
        visible={confirmingDelete}
        onClose={() => setConfirmingDelete(false)}
        onConfirm={deleteReceipt}
        icon="trash"
        destructive
        busy={remove.isPending}
        error={deleteError}
        title="Delete this receipt?"
        message="The file is removed from storage too."
        confirmLabel="Delete receipt"
      />
    </GestureHandlerRootView>
  );
}

/** A round button that reads on the dark stage in either theme. */
function StageButton({
  icon,
  label,
  onPress,
  disabled = false,
  busy = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
}) {
  return (
    <PressScale
      onPress={onPress}
      disabled={disabled || busy}
      dimmed={disabled}
      scaleTo={0.92}
      fill={['rgba(255, 255, 255, 0.12)', 'rgba(255, 255, 255, 0.22)']}
      hitSlop={2}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, busy }}
      style={styles.stageButton}>
      {busy ? <ActivityIndicator size="small" color={ON_STAGE} /> : <Icon name={icon} size={20} color={ON_STAGE} strokeWidth={1.7} />}
    </PressScale>
  );
}

function StageMessage({ icon, title, message, children }: { icon: IconName; title: string; message: string; children?: React.ReactNode }) {
  return (
    <View style={styles.message}>
      <View style={styles.messageBadge}>
        <Icon name={icon} size={26} color={ON_STAGE_2} strokeWidth={1.6} />
      </View>
      <Txt variant="title" style={[styles.textCenter, { color: ON_STAGE }]}>
        {title}
      </Txt>
      <Txt variant="callout" style={[styles.textCenter, { color: ON_STAGE_2 }]}>
        {message}
      </Txt>
      {children}
    </View>
  );
}

/** Every page in place, with pinch-to-zoom and a page counter. */
function PdfReceipt({ receipt, url, bottom }: { receipt: ReceiptRow; url: string; bottom: number }) {
  const [page, setPage] = useState<{ current: number; total: number } | null>(null);
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <StageMessage icon="document" title="Couldn't show this PDF" message="It may be damaged or password-protected.">
        <Button title="Open in browser" kind="secondary" size="small" onPress={() => void WebBrowser.openBrowserAsync(url)} />
      </StageMessage>
    );
  }

  return (
    <View style={styles.fill}>
      <Pdf
        // Cached by receipt, not URL: signed URLs change on every refresh.
        source={{ uri: url, cache: true, cacheFileName: `receipt-${receipt.id}.pdf` }}
        trustAllCerts={false}
        spacing={8}
        style={[styles.fill, { backgroundColor: STAGE }]}
        onLoadComplete={(total) => setPage({ current: 1, total })}
        onPageChanged={(current, total) => setPage({ current, total })}
        onError={() => setFailed(true)}
      />
      {page && page.total > 1 ? (
        <View pointerEvents="none" style={[styles.pageCount, { bottom: bottom + 24 }]}>
          <Txt variant="captionStrong" style={{ color: ON_STAGE, fontVariant: ['tabular-nums'] }}>
            {page.current} of {page.total}
          </Txt>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: STAGE,
  },
  stage: {
    flex: 1,
  },
  fill: {
    flex: 1,
  },
  center: {
    flex: 1,
  },
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: GUTTER - 4,
    paddingBottom: 12,
  },
  barRow: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  titleBlock: {
    flex: 1,
    alignItems: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  stageButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 32,
  },
  messageBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 6,
  },
  textCenter: {
    textAlign: 'center',
  },
  notice: {
    position: 'absolute',
    alignSelf: 'center',
    maxWidth: '86%',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  pageCount: {
    position: 'absolute',
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
});
