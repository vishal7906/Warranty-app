import { supabase } from '@/lib/supabase';
import type { PurchaseRow } from '@/lib/database.types';
import type { PurchaseFormOutput } from '@/features/purchases/schema';
import { computeReturnBy, computeWarrantyEnd } from '@/features/purchases/warranty';
import { removeReceiptFiles } from '@/features/receipts/api';

/**
 * A write that hears nothing back in this long is given up on and retried
 * later from the queue. Writes here are safe to repeat, so a request that
 * did land before the timeout does no harm when it is sent again.
 */
const WRITE_TIMEOUT_MS = 15_000;

/** The columns a form save writes, with the dates derived from it. */
export function purchaseFields(values: PurchaseFormOutput) {
  return {
    ...values,
    warranty_start: values.warranty_months ? values.purchase_date : null,
    warranty_end: computeWarrantyEnd(values.purchase_date, values.warranty_months),
    return_by: computeReturnBy(values.purchase_date, values.return_days),
  };
}

export async function listPurchases(): Promise<PurchaseRow[]> {
  const { data, error } = await supabase
    .from('purchases')
    .select('*')
    .order('warranty_end', { ascending: true, nullsFirst: false })
    .order('purchase_date', { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function getPurchase(id: string): Promise<PurchaseRow> {
  const { data, error } = await supabase.from('purchases').select('*').eq('id', id).single();

  if (error) throw error;
  return data;
}

/**
 * Creates the purchase under the id the device gave it. An upsert, so sending
 * it again after a reply was lost updates the same row instead of adding a
 * second one.
 */
export async function createPurchase(row: Pick<PurchaseRow, 'id' | 'user_id' | 'created_at'>, values: PurchaseFormOutput): Promise<PurchaseRow> {
  const { data, error } = await supabase
    .from('purchases')
    .upsert({ ...purchaseFields(values), id: row.id, user_id: row.user_id, created_at: row.created_at }, { onConflict: 'id' })
    .select()
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS))
    .single();

  if (error) throw error;
  return data;
}

export async function updatePurchase(id: string, values: PurchaseFormOutput): Promise<PurchaseRow> {
  const { data, error } = await supabase
    .from('purchases')
    .update(purchaseFields(values))
    .eq('id', id)
    .select()
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS))
    .single();

  if (error) throw error;
  return data;
}

export async function deletePurchase(id: string): Promise<void> {
  // Deleting the purchase cascades to its `receipts` rows, but storage objects
  // are outside Postgres, so they have to go first or they are orphaned with
  // nothing left pointing at their paths.
  await removeReceiptFiles(id);

  const { error } = await supabase.from('purchases').delete().eq('id', id).abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  if (error) throw error;
}
