import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptics } from './haptics';
import { Icon, type IconName } from './icons';
import { usePalette } from './palette';
import { GUTTER, duration, ease, radius } from './tokens';
import { Txt } from './Txt';

export type MenuAction = {
  key: string;
  label: string;
  icon: IconName;
  destructive?: boolean;
};
export type MenuAnchor = {
  x: number;
  y: number;
  width: number;
  height: number;
};

const WIDTH = 236;
const ROW = 48;
const GAP = 8;

/** Where `ref`'s view sits on screen, for a `Menu` to open from. */
export function measureAnchor(ref: RefObject<View | null>, then: (anchor: MenuAnchor) => void) {
  ref.current?.measureInWindow((x, y, width, height) => then({ x, y, width, height }));
}

/**
 * A short list of actions that opens from what was tapped: under it, or over
 * it when there's no room below, growing out of it. Tapping outside closes it.
 * A choice is reported once the menu has fully gone, so it can open a system
 * picker, which iOS won't present while another window is still closing.
 */
export function Menu({
  anchor,
  actions,
  align = 'start',
  onClose,
  onSelect,
}: {
  /** Open while set: the tapped view's place on screen, from `measureAnchor`. */
  anchor: MenuAnchor | null;
  actions: MenuAction[];
  /** Line the menu up with the anchor's left edge, or centre it under it. */
  align?: 'start' | 'center';
  /** The menu has closed, whether or not something was chosen. */
  onClose: () => void;
  onSelect: (key: string) => void;
}) {
  const p = usePalette();
  const window = useWindowDimensions();
  // Where the menu is drawn, kept while it closes so it doesn't jump. Taken
  // from a new anchor only: the old one is still set while the menu closes,
  // and taking it again would reopen the menu.
  const [shown, setShown] = useState<MenuAnchor | null>(anchor);
  const [received, setReceived] = useState<MenuAnchor | null>(anchor);
  const chosen = useRef<string | null>(null);
  const progress = useSharedValue(0);

  if (anchor !== received) {
    setReceived(anchor);
    if (anchor) setShown(anchor);
  }

  useEffect(() => {
    if (!anchor) return;
    haptics.tap();
    progress.set(withTiming(1, { duration: duration.swap, easing: ease.out }));
  }, [anchor, progress]);

  const deliver = useCallback(() => {
    const key = chosen.current;
    chosen.current = null;
    onClose();
    if (key) onSelect(key);
  }, [onClose, onSelect]);

  const finish = useCallback(() => {
    setShown(null);
    // iOS says when the window has really gone (onDismiss); Android has no wait.
    if (process.env.EXPO_OS !== 'ios') deliver();
  }, [deliver]);

  const close = useCallback(
    (key: string | null) => {
      chosen.current = key;
      progress.set(
        withTiming(0, { duration: duration.exit, easing: ease.out }, (done) => {
          if (done) scheduleOnRN(finish);
        })
      );
    },
    [finish, progress]
  );

  const height = actions.length * ROW;
  const below = shown ? shown.y + shown.height + GAP + height < window.height - GUTTER * 2 : true;
  const left = shown
    ? Math.min(Math.max(align === 'center' ? shown.x + shown.width / 2 - WIDTH / 2 : shown.x, GUTTER), window.width - GUTTER - WIDTH)
    : 0;
  const top = shown ? (below ? shown.y + shown.height + GAP : shown.y - GAP - height) : 0;
  const originX = shown ? Math.min(Math.max(shown.x + shown.width / 2 - left, 0), WIDTH) : 0;

  const panel = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ scale: interpolate(progress.get(), [0, 1], [0.9, 1]) }],
  }));
  const scrim = useAnimatedStyle(() => ({ opacity: progress.get() }));

  return (
    <Modal
      visible={shown !== null}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onDismiss={deliver}
      onRequestClose={() => close(null)}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => close(null)} accessibilityLabel="Close menu">
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: p.dark ? 'rgba(0, 0, 0, 0.4)' : 'rgba(0, 0, 0, 0.12)',
            },
            scrim,
          ]}
        />
      </Pressable>
      <Animated.View
        accessibilityRole="menu"
        style={[
          styles.panel,
          {
            left,
            top,
            backgroundColor: p.card,
            borderColor: p.line,
            boxShadow: `0px 12px 32px rgba(0, 0, 0, ${p.dark ? 0.5 : 0.16})`,
            transformOrigin: `${originX}px ${below ? 0 : height}px`,
          },
          panel,
        ]}>
        {actions.map((action, index) => {
          const color = action.destructive ? p.danger : p.ink;
          return (
            <Pressable
              key={action.key}
              onPress={() => close(action.key)}
              accessibilityRole="menuitem"
              style={({ pressed }) => [
                styles.row,
                index > 0 && {
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: p.line,
                },
                pressed && { backgroundColor: p.fillPress },
              ]}>
              <Txt variant="body" numberOfLines={1} style={[styles.label, { color }]}>
                {action.label}
              </Txt>
              <Icon name={action.icon} size={20} color={color} strokeWidth={1.7} />
            </Pressable>
          );
        })}
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    width: WIDTH,
    borderRadius: radius.control,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  row: {
    height: ROW,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
  },
  label: {
    flex: 1,
  },
});
