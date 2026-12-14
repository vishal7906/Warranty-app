import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";

import { ExtractionSummary } from "@/components/extraction-summary";
import { PendingReceiptPreview } from "@/components/pending-receipt-preview";
import { PhotoField } from "@/components/purchases/photo-field";
import { PurchaseFormFields } from "@/components/purchase-form-fields";
import { ReceiptScanning } from "@/components/receipt-scanning";
import { Button, FormScroll, Icon, type IconName, Note, Row, Section, Tray, TrayHeader, Txt, duration, haptics, radius, rowInset, usePalette } from "@/design";
import { useProfile } from "@/features/profile/queries";
import { useAttachReceipt, useCreatePurchase, useSetPurchasePhoto, type SaveStatus } from "@/features/purchases/queries";
import { emptyPurchaseForm, validatePurchaseForm, type PurchaseFormErrors, type PurchaseFormValues } from "@/features/purchases/schema";
import { toISODate } from "@/features/purchases/warranty";
import type { ExtractionField } from "@/features/receipts/extract";
import { pickFromCamera, pickFromLibrary, type PickedReceipt } from "@/features/receipts/pick";
import { scanReceipt, type ScanOutcome } from "@/features/receipts/scan";
import { errorMessage, logError } from "@/lib/errors";

type Step = "options" | "scanning" | "form";

const TILE = 40;
const enterStep = FadeIn.duration(duration.swap);
const exitStep = FadeOut.duration(duration.exit);

/**
 * The whole "add a purchase" flow in one tray: choose how to add it, pick a
 * receipt, read it, then fill in the form. Each step swaps in place, so there
 * is only ever one tray on screen, and the next opening starts from the top.
 */
export function AddPurchaseSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [step, setStep] = useState<Step>("options");
  const [receipt, setReceipt] = useState<PickedReceipt | null>(null);
  const [outcome, setOutcome] = useState<ScanOutcome | null>(null);
  const [pickError, setPickError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handlePicked(file: PickedReceipt) {
    setReceipt(file);
    setStep("scanning");
    // Never throws: every failure comes back as an outcome the form explains.
    setOutcome(await scanReceipt(file));
    setStep("form");
  }

  async function pick(picker: () => Promise<PickedReceipt | null>, failure: string) {
    setPickError(null);
    try {
      const file = await picker();
      if (file) await handlePicked(file);
    } catch (cause) {
      logError("add-purchase/pick", cause);
      haptics.error();
      setPickError(errorMessage(cause, `${failure}.`));
    }
  }

  function backToOptions() {
    setReceipt(null);
    setOutcome(null);
    setStep("options");
  }

  // Once the tray has fully closed, so the next opening starts at the first step.
  function reset() {
    setStep("options");
    setReceipt(null);
    setOutcome(null);
    setPickError(null);
  }

  const form = step === "form";

  return (
    <Tray
      visible={visible}
      onClose={onClose}
      onClosed={reset}
      locked={saving}
      snapPoints={form ? ["92%"] : undefined}
      header={form ? <TrayHeader title="New purchase" onBack={saving ? undefined : backToOptions} /> : undefined}>
      {step === "options" ? (
        <Animated.View key="options" entering={enterStep} exiting={exitStep}>
          <OptionsStep
            error={pickError}
            onScan={() => void pick(pickFromCamera, "Couldn't open the camera")}
            // Straight to the photo library: only images can be read, so a
            // file browser offering PDFs would attach files that never scan.
            onUpload={() => void pick(pickFromLibrary, "Couldn't open your photos")}
            onManual={() => {
              setPickError(null);
              setStep("form");
            }}
          />
        </Animated.View>
      ) : null}

      {step === "scanning" && receipt ? (
        <Animated.View key="scanning" entering={enterStep} exiting={exitStep}>
          <ReceiptScanning receipt={receipt} />
        </Animated.View>
      ) : null}

      {form ? (
        <Animated.View key="form" style={styles.fill} entering={enterStep}>
          <FormStep
            receipt={receipt}
            outcome={outcome}
            onSavingChange={setSaving}
            onClearReceipt={() => {
              setReceipt(null);
              setOutcome(null);
            }}
            onDone={onClose}
          />
        </Animated.View>
      ) : null}
    </Tray>
  );
}

/** An option's glyph on a tile. `recommended` marks the path the sheet suggests, in the brand's tint. */
function OptionTile({ icon, recommended = false }: { icon: IconName; recommended?: boolean }) {
  const p = usePalette();
  return (
    <View style={[styles.tile, { backgroundColor: recommended ? p.accentSoft : p.tile }]}>
      <Icon name={icon} size={20} color={recommended ? p.solid : p.ink} strokeWidth={1.7} />
    </View>
  );
}

function InlineError({ message }: { message: string | null }) {
  if (!message) return null;
  return <Note tone="danger">{message}</Note>;
}

function OptionsStep({ error, onScan, onUpload, onManual }: { error: string | null; onScan: () => void; onUpload: () => void; onManual: () => void }) {
  return (
    <View style={styles.step}>
      <View style={styles.intro}>
        <Txt variant="title" accessibilityRole="header">
          Add a purchase
        </Txt>
        <Txt variant="callout" tone="ink2">
          Scan the receipt and we&apos;ll fill in the details for you.
        </Txt>
      </View>
      <InlineError message={error} />
      <Section inset={rowInset(TILE)}>
        <Row title="Scan a receipt" subtitle="Take a photo of it now" leading={<OptionTile icon="camera" recommended />} onPress={onScan} />
        <Row title="Upload a receipt" subtitle="Choose a photo or screenshot" leading={<OptionTile icon="image" />} onPress={onUpload} />
        <Row title="Enter it yourself" subtitle="Type in the details" leading={<OptionTile icon="edit" />} onPress={onManual} />
      </Section>
    </View>
  );
}

function FormStep({
  receipt,
  outcome,
  onSavingChange,
  onClearReceipt,
  onDone,
}: {
  receipt: PickedReceipt | null;
  outcome: ScanOutcome | null;
  onSavingChange: (saving: boolean) => void;
  onClearReceipt: () => void;
  /** Called once the purchase is saved. */
  onDone: () => void;
}) {
  const create = useCreatePurchase();
  const attach = useAttachReceipt();
  const setPhoto = useSetPurchasePhoto();
  const { data: profile } = useProfile();
  const extraction = outcome?.status === "extracted" ? outcome.extraction : null;

  const [values, setValues] = useState<PurchaseFormValues>(() => ({
    ...emptyPurchaseForm(toISODate(new Date()), profile?.default_currency),
    ...extraction?.values,
  }));
  const [errors, setErrors] = useState<PurchaseFormErrors>({});
  const [phase, setPhase] = useState<"editing" | "saving" | "uploading">("editing");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [photo, setPhotoFile] = useState<PickedReceipt | null>(null);
  // The purchase saved but its photo or receipt didn't: the next tap only closes.
  const [savedWithoutReceipt, setSavedWithoutReceipt] = useState(false);

  function scannedHint(field: ExtractionField): string | undefined {
    return extraction?.filled.includes(field) ? "From your receipt. Check it" : undefined;
  }

  function setBusy(next: "editing" | "saving" | "uploading") {
    setPhase(next);
    onSavingChange(next !== "editing");
  }

  async function handleSave() {
    if (savedWithoutReceipt) {
      onDone();
      return;
    }
    const result = validatePurchaseForm(values);
    if (result.errors) {
      haptics.error();
      setErrors(result.errors);
      return;
    }

    setErrors({});
    setSaveError(null);
    setBusy("saving");
    // Offline (or on a slow connection) this resolves as queued: the purchase
    // is in the list already and syncs on its own.
    let saved: { id: string; status: SaveStatus };
    try {
      saved = await create.mutateAsync(result.data);
    } catch (cause) {
      haptics.error();
      setBusy("editing");
      setSaveError(errorMessage(cause, "Couldn't save the purchase."));
      return;
    }

    // The purchase is saved from here on. A failed upload is worth reporting,
    // but must not read as though the whole thing was lost. Offline, the
    // photo and receipt are kept on the phone and upload after the purchase syncs.
    if (photo) {
      if (saved.status === "synced") setBusy("uploading");
      try {
        await setPhoto.mutateAsync({ purchaseId: saved.id, file: photo });
      } catch (cause) {
        haptics.error();
        setBusy("editing");
        setSavedWithoutReceipt(true);
        setSaveError(errorMessage(cause, "The purchase is saved, but its photo couldn't be added."));
        return;
      }
    }

    if (receipt) {
      if (saved.status === "synced") setBusy("uploading");
      try {
        await attach.mutateAsync({ purchaseId: saved.id, file: receipt });
      } catch (cause) {
        haptics.error();
        setBusy("editing");
        setSavedWithoutReceipt(true);
        setSaveError(errorMessage(cause, "The purchase is saved, but its receipt couldn't be added."));
        return;
      }
    }

    setBusy("editing");
    haptics.success();
    onDone();
  }

  const label = savedWithoutReceipt ? "Done" : phase === "uploading" ? (receipt ? "Uploading receipt…" : "Uploading photo…") : "Save purchase";

  return (
    <FormScroll keyboardDismissMode="interactive" showsVerticalScrollIndicator={false} style={styles.fill} contentContainerStyle={styles.formContent}>
      {receipt ? <PendingReceiptPreview receipt={receipt} onRemove={onClearReceipt} /> : null}
      <ExtractionSummary outcome={outcome} />
      <PurchaseFormFields
        values={values}
        onChange={setValues}
        errors={errors}
        hintFor={scannedHint}
        photo={<PhotoField purchase={{ image_path: null, category: values.category ?? null }} picked={photo} onPicked={setPhotoFile} />}
      />
      <View style={styles.save}>
        <InlineError message={saveError} />
        <Button title={label} onPress={handleSave} busy={phase !== "editing"} haptic="none" />
      </View>
    </FormScroll>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  step: {
    gap: 16,
    paddingBottom: 4,
  },
  intro: {
    gap: 4,
    paddingHorizontal: 4,
    marginBottom: 4,
  },
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: radius.tile,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  formContent: {
    gap: 28,
    paddingBottom: 24,
  },
  save: {
    gap: 10,
  },
});
