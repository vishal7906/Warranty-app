import { useLocalSearchParams, useRouter } from "expo-router";
import { type NavigationAction, useNavigation, usePreventRemove } from "expo-router/react-navigation";
import { type ReactNode, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

import { CategoryTile } from "@/components/warranty/category-tile";
import { statusTone, toneColors } from "@/components/warranty/status";
import {
  Button,
  ConfirmTray,
  DateField,
  EmptyState,
  Field,
  ModalScreen,
  Row,
  Section,
  Segmented,
  Skeleton,
  Txt,
  haptics,
  radius,
  usePalette,
} from "@/design";
import { useClaim, useDeleteClaim, useSaveClaim } from "@/features/claims/queries";
import {
  CLAIM_KINDS,
  CLAIM_STATUSES,
  claimToFormValues,
  emptyClaimForm,
  isClosedStatus,
  validateClaimForm,
  type ClaimFormErrors,
  type ClaimFormValues,
} from "@/features/claims/schema";
import { formatDate } from "@/features/purchases/format";
import { usePurchase } from "@/features/purchases/queries";
import { getWarrantyInfo, toISODate } from "@/features/purchases/warranty";
import type { ClaimRow, PurchaseRow } from "@/lib/database.types";
import { describeError, errorMessage } from "@/lib/errors";

/** Adds a claim to a purchase, or edits one when `claimId` is given. */
export default function ClaimFormScreen() {
  const router = useRouter();
  const { purchaseId, claimId } = useLocalSearchParams<{ purchaseId: string; claimId?: string }>();
  const { data: purchase } = usePurchase(purchaseId);
  const { data: claim, isLoading, error } = useClaim(claimId);

  if (claimId && isLoading) {
    return (
      <ModalScreen title="Claim" onClose={() => router.back()}>
        <Skeleton height={72} radius={radius.card} />
        <Skeleton height={52} radius={radius.control} />
        <Skeleton height={44} radius={radius.control} />
      </ModalScreen>
    );
  }

  if (claimId && !claim) {
    const missing = !error || describeError(error).kind === "notFound";
    return (
      <ModalScreen title="Claim" onClose={() => router.back()}>
        <EmptyState
          icon={missing ? "search" : "alert"}
          title={missing ? "Claim not found" : "Couldn't load the claim"}
          message={error ? errorMessage(error) : "It may have been deleted."}
          action={{ label: "Go back", kind: "secondary", onPress: () => router.back() }}
        />
      </ModalScreen>
    );
  }

  return <ClaimForm purchaseId={purchaseId} purchase={purchase} claim={claim} />;
}

/** Split out so the form is seeded once, from a claim that has already loaded. */
function ClaimForm({ purchaseId, purchase, claim }: { purchaseId: string; purchase: PurchaseRow | undefined; claim: ClaimRow | undefined }) {
  const router = useRouter();
  const navigation = useNavigation();
  const save = useSaveClaim(purchaseId, claim?.id);
  const remove = useDeleteClaim();
  const [initial] = useState<ClaimFormValues>(() => (claim ? claimToFormValues(claim) : emptyClaimForm(toISODate(new Date()))));
  const [values, setValues] = useState<ClaimFormValues>(initial);
  const [errors, setErrors] = useState<ClaimFormErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  // Set once the claim is saved or deleted, so leaving is no longer guarded.
  const [finished, setFinished] = useState(false);
  // Leaving with unsaved changes asks first; this holds the leave to resume.
  const [pendingLeave, setPendingLeave] = useState<NavigationAction | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const dirty = JSON.stringify(values) !== JSON.stringify(initial);

  usePreventRemove(dirty && !finished, ({ data }) => setPendingLeave(data.action));

  // Navigating in the same tick as `setFinished` would still hit the guard.
  useEffect(() => {
    if (finished) router.back();
  }, [finished, router]);

  function set<K extends keyof ClaimFormValues>(key: K, value: ClaimFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function setStatus(status: ClaimFormValues["status"]) {
    setValues((current) => ({
      ...current,
      status,
      // Closing a claim defaults its resolved date to today.
      resolved_on: isClosedStatus(status) ? (current.resolved_on ?? toISODate(new Date())) : current.resolved_on,
    }));
  }

  async function handleSave() {
    const result = validateClaimForm(values);
    if (result.errors) {
      haptics.error();
      setErrors(result.errors);
      return;
    }
    setErrors({});
    setSaveError(null);
    try {
      await save.mutateAsync(result.data);
    } catch (cause) {
      haptics.error();
      setSaveError(errorMessage(cause, "Couldn't save the claim."));
      return;
    }
    haptics.success();
    setFinished(true);
  }

  function deleteClaim() {
    if (!claim) return;
    setDeleteError(null);
    remove.mutate(claim.id, {
      onSuccess: () => {
        haptics.success();
        setConfirmingDelete(false);
        setFinished(true);
      },
      onError: (cause) => {
        haptics.error();
        setDeleteError(errorMessage(cause, "Couldn't delete the claim."));
      },
    });
  }

  const closed = isClosedStatus(values.status);
  const busy = save.isPending || remove.isPending;

  return (
    <>
      <ModalScreen title={claim ? "Edit claim" : "New claim"} onClose={() => router.back()}>
        {purchase ? <WarrantyContext purchase={purchase} /> : null}

        <Group title="What happened">
          <Field label="Issue" value={values.issue} onChangeText={(text) => set("issue", text)} placeholder="Screen flickers after a few minutes" error={errors.issue} />
          <Labeled label="Type">
            <Segmented accessibilityLabel="Claim type" options={CLAIM_KINDS} value={values.kind} onChange={(kind) => set("kind", kind)} />
          </Labeled>
        </Group>

        <Group title="Progress">
          <Labeled label="Status">
            <Segmented accessibilityLabel="Claim status" options={CLAIM_STATUSES} value={values.status} onChange={setStatus} />
          </Labeled>
          <DateField label="Opened on" value={values.opened_on} onChange={(next) => set("opened_on", next)} maximumDate={new Date()} error={errors.opened_on} />
          {closed ? (
            <DateField
              label={values.status === "rejected" ? "Rejected on" : "Resolved on"}
              value={values.resolved_on ?? toISODate(new Date())}
              onChange={(next) => set("resolved_on", next)}
              maximumDate={new Date()}
              error={errors.resolved_on}
            />
          ) : null}
        </Group>

        <Group title="Service">
          <Field
            label="Reference number"
            value={values.reference_number ?? ""}
            onChangeText={(text) => set("reference_number", text)}
            placeholder="SR-2026-004417"
            autoCapitalize="characters"
            autoCorrect={false}
            hint="The ticket or job number the service center gave you."
          />
          <Field label="Service center" value={values.service_center ?? ""} onChangeText={(text) => set("service_center", text)} placeholder="Name, address or phone" />
          <Field
            label={purchase ? `Cost (${purchase.currency})` : "Cost"}
            value={values.cost === null || values.cost === undefined ? "" : String(values.cost)}
            onChangeText={(text) => {
              const cleaned = text.replace(/[^0-9.]/g, "");
              set("cost", cleaned.length ? Number(cleaned) : null);
            }}
            keyboardType="decimal-pad"
            placeholder="0"
            hint="Leave empty if it was covered."
            error={errors.cost}
          />
          <Field label="Notes" value={values.notes ?? ""} onChangeText={(text) => set("notes", text)} multiline />
        </Group>

        <View style={styles.save}>
          {saveError ? (
            <Txt variant="footnote" tone="danger" accessibilityLiveRegion="polite">
              {saveError}
            </Txt>
          ) : null}
          <Button title={claim ? "Save changes" : "Save claim"} onPress={handleSave} busy={save.isPending} disabled={remove.isPending} />
        </View>

        {claim ? (
          <Section>
            <Row
              title="Delete claim"
              destructive
              chevron={false}
              disabled={busy}
              onPress={() => {
                setDeleteError(null);
                setConfirmingDelete(true);
              }}
            />
          </Section>
        ) : null}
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
        message="What you've entered for this claim will be lost."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
      />
      <ConfirmTray
        visible={confirmingDelete}
        onClose={() => setConfirmingDelete(false)}
        onConfirm={deleteClaim}
        icon="trash"
        destructive
        busy={remove.isPending}
        error={deleteError}
        title="Delete this claim?"
        message="It's removed from the purchase's history."
        confirmLabel="Delete claim"
      />
    </>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <Txt variant="section" tone="ink2" accessibilityRole="header">
        {title}
      </Txt>
      {children}
    </View>
  );
}

/** A label above a control that isn't a text field. */
function Labeled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.labeled}>
      <Txt variant="label" tone="ink2">
        {label}
      </Txt>
      {children}
    </View>
  );
}

/** Whether the item is still covered, so the user knows what to ask the service center for. */
function WarrantyContext({ purchase }: { purchase: PurchaseRow }) {
  const p = usePalette();
  const info = getWarrantyInfo(purchase);
  const tone = statusTone(info.status);
  const covered = info.status !== "expired" && info.status !== "none";
  const message =
    info.status === "none"
      ? "No warranty recorded"
      : covered
        ? `Under warranty until ${formatDate(purchase.warranty_end)}`
        : `Warranty ended ${formatDate(purchase.warranty_end)}`;

  return (
    <View style={[styles.context, { backgroundColor: p.well }]}>
      <CategoryTile category={purchase.category} size={44} status={tone} tappable />
      <View style={styles.contextText}>
        <Txt variant="bodyStrong" numberOfLines={1}>
          {purchase.product_name}
        </Txt>
        <Txt variant="footnote" style={{ color: covered ? toneColors(p, tone).text : p.ink2 }}>
          {message}
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: 16,
  },
  labeled: {
    gap: 8,
  },
  save: {
    gap: 10,
  },
  context: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: radius.card,
    borderCurve: "continuous",
  },
  contextText: {
    flex: 1,
    gap: 2,
  },
});
