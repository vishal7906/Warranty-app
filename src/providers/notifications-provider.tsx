import { useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { createContext, use, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';

import { deletePushToken, upsertPushToken } from '@/features/notifications/api';
import type { WarrantyPushData } from '@/features/notifications/background-task';
import { inboxKeys } from '@/features/notifications/inbox';
import {
  getNotificationPermission,
  getPushTokenAsync,
  requestNotificationPermission,
  type NotificationPermission,
} from '@/features/notifications/push';
import { isSupabaseConfigured } from '@/lib/env';
import { useAuth } from '@/providers/auth-provider';

type NotificationsContextValue = {
  /** `null` until the first read of the system setting completes. */
  permission: NotificationPermission | null;
  /** Shows the system prompt; resolves to whether notifications are now allowed. */
  requestPermission: () => Promise<boolean>;
};

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

/**
 * Tracks the notification permission without ever prompting on its own; the
 * prompt only appears when the user chooses to turn reminders on. While
 * signed in and allowed, registers this device's push token, and removes it
 * on sign-out so a shared device stops notifying the previous account. Also
 * refreshes the inbox when a reminder arrives while the app is running.
 */
export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const [permission, setPermission] = useState<NotificationPermission | null>(null);
  const tokenRef = useRef<string | null>(null);

  // Re-read on every return to the app: the user may have changed it in
  // the system Settings app meanwhile.
  useEffect(() => {
    void getNotificationPermission().then(setPermission);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void getNotificationPermission().then(setPermission);
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    if (!session) {
      const token = tokenRef.current;
      if (token) {
        tokenRef.current = null;
        void deletePushToken(token).catch(() => {});
      }
      return;
    }
    if (permission !== 'granted') return;

    let cancelled = false;
    void (async () => {
      const token = await getPushTokenAsync();
      if (!token || cancelled) return;
      tokenRef.current = token;
      await upsertPushToken(token, Platform.OS).catch(() => {});
    })();

    return () => {
      cancelled = true;
    };
  }, [session, permission]);

  useEffect(() => {
    // Showing the reminder is the background task's job, in every app state.
    const subscription = Notifications.addNotificationReceivedListener((notification) => {
      const data = notification.request.content.data as Partial<WarrantyPushData> | undefined;
      // A reminder just landed, so the inbox and its badge are out of date.
      if (data?.title) void queryClient.invalidateQueries({ queryKey: inboxKeys.all });
    });
    return () => subscription.remove();
  }, [queryClient]);

  const value = useMemo<NotificationsContextValue>(
    () => ({
      permission,
      requestPermission: async () => {
        const next = await requestNotificationPermission();
        setPermission(next);
        return next === 'granted';
      },
    }),
    [permission]
  );

  return <NotificationsContext value={value}>{children}</NotificationsContext>;
}

export function useNotifications(): NotificationsContextValue {
  const context = use(NotificationsContext);
  if (!context) throw new Error('useNotifications must be used inside <NotificationsProvider>');
  return context;
}
