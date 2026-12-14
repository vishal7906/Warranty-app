import { removePhoto, uploadPhoto } from '@/features/photos/api';
import type { PickedReceipt } from '@/features/receipts/pick';
import type { ProfileRow } from '@/lib/database.types';
import { FriendlyError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

export type ProfileChanges = Partial<
  Pick<
    ProfileRow,
    | 'name'
    | 'default_currency'
    | 'timezone'
    | 'notifications_enabled'
    | 'reminder_days'
    | 'reminder_hour'
  >
>;

/** Reads the id from the stored session rather than the network, so it works offline. */
async function requireUserId(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) throw new FriendlyError('Sign in again to continue.', 'auth');
  return userId;
}

export async function getProfile(): Promise<ProfileRow> {
  const userId = await requireUserId();
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throw error;
  if (data) return data;

  // Accounts created before the `handle_new_user` trigger have no row yet.
  const { data: created, error: createError } = await supabase
    .from('profiles')
    .insert({ id: userId })
    .select()
    .single();
  if (createError) throw createError;
  return created;
}

export async function updateProfile(changes: ProfileChanges): Promise<ProfileRow> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from('profiles')
    .update(changes)
    .eq('id', userId)
    .select()
    .single();
  if (error) throw error;

  // The home greeting reads the name from the session, not the profile row.
  if (changes.name !== undefined) {
    const { error: authError } = await supabase.auth.updateUser({ data: { name: changes.name } });
    if (authError) throw authError;
  }

  return data;
}

/** Sets the profile picture, or clears it with `null`, removing the old file once nothing points at it. */
export async function setAvatar(current: string | null, file: PickedReceipt | null): Promise<ProfileRow> {
  const userId = await requireUserId();
  const path = file ? await uploadPhoto(userId, 'avatar', file) : null;
  const { data, error } = await supabase.from('profiles').update({ avatar_path: path }).eq('id', userId).select().single();
  if (error) {
    await removePhoto(path);
    throw error;
  }
  await removePhoto(current);
  return data;
}
