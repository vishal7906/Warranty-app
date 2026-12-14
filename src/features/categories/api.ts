import AsyncStorage from '@react-native-async-storage/async-storage';

import type { CategoryRow } from '@/lib/database.types';
import { FriendlyError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

/** Where custom categories lived before they synced; read once, then deleted. */
const LEGACY_STORAGE_KEY = 'warranty-app/custom-categories';

/** Postgres unique violation: the category already exists (names are unique case-insensitively). */
const UNIQUE_VIOLATION = '23505';

async function requireUserId(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) throw new FriendlyError('Sign in again to continue.', 'auth');
  return userId;
}

async function insertCategory(userId: string, name: string): Promise<void> {
  const { error } = await supabase.from('categories').insert({ user_id: userId, name });
  if (error && error.code !== UNIQUE_VIOLATION) throw error;
}

/**
 * Moves categories saved on this device (before they synced) into the
 * account. Only clears the local copy once every one is stored, so a failed
 * attempt is simply retried on the next load.
 */
async function migrateLegacyCategories(userId: string): Promise<void> {
  const raw = await AsyncStorage.getItem(LEGACY_STORAGE_KEY);
  if (!raw) return;

  let names: string[] = [];
  try {
    names = JSON.parse(raw)?.state?.customCategories ?? [];
  } catch {
    // Unreadable leftovers are dropped rather than blocking every load.
  }
  for (const name of names) await insertCategory(userId, name);
  await AsyncStorage.removeItem(LEGACY_STORAGE_KEY);
}

export async function listCategories(): Promise<CategoryRow[]> {
  const userId = await requireUserId();
  await migrateLegacyCategories(userId);

  const { data, error } = await supabase.from('categories').select('*').order('name');
  if (error) throw error;
  return data ?? [];
}

/** Adding a name that already exists is treated as success. */
export async function addCategory(name: string): Promise<void> {
  await insertCategory(await requireUserId(), name.trim());
}

export async function deleteCategory(id: string): Promise<void> {
  const { error } = await supabase.from('categories').delete().eq('id', id);
  if (error) throw error;
}
