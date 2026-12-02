import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { Easing, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useNotifications } from '@/providers/notifications-provider';
import { useOnboarding } from '@/store/onboarding';

const appIcon = require('@/assets/images/icon.png');
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

/**
 * Asks for notification permission with context first, since the system
 * prompt can only be shown once. Shown once per device, right after the
 * first sign-in; either choice moves on for good.
 */
export default function NotificationPrimerScreen() {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { requestPermission } = useNotifications();
  const completeNotificationPrimer = useOnboarding((state) => state.completeNotificationPrimer);
  const [busy, setBusy] = useState(false);

  async function turnOn() {
    setBusy(true);
    const granted = await requestPermission().catch(() => false);
    if (granted && process.env.EXPO_OS === 'ios') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    completeNotificationPrimer();
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'center',
          gap: Spacing.five,
          paddingTop: insets.top + Spacing.five,
          paddingBottom: Spacing.four,
          paddingHorizontal: Spacing.four,
          maxWidth: MaxContentWidth,
          width: '100%',
          alignSelf: 'center',
        }}>
        {/* A preview of what a reminder looks like, so the request isn't abstract. */}
        <Animated.View
          entering={FadeInDown.duration(450).delay(100).easing(EASE_OUT)}
          accessible
          accessibilityLabel="Example notification: Warranty expiring soon. Your Sony headphones warranty expires in 7 days."
          style={{
            gap: Spacing.one,
            padding: Spacing.three,
            backgroundColor: colors.backgroundElement,
            borderRadius: Radius.card + 6,
            borderCurve: 'continuous',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.12)',
          }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.two }}>
            <Image source={appIcon} style={{ width: 20, height: 20, borderRadius: 5 }} />
            <Text style={{ flex: 1, color: colors.textSecondary, fontSize: 13, fontWeight: '500' }}>
              WARRANTY MANAGER
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13 }}>now</Text>
          </View>
          <Text style={{ color: colors.text, fontSize: 15, fontWeight: '600' }}>Warranty expiring soon</Text>
          <Text style={{ color: colors.text, fontSize: 15 }}>
            Your Sony headphones warranty expires in 7 days.
          </Text>
        </Animated.View>

        <View style={{ gap: Spacing.three }}>
          <Text
            accessibilityRole="header"
            style={{ color: colors.text, fontSize: 28, fontWeight: '700', letterSpacing: -0.3, textAlign: 'center' }}>
            Know before a warranty ends
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: 17, lineHeight: 24, textAlign: 'center' }}>
            We’ll remind you 30, 7 and 1 day before a warranty runs out, so there’s time to claim a
            repair or replacement.
          </Text>
        </View>
      </ScrollView>

      <View
        style={{
          gap: Spacing.two,
          paddingHorizontal: Spacing.four,
          paddingTop: Spacing.three,
          paddingBottom: insets.bottom + Spacing.two,
          maxWidth: MaxContentWidth,
          width: '100%',
          alignSelf: 'center',
        }}>
        <Button title="Turn On Reminders" onPress={turnOn} loading={busy} />
        <Pressable
          accessibilityRole="button"
          onPress={completeNotificationPrimer}
          disabled={busy}
          hitSlop={4}
          style={({ pressed }) => ({
            minHeight: 44,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.6 : 1,
          })}>
          <Text style={{ color: colors.tint, fontSize: 17 }}>Not Now</Text>
        </Pressable>
      </View>
    </View>
  );
}
