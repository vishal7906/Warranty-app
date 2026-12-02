import type { ReactNode } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { LayoutAnimationConfig, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BRAND,
  FloatingBack,
  FormScroll,
  GUTTER,
  Icon,
  ScreenEdge,
  TOP_BAR,
  TextLink,
  Txt,
  duration,
  ease,
  usePalette,
} from '@/design';

// The footer glides with the form when an error or a notice opens above it.
const glide = LinearTransition.duration(duration.swap).easing(ease.out);

/**
 * The frame every signed-out screen shares: an optional floating back button,
 * a large title with a line of detail, the form, and a footer. The form keeps
 * the focused field above the keyboard, and content scrolls under soft edges
 * rather than a header bar, the same on iOS and Android.
 */
export function AuthScreen({
  title,
  detail,
  onBack,
  mark = false,
  footer,
  children,
}: {
  title: string;
  detail: ReactNode;
  onBack?: () => void;
  /** The app's mark above the title: for the screen that opens the app. */
  mark?: boolean;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const top = insets.top + TOP_BAR;

  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      <FormScroll
        keyboardDismissMode={process.env.EXPO_OS === 'ios' ? 'interactive' : 'on-drag'}
        showsVerticalScrollIndicator={false}
        style={styles.root}
        contentContainerStyle={[styles.content, { paddingTop: top + 12, paddingBottom: insets.bottom + 28 }]}>
        {mark ? <AppMark size={52} style={styles.mark} /> : null}
        <Txt variant="display" accessibilityRole="header">
          {title}
        </Txt>
        <Txt variant="body" tone="ink2" style={styles.detail}>
          {detail}
        </Txt>
        {/* Everything is simply there when the screen opens; only later
            changes (an error, a sent link) animate. */}
        <LayoutAnimationConfig skipEntering>
          <View style={styles.form}>{children}</View>
        </LayoutAnimationConfig>
        {footer ? (
          <Animated.View layout={glide} style={styles.footer}>
            {footer}
          </Animated.View>
        ) : null}
      </FormScroll>

      <ScreenEdge side="top" hold={top} />
      <ScreenEdge side="bottom" hold={insets.bottom} />
      {onBack ? <FloatingBack onPress={onBack} /> : null}
    </View>
  );
}

/** The app's mark: the warranty shield on the brand gradient. The tick is cut in the gradient's middle colour. */
export function AppMark({ size, style }: { size: number; style?: StyleProp<ViewStyle> }) {
  const p = usePalette();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.appMark,
        {
          width: size,
          height: size,
          borderRadius: size * 0.28,
          experimental_backgroundImage: `linear-gradient(180deg, ${p.solidTop}, ${p.solidBottom})`,
        },
        style,
      ]}>
      <Icon name="warrantyFill" size={size * 0.56} color={p.onSolid} knockout={BRAND} />
    </View>
  );
}

/** "or", between two ways in. */
export function OrDivider() {
  const p = usePalette();
  return (
    <View style={styles.divider}>
      <View style={[styles.rule, { backgroundColor: p.line }]} />
      <Txt variant="caption" tone="ink3">
        or
      </Txt>
      <View style={[styles.rule, { backgroundColor: p.line }]} />
    </View>
  );
}

/** A grey question and a link that answers it: "New here? Create an account". */
export function SwitchLink({ prompt, title, onPress }: { prompt: string; title: string; onPress: () => void }) {
  return (
    <View style={styles.switchLink}>
      <Txt variant="callout" tone="ink2">
        {prompt}
      </Txt>
      <TextLink title={title} onPress={onPress} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    paddingHorizontal: GUTTER,
  },
  mark: {
    marginBottom: 20,
  },
  detail: {
    marginTop: 8,
    maxWidth: 360,
  },
  form: {
    marginTop: 28,
    gap: 16,
  },
  footer: {
    marginTop: 28,
  },
  appMark: {
    alignItems: 'center',
    justifyContent: 'center',
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rule: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  switchLink: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
});
