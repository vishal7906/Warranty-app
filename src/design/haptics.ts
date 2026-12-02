import * as Haptics from 'expo-haptics';

const quiet = () => {};
const android = process.env.EXPO_OS === 'android';

// Android's own feedback constants feel crisper than its vibrator-based
// impacts, so each moment maps to its native equivalent there.
const play = (ios: () => Promise<void>, androidType: Haptics.AndroidHaptics) =>
  (android ? Haptics.performAndroidHapticsAsync(androidType) : ios()).catch(quiet);

/** Haptics mark a moment the screen already shows; never decoration. */
export const haptics = {
  /** A choice changed: a tab, a segment, a checkbox. */
  selection: () => play(Haptics.selectionAsync, Haptics.AndroidHaptics.Segment_Tick),
  /** A primary action landed. */
  tap: () =>
    play(
      () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
      Haptics.AndroidHaptics.Virtual_Key
    ),
  /** A held press went through: firmer than a tap, for a step that can't be undone. */
  commit: () =>
    play(
      () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy),
      Haptics.AndroidHaptics.Long_Press
    ),
  success: () =>
    play(
      () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
      Haptics.AndroidHaptics.Confirm
    ),
  error: () =>
    play(
      () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
      Haptics.AndroidHaptics.Reject
    ),
};
