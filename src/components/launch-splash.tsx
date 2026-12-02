import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useRef } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { BRAND, ease, font, headingTracking } from '@/design';

// The app's mark, on its 24pt grid: the same shield and tick as the icon and
// the login screen (warrantyFill in scripts/icon-glyphs.json).
const SHIELD =
  'M18.7088 3.49534C16.8165 2.55382 14.5009 2 12 2C9.4991 2 7.1835 2.55382 5.29116 3.49534C4.36318 3.95706 3.89919 4.18792 3.4496 4.91378C3 5.63965 3 6.34248 3 7.74814V11.2371C3 16.9205 7.54236 20.0804 10.173 21.4338C10.9067 21.8113 11.2735 22 12 22C12.7265 22 13.0933 21.8113 13.8269 21.4338C16.4576 20.0804 21 16.9205 21 11.2371L21 7.74814C21 6.34249 21 5.63966 20.5504 4.91378C20.1008 4.18791 19.6368 3.95706 18.7088 3.49534Z';
const TICK = 'M9 11.5C9 11.5 10.4079 11.7519 11 13.5C11 13.5 12.5 10.5 15 9.5';
/** Each path's length along its curves, so a dash of it can draw it in. */
const SHIELD_LENGTH = 61.57;
const TICK_LENGTH = 8.72;

const NAME = 'Warranty Manager';
/** What the app does for you, in a breath: it keeps track so you don't have to. */
const TAGLINE = 'Every warranty, remembered.';

const MARK = 112;
/** The mark sits this far above the middle, so it and the words under it balance. */
const LIFT = 44;
/** How far the shield draws back before the app opens through it. */
const DIP = 0.88;
/** A frame far bigger than any screen, so a shield-shaped hole can be cut in it. */
const FRAME_RECT = 'M-600 -600H624V624H-600Z';

type Segments = (readonly [string, number[]])[];
function segments(d: string): Segments {
  return Array.from(d.matchAll(/([MLHVCZ])([^MLHVCZ]*)/g), ([, command, args]) => {
    const numbers = args.trim() ? args.trim().split(/[\s,]+/).map(Number) : [];
    return [command, numbers] as const;
  });
}
const SHIELD_SEGMENTS = segments(SHIELD);
const TICK_SEGMENTS = segments(TICK);

/** A path on the 24pt grid, scaled by `s` about the grid's centre (x and y alike, so H and V need nothing special). */
function scalePath(path: Segments, s: number) {
  'worklet';
  let d = '';
  for (const [command, numbers] of path) {
    d += command;
    for (const n of numbers) d += `${(12 + (n - 12) * s).toFixed(3)} `;
  }
  return d;
}

const AnimatedPath = Animated.createAnimatedComponent(Path);

/**
 * The launch, after the native splash, on the same blue so the handover
 * can't be seen: the shield's outline draws itself, fills, and its tick
 * draws; the name rises out of a slot word by word, then the tagline. Then
 * the words go, the shield draws back a touch, and the app opens up through
 * it. Reduce Motion shows the finished screen and fades.
 */
export function LaunchSplash({ onDone }: { onDone: () => void }) {
  const { width: W, height: H } = useWindowDimensions();
  const unit = MARK / 24;
  const centreY = H / 2 - LIFT;
  // The screen in grid units, with the shield's centre where the mark sits.
  const viewBox = `${12 - W / 2 / unit} ${12 - centreY / unit} ${W / unit} ${H / unit}`;
  // How far the shield must grow for its middle (about 7 units out from its
  // centre in every direction) to pass the farthest corner.
  const through = (Math.hypot(W / 2, Math.max(centreY, H - centreY)) / (7 * unit)) * 1.15;

  const reduceMotion = useReducedMotion();
  const started = useRef(false);
  const outline = useSharedValue(0);
  const fill = useSharedValue(0);
  const tick = useSharedValue(0);
  const words = useSharedValue(0);
  const line = useSharedValue(0);
  const dip = useSharedValue(0);
  const zoom = useSharedValue(0);
  const fade = useSharedValue(0);

  // Once this has drawn over the native splash, take over from it.
  function start() {
    if (started.current) return;
    started.current = true;
    SplashScreen.hide();
    const done = (finished?: boolean) => {
      'worklet';
      if (finished) scheduleOnRN(onDone);
    };
    if (reduceMotion) {
      outline.set(1);
      fill.set(1);
      tick.set(1);
      words.set(1);
      line.set(1);
      fade.set(withDelay(900, withTiming(1, { duration: 250 }, done)));
      return;
    }
    outline.set(withTiming(1, { duration: 560, easing: ease.inOut }));
    fill.set(withDelay(480, withTiming(1, { duration: 240, easing: ease.out })));
    tick.set(withDelay(620, withTiming(1, { duration: 360, easing: Easing.bezier(0.65, 0, 0.35, 1) })));
    words.set(withDelay(680, withTiming(1, { duration: 600, easing: Easing.linear })));
    line.set(withDelay(1020, withTiming(1, { duration: 400, easing: ease.out })));
    dip.set(withDelay(1950, withTiming(1, { duration: 220, easing: ease.inOut })));
    zoom.set(withDelay(2170, withTiming(1, { duration: 560, easing: Easing.bezier(0.6, 0, 0.9, 0.6) }, done)));
  }

  // Growing by the same factor each frame reads as a steady push forward.
  const scale = useDerivedValue(() => (1 - (1 - DIP) * dip.get()) * (through / DIP) ** zoom.get());
  // Once it starts opening, the white goes, so the app shows through the hole.
  const white = useDerivedValue(() => interpolate(zoom.get(), [0, 0.3], [1, 0], 'clamp'));

  const rootStyle = useAnimatedStyle(() => ({ opacity: 1 - fade.get() }));
  // Solid until the shield opens: before then the hole would show the app.
  const backdropStyle = useAnimatedStyle(() => ({ opacity: zoom.get() > 0 ? 0 : 1 }));
  // The words go as the shield draws back.
  const wordsStyle = useAnimatedStyle(() => ({ opacity: 1 - dip.get() }));
  const lineStyle = useAnimatedStyle(() => ({
    opacity: line.get(),
    transform: [{ translateY: (1 - line.get()) * 8 }],
  }));

  const holeProps = useAnimatedProps(() => ({ d: FRAME_RECT + scalePath(SHIELD_SEGMENTS, scale.get()) }));
  // Drawn as a line first, then swapped for the filled shield (whose own
  // stroke is the same line), which is the one that scales.
  const outlineProps = useAnimatedProps(() => ({
    strokeDashoffset: SHIELD_LENGTH * (1 - outline.get()),
    strokeOpacity: outline.get() > 0 && fill.get() < 1 ? 1 : 0,
  }));
  const shieldProps = useAnimatedProps(() => ({
    d: scalePath(SHIELD_SEGMENTS, scale.get()),
    strokeWidth: 1.5 * scale.get(),
    fillOpacity: fill.get() * white.get(),
    strokeOpacity: fill.get() * white.get(),
  }));
  // The same for the tick: a dash draws it, then a solid copy takes over.
  const tickDrawProps = useAnimatedProps(() => ({
    strokeDashoffset: TICK_LENGTH * (1 - tick.get()),
    strokeOpacity: tick.get() > 0 && tick.get() < 1 ? 1 : 0,
  }));
  const tickProps = useAnimatedProps(() => ({
    d: scalePath(TICK_SEGMENTS, scale.get()),
    strokeWidth: 1.8 * scale.get(),
    strokeOpacity: tick.get() < 1 ? 0 : white.get(),
  }));

  return (
    <Animated.View
      onLayout={start}
      style={[styles.root, rootStyle]}
      accessible
      accessibilityLabel={`${NAME}. ${TAGLINE}`}
      accessibilityRole="image">
      <StatusBar style="light" />
      <Animated.View style={[styles.backdrop, backdropStyle]} />
      <Svg style={StyleSheet.absoluteFill} viewBox={viewBox}>
        <AnimatedPath fill={BRAND} fillRule="evenodd" animatedProps={holeProps} />
        <AnimatedPath
          d={SHIELD}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={1.5}
          strokeLinejoin="round"
          strokeLinecap="round"
          strokeDasharray={[SHIELD_LENGTH, SHIELD_LENGTH]}
          animatedProps={outlineProps}
        />
        <AnimatedPath fill="#FFFFFF" stroke="#FFFFFF" strokeLinejoin="round" animatedProps={shieldProps} />
        <AnimatedPath
          d={TICK}
          fill="none"
          stroke={BRAND}
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={[TICK_LENGTH, TICK_LENGTH]}
          animatedProps={tickDrawProps}
        />
        <AnimatedPath fill="none" stroke={BRAND} strokeLinecap="round" strokeLinejoin="round" animatedProps={tickProps} />
      </Svg>
      <Animated.View style={[styles.words, { top: centreY + MARK / 2 + 26 }, wordsStyle]}>
        <View style={styles.name}>
          {NAME.split(' ').map((word, index, all) => (
            <SlotWord key={word} word={word} index={index} count={all.length} progress={words} />
          ))}
        </View>
        <Animated.Text allowFontScaling={false} style={[styles.tagline, lineStyle]}>
          {TAGLINE}
        </Animated.Text>
      </Animated.View>
    </Animated.View>
  );
}

const NAME_LINE = 36;
/** Extra room around a word's slot, so it doesn't clip ascenders and descenders. */
const SLOT_PAD = 6;
/** Each word starts this share of a word's run after the one before. */
const LAG = 0.35;

/** One word of the name, sliding up out of its slot: the `index`th of `count`, off one shared 0–1 `progress`. */
function SlotWord({ word, index, count, progress }: { word: string; index: number; count: number; progress: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const run = 1 / (1 + (count - 1) * LAG);
    const t = Math.min(1, Math.max(0, (progress.get() - index * run * LAG) / run));
    // Ease-out cubic, from below the slot to its place.
    return { transform: [{ translateY: (1 - t) ** 3 * (NAME_LINE + SLOT_PAD) }] };
  });
  return (
    <View style={styles.slot}>
      <Animated.Text allowFontScaling={false} style={[styles.nameText, style]}>
        {word}
      </Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    zIndex: 100,
  },
  // The native splash's colour (app.json), so the handover is seamless.
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: BRAND,
  },
  words: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  name: {
    flexDirection: 'row',
    columnGap: 8,
  },
  slot: {
    overflow: 'hidden',
    paddingVertical: SLOT_PAD,
    marginVertical: -SLOT_PAD,
  },
  nameText: {
    ...font('700'),
    fontSize: 30,
    lineHeight: NAME_LINE,
    letterSpacing: headingTracking(30),
    color: '#FFFFFF',
  },
  tagline: {
    ...font('500'),
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: -0.1,
    color: 'rgba(255, 255, 255, 0.82)',
    marginTop: 8,
    textAlign: 'center',
  },
});
