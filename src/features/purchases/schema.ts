import { z } from 'zod';

import type { PurchaseRow } from '@/lib/database.types';

const trimmedOptional = z
  .string()
  .trim()
  .transform((value) => (value.length ? value : null))
  .nullable();

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD')
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Not a valid date');

export const purchaseFormSchema = z.object({
  product_name: z.string().trim().min(1, 'Product name is required'),
  brand: trimmedOptional,
  category: trimmedOptional,
  price: z
    .number({ error: 'Price must be a number' })
    .nonnegative('Price cannot be negative')
    .nullable(),
  currency: z.string().trim().length(3, 'Use a 3-letter currency code').default('INR'),
  purchase_date: isoDate,
  seller: trimmedOptional,
  warranty_months: z
    .number()
    .int('Use whole months')
    .min(0, 'Cannot be negative')
    .max(600, 'That looks too long')
    .nullable(),
  return_days: z
    .number()
    .int('Use whole days')
    .min(0, 'Cannot be negative')
    .max(365, 'That looks too long')
    .nullable(),
  invoice_number: trimmedOptional,
  serial_number: trimmedOptional,
  notes: trimmedOptional,
});

export type PurchaseFormValues = z.input<typeof purchaseFormSchema>;
export type PurchaseFormOutput = z.output<typeof purchaseFormSchema>;

export const emptyPurchaseForm = (today: string, currency = 'INR'): PurchaseFormValues => ({
  product_name: '',
  brand: null,
  category: null,
  price: null,
  currency,
  purchase_date: today,
  seller: null,
  warranty_months: 12,
  return_days: null,
  invoice_number: null,
  serial_number: null,
  notes: null,
});

/** Prefills the form from a saved purchase, for editing. */
export const purchaseToFormValues = (purchase: PurchaseRow): PurchaseFormValues => ({
  product_name: purchase.product_name,
  brand: purchase.brand,
  category: purchase.category,
  price: purchase.price === null ? null : Number(purchase.price),
  currency: purchase.currency,
  purchase_date: purchase.purchase_date,
  seller: purchase.seller,
  warranty_months: purchase.warranty_months,
  return_days: purchase.return_days ?? null,
  invoice_number: purchase.invoice_number,
  serial_number: purchase.serial_number,
  notes: purchase.notes,
});

export type PurchaseFormErrors = Record<string, string>;

/** Runs the form schema, keeping only the first message per field for display. */
export function validatePurchaseForm(
  values: PurchaseFormValues
): { data: PurchaseFormOutput; errors: null } | { data: null; errors: PurchaseFormErrors } {
  const parsed = purchaseFormSchema.safeParse(values);
  if (parsed.success) return { data: parsed.data, errors: null };

  const errors: PurchaseFormErrors = {};
  for (const issue of parsed.error.issues) {
    errors[String(issue.path[0])] ??= issue.message;
  }
  return { data: null, errors };
}

/**
 * Shape returned by the receipt-extraction AI; kept here so the manual form
 * and the extraction pipeline agree on one contract. Defined independently of
 * `purchaseFormSchema` rather than via `.partial()` — the AI may not find a
 * value for any field (including `product_name`, which the form requires),
 * so every field here is optional and nullable rather than inheriting the
 * form's required-ness and stricter formatting rules.
 */
export const extractedReceiptSchema = z.object({
  product_name: z.string().trim().optional().nullable(),
  brand: z.string().trim().optional().nullable(),
  price: z.number().nonnegative().optional().nullable(),
  currency: z.string().trim().length(3).optional().nullable(),
  purchase_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable(),
  seller: z.string().trim().optional().nullable(),
  warranty_months: z.number().int().min(0).max(600).optional().nullable(),
  invoice_number: z.string().trim().optional().nullable(),
  serial_number: z.string().trim().optional().nullable(),
});
