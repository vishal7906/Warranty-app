import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { Dimensions, Keyboard, type LayoutChangeEvent, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  useAnimatedKeyboard,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  initialWindowMetrics,
  SafeAreaInsetsContext,
  SafeAreaProvider,
  useSafeAreaFrame,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { Button } from './Button';
import { HoldButton } from './HoldButton';
import { Icon, type IconName } from './icons';
import { usePalette } from './palette';
import { DRAG_SLOP, SHEET_EDGE as EDGE, SHEET_RADIUS, duration, ease, floatingBottom, spring } from './tokens';
import { Txt } from './Txt';

/**
 * Read here, on the JS thread, and captured by the worklets below: the
 * build-time `process.env.EXPO_OS` isn't substituted in worklet code, so
 * reading it inside one gives undefined on the UI thread.
 */
const ANDROID = process.env.EXPO_OS === 'android';

/** Drag further than this, or flick faster, and the tray closes. */
const DISMISS_DISTANCE = 110;
const DISMISS_VELOCITY = 800;
/** The tray's own padding under its content. */
const PAD_BOTTOM = 20;

/**
 * The Modal's insets when they are known before it is measured: on iOS it
 * fills the window, so they are the window's. Android's can differ from the
 * app's, so they are measured.
 */
function modalMetrics() {
  if (process.env.EXPO_OS !== 'ios' || !initialWindowMetrics) return null;
  const { width, height } = Dimensions.get('window');
  const { frame } = initialWindowMetrics;
  return Math.round(frame.width) === Math.round(width) && Math.round(frame.height) === Math.round(height)
    ? initialWindowMetrics
    : null;
}

type TrayProps = {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  /**
   * Pinned under the grabber. Given, only the grabber and this header drag
   * the tray closed, so `children` can hold a list that scrolls on its own.
   * Left out, the whole tray drags.
   */
  header?: ReactNode;
  /** Blocks closing by drag, scrim tap or back while something is saving. */
  locked?: boolean;
  /**
   * Heights the tray opens to instead of sizing to its content: points, or a
   * share of the screen (`'90%'`), never taller than fits under the status
   * bar. Given, `children` fill what is left under the header, so a list can
   * use `flex: 1`. The keyboard then covers the tray's lower part rather than
   * moving it; a FormScroll inside keeps the focused field above it.
   */
  snapPoints?: (number | `${number}%`)[];
  /** Which of `snapPoints` it stands at. */
  snapIndex?: number;
  /** After the exit animation has finished and the tray is gone. */
  onClosed?: () => void;
};

/**
 * A floating bottom tray for one short task: a choice, a confirmation, a
 * small form. Drawn by the app, so it looks and moves the same on iOS and
 * Android. It sizes to its content, slides up on the sheet curve with the
 * scrim fading in, follows a drag down and closes past a distance or a flick
 * (springing back otherwise), closes on scrim tap and Android back, and rides
 * up with the keyboard. Its content is unmounted while closed.
 */
export function Tray({ onClosed, ...props }: TrayProps) {
  const { visible, onClose, locked = false } = props;
  const [mounted, setMounted] = useState(visible);
  // Mount in the same render that opens, so the tray never waits a frame.
  // The keyboard goes first: iOS hands focus back to a field that had it when
  // a modal window closes, which would pop the keyboard up again afterwards.
  if (visible && !mounted) {
    Keyboard.dismiss();
    setMounted(true);
  }

  // The slide-out has finished: hide the window. iOS reports when the window
  // has really gone (onDismiss below), and only then can the next thing (a
  // system picker, say) be presented; Android has no such wait.
  const finishClose = useCallback(() => {
    setMounted(false);
    if (process.env.EXPO_OS !== 'ios') onClosed?.();
  }, [onClosed]);

  const requestClose = useCallback(() => {
    if (!locked) onClose();
  }, [locked, onClose]);

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onDismiss={() => onClosed?.()}
      // Android back. Inside the tray's window the press arrives before the
      // keyboard sees it, so put the keyboard away first, as back does elsewhere.
      onRequestClose={() => (Keyboard.isVisible() ? Keyboard.dismiss() : requestClose())}>
      {/* The modal is its own window, so its insets are measured here rather
          than inherited from the app's. */}
      <SafeAreaInsetsContext.Provider value={null}>
        <SafeAreaProvider initialMetrics={modalMetrics()}>
          {/* Modals render outside the app's root, so gestures need their own. */}
          <GestureHandlerRootView style={styles.fill}>
            <TrayPanel {...props} requestClose={requestClose} onExited={finishClose} />
          </GestureHandlerRootView>
        </SafeAreaProvider>
      </SafeAreaInsetsContext.Provider>
    </Modal>
  );
}

function TrayPanel({
  visible,
  children,
  header,
  locked = false,
  snapPoints,
  snapIndex = 0,
  requestClose,
  onExited,
}: Omit<TrayProps, 'onClosed'> & { requestClose: () => void; onExited: () => void }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { height: screen } = useSafeAreaFrame();
  const { offset, clearance, bottomRadius } = floatingBottom(insets.bottom);
  // The tallest the tray can be and still clear the status bar.
  const maxHeight = screen - insets.top - offset - EDGE * 3;

  // Keyed by their text, so an inline array doesn't recompute them every render.
  const snapKey = snapPoints?.join('|') ?? '';
  const snapHeights = useMemo(() => {
    if (!snapKey) return null;
    return snapKey.split('|').map((point) => {
      const px = point.endsWith('%') ? (parseFloat(point) / 100) * screen : parseFloat(point);
      return Math.min(maxHeight, Math.round(px));
    });
  }, [snapKey, screen, maxHeight]);
  const snapped = snapHeights !== null;
  const snapAt = snapHeights ? snapHeights[Math.min(Math.max(snapIndex, 0), snapHeights.length - 1)] : 0;

  // Everything the panel's position depends on lives on the UI thread and is
  // read by one animated style, so it all changes in the same frame. Its
  // height is not animated: Android doesn't apply an animated height to
  // layout inside a modal, which left a tray's list unable to scroll.
  const height = useSharedValue(snapAt);
  // 0 = open, 1 = fully below the screen.
  const below = useSharedValue(1);
  const drag = useSharedValue(0);
  // The finger's translation when the drag took over (Android resets it to 0
  // there, iOS includes the slop), so the drag is measured from here on both.
  const dragFrom = useSharedValue(0);
  // A drag-to-close already started the exit on the UI thread.
  const closing = useSharedValue(false);
  // Deprecated in favour of react-native-keyboard-controller, which needs a
  // new native build; this one ships with Reanimated.
  const keyboard = useAnimatedKeyboard({ isStatusBarTranslucentAndroid: true, isNavigationBarTranslucentAndroid: true });
  // How far the keyboard pushes the tray up on Android. Reanimated only
  // watches the app's own window, and on Android the tray's Modal is a window
  // of its own, so the height above stays 0 there; React Native's keyboard
  // events do reach the Modal. Android only reports the keyboard once it is
  // up, so the tray follows it on the sheet curve.
  const androidLift = useSharedValue(0);
  useEffect(() => {
    if (!ANDROID) return;
    const show = Keyboard.addListener('keyboardDidShow', (e) => {
      // The tray's bottom edge goes EDGE above the keyboard's top.
      const lift = Math.max(0, screen - offset - e.endCoordinates.screenY + EDGE);
      androidLift.set(withTiming(lift, { duration: duration.enter, easing: ease.sheet }));
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      androidLift.set(withTiming(0, { duration: duration.exit + 60, easing: ease.out }));
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [androidLift, screen, offset]);

  // Whether the parent still wants the tray, read when an exit finishes.
  const wanted = useSharedValue(visible);
  useEffect(() => {
    wanted.set(visible);
  }, [visible, wanted]);

  // From open to fully below the screen, shadow included.
  const travelOf = useCallback(
    (h: number) => {
      'worklet';
      return Math.max(h, 1) + offset + EDGE;
    },
    [offset]
  );

  const open = useCallback(() => {
    closing.set(false);
    drag.set(0);
    below.set(withTiming(0, { duration: duration.enter, easing: ease.sheet }));
  }, [below, closing, drag]);

  // The exit finished. If the parent kept the tray open after all, slide back in.
  const handleExited = useCallback(() => {
    if (wanted.get()) open();
    else onExited();
  }, [wanted, open, onExited]);

  // A fresh tray waits for its first layout (onLayout). This covers being
  // reopened mid-exit, and a snap point's tray, whose height is known at once.
  useEffect(() => {
    if (visible && height.get() > 0) open();
  }, [visible, height, open]);

  useEffect(() => {
    if (snapAt > 0) height.set(snapAt);
  }, [snapAt, height]);

  // Closing eases out, then unmounts. A drag-to-close already started its exit.
  useEffect(() => {
    if (!visible && !closing.get()) {
      below.set(
        withTiming(1, { duration: duration.exit + 60, easing: ease.out }, (finished) => {
          'worklet';
          if (finished) scheduleOnRN(handleExited);
        })
      );
    }
    // Only a change of `visible` starts a close.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!locked)
        .activeOffsetY(DRAG_SLOP)
        .failOffsetX([-24, 24])
        .onStart((e) => {
          dragFrom.set(e.translationY);
        })
        .onUpdate((e) => {
          // Free downward; upward meets resistance.
          const y = e.translationY - dragFrom.get();
          drag.set(y > 0 ? y : -Math.sqrt(-y) * 2);
        })
        .onEnd((e) => {
          if (e.translationY > DISMISS_DISTANCE || e.velocityY > DISMISS_VELOCITY) {
            // Leave from where the finger let go, in this frame: the drag is
            // folded into the slide and a flick's speed carries on.
            const travel = travelOf(height.get());
            const fling = Math.max(0, e.velocityY) / travel;
            closing.set(true);
            below.set(Math.min(1, below.get() + Math.max(0, drag.get()) / travel));
            drag.set(0);
            const done = (finished?: boolean) => {
              'worklet';
              if (finished) scheduleOnRN(handleExited);
            };
            below.set(
              fling > 0
                ? withSpring(1, { ...spring, overshootClamping: true, velocity: fling }, done)
                : withTiming(1, { duration: duration.exit + 60, easing: ease.out }, done)
            );
            scheduleOnRN(requestClose);
          } else {
            drag.set(withSpring(0, { ...spring, velocity: e.velocityY }));
          }
        }),
    [locked, drag, dragFrom, closing, below, height, travelOf, requestClose, handleExited]
  );

  const panelStyle = useAnimatedStyle(() => {
    // A tray sized to its content sits EDGE above the keyboard. One at a snap
    // point is too tall to move up, so it stays and the keyboard covers it.
    const lift = snapped
      ? 0
      : ANDROID
        ? androidLift.get()
        : Math.max(0, keyboard.height.get() + EDGE - offset);
    return {
      opacity: height.get() > 0 ? 1 : 0,
      transform: [{ translateY: below.get() * travelOf(height.get()) + drag.get() - lift }],
    };
  });
  const scrimStyle = useAnimatedStyle(() => ({
    opacity: interpolate(below.get() + Math.max(0, drag.get()) / travelOf(height.get()), [0, 1], [1, 0]),
  }));

  const onLayout = (e: LayoutChangeEvent) => {
    if (snapped) return;
    const next = Math.round(e.nativeEvent.layout.height);
    const first = height.get() === 0;
    height.set(next);
    // Later size changes resize in place; only the first layout slides in.
    if (first && visible) open();
  };

  const grabber = <View style={[styles.grabber, { backgroundColor: p.track }]} />;
  const body = snapped ? <View style={styles.fill}>{children}</View> : children;
  const panel = (content: ReactNode) => (
    <Animated.View
      onLayout={onLayout}
      style={[
        styles.panel,
        {
          bottom: offset,
          borderBottomLeftRadius: bottomRadius,
          borderBottomRightRadius: bottomRadius,
          paddingBottom: Math.max(PAD_BOTTOM, clearance),
          maxHeight,
          // A plain style, so layout (and the scrolling inside) honours it.
          height: snapped ? snapAt : undefined,
          backgroundColor: p.card,
          borderColor: p.line,
        },
        panelStyle,
      ]}>
      {content}
    </Animated.View>
  );

  return (
    <>
      <Animated.View
        style={[StyleSheet.absoluteFill, { backgroundColor: p.dark ? 'rgba(0,0,0,0.6)' : 'rgba(10,10,11,0.34)' }, scrimStyle]}>
        <Pressable style={styles.fill} onPress={requestClose} accessibilityRole="button" accessibilityLabel="Close" />
      </Animated.View>
      {header === undefined ? (
        <GestureDetector gesture={pan}>
          {panel(
            <>
              {grabber}
              {body}
            </>
          )}
        </GestureDetector>
      ) : (
        panel(
          <>
            <GestureDetector gesture={pan}>
              <View collapsable={false}>
                {grabber}
                {header}
              </View>
            </GestureDetector>
            {body}
          </>
        )
      )}
    </>
  );
}

/** A tray's title row: an optional back button, the title, and an optional action. */
export function TrayHeader({
  title,
  onBack,
  trailing,
}: {
  title: string;
  onBack?: () => void;
  trailing?: ReactNode;
}) {
  const p = usePalette();
  return (
    <View style={styles.header}>
      {onBack ? (
        <Pressable
          onPress={onBack}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={({ pressed }) => [styles.headerBack, { backgroundColor: pressed ? p.fillPress : p.well }]}>
          <Icon name="back" size={20} color={p.ink} strokeWidth={1.8} />
        </Pressable>
      ) : null}
      <Txt variant="title" numberOfLines={1} style={styles.headerTitle} accessibilityRole="header">
        {title}
      </Txt>
      {trailing}
    </View>
  );
}

/** A tray that asks before doing something: icon, title, message, two buttons. */
export function ConfirmTray({
  visible,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel,
  icon,
  destructive = false,
  busy = false,
  error,
  cancelLabel = 'Cancel',
  holdLabel,
  onClosed,
}: {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel?: string;
  icon?: IconName;
  destructive?: boolean;
  busy?: boolean;
  /** Why the last attempt failed, shown above the buttons. */
  error?: string | null;
  /**
   * Makes the confirm a press-and-hold with this label ("Hold to delete
   * account"), for steps that can't be undone. `confirmLabel` is then what a
   * screen reader announces.
   */
  holdLabel?: string;
  onClosed?: () => void;
}) {
  const p = usePalette();
  return (
    <Tray visible={visible} onClose={onClose} locked={busy} onClosed={onClosed}>
      <View style={styles.confirm}>
        {icon ? (
          <View style={[styles.confirmIcon, { backgroundColor: destructive ? p.dangerFill : p.well }]}>
            <Icon name={icon} size={24} color={destructive ? p.danger : p.ink2} strokeWidth={1.8} />
          </View>
        ) : null}
        <View style={styles.confirmText}>
          <Txt variant="title" style={styles.center} accessibilityRole="header">
            {title}
          </Txt>
          {message ? (
            <Txt variant="callout" tone="ink2" style={styles.center}>
              {message}
            </Txt>
          ) : null}
          {error ? (
            <Txt variant="footnote" tone="danger" style={styles.center} accessibilityLiveRegion="polite">
              {error}
            </Txt>
          ) : null}
        </View>
        <View style={styles.confirmActions}>
          {holdLabel ? (
            <HoldButton title={holdLabel} accessibilityLabel={confirmLabel} onConfirm={onConfirm} busy={busy} />
          ) : (
            <Button title={confirmLabel} kind={destructive ? 'danger' : 'primary'} onPress={onConfirm} busy={busy} />
          )}
          <Button title={cancelLabel} kind="secondary" onPress={onClose} disabled={busy} />
        </View>
      </View>
    </Tray>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  panel: {
    position: 'absolute',
    left: EDGE,
    right: EDGE,
    borderRadius: SHEET_RADIUS,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 10,
    overflow: 'hidden',
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: 3,
    marginBottom: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 40,
    marginBottom: 16,
  },
  headerBack: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
  },
  confirm: {
    alignItems: 'center',
    gap: 16,
  },
  confirmIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: {
    gap: 6,
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  center: {
    textAlign: 'center',
  },
  confirmActions: {
    alignSelf: 'stretch',
    gap: 10,
    marginTop: 4,
  },
});
