import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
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

import {
  BEAM_WIDTH,
  BEAM_Y,
  FRAME_PATH,
  FRAME_STROKE,
  MARK_HALF_HEIGHT,
  MarkGradients,
  PAPER,
  PAPER_PATH,
  PAPER_STROKE,
  PRINTS,
  type Print,
  TICK_PATH,
  TICK_WIDTH,
  UNREAD,
  beamOutsidePath,
  beamPath,
  glowPath,
  place,
  sweptPath,
} from '@/components/scan-mark';
import { BRAND, ease, font, headingTracking } from '@/design';

const NAME = 'Warranty Manager';
/** What the app does for you, in a breath: it keeps track so you don't have to. */
const TAGLINE = 'Every warranty, remembered.';

/** Points per unit of the mark's 100-unit grid (src/components/scan-mark.tsx). */
const UNIT = 1.25;
/** The mark sits this far above the middle, so it and the words under it balance. */
const LIFT = 46;
/** How far the mark draws back before the app opens through the receipt. */
const DIP = 0.88;
/** A frame far bigger than any screen, so a receipt-shaped hole can be cut in it. */
const FRAME_RECT = 'M-4000 -4000H4000V4000H-4000Z';
/** How much wider the viewfinder starts, before it closes in on the receipt like a camera finding focus. */
const FOCUS = 0.22;
/** How far the receipt rises as it arrives. */
const RISE = 10;
/** Where the scan line starts: just inside the receipt's top. */
const SWEEP_FROM = PAPER.top + 4;
/** The scan line reads a line of print over this distance as it passes it. */
const READ = 4;

const AnimatedPath = Animated.createAnimatedComponent(Path);

/**
 * The launch, after the native splash, on the same blue so the handover can't
 * be seen. The viewfinder closes in as the receipt rises into it, then the
 * scan line sweeps down it, turning each line it reads brand blue, and comes
 * to rest where the app icon shows it. The name rises out of a slot word by
 * word, then the tagline. Then the words go and the mark draws back a touch.
 * It plays as soon as it is on screen, whatever the app is still loading; the
 * app opens up through the receipt once that has played and `ready` is true,
 * so nothing is ever cut short or shown half-loaded. Reduce Motion shows the
 * finished screen and fades.
 */
export function LaunchSplash({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const { width: W, height: H } = useWindowDimensions();
  const centreY = H / 2 - LIFT;
  // The screen in grid units, with the mark's centre where it sits.
  const viewBox = `${-W / 2 / UNIT} ${-centreY / UNIT} ${W / UNIT} ${H / UNIT}`;
  // How far the receipt must grow for its narrowest reach from the centre
  // (sideways, to its edges) to pass the farthest corner of the screen.
  const through = (Math.hypot(W / 2, Math.max(centreY, H - centreY)) / (PAPER.right * UNIT)) * 1.1;

  const reduceMotion = useReducedMotion();
  const started = useRef(false);
  const corners = useSharedValue(0);
  const paper = useSharedValue(0);
  const scan = useSharedValue(0);
  const words = useSharedValue(0);
  const line = useSharedValue(0);
  const dip = useSharedValue(0);
  const zoom = useSharedValue(0);
  const fade = useSharedValue(0);

  // The opening can start once the intro has played and the app is ready.
  const [introDone, setIntroDone] = useState(false);
  const readyAt = useRef(0);
  const opened = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  useEffect(() => {
    if (ready && !readyAt.current) readyAt.current = Date.now();
  }, [ready]);

  // Play the intro. Called once the view has laid out; it waits for that frame
  // to be painted, then lifts the native splash (the same blue, so the swap
  // can't be seen) and only then starts the clock, so no frame of the drawing
  // is spent hidden behind the native splash or skipped while it goes.
  function start() {
    if (started.current) return;
    started.current = true;
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        SplashScreen.hide();
        requestAnimationFrame(play);
      })
    );
  }

  function play() {
    if (reduceMotion) {
      corners.set(1);
      paper.set(1);
      scan.set(1);
      words.set(1);
      line.set(1);
      timers.current.push(setTimeout(() => setIntroDone(true), 900));
      return;
    }
    corners.set(withTiming(1, { duration: 420, easing: ease.out }));
    paper.set(withDelay(80, withTiming(1, { duration: 400, easing: ease.out })));
    scan.set(withDelay(420, withTiming(1, { duration: 720, easing: ease.inOut })));
    words.set(withDelay(700, withTiming(1, { duration: 600, easing: Easing.linear })));
    line.set(withDelay(1040, withTiming(1, { duration: 400, easing: ease.out })));
    dip.set(
      withDelay(
        1950,
        withTiming(1, { duration: 220, easing: ease.inOut }, (finished) => {
          'worklet';
          if (finished) scheduleOnRN(setIntroDone, true);
        })
      )
    );
  }

  // Open onto the app: the receipt grows until the app shows through it. If
  // the app only just became ready, give its first screen a moment to draw so
  // the hole never shows an empty page.
  useEffect(() => {
    if (!introDone || !ready || opened.current) return;
    opened.current = true;
    const done = (finished?: boolean) => {
      'worklet';
      if (finished) scheduleOnRN(onDone);
    };
    const open = () => {
      if (reduceMotion) fade.set(withTiming(1, { duration: 250 }, done));
      else zoom.set(withTiming(1, { duration: 560, easing: Easing.bezier(0.6, 0, 0.9, 0.6) }, done));
    };
    const wait = Math.max(0, readyAt.current + 150 - Date.now());
    if (wait === 0) open();
    else timers.current.push(setTimeout(open, wait));
  }, [introDone, ready, reduceMotion, fade, zoom, onDone]);

  // Growing by the same factor each frame reads as a steady push forward.
  const scale = useDerivedValue(() => (1 - (1 - DIP) * dip.get()) * (through / DIP) ** zoom.get());
  // Once it starts opening, the mark goes, so the app shows through the hole.
  const shown = useDerivedValue(() => interpolate(zoom.get(), [0, 0.3], [1, 0], 'clamp'));
  const rise = useDerivedValue(() => (1 - paper.get()) * RISE);
  const beamY = useDerivedValue(() => SWEEP_FROM + (BEAM_Y - SWEEP_FROM) * scan.get());
  // The scan line comes on as it starts to move.
  const beamOn = useDerivedValue(() => interpolate(scan.get(), [0, 0.08], [0, 1], 'clamp') * shown.get());

  const rootStyle = useAnimatedStyle(() => ({ opacity: 1 - fade.get() }));
  // Solid until the receipt opens: before then the hole would show the app.
  const backdropStyle = useAnimatedStyle(() => ({ opacity: zoom.get() > 0 ? 0 : 1 }));
  // The words go as the mark draws back.
  const wordsStyle = useAnimatedStyle(() => ({ opacity: 1 - dip.get() }));
  const lineStyle = useAnimatedStyle(() => ({
    opacity: line.get(),
    transform: [{ translateY: (1 - line.get()) * 8 }],
  }));

  const holeProps = useAnimatedProps(() => ({ d: FRAME_RECT + place(PAPER_PATH, scale.get()) }));
  const frameProps = useAnimatedProps(() => ({
    d: place(FRAME_PATH, scale.get() * (1 + FOCUS * (1 - corners.get()))),
    strokeWidth: FRAME_STROKE * scale.get(),
    strokeOpacity: corners.get() * shown.get(),
  }));
  const beamOutsideProps = useAnimatedProps(() => ({
    d: beamOutsidePath(beamY.get(), scale.get(), rise.get()),
    strokeWidth: BEAM_WIDTH * scale.get(),
    strokeOpacity: beamOn.get(),
  }));
  const paperProps = useAnimatedProps(() => ({
    d: place(PAPER_PATH, scale.get(), rise.get()),
    strokeWidth: PAPER_STROKE * scale.get(),
    fillOpacity: paper.get() * shown.get(),
    strokeOpacity: paper.get() * shown.get(),
  }));
  const sweptProps = useAnimatedProps(() => ({
    d: sweptPath(beamY.get(), scale.get(), rise.get()),
    fillOpacity: beamOn.get(),
  }));
  const tickProps = useAnimatedProps(() => ({
    d: place(TICK_PATH, scale.get(), rise.get()),
    strokeWidth: TICK_WIDTH * scale.get(),
    strokeOpacity: paper.get() * shown.get(),
  }));
  const glowProps = useAnimatedProps(() => ({
    d: glowPath(beamY.get(), scale.get(), rise.get()),
    fillOpacity: beamOn.get(),
  }));
  const beamProps = useAnimatedProps(() => ({
    d: beamPath(beamY.get(), scale.get(), rise.get()),
    strokeWidth: BEAM_WIDTH * scale.get(),
    strokeOpacity: beamOn.get(),
  }));

  const markBottom = centreY + MARK_HALF_HEIGHT * UNIT;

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
        <MarkGradients id="launch" />
        <AnimatedPath fill={BRAND} fillRule="evenodd" animatedProps={holeProps} />
        <AnimatedPath fill="none" stroke="#FFFFFF" strokeLinecap="round" strokeLinejoin="round" animatedProps={frameProps} />
        <AnimatedPath fill="none" stroke="#FFFFFF" strokeLinecap="round" animatedProps={beamOutsideProps} />
        <AnimatedPath fill="#FFFFFF" stroke="#FFFFFF" strokeLinejoin="round" animatedProps={paperProps} />
        <AnimatedPath fill="url(#launch-swept)" animatedProps={sweptProps} />
        {PRINTS.map((print, i) => (
          <Printed key={i} print={print} scale={scale} rise={rise} beamY={beamY} paper={paper} shown={shown} />
        ))}
        <AnimatedPath fill="none" stroke="#FFFFFF" strokeLinecap="round" strokeLinejoin="round" animatedProps={tickProps} />
        <AnimatedPath fill="url(#launch-glow)" animatedProps={glowProps} />
        <AnimatedPath fill="none" stroke={BRAND} animatedProps={beamProps} />
      </Svg>
      <Animated.View style={[styles.words, { top: markBottom + 24 }, wordsStyle]}>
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

/** A line of print on the receipt: pale, with a brand-blue copy over it that comes in as the scan line reads it. */
function Printed({
  print,
  scale,
  rise,
  beamY,
  paper,
  shown,
}: {
  print: Print;
  scale: SharedValue<number>;
  rise: SharedValue<number>;
  beamY: SharedValue<number>;
  paper: SharedValue<number>;
  shown: SharedValue<number>;
}) {
  const { path, y, width, fill } = print;
  const paleProps = useAnimatedProps(() => {
    const opacity = paper.get() * shown.get();
    return {
      d: place(path, scale.get(), rise.get()),
      strokeWidth: width * scale.get(),
      strokeOpacity: opacity,
      fillOpacity: opacity,
    };
  });
  const readProps = useAnimatedProps(() => {
    const opacity = interpolate(beamY.get(), [y, y + READ], [0, 1], 'clamp') * paper.get() * shown.get();
    return {
      d: place(path, scale.get(), rise.get()),
      strokeWidth: width * scale.get(),
      strokeOpacity: opacity,
      fillOpacity: opacity,
    };
  });
  return (
    <>
      <AnimatedPath fill={fill ? UNREAD : 'none'} stroke={UNREAD} strokeLinecap="round" strokeLinejoin="round" animatedProps={paleProps} />
      <AnimatedPath fill={fill ? BRAND : 'none'} stroke={BRAND} strokeLinecap="round" strokeLinejoin="round" animatedProps={readProps} />
    </>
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
