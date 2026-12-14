import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router";
import { Stack } from "expo-router/stack";
import { Observe, ObserveRoot, useObserve } from "expo-observe";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useRef, useState } from "react";
import { useColorScheme } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { LaunchSplash } from "@/components/launch-splash";
import { SetupRequired } from "@/components/setup-required";
import { usePalette } from "@/design";
import { PurchaseSync } from "@/features/purchases/sync";
import { UpdatePrompt } from "@/features/updates/update-prompt";
import { useOpenFromNotification } from "@/features/notifications/use-open-from-notification";
import { isSupabaseConfigured } from "@/lib/env";
import { AuthProvider, useAuth } from "@/providers/auth-provider";
import { NotificationsProvider, useNotifications } from "@/providers/notifications-provider";
import { QueryProvider } from "@/providers/query-provider";
import { useAppearance } from "@/store/appearance";
import { useOnboarding } from "@/store/onboarding";

SplashScreen.preventAutoHideAsync();

// Startup and screen-load timings only, with an anonymous per-install id.
// Route params are stripped from the screen metrics: some routes carry record
// ids, an email address (forgot-password) or auth tokens (reset links), and
// none of that should leave the device. No user attributes are ever set, and
// nothing in the app calls logEvent.
Observe.configure({
  integrations: {
    "expo-router": {
      filteredParams: ["id", "purchaseId", "claimId", "email", "token", "token_hash", "access_token", "refresh_token", "code", "type"],
    },
  },
});

function RootLayout() {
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
  const { markInteractive } = useObserve();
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

  // The first screen can be drawn: that is when the app counts as interactive.
  const marked = useRef(false);
  useEffect(() => {
    if (!ready || marked.current) return;
    marked.current = true;
    markInteractive();
  }, [ready, markInteractive]);

  // Anyone who has signed in here has seen the app; don't greet them again after sign-out.
  useEffect(() => {
    if (session && onboardingHydrated && !hasSeenWelcome) completeWelcome();
  }, [session, onboardingHydrated, hasSeenWelcome, completeWelcome]);

  // The launch animation starts at once, over the native splash, rather than
  // waiting for the session and settings to load: that wait can be long (a
  // stale session is refreshed over the network). It holds on its last frame
  // until `ready`, then opens onto the app. It stays the last child in every
  // case, so it is never remounted (which would restart it) when `ready` flips.
  const splash = launched ? null : <LaunchSplash ready={ready} onDone={() => setLaunched(true)} />;
  const app = !ready ? null : !isSupabaseConfigured ? (
    <SetupRequired />
  ) : (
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
            name="photo/[id]"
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
      {signedIn && !needsPrimer ? <UpdatePrompt /> : null}
      {/* Sends purchases changed offline once there is a connection. */}
      {signedIn ? <PurchaseSync /> : null}
    </>
  );

  return (
    <>
      {app}
      {splash}
    </>
  );
}

// Observe times the launch from the root component, so it wraps the layout.
export default ObserveRoot.wrap(RootLayout);
