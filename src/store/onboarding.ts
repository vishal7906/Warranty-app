import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

type OnboardingState = {
  /** The welcome screen shown before the first sign-in on this device. */
  hasSeenWelcome: boolean;
  /** The screen that asks to turn on reminders, shown once per device. */
  hasSeenNotificationPrimer: boolean;
  /** False until the persisted flags are read, so no screen flashes on launch. */
  hydrated: boolean;
  completeWelcome: () => void;
  completeNotificationPrimer: () => void;
};

export const useOnboarding = create<OnboardingState>()(
  persist(
    (set) => ({
      hasSeenWelcome: false,
      hasSeenNotificationPrimer: false,
      hydrated: false,
      completeWelcome: () => set({ hasSeenWelcome: true }),
      completeNotificationPrimer: () => set({ hasSeenNotificationPrimer: true }),
    }),
    {
      name: 'warranty-app/onboarding',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ hasSeenWelcome, hasSeenNotificationPrimer }) => ({
        hasSeenWelcome,
        hasSeenNotificationPrimer,
      }),
      onRehydrateStorage: () => () => useOnboarding.setState({ hydrated: true }),
    }
  )
);
