import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon, type IconName, Row, Section, Tray, TrayHeader, Txt, haptics, radius, rowInset, usePalette } from '@/design';
import { pickDocument, pickFromCamera, pickFromLibrary, type PickedReceipt } from '@/features/receipts/pick';
import { errorMessage, logError } from '@/lib/errors';

type Source = 'camera' | 'library' | 'files';

const TILE = 40;

const SOURCES: { key: Source; icon: IconName; title: string; subtitle: string }[] = [
  { key: 'camera', icon: 'camera', title: 'Take a photo', subtitle: 'Snap the receipt now' },
  { key: 'library', icon: 'image', title: 'Photo library', subtitle: 'A photo or screenshot of it' },
  { key: 'files', icon: 'document', title: 'Files', subtitle: 'A PDF or image on this device' },
];

const PICKERS: Record<Source, () => Promise<PickedReceipt | null>> = {
  camera: pickFromCamera,
  library: pickFromLibrary,
  files: pickDocument,
};

/**
 * Where a receipt comes from. The system picker opens once the tray has fully
 * closed: iOS can't present one while another window is still going away.
 */
export function ReceiptSourceTray({
  visible,
  onClose,
  onPicked,
  onError,
}: {
  visible: boolean;
  onClose: () => void;
  /** With the chosen file. Not called when the user cancels the picker. */
  onPicked: (file: PickedReceipt) => void;
  /** Why the picker couldn't open. */
  onError: (message: string) => void;
}) {
  const p = usePalette();
  const [pending, setPending] = useState<Source | null>(null);

  async function run(source: Source) {
    try {
      const file = await PICKERS[source]();
      if (file) onPicked(file);
    } catch (cause) {
      haptics.error();
      logError('receipt-source', cause);
      onError(errorMessage(cause, "Couldn't open that."));
    }
  }

  return (
    <Tray
      visible={visible}
      onClose={onClose}
      onClosed={() => {
        if (!pending) return;
        const source = pending;
        setPending(null);
        void run(source);
      }}>
      <TrayHeader title="Add a receipt" />
      <Txt variant="callout" tone="ink2" style={styles.lead}>
        Keep the proof of purchase with the warranty, for when you need to claim.
      </Txt>
      <Section inset={rowInset(TILE)}>
        {SOURCES.map((source) => (
          <Row
            key={source.key}
            title={source.title}
            subtitle={source.subtitle}
            leading={
              <View style={[styles.tile, { backgroundColor: p.tile }]}>
                <Icon name={source.icon} size={20} color={p.ink} strokeWidth={1.6} />
              </View>
            }
            onPress={() => {
              setPending(source.key);
              onClose();
            }}
          />
        ))}
      </Section>
    </Tray>
  );
}

const styles = StyleSheet.create({
  lead: {
    marginTop: -6,
    marginBottom: 16,
    paddingHorizontal: 2,
  },
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: radius.tile,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
