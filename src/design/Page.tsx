import { useScrollToTop } from 'expo-router';
import { type ReactElement, type ReactNode, type RefObject } from 'react';
import { type RefreshControlProps, type ScrollView, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FloatingBack } from './Button';
import { usePalette } from './palette';
import { ScreenEdge } from './ScreenEdge';
import { useTabBarSpace } from './tabBar';
import { GUTTER, TOP_BAR, duration, ease } from './tokens';
import { Txt } from './Txt';

type PageProps = {
  /** A large title that scrolls with the content. */
  title?: string;
  /** One line under the large title. */
  subtitle?: ReactNode;
  /**
   * Off for pages whose content already says what they are (a purchase opens
   * on its own name). The compact title still fades into the bar once the
   * page's own header has scrolled by.
   */
  showLargeTitle?: boolean;
  /** Pushed screens: a floating round back button, top left. */
  onBack?: () => void;
  /** Round buttons on the top right, over the content. */
  actions?: ReactNode;
  /** Tab screens: room is kept at the bottom for the floating tab bar. */
  inTabs?: boolean;
  refreshControl?: ReactElement<RefreshControlProps>;
  contentStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/**
 * A screen's frame: the content scrolls under the status bar and softens
 * there instead of meeting a header bar, the way the YourGPT app does. With
 * a back button or actions there is a 44pt bar for them, and once the page's
 * title has scrolled away a compact one fades into it. Tab screens scroll
 * back to the top when their tab is tapped again.
 */
export function Page({
  title,
  subtitle,
  showLargeTitle = true,
  onBack,
  actions,
  inTabs = false,
  refreshControl,
  contentStyle,
  children,
}: PageProps) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const tabBarSpace = useTabBarSpace();
  const ref = useAnimatedRef<Animated.ScrollView>();
  // An animated ref is a ref to the same scroll view, which is all this needs.
  useScrollToTop(ref as unknown as RefObject<ScrollView>);

  const hasBar = !!onBack || !!actions;
  const top = insets.top + (hasBar ? TOP_BAR : 0);
  const showCompact = hasBar && !!title;

  // The compact title fades in once the page has scrolled past its own
  // header. Only the crossing is acted on, so scrolling does no per-frame work.
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.set(e.contentOffset.y);
  });
  const threshold = showLargeTitle ? 44 : 120;
  const compactShown = useSharedValue(0);
  useAnimatedReaction(
    () => scrollY.get() > threshold,
    (past, before) => {
      if (past !== before) {
        compactShown.set(withTiming(past ? 1 : 0, { duration: past ? duration.swap : duration.exit, easing: ease.out }));
      }
    }
  );
  const compactStyle = useAnimatedStyle(() => ({
    opacity: compactShown.get(),
    transform: [{ translateY: (1 - compactShown.get()) * 4 }],
  }));

  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      <Animated.ScrollView
        ref={ref}
        onScroll={showCompact ? onScroll : undefined}
        scrollEventThrottle={16}
        contentInsetAdjustmentBehavior="never"
        // A tap on a button while a field is focused presses it, rather
        // than only putting the keyboard away.
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={refreshControl}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: top + (hasBar ? 6 : 12),
            paddingBottom: (inTabs ? tabBarSpace : insets.bottom) + 28,
          },
          contentStyle,
        ]}>
        {title && showLargeTitle ? (
          <View style={styles.titleBlock}>
            <Txt variant="largeTitle" accessibilityRole="header">
              {title}
            </Txt>
            {subtitle ? (
              <Txt variant="body" tone="ink2">
                {subtitle}
              </Txt>
            ) : null}
          </View>
        ) : null}
        {children}
      </Animated.ScrollView>
      <ScreenEdge side="top" hold={top} />

      {hasBar ? (
        <View pointerEvents="box-none" style={[styles.bar, { top: insets.top, height: TOP_BAR }]}>
          {showCompact ? (
            <Animated.View pointerEvents="none" style={[styles.compact, compactStyle]}>
              <Txt variant="headline" numberOfLines={1}>
                {title}
              </Txt>
            </Animated.View>
          ) : null}
          {actions ? <View style={styles.actions}>{actions}</View> : null}
        </View>
      ) : null}
      {onBack ? <FloatingBack onPress={onBack} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: GUTTER,
    gap: 28,
  },
  titleBlock: {
    gap: 6,
    marginBottom: 4,
  },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 9,
    justifyContent: 'center',
  },
  compact: {
    alignSelf: 'center',
    maxWidth: '56%',
  },
  actions: {
    position: 'absolute',
    right: GUTTER - 4,
    flexDirection: 'row',
    gap: 8,
  },
});
