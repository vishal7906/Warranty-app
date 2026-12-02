import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';

import type { WarrantyPushData } from '@/features/notifications/background-task';

/**
 * Opens the purchase a warranty notification is about when the user taps it,
 * whether that tap launched the app cold or brought it to the foreground.
 * Waits for `enabled` (a signed-in session) since the purchase screens only
 * exist behind the auth guard.
 */
export function useOpenFromNotification(enabled: boolean) {
  const router = useRouter();
  const response = Notifications.useLastNotificationResponse();
  const handledId = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled || !response) return;
    if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;

    // The hook keeps returning the last response; handle each tap only once.
    const id = response.notification.request.identifier;
    if (handledId.current === id) return;
    handledId.current = id;

    const data = response.notification.request.content.data as Partial<WarrantyPushData> | undefined;
    if (typeof data?.purchaseId !== 'string') return;

    router.push({ pathname: '/purchase/[id]', params: { id: data.purchaseId } });
    // Otherwise the next cold start would replay this same tap.
    void Notifications.clearLastNotificationResponseAsync().catch(() => {});
  }, [enabled, response, router]);
}
