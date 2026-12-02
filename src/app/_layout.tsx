import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router";
import { Stack } from "expo-router/stack";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useState } from "react";
import { useColorScheme } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { LaunchSplash } from "@/components/launch-splash";
import { SetupRequired } from "@/components/setup-required";
import { usePalette } from "@/design";
import { useOpenFromNotification } from "@/features/notifications/use-open-from-notification";
import { isSupabaseConfigured } from "@/lib/env";
import { AuthProvider, useAuth } from "@/providers/auth-provider";
import { NotificationsProvider, useNotifications } from "@/providers/notifications-provider";
import { QueryProvider } from "@/providers/query-provider";
import { useAppearance } from "@/store/appearance";
import { useOnboarding } from "@/store/onboarding";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const p = usePalette();
  const base = colorScheme === "dark" ? DarkTheme : DefaultTheme;
  // Navigation surfaces take the design system's page colour, so a screen
  // never shows another grey behind it mid-transition.
  const theme = useMemo(
    () => ({ ...base, colors: { ...base.colors, background: p.bg, card: p.bg, text: p.ink, border: p.line, primary: p.solid } }),
    [base, p],
  );

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* Dark icons on light pages and light on dark, on both platforms.
          Without it Android kept whatever the last window used. */}
      <StatusBar style="auto" />
      <ThemeProvider value={theme}>
        <QueryProvider>
          <AuthProvider>
            <NotificationsProvider>
              <RootNavigator />
            </NotificationsProvider>
          </AuthProvider>
        </QueryProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const { session, isLoading, isRecoveringPassword } = useAuth();
  const { permission } = useNotifications();
  const onboardingHydrated = useOnboarding((state) => state.hydrated);
  const appearanceHydrated = useAppearance((state) => state.hydrated);
  const hasSeenWelcome = useOnboarding((state) => state.hasSeenWelcome);
  const hasSeenNotificationPrimer = useOnboarding((state) => state.hasSeenNotificationPrimer);
  const completeWelcome = useOnboarding((state) => state.completeWelcome);

  const signedIn = Boolean(session) && !isRecoveringPassword;
  const needsPrimer = signedIn && permission === "undetermined" && !hasSeenNotificationPrimer;
  // Held on the splash until every guard below can be decided, so launch
  // never flashes a screen the user is about to be moved off.
  const ready = !isLoading && onboardingHydrated && appearanceHydrated && (!session || permission !== null);

  // The animated launch plays once, over the first screen, then goes for good.
  const [launched, setLaunched] = useState(false);

  useOpenFromNotification(signedIn && !needsPrimer);

  // Anyone who has signed in here has seen the app; don't greet them again after sign-out.
  useEffect(() => {
    if (session && onboardingHydrated && !hasSeenWelcome) completeWelcome();
  }, [session, onboardingHydrated, hasSeenWelcome, completeWelcome]);

  // Until then the native splash stays up; LaunchSplash takes over from it.
  if (!ready) return null;
  const splash = launched ? null : <LaunchSplash onDone={() => setLaunched(true)} />;

  if (!isSupabaseConfigured) {
    return (
      <>
        <SetupRequired />
        {splash}
      </>
    );
  }

  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={signedIn && !needsPrimer}>
          <Stack.Screen name="(tabs)" />
          {/* Full-screen and drawn by the app (its own bar and Close), sliding
              up the same way on iOS and Android rather than as a native sheet. */}
          <Stack.Screen
            name="receipt/[id]"
            options={{
              presentation: "fullScreenModal",
              animation: "slide_from_bottom",
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="edit-purchase/[id]"
            options={{
              presentation: "fullScreenModal",
              animation: "slide_from_bottom",
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="claim-form"
            options={{
              presentation: "fullScreenModal",
              animation: "slide_from_bottom",
              headerShown: false,
            }}
          />
        </Stack.Protected>

        <Stack.Protected guard={needsPrimer}>
          <Stack.Screen name="notification-primer" />
        </Stack.Protected>

        <Stack.Protected guard={Boolean(session) && isRecoveringPassword}>
          <Stack.Screen name="reset-password" />
        </Stack.Protected>

        <Stack.Protected guard={!session && !hasSeenWelcome}>
          <Stack.Screen name="welcome" />
        </Stack.Protected>

        {/* Signed-out screens draw their own title and back button (AuthScreen),
            so they look the same on iOS and Android. */}
        <Stack.Protected guard={!session && hasSeenWelcome}>
          <Stack.Screen name="sign-in" />
          <Stack.Screen name="sign-up" />
          <Stack.Screen name="forgot-password" />
        </Stack.Protected>
      </Stack>
      {splash}
    </>
  );
}
