import * as ImagePicker from 'expo-image-picker';

import { RECEIPTS_BUCKET, readBytes } from '@/features/receipts/api';
import { extensionFor, type PickedReceipt } from '@/features/receipts/pick';
import { FriendlyError, logError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

/**
 * Product photos and profile pictures: square, picked from the camera or the
 * library, stored in the private `receipts` bucket under the owner's id (the
 * path its policy checks), and shown through signed URLs like receipts.
 */

export type PhotoSource = 'camera' | 'library';

/** A photo is shown small, so anything past this is a mistake, not detail. */
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

const PICK_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: true,
  aspect: [1, 1],
  quality: 0.6,
};

/** Opens the camera or the library. Returns `null` when the user backs out. */
export async function pickPhoto(source: PhotoSource): Promise<PickedReceipt | null> {
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new FriendlyError('Camera access is off for this app. Turn it on in Settings to take a photo.');
    }
  }
  const result =
    source === 'camera' ? await ImagePicker.launchCameraAsync(PICK_OPTIONS) : await ImagePicker.launchImageLibraryAsync(PICK_OPTIONS);
  if (result.canceled) return null;

  const asset = result.assets[0];
  return {
    uri: asset.uri,
    name: asset.fileName ?? `photo-${Date.now()}.jpg`,
    mimeType: asset.mimeType ?? 'image/jpeg',
    size: asset.fileSize ?? null,
  };
}

/**
 * Uploads to a fresh path under `folder` (which must start with the user's
 * id) and returns it. A new name each time, so a cached old picture is never
 * shown for the new one.
 */
export async function uploadPhoto(folder: string, name: string, file: PickedReceipt): Promise<string> {
  const body = await readBytes(file);
  if (body.byteLength > MAX_PHOTO_BYTES) throw new FriendlyError('That photo is larger than 5 MB. Try another one.');

  const path = `${folder}/${name}-${Date.now()}.${extensionFor(file)}`;
  const { error } = await supabase.storage.from(RECEIPTS_BUCKET).upload(path, body, { contentType: file.mimeType, upsert: false });
  if (error) throw error;
  return path;
}

/** Best effort: a file left behind costs a little storage, not a broken screen. */
export async function removePhoto(path: string | null | undefined): Promise<void> {
  if (!path) return;
  const { error } = await supabase.storage.from(RECEIPTS_BUCKET).remove([path]);
  if (error) logError('photo-remove', error);
}
