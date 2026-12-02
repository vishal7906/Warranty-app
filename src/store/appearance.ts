import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type AppearanceMode = 'system' | 'light' | 'dark';

/**
 * Sets the app's own light or dark override, so `useColorScheme` (and with
 * it the palette, the status bar and the keyboard) follow the choice.
 * "system" hands it back to the phone's setting.
 */
function apply(mode: AppearanceMode) {
  Appearance.setColorScheme(mode === 'system' ? 'unspecified' : mode);
}

type AppearanceState = {
  mode: AppearanceMode;
  /** False until the saved choice is read and applied, so launch never flashes the other theme. */
  hydrated: boolean;
  setMode: (mode: AppearanceMode) => void;
};

export const useAppearance = create<AppearanceState>()(
  persist(
    (set) => ({
      mode: 'system',
      hydrated: false,
      setMode: (mode) => {
        apply(mode);
        set({ mode });
      },
    }),
    {
      name: 'warranty-app/appearance',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ mode }) => ({ mode }),
      onRehydrateStorage: () => (state) => {
        apply(state?.mode ?? 'system');
        useAppearance.setState({ hydrated: true });
      },
    }
  )
);
