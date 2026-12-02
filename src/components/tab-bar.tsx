import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Icon,
  type IconName,
  PressScale,
  TAB_BAR,
  tabBarBottom,
  Txt,
  duration,
  ease,
  font,
  rgba,
  usePalette,
} from '@/design';
import { useAddPurchase } from '@/store/add-purchase';

const TABS: Record<string, { label: string; icon: IconName; iconOn: IconName }> = {
  '(index)': { label: 'Warranties', icon: 'warranty', iconOn: 'warrantyFill' },
  '(purchases)': { label: 'Purchases', icon: 'purchases', iconOn: 'purchasesFill' },
  '(settings)': { label: 'Settings', icon: 'settings', iconOn: 'settingsFill' },
};

/** Each tab's slot: the capsule is just these, side by side. */
const SLOT = 84;
/** The lens sits this far inside the capsule. */
const INSET = 4;
/** The lens moving to a tapped tab: a touch of overshoot, like glass settling. */
const LENS = { stiffness: 380, damping: 33, mass: 1 };
const REVEAL = { duration: duration.swap, easing: ease.out };
const HIDE = { duration: duration.exit, easing: ease.out };
const GLYPH = 22;
/** The page fade under the bar clears over this much above the safe area. */
const FADE = 28;

/**
 * The app's own tab bar, drawn the same on iOS and Android: a rounded
 * capsule floating over the page, only as wide as its tabs, with a lens
 * behind the selected one, and the add button standing beside it so adding
 * a purchase is one tap from every tab. The selected tab's icon turns to its
 * filled cut and its colour to the brand's, as crossfades, so nothing moves
 * but the lens. It steps away while the keyboard is up and on screens pushed
 * inside a tab, which have the whole height to themselves.
 */
export function TabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardShown();
  const openAdd = useAddPurchase((s) => s.show);

  const routes = state.routes.filter((route) => TABS[route.name]);
  const focused = state.routes[state.index];
  const index = Math.max(0, routes.findIndex((route) => route.key === focused?.key));
  // A screen pushed inside the tab (a purchase's details) hides the bar.
  const nestedDeep = (focused?.state?.index ?? 0) > 0;
  const hidden = keyboard || nestedDeep;

  // The lens starts in place and only animates for a real change of tab.
  const x = useSharedValue(index * SLOT);
  const stretch = useSharedValue(1);
  const placed = useRef(index);
  useEffect(() => {
    if (placed.current === index) return;
    placed.current = index;
    x.set(withSpring(index * SLOT, LENS));
    stretch.set(withSequence(withTiming(1.06, { duration: 90, easing: ease.out }), withSpring(1, LENS)));
  }, [index, x, stretch]);
  const lens = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { scaleX: stretch.get() }],
  }));

  // Out of the way: down and faded, then back the same way.
  const away = useSharedValue(hidden ? 1 : 0);
  useEffect(() => {
    away.set(withTiming(hidden ? 1 : 0, hidden ? HIDE : REVEAL));
  }, [hidden, away]);
  const shown = useAnimatedStyle(() => ({
    opacity: 1 - away.get(),
    transform: [{ translateY: away.get() * 28 }],
  }));

  const under = tabBarBottom(insets.bottom);
  const lift = p.dark ? 0.45 : 0.1;

  return (
    <Animated.View pointerEvents={hidden ? 'none' : 'box-none'} style={[styles.root, shown]}>
      <View
        pointerEvents="none"
        style={[
          styles.fade,
          {
            height: under + TAB_BAR.height / 2 + FADE,
            experimental_backgroundImage: `linear-gradient(0deg, ${p.bg} 0%, ${p.bg} ${Math.round(
              (under / (under + TAB_BAR.height / 2 + FADE)) * 100
            )}%, ${rgba(p.bg, 0)} 100%)`,
          },
        ]}
      />
      <View style={[styles.bar, { marginBottom: under }]}>
        <View
          accessibilityRole="tablist"
          style={[
            styles.capsule,
            {
              backgroundColor: p.card,
              borderColor: p.line,
              boxShadow: `0px 8px 24px rgba(0, 0, 0, ${lift})`,
            },
          ]}>
          <Animated.View
            style={[styles.lens, { width: SLOT, backgroundColor: rgba(p.ink, p.dark ? 0.12 : 0.065) }, lens]}
          />
          {routes.map((route) => {
            const tab = TABS[route.name];
            const isFocused = route.key === focused?.key;
            const onPress = () => {
              const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name, route.params);
              }
            };
            return (
              <Tab
                key={route.key}
                label={tab.label}
                icon={tab.icon}
                iconOn={tab.iconOn}
                focused={isFocused}
                testID={descriptors[route.key]?.options.tabBarButtonTestID}
                onPress={onPress}
                onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
              />
            );
          })}
        </View>

        <PressScale
          onPress={openAdd}
          haptic="tap"
          scaleTo={0.92}
          overlay={{ color: 'rgba(0, 0, 0, 0.16)', radius: TAB_BAR.height / 2 }}
          accessibilityRole="button"
          accessibilityLabel="Add purchase"
          style={[styles.add, { boxShadow: `0px 8px 20px ${rgba(p.solidBottom, p.dark ? 0.5 : 0.32)}` }]}>
          <View
            style={[
              StyleSheet.absoluteFill,
              styles.addFace,
              { experimental_backgroundImage: `linear-gradient(180deg, ${p.solidTop}, ${p.solidBottom})` },
            ]}
          />
          <Icon name="add" size={26} color={p.onSolid} strokeWidth={2} />
        </PressScale>
      </View>
    </Animated.View>
  );
}

function Tab({
  label,
  icon,
  iconOn,
  focused,
  testID,
  onPress,
  onLongPress,
}: {
  label: string;
  icon: IconName;
  iconOn: IconName;
  focused: boolean;
  testID?: string;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const p = usePalette();
  const on = useSharedValue(focused ? 1 : 0);
  useEffect(() => {
    on.set(withTiming(focused ? 1 : 0, focused ? REVEAL : HIDE));
  }, [focused, on]);

  // Outline to filled, and grey to brand, as crossfades: colour itself never animates.
  const outline = useAnimatedStyle(() => ({ opacity: 1 - on.get() }));
  const filled = useAnimatedStyle(() => ({ opacity: on.get() }));

  return (
    <PressScale
      scaleTo={0.92}
      onPress={onPress}
      onLongPress={onLongPress}
      testID={testID}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      style={styles.tab}>
      <View style={styles.glyph}>
        <Animated.View style={[StyleSheet.absoluteFill, outline]}>
          <Icon name={icon} size={GLYPH} color={p.ink2} strokeWidth={1.7} />
        </Animated.View>
        <Animated.View style={filled}>
          <Icon name={iconOn} size={GLYPH} color={p.solid} knockout={p.card} />
        </Animated.View>
      </View>
      <View style={styles.name} pointerEvents="none">
        <Animated.View style={[StyleSheet.absoluteFill, styles.center, outline]}>
          <Txt numberOfLines={1} maxFontSizeMultiplier={1.2} style={[styles.label, { color: p.ink2 }]}>
            {label}
          </Txt>
        </Animated.View>
        <Animated.View style={filled}>
          <Txt numberOfLines={1} maxFontSizeMultiplier={1.2} style={[styles.label, { color: p.solid }]}>
            {label}
          </Txt>
        </Animated.View>
      </View>
    </PressScale>
  );
}

/** Whether the keyboard is up, from as early as each platform says so. */
function useKeyboardShown() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const ios = process.env.EXPO_OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setShown(true));
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setShown(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return shown;
}

const styles = StyleSheet.create({
  // Floats over the screens: the navigator gives it no room of its own, and
  // screens pad by useTabBarSpace() instead.
  root: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
  },
  fade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  capsule: {
    flexDirection: 'row',
    height: TAB_BAR.height,
    padding: INSET,
    borderRadius: TAB_BAR.height / 2,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  lens: {
    position: 'absolute',
    top: INSET,
    bottom: INSET,
    left: INSET,
    borderRadius: (TAB_BAR.height - INSET * 2) / 2,
    borderCurve: 'continuous',
  },
  tab: {
    width: SLOT,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  glyph: {
    width: GLYPH,
    height: GLYPH,
  },
  name: {
    alignSelf: 'stretch',
    height: 14,
    alignItems: 'center',
  },
  center: {
    alignItems: 'center',
  },
  label: {
    ...font('500'),
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.1,
  },
  add: {
    width: TAB_BAR.height,
    height: TAB_BAR.height,
    borderRadius: TAB_BAR.height / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addFace: {
    borderRadius: TAB_BAR.height / 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
});
