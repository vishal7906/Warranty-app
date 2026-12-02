import { createContext, type ReactNode, useContext, useEffect } from 'react';
import { type DimensionValue, type StyleProp, View, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  makeMutable,
  useAnimatedStyle,
  useReducedMotion,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { usePalette } from './palette';
import { radius } from './tokens';

const PULSE_LOW = 0.45;
const PULSE_MS = 900;

// One pulse for every skeleton on screen: any number of them cost one
// animation and breathe in step. It runs only while a skeleton is mounted,
// and not at all under Reduce Motion.
const pulse = makeMutable(1);
let holders = 0;

function retainPulse() {
  if (holders++ === 0) {
    pulse.set(withRepeat(withTiming(PULSE_LOW, { duration: PULSE_MS, easing: Easing.inOut(Easing.ease) }), -1, true));
  }
  return () => {
    if (--holders === 0) {
      cancelAnimation(pulse);
      pulse.set(1);
    }
  };
}

function usePulseStyle() {
  const reduceMotion = useReducedMotion();
  useEffect(() => {
    if (reduceMotion) return;
    return retainPulse();
  }, [reduceMotion]);
  return useAnimatedStyle(() => ({ opacity: pulse.get() }));
}

type Props = {
  /** Default: the full width of its parent. */
  width?: DimensionValue;
  height?: DimensionValue;
  aspectRatio?: number;
  /** Default: `radius.chip`. */
  radius?: number;
  /** Default: the palette's `line`, so it still reads on a well. */
  color?: string;
  style?: StyleProp<ViewStyle>;
};

const GroupContext = createContext(false);

/**
 * A placeholder box for something still loading. A soft opacity pulse, and
 * none under Reduce Motion. Wrap boxes that load together in SkeletonGroup.
 */
export function Skeleton({ width = '100%', height, aspectRatio, radius: r = radius.chip, color, style }: Props) {
  const p = usePalette();
  const grouped = useContext(GroupContext);
  const box = { width, height, aspectRatio, borderRadius: r, borderCurve: 'continuous' as const, backgroundColor: color ?? p.line };
  if (grouped) return <View style={[box, style]} />;
  return <PulsingBox style={[box, style]} />;
}

function PulsingBox({ style }: { style: StyleProp<ViewStyle> }) {
  const pulseStyle = usePulseStyle();
  return <Animated.View style={[style, pulseStyle]} />;
}

/** Pulses everything inside it as one. */
export function SkeletonGroup({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const pulseStyle = usePulseStyle();
  return (
    <GroupContext.Provider value={true}>
      <Animated.View style={[style, pulseStyle]}>{children}</Animated.View>
    </GroupContext.Provider>
  );
}
