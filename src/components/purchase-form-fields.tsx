import type { Dispatch, ReactNode, SetStateAction } from "react";
import { StyleSheet, View } from "react-native";

import { CategoryField } from "@/components/category-field";
import { DateField, Field, Txt } from "@/design";
import { formatDate } from "@/features/purchases/format";
import type { PurchaseFormErrors, PurchaseFormValues } from "@/features/purchases/schema";
import { computeReturnBy, computeWarrantyEnd } from "@/features/purchases/warranty";
import type { ExtractionField } from "@/features/receipts/extract";

/** Every editable purchase field, in four short groups. Shared by the add-purchase tray and the edit screen. */
export function PurchaseFormFields({
  values,
  onChange,
  errors,
  hintFor,
  photo,
}: {
  values: PurchaseFormValues;
  onChange: Dispatch<SetStateAction<PurchaseFormValues>>;
  errors: PurchaseFormErrors;
  /** Overrides a field's hint, e.g. to flag values read from a scanned receipt. */
  hintFor?: (field: ExtractionField) => string | undefined;
  /** The product photo field, first in the Item group. */
  photo?: ReactNode;
}) {
  function set<K extends keyof PurchaseFormValues>(key: K, value: PurchaseFormValues[K]) {
    onChange((current) => ({ ...current, [key]: value }));
  }

  function setNumber(key: "price" | "warranty_months" | "return_days", text: string) {
    const cleaned = text.replace(/[^0-9.]/g, "");
    set(key, cleaned.length ? Number(cleaned) : null);
  }

  const asText = (value: number | null | undefined) => (value === null || value === undefined ? "" : String(value));
  const warrantyEnd = computeWarrantyEnd(values.purchase_date, values.warranty_months ?? null);
  const returnBy = computeReturnBy(values.purchase_date, values.return_days ?? null);

  return (
    <>
      <Group title="Item">
        {photo}
        <Field label="Product" value={values.product_name} onChangeText={(text) => set("product_name", text)} placeholder="Samsung Galaxy S25" hint={hintFor?.("product_name")} error={errors.product_name} />
        <Field label="Brand" value={values.brand ?? ""} onChangeText={(text) => set("brand", text)} placeholder="Samsung" hint={hintFor?.("brand")} />
        <CategoryField value={values.category ?? null} onChange={(category) => set("category", category)} />
      </Group>

      <Group title="Purchase">
        <View style={styles.row}>
          <View style={styles.wide}>
            <Field
              label="Price"
              value={asText(values.price)}
              onChangeText={(text) => setNumber("price", text)}
              keyboardType="decimal-pad"
              placeholder="74999"
              hint={hintFor?.("price")}
              error={errors.price}
            />
          </View>
          <View style={styles.narrow}>
            <Field label="Currency" value={values.currency ?? "INR"} onChangeText={(text) => set("currency", text.toUpperCase())} autoCapitalize="characters" maxLength={3} error={errors.currency} />
          </View>
        </View>
        <DateField
          label="Purchase date"
          value={values.purchase_date}
          onChange={(next) => set("purchase_date", next)}
          maximumDate={new Date()}
          hint={hintFor?.("purchase_date")}
          error={errors.purchase_date}
        />
        <Field label="Seller" value={values.seller ?? ""} onChangeText={(text) => set("seller", text)} placeholder="ABC Electronics" hint={hintFor?.("seller")} />
      </Group>

      <Group title="Cover">
        <Field
          label="Warranty (months)"
          value={asText(values.warranty_months)}
          onChangeText={(text) => setNumber("warranty_months", text)}
          keyboardType="number-pad"
          placeholder="12"
          hint={hintFor?.("warranty_months") ?? (warrantyEnd ? `Ends ${formatDate(warrantyEnd)}` : "Leave empty for no warranty.")}
          error={errors.warranty_months}
        />
        <Field
          label="Return window (days)"
          value={asText(values.return_days)}
          onChangeText={(text) => setNumber("return_days", text)}
          keyboardType="number-pad"
          placeholder="7"
          hint={returnBy ? `Last day to return: ${formatDate(returnBy)}` : "Leave empty if it can't be returned."}
          error={errors.return_days}
        />
      </Group>

      <Group title="Reference">
        <Field label="Invoice number" value={values.invoice_number ?? ""} onChangeText={(text) => set("invoice_number", text)} placeholder="INV-29382" autoCapitalize="characters" hint={hintFor?.("invoice_number")} />
        <Field label="Serial number" value={values.serial_number ?? ""} onChangeText={(text) => set("serial_number", text)} autoCapitalize="characters" hint={hintFor?.("serial_number")} />
        <Field label="Notes" value={values.notes ?? ""} onChangeText={(text) => set("notes", text)} multiline />
      </Group>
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

const styles = StyleSheet.create({
  group: {
    gap: 16,
  },
  row: {
    flexDirection: "row",
    gap: 12,
  },
  wide: {
    flex: 2,
  },
  narrow: {
    flex: 1,
  },
});
