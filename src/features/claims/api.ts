import type { ClaimFormOutput } from '@/features/claims/schema';
import type { ClaimRow } from '@/lib/database.types';
import { FriendlyError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

async function requireUserId(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) throw new FriendlyError('Sign in again to continue.', 'auth');
  return userId;
}

export async function listClaims(purchaseId: string): Promise<ClaimRow[]> {
  const { data, error } = await supabase
    .from('claims')
    .select('*')
    .eq('purchase_id', purchaseId)
    .order('opened_on', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

/** Every claim on the account, for export. */
export async function listAllClaims(): Promise<ClaimRow[]> {
  const { data, error } = await supabase
    .from('claims')
    .select('*')
    .order('opened_on', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

/** The purchases with a claim still being worked on (open or in progress), as ids. */
export async function listOpenClaimOwners(): Promise<string[]> {
  const { data, error } = await supabase.from('claims').select('purchase_id').in('status', ['open', 'in_progress']);
  if (error) throw error;
  return (data ?? []).map((row) => row.purchase_id);
}

export async function getClaim(id: string): Promise<ClaimRow> {
  const { data, error } = await supabase.from('claims').select('*').eq('id', id).single();
  if (error) throw error;
  return data;
}

export async function createClaim(purchaseId: string, values: ClaimFormOutput): Promise<ClaimRow> {
  const { data, error } = await supabase
    .from('claims')
    .insert({ ...values, purchase_id: purchaseId, user_id: await requireUserId() })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateClaim(id: string, values: ClaimFormOutput): Promise<ClaimRow> {
  const { data, error } = await supabase.from('claims').update(values).eq('id', id).select().single();
  if (error) throw error;
  return data;
}

export async function deleteClaim(id: string): Promise<void> {
  const { error } = await supabase.from('claims').delete().eq('id', id);
  if (error) throw error;
}
