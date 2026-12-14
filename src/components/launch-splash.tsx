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
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import {
  BACK_LAYERS,
  BRACKET_LAYERS,
  INK,
  MarkGradients,
  POCKET_LAYERS,
  PRINTS,
  PRINT_WIDTH,
  RECEIPT_LAYERS,
  SCAN_LAYERS,
  SCAN_LINE,
  TILE,
  TILE_PATH,
  TILE_SHADOW_PATH,
  layerPaint,
  layerShape,
  place,
  printPath,
  scanBandPath,
  type Layer,
  type Print,
} from '@/components/receipt-mark';
import { BRAND, ease, font, headingTracking } from '@/design';

const NAME = 'KeepSlip';
/** What the app does for you, in a breath: it keeps track so you don't have to. */
const TAGLINE = 'Every warranty, remembered.';

/** Points per unit of the icon's 100-unit grid (src/components/receipt-mark.tsx). */
const UNIT = 1.5;
/** The icon sits this far above the middle, so it and the words under it balance. */
const LIFT = 46;
/** How far the icon draws back before the app opens through it. */
const DIP = 0.88;
/** A frame far bigger than any screen, so a tile-shaped hole can be cut in it. */
const FRAME_RECT = 'M-4000 -4000H4000V4000H-4000Z';
/** How big the tile is as it starts to grow in. */
const TILE_FROM = 0.9;
/** How far above its place the receipt starts its drop. */
const DROP = 16;
/** How far past its place the receipt's drop carries it before it settles; the folder gives a little under it. */
const SINK = 1.6;
/** Each printed line starts this share of the printing's run after the one before. */
const PRINT_LAG = 0.35;
/** How much bigger the scan brackets are as they start closing in on the receipt. */
const FRAME_FROM = 1.14;
/** Where the scan line starts its sweep down the receipt: just under its torn top. */
const SCAN_FROM = -33;
/** The brackets' middle, which they close in on. */
const BRACKETS_MIDDLE = -18;

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedG = Animated.createAnimatedComponent(G);

/**
 * The launch, after the native splash, on the same blue so the handover can't
 * be seen. The app icon grows in, a folder, and a receipt drops into its
 * pocket, which gives under it; the scan brackets close in on it as it lands,
 * and a scan line sweeps down it while its lines print. The name rises out of
 * a slot word by word, then the tagline. Then the words go and the icon draws
 * back a touch. It plays as soon as it is on screen, whatever the app is
 * still loading; the app opens up through the icon once that has played and
 * `ready` is true, so nothing is ever cut short or shown half-loaded. Reduce
 * Motion shows the finished screen and fades.
 */
export function LaunchSplash({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const { width: W, height: H } = useWindowDimensions();
  const centreY = H / 2 - LIFT;
  // The screen in grid units, with the icon's centre where it sits.
  const viewBox = `${-W / 2 / UNIT} ${-centreY / UNIT} ${W / UNIT} ${H / UNIT}`;
  // How far the tile must grow for its narrowest reach from the centre (to
  // the middle of a side) to pass the farthest corner of the screen.
  const through = (Math.hypot(W / 2, Math.max(centreY, H - centreY)) / (TILE.half * UNIT)) * 1.1;

  const reduceMotion = useReducedMotion();
  const started = useRef(false);
  /** The tile growing in, 0 to 1. */
  const tile = useSharedValue(0);
  /** The receipt's offset from its place, in grid units. */
  const drop = useSharedValue(-DROP);
  /** The folder's give as the receipt lands, in grid units. */
  const give = useSharedValue(0);
  const ink = useSharedValue(0);
  /** The brackets closing in, 0 to 1. */
  const frame = useSharedValue(0);
  /** The scan line's sweep, 0 to 1. */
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
      tile.set(1);
      drop.set(0);
      ink.set(1);
      frame.set(1);
      scan.set(1);
      words.set(1);
      line.set(1);
      timers.current.push(setTimeout(() => setIntroDone(true), 900));
      return;
    }
    // The receipt falls (speeding up, as things do), lands at 680ms, sinks a
    // touch into the pocket and settles; the folder gives under it.
    const fall = 380;
    const landed = 300 + fall;
    tile.set(withTiming(1, { duration: 440, easing: ease.out }));
    drop.set(
      withDelay(
        300,
        withSequence(
          withTiming(SINK, { duration: fall, easing: Easing.in(Easing.quad) }),
          withTiming(0, { duration: 280, easing: ease.out })
        )
      )
    );
    give.set(
      withDelay(
        landed - 20,
        withSequence(withTiming(SINK * 0.5, { duration: 90, easing: ease.out }), withTiming(0, { duration: 320, easing: ease.inOut }))
      )
    );
    frame.set(withDelay(landed - 60, withTiming(1, { duration: 340, easing: ease.out })));
    scan.set(withDelay(landed + 80, withTiming(1, { duration: 640, easing: ease.inOut })));
    ink.set(withDelay(landed + 120, withTiming(1, { duration: 520, easing: ease.inOut })));
    words.set(withDelay(landed + 180, withTiming(1, { duration: 600, easing: Easing.linear })));
    line.set(withDelay(landed + 520, withTiming(1, { duration: 400, easing: ease.out })));
    dip.set(
      withDelay(
        landed + 1400,
        withTiming(1, { duration: 220, easing: ease.inOut }, (finished) => {
          'worklet';
          if (finished) scheduleOnRN(setIntroDone, true);
        })
      )
    );
  }

  // Open onto the app: the tile grows until the app shows through it. If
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
  // The icon, growing in as it arrives.
  const size = useDerivedValue(() => scale.get() * (TILE_FROM + (1 - TILE_FROM) * tile.get()));
  // Once it starts opening, the icon goes, so the app shows through the hole.
  const markProps = useAnimatedProps(() => ({ opacity: interpolate(zoom.get(), [0, 0.3], [1, 0], 'clamp') }));
  const tileOn = useDerivedValue(() => interpolate(tile.get(), [0, 0.5], [0, 1], 'clamp'));
  // The receipt rides down with the folder as it gives.
  const receiptY = useDerivedValue(() => drop.get() + give.get());
  const receiptOn = useDerivedValue(() => Math.min(tileOn.get(), interpolate(drop.get(), [-DROP, -DROP * 0.5], [0, 1], 'clamp')));

  const rootStyle = useAnimatedStyle(() => ({ opacity: 1 - fade.get() }));
  // Solid until the icon opens: before then the hole would show the app.
  const backdropStyle = useAnimatedStyle(() => ({ opacity: zoom.get() > 0 ? 0 : 1 }));
  // The words go as the icon draws back.
  const wordsStyle = useAnimatedStyle(() => ({ opacity: 1 - dip.get() }));
  const lineStyle = useAnimatedStyle(() => ({
    opacity: line.get(),
    transform: [{ translateY: (1 - line.get()) * 8 }],
  }));

  const holeProps = useAnimatedProps(() => ({ d: FRAME_RECT + place(TILE_PATH, scale.get()) }));
  const shadowProps = useAnimatedProps(() => ({
    d: place(TILE_SHADOW_PATH, size.get(), give.get()),
    fillOpacity: tileOn.get(),
  }));

  // Below the icon and its shadow.
  const markBottom = centreY + (TILE.half + 8) * UNIT;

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
        <AnimatedG animatedProps={markProps}>
          <AnimatedPath fill="url(#launch-shadow)" animatedProps={shadowProps} />
          {BACK_LAYERS.map((layer, i) => (
            <MarkLayer key={`back-${i}`} layer={layer} scale={size} y={give} on={tileOn} />
          ))}
          {RECEIPT_LAYERS.map((layer, i) => (
            <MarkLayer key={`receipt-${i}`} layer={layer} scale={size} y={receiptY} on={receiptOn} />
          ))}
          {PRINTS.map((print, i) => (
            <Printed key={i} print={print} index={i} scale={size} y={receiptY} ink={ink} on={receiptOn} />
          ))}
          {POCKET_LAYERS.map((layer, i) => (
            <MarkLayer key={`pocket-${i}`} layer={layer} scale={size} y={give} on={tileOn} />
          ))}
          {BRACKET_LAYERS.map((layer, i) => (
            <Bracket key={`bracket-${i}`} layer={layer} scale={size} y={give} frame={frame} />
          ))}
          {SCAN_LAYERS.map((layer, i) => (
            <ScanBand key={`scan-${i}`} layer={layer} scale={size} y={give} scan={scan} />
          ))}
        </AnimatedG>
      </Svg>
      <Animated.View style={[styles.words, { top: markBottom + 20 }, wordsStyle]}>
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

/** One shape of the icon at `scale`, moved down by `y`, shown at `on` of its own opacity. */
function MarkLayer({ layer, scale, y, on }: { layer: Layer; scale: SharedValue<number>; y: SharedValue<number>; on: SharedValue<number> }) {
  const props = useAnimatedProps(() => layerShape(layer, scale.get(), y.get(), on.get()));
  return <AnimatedPath {...layerPaint(layer, 'launch')} animatedProps={props} />;
}

/** A line on the receipt, printing left to right: the `index`th, off the shared 0–1 `ink`. */
function Printed({
  print,
  index,
  scale,
  y,
  ink,
  on,
}: {
  print: Print;
  index: number;
  scale: SharedValue<number>;
  y: SharedValue<number>;
  ink: SharedValue<number>;
  on: SharedValue<number>;
}) {
  const props = useAnimatedProps(() => {
    const run = 1 / (1 + (PRINTS.length - 1) * PRINT_LAG);
    const t = Math.min(1, Math.max(0, (ink.get() - index * run * PRINT_LAG) / run));
    return {
      d: printPath(print, t, scale.get(), y.get()),
      strokeWidth: PRINT_WIDTH * scale.get(),
      // A round cap would show a dot before the line starts.
      strokeOpacity: t > 0 ? on.get() : 0,
    };
  });
  return <AnimatedPath fill="none" stroke={INK} strokeLinecap="round" animatedProps={props} />;
}

/** One layer of the scan brackets (glow or stroke), closing in from a little larger as `frame` runs 0 to 1. */
function Bracket({
  layer,
  scale,
  y,
  frame,
}: {
  layer: Layer;
  scale: SharedValue<number>;
  y: SharedValue<number>;
  frame: SharedValue<number>;
}) {
  const props = useAnimatedProps(() => {
    const grow = FRAME_FROM - (FRAME_FROM - 1) * frame.get();
    // Grown about the brackets' own middle, not the icon's.
    return layerShape(
      layer,
      scale.get() * grow,
      (y.get() + BRACKETS_MIDDLE * (1 - grow)) / grow,
      interpolate(frame.get(), [0, 0.5], [0, 1], 'clamp')
    );
  });
  return <AnimatedPath {...layerPaint(layer, 'launch')} animatedProps={props} />;
}

/** One band of the scan line, sweeping from the receipt's top to where it rests as `scan` runs 0 to 1. */
function ScanBand({
  layer,
  scale,
  y,
  scan,
}: {
  layer: (typeof SCAN_LAYERS)[number];
  scale: SharedValue<number>;
  y: SharedValue<number>;
  scan: SharedValue<number>;
}) {
  const props = useAnimatedProps(() => {
    const at = SCAN_FROM + (SCAN_LINE.y - SCAN_FROM) * scan.get();
    return {
      d: scanBandPath(at + y.get(), layer.height, scale.get()),
      fillOpacity: layer.opacity * interpolate(scan.get(), [0, 0.2], [0, 1], 'clamp'),
    };
  });
  return <AnimatedPath fill={`url(#launch-${layer.fill})`} animatedProps={props} />;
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
