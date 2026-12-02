import { isValidElement, type ReactElement } from 'react';
import {
  ActivityIndicator,
  Pressable,
  type StyleProp,
  StyleSheet,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, { LayoutAnimationConfig, useReducedMotion, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { darken } from './color';
import { Icon, type IconName } from './icons';
import { usePalette } from './palette';
import { PressScale } from './PressScale';
import { GUTTER, HIT, TOP_BAR, duration, ease, radius, type } from './tokens';

// A label that changes rises out as the new one rises in, so "Save" becoming
// "Saved" reads as the same button changing its mind.
function swapIn() {
  'worklet';
  const config = { duration: duration.swap, easing: ease.out };
  return {
    initialValues: { opacity: 0, transform: [{ translateY: 6 }] },
    animations: {
      opacity: withTiming(1, config),
      transform: [{ translateY: withTiming(0, config) }],
    },
  };
}

function swapOut() {
  'worklet';
  const config = { duration: duration.exit, easing: ease.out };
  return {
    initialValues: { opacity: 1, transform: [{ translateY: 0 }] },
    animations: {
      opacity: withTiming(0, config),
      transform: [{ translateY: withTiming(-6, config) }],
    },
  };
}

export function LabelSwap({ text, style }: { text: string; style: StyleProp<TextStyle> }) {
  const reduceMotion = useReducedMotion();
  return (
    <LayoutAnimationConfig skipEntering>
      <Animated.Text
        key={text}
        entering={reduceMotion ? undefined : swapIn}
        exiting={reduceMotion ? undefined : swapOut}
        numberOfLines={1}
        style={style}>
        {text}
      </Animated.Text>
    </LayoutAnimationConfig>
  );
}

type ButtonProps = {
  title: string;
  onPress?: () => void;
  /** `danger` is flat red, for the confirming step of something destructive. */
  kind?: 'primary' | 'secondary' | 'ghost' | 'danger';
  /** Drawn before the label (a glyph, or a mark of its own); replaced by a spinner while busy. */
  icon?: IconName | ReactElement;
  busy?: boolean;
  disabled?: boolean;
  /** Off by default: opt in only where the press commits something weighty. */
  haptic?: 'tap' | 'selection' | 'none';
  /** 52pt by default; `small` is 40pt, for rows, cards and empty states. */
  size?: 'default' | 'small';
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
};

/**
 * 52pt, 14pt corners, one label. Primary is the brand gradient (the only
 * gradient in the system); danger is flat red; the rest are neutral fills.
 */
export function Button({
  title,
  onPress,
  kind = 'primary',
  icon,
  busy = false,
  disabled = false,
  haptic = 'none',
  size = 'default',
  style,
  accessibilityHint,
}: ButtonProps) {
  const p = usePalette();
  const primary = kind === 'primary';
  const fills = {
    secondary: [p.fillRaised, p.fillRaisedPress],
    ghost: [p.bg, p.fill],
    danger: [p.dangerSolid, darken(0.08, p.dangerSolid)],
  } as const;
  const labelColor = primary || kind === 'danger' ? p.onSolid : p.ink;
  const small = size === 'small';
  const corner = small ? radius.control - 2 : radius.control;

  return (
    <PressScale
      onPress={onPress}
      disabled={disabled || busy}
      dimmed={disabled}
      fill={primary ? undefined : fills[kind]}
      overlay={primary ? { color: 'rgba(0, 0, 0, 0.16)', radius: corner } : undefined}
      haptic={haptic}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: disabled || busy, busy }}
      style={[styles.button, small && styles.small, { borderRadius: corner }, style]}>
      {primary ? (
        <View
          style={[
            StyleSheet.absoluteFill,
            styles.gradient,
            {
              borderRadius: corner,
              experimental_backgroundImage: `linear-gradient(180deg, ${p.solidTop}, ${p.solidBottom})`,
            },
          ]}
        />
      ) : null}
      <View style={styles.content}>
        {busy ? (
          <ActivityIndicator size="small" color={labelColor} />
        ) : isValidElement(icon) ? (
          icon
        ) : icon ? (
          <Icon name={icon} size={small ? 18 : 20} color={labelColor} strokeWidth={1.8} />
        ) : null}
        <LabelSwap text={title} style={[small ? type.calloutStrong : type.headline, { color: labelColor }]} />
      </View>
    </PressScale>
  );
}

/** A round icon button; `floating` lifts it off content scrolling beneath. */
export function RoundButton({
  icon,
  label,
  onPress,
  floating = false,
  onWell = false,
  badge = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  floating?: boolean;
  /** Sits on a well or card, where a plain fill would vanish. */
  onWell?: boolean;
  /** A small dot on the corner: something unread. */
  badge?: boolean;
}) {
  const p = usePalette();
  const fill = floating
    ? ([p.card, p.card] as const)
    : onWell
      ? ([p.fillRaised, p.fillRaisedPress] as const)
      : ([p.well, p.fillPress] as const);
  return (
    <PressScale
      onPress={onPress}
      scaleTo={0.92}
      fill={fill}
      hitSlop={(HIT - 40) / 2}
      accessibilityRole="button"
      accessibilityLabel={badge ? `${label}, unread` : label}
      style={[
        styles.round,
        floating && {
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: p.line,
          boxShadow: `0px 2px 10px rgba(0, 0, 0, ${p.dark ? 0.5 : 0.1})`,
        },
      ]}>
      <Icon name={icon} size={20} color={p.ink} strokeWidth={1.7} />
      {badge ? (
        <View
          pointerEvents="none"
          style={[styles.dot, { backgroundColor: p.dangerSolid, borderColor: fill[0] }]}
        />
      ) : null}
    </PressScale>
  );
}

/** The back button: always a round icon, top left, over the page. */
export function FloatingBack({ onPress }: { onPress: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.floatingRow, { top: insets.top + (TOP_BAR - 40) / 2 }]}>
      <RoundButton icon="back" label="Back" onPress={onPress} floating />
    </View>
  );
}

/** An inline link in the brand colour, with an optional trailing chevron. */
export function TextLink({
  title,
  onPress,
  chevron = false,
  accessibilityLabel,
}: {
  title: string;
  onPress: () => void;
  chevron?: boolean;
  accessibilityLabel?: string;
}) {
  const p = usePalette();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={12}
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel ?? title}
      style={({ pressed }) => [styles.link, pressed && styles.linkPressed]}>
      <LabelSwap text={title} style={[type.calloutStrong, { color: p.solid }]} />
      {chevron ? <Icon name="forward" size={16} color={p.solid} strokeWidth={2} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 52,
    borderCurve: 'continuous',
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  small: {
    height: 40,
    paddingHorizontal: 16,
  },
  // A faint lit edge, so the gradient reads as a surface.
  gradient: {
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  round: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
  },
  floatingRow: {
    position: 'absolute',
    left: GUTTER - 4,
    zIndex: 10,
  },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  linkPressed: {
    opacity: 0.55,
  },
});
