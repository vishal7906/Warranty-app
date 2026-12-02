import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppMark } from '@/components/auth/auth-screen';
import { Button, GUTTER, Icon, type IconName, Txt, duration, ease, radius, usePalette } from '@/design';
import { useOnboarding } from '@/store/onboarding';

const FEATURES: { icon: IconName; title: string; body: string }[] = [
  {
    icon: 'camera',
    title: 'Scan a receipt',
    body: 'Snap the bill and the product, price and dates fill themselves in.',
  },
  {
    icon: 'bell',
    title: 'Reminders before it ends',
    body: 'Get a heads-up 30, 7 and 1 day before a warranty runs out.',
  },
  {
    icon: 'document',
    title: 'Everything in one place',
    body: 'Find the invoice in seconds when it’s time to make a claim.',
  },
];

const arrive = (delay: number) => FadeInDown.duration(duration.enter + 80).delay(delay).easing(ease.out);

/** First launch only. Continuing leaves it for good; back can't return here. */
export default function WelcomeScreen() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const completeWelcome = useOnboarding((state) => state.completeWelcome);

  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 32 }]}>
        <Animated.View entering={arrive(0)} style={styles.hero}>
          <AppMark size={72} />
          <Txt variant="display" accessibilityRole="header" style={styles.center}>
            Welcome to{'\n'}Warranty Manager
          </Txt>
          <Txt variant="body" tone="ink2" style={[styles.center, styles.lede]}>
            Your receipts and warranties, kept safe and on time.
          </Txt>
        </Animated.View>

        <View style={styles.features}>
          {FEATURES.map((feature, index) => (
            <Animated.View key={feature.title} entering={arrive(120 + index * 80)} style={styles.feature}>
              <View style={[styles.tile, { backgroundColor: p.accentSoft }]}>
                <Icon name={feature.icon} size={22} color={p.solid} strokeWidth={1.7} />
              </View>
              <View style={styles.featureText}>
                <Txt variant="bodyStrong">{feature.title}</Txt>
                <Txt variant="callout" tone="ink2">
                  {feature.body}
                </Txt>
              </View>
            </Animated.View>
          ))}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Button title="Get started" onPress={completeWelcome} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: 36,
    paddingHorizontal: GUTTER,
    paddingBottom: 24,
  },
  hero: {
    alignItems: 'center',
    gap: 20,
  },
  center: {
    textAlign: 'center',
  },
  lede: {
    marginTop: -10,
    maxWidth: 320,
  },
  features: {
    gap: 20,
  },
  feature: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  tile: {
    width: 44,
    height: 44,
    borderRadius: radius.tile,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureText: {
    flex: 1,
    gap: 2,
  },
  footer: {
    paddingHorizontal: GUTTER,
    paddingTop: 12,
  },
});
