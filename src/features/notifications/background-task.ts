import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';

import { ANDROID_CHANNEL_ID, ensureAndroidChannel } from '@/features/notifications/push';

/**
 * All our pushes are data-only (no title/body of their own) so the platform
 * never shows anything automatically. `title`/`body` are carried inside
 * `data` instead, and this task presents them as a local notification. A
 * data-only push runs the task whether the app is in the foreground, in the
 * background or killed, so this is the one place a reminder is shown.
 */
export type WarrantyPushData = {
  type: 'warranty_expiring' | 'return_window_closing';
  purchaseId: string;
  productName: string;
  daysRemaining: number;
  title: string;
  body: string;
};

export const PUSH_BACKGROUND_TASK = 'warranty-push-background-task';

Notifications.setNotificationHandler({
  // The data-only push itself also reaches this handler while the app is
  // open. It has no title, so it would show as a blank notification next to
  // the one this task presents.
  handleNotification: async (notification) => {
    const show = Boolean(notification.request.content.title);
    return {
      shouldShowBanner: show,
      shouldShowList: show,
      shouldPlaySound: false,
      shouldSetBadge: false,
    };
  },
});

TaskManager.defineTask(PUSH_BACKGROUND_TASK, async ({ data, error }) => {
  if (error) return;

  const dataString = (data as { data?: { dataString?: string } })?.data?.dataString;
  if (!dataString) return;

  let payload: WarrantyPushData;
  try {
    payload = JSON.parse(dataString);
  } catch {
    return;
  }
  if (!payload?.title) return;

  // The app may have been started just for this push, before anything else
  // created the channel.
  await ensureAndroidChannel();
  await Notifications.scheduleNotificationAsync({
    content: { title: payload.title, body: payload.body, data: payload },
    trigger: { channelId: ANDROID_CHANNEL_ID },
  });
});

// Registered at module scope from the app's entry file (index.js) rather than
// in a component, since TaskManager requires background tasks to be defined
// before the app finishes loading. Unsupported platforms (e.g. web) reject;
// that's expected and safe to ignore.
Notifications.registerTaskAsync(PUSH_BACKGROUND_TASK).catch(() => {});
