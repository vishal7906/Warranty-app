import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

export type NotificationPermission = "granted" | "denied" | "undetermined" | "unsupported";

export const ANDROID_CHANNEL_ID = "default";

/**
 * Creates the channel reminders are shown on. Android 13+ also only shows the
 * permission prompt once a channel exists. Safe to call repeatedly; after the
 * first call Android only applies a changed name.
 */
export async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
    name: "Warranty reminders",
    // HIGH is what lets a reminder appear as a banner rather than only in the shade.
    importance: Notifications.AndroidImportance.HIGH,
  });
}

/** The current permission, without ever prompting. */
export async function getNotificationPermission(): Promise<NotificationPermission> {
  if (process.env.EXPO_OS === "web") return "unsupported";
  try {
    const { status } = await Notifications.getPermissionsAsync();
    return status as NotificationPermission;
  } catch {
    return "unsupported";
  }
}

/** Shows the system prompt (or returns the existing answer if the user already gave one). */
export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (process.env.EXPO_OS === "web") return "unsupported";
  await ensureAndroidChannel();
  const { status } = await Notifications.requestPermissionsAsync();
  return status as NotificationPermission;
}

/**
 * This device's Expo push token, or `null` where none can be issued (iOS
 * simulators, Android emulators without Google Play, web, or a missing EAS
 * project id). Only call once permission is granted; it never prompts.
 */
export async function getPushTokenAsync(): Promise<string | null> {
  // Android emulators with Google Play receive FCM like a phone; iOS
  // simulators can't get a push token.
  if (!Device.isDevice && Platform.OS !== "android") return null;
  await ensureAndroidChannel();

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) {
    console.warn("No EAS projectId configured; cannot fetch an Expo push token.");
    return null;
  }

  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    return token;
  } catch (error) {
    console.warn("Couldn't get an Expo push token.", error);
    return null;
  }
}
