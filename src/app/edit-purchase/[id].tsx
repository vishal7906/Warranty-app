import { useLocalSearchParams, useRouter } from "expo-router";
import { type NavigationAction, useNavigation, usePreventRemove } from "expo-router/react-navigation";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

import { PurchaseFormFields } from "@/components/purchase-form-fields";
import { Button, ConfirmTray, EmptyState, ModalScreen, Note, Skeleton, haptics, radius } from "@/design";
import { usePurchase, useUpdatePurchase } from "@/features/purchases/queries";
import { purchaseToFormValues, validatePurchaseForm, type PurchaseFormErrors, type PurchaseFormValues } from "@/features/purchases/schema";
import type { PurchaseRow } from "@/lib/database.types";
import { describeError, errorMessage } from "@/lib/errors";

const TITLE = "Edit purchase";

export default function EditPurchaseScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: purchase, isLoading, isPaused, error } = usePurchase(id);

  if (isLoading) {
    return (
      <ModalScreen title={TITLE} onClose={() => router.back()}>
        <Skeleton height={52} radius={radius.control} />
        <Skeleton height={52} radius={radius.control} />
        <Skeleton height={52} radius={radius.control} />
      </ModalScreen>
    );
  }

  if (error || !purchase) {
    const missing = !error || describeError(error).kind === "notFound";
    return (
      <ModalScreen title={TITLE} onClose={() => router.back()}>
        <EmptyState
          icon={isPaused ? "globe" : missing ? "search" : "alert"}
          title={isPaused ? "You're offline" : missing ? "Purchase not found" : "Couldn't load the purchase"}
          message={isPaused ? "This purchase isn't saved on this phone yet. Connect to the internet to edit it." : error ? errorMessage(error) : "It may have been deleted."}
          action={{ label: "Go back", kind: "secondary", onPress: () => router.back() }}
        />
      </ModalScreen>
    );
  }

  return <EditPurchaseForm purchase={purchase} />;
}

/** Split out so the form is seeded once, from a purchase that has already loaded. */
function EditPurchaseForm({ purchase }: { purchase: PurchaseRow }) {
  const router = useRouter();
  const navigation = useNavigation();
  const update = useUpdatePurchase();
  const [initial] = useState<PurchaseFormValues>(() => purchaseToFormValues(purchase));
  const [values, setValues] = useState<PurchaseFormValues>(initial);
  const [errors, setErrors] = useState<PurchaseFormErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  // Set once the changes are saved, so leaving is no longer guarded.
  const [saved, setSaved] = useState(false);
  // Leaving with unsaved changes asks first; this holds the leave to resume.
  const [pendingLeave, setPendingLeave] = useState<NavigationAction | null>(null);

  const dirty = JSON.stringify(values) !== JSON.stringify(initial);

  usePreventRemove(dirty && !saved, ({ data }) => setPendingLeave(data.action));

  // Navigating in the same tick as `setSaved` would still hit the guard.
  useEffect(() => {
    if (saved) router.back();
  }, [saved, router]);

  async function handleSave() {
    const result = validatePurchaseForm(values);
    if (result.errors) {
      haptics.error();
      setErrors(result.errors);
      return;
    }
    setErrors({});
    setSaveError(null);
    // Offline this resolves straight away: the change is applied on the
    // phone and syncs when the connection is back.
    try {
      await update.mutateAsync({ purchase, values: result.data });
    } catch (cause) {
      haptics.error();
      setSaveError(errorMessage(cause, "Couldn't save your changes."));
      return;
    }
    haptics.success();
    setSaved(true);
  }

  return (
    <>
      <ModalScreen title={TITLE} onClose={() => router.back()}>
        <PurchaseFormFields values={values} onChange={setValues} errors={errors} />

        <View style={styles.save}>
          {saveError ? <Note tone="danger">{saveError}</Note> : null}
          <Button title="Save changes" onPress={handleSave} busy={update.isPending} />
        </View>
      </ModalScreen>

      <ConfirmTray
        visible={pendingLeave !== null}
        onClose={() => setPendingLeave(null)}
        onConfirm={() => {
          const action = pendingLeave;
          setPendingLeave(null);
          if (action) navigation.dispatch(action);
        }}
        icon="alert"
        destructive
        title="Discard changes?"
        message="Your edits to this purchase will be lost."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
      />
    </>
  );
}

const styles = StyleSheet.create({
  save: {
    gap: 10,
  },
});
