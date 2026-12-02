import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** The floating tab bar: its capsule's height, and the gap under it on screens with no bottom inset. */
export const TAB_BAR = { height: 60, gap: 8 } as const;

/**
 * The most of the bottom inset the bar keeps on iOS. The home indicator is
 * drawn over content and reaches about 13pt up, so this leaves a clear gap
 * above it while letting the bar sit lower than the full 34pt inset.
 */
const IOS_INDICATOR_CLEAR = 24;

/**
 * How far the bar's bottom edge stands off the screen's bottom. On iOS it
 * sits partly in the home indicator's inset, never on the indicator. On
 * Android it rests on the navigation bar, never in it: the system draws its
 * buttons and gesture handle there, over the app.
 */
export function tabBarBottom(insetBottom: number): number {
  if (insetBottom <= 0) return TAB_BAR.gap;
  return process.env.EXPO_OS === 'ios' ? Math.min(insetBottom, IOS_INDICATOR_CLEAR) : insetBottom;
}

/**
 * How much of a tab screen's bottom the floating tab bar covers, so lists
 * and pages can pad their last row clear of it.
 */
export function useTabBarSpace() {
  const insets = useSafeAreaInsets();
  return tabBarBottom(insets.bottom) + TAB_BAR.height;
}
