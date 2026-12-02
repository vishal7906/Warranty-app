import { Stack } from 'expo-router/stack';

import { useTheme } from '@/hooks/use-theme';

type TabRoot = 'index' | 'purchases' | 'settings';

const TITLES: Record<TabRoot, string> = {
  index: 'Warranties',
  purchases: 'Purchases',
  settings: 'Settings',
};

export default function SharedStackLayout({ segment }: { segment: string }) {
  const colors = useTheme();
  const screen = (segment.match(/\((.*)\)/)?.[1] ?? 'index') as TabRoot;

  // Large titles and a transparent header are iOS conventions. On Android the
  // transparent header would draw over the content, since the ScrollView's
  // `contentInsetAdjustmentBehavior` is iOS-only and cannot compensate.
  const platformHeader =
    process.env.EXPO_OS === 'ios'
      ? {
          headerTransparent: true,
          headerLargeTitle: true,
          headerLargeTitleShadowVisible: false,
          headerLargeStyle: { backgroundColor: 'transparent' },
          headerBlurEffect: 'none' as const,
        }
      : { headerStyle: { backgroundColor: colors.background } };

  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        // Resolved from the theme rather than PlatformColor('label'), which is
        // an iOS-only semantic color and fails to resolve on Android.
        headerTitleStyle: { color: colors.text },
        headerBackButtonDisplayMode: 'minimal',
        ...platformHeader,
      }}>
      {/* Each tab's own root screen comes first, so it is the stack's initial route.
          Screens built on the design system's Page draw their own headers. */}
      <Stack.Screen name={screen} options={{ headerShown: false, title: TITLES[screen] }} />
      <Stack.Screen name="purchase/[id]" options={{ headerShown: false }} />
      {screen !== 'purchases' ? (
        <Stack.Screen name="purchases" options={{ headerShown: false }} />
      ) : null}
      <Stack.Screen name="notifications" options={{ headerShown: false, title: 'Notifications' }} />
      <Stack.Screen name="profile" options={{ headerShown: false, title: 'Profile' }} />
      <Stack.Screen name="reminders" options={{ headerShown: false, title: 'Reminders' }} />
      <Stack.Screen name="categories" options={{ headerShown: false, title: 'Categories' }} />
    </Stack>
  );
}
