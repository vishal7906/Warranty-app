import * as Sharing from 'expo-sharing';

import { FriendlyError } from '@/lib/errors';

export type ShareableType = 'pdf' | 'csv' | 'image';

const TYPES: Record<ShareableType, { mimeType: string; UTI: string }> = {
  pdf: { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' },
  csv: { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text' },
  image: { mimeType: 'image/*', UTI: 'public.image' },
};

/** Opens the system share sheet for a local file (Save to Files, Mail, WhatsApp…). */
export async function shareFile(uri: string, type: ShareableType, dialogTitle: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new FriendlyError('Sharing isn’t available on this device.', 'unknown');
  }
  await Sharing.shareAsync(uri, { ...TYPES[type], dialogTitle });
}

/** A filename-safe version of a product name, for files the user will see in the share sheet. */
export function safeFileName(name: string): string {
  return name.replace(/[^\p{L}\p{N}\-_ ]+/gu, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'receipt';
}
