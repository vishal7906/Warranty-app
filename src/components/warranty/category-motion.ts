import {
  Easing,
  type SharedValue,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

/**
 * What a category icon can move: the whole glyph, and its one loose part (a
 * pot's lid, a lipstick's bullet). Rotations are in degrees; translations in
 * points, which a motion scales by `u` (a glyph's point per grid unit).
 */
export type Rig = {
  x: SharedValue<number>;
  y: SharedValue<number>;
  rotate: SharedValue<number>;
  scaleX: SharedValue<number>;
  scaleY: SharedValue<number>;
  partY: SharedValue<number>;
  partRotate: SharedValue<number>;
};

export function useRig(): Rig {
  return {
    x: useSharedValue(0),
    y: useSharedValue(0),
    rotate: useSharedValue(0),
    scaleX: useSharedValue(1),
    scaleY: useSharedValue(1),
    partY: useSharedValue(0),
    partRotate: useSharedValue(0),
  };
}

export type Motion = {
  /** Where the whole glyph turns and scales from, as a transformOrigin. */
  origin?: string;
  /** Where the loose part turns from. */
  partOrigin?: string;
  play: (rig: Rig, u: number) => void;
};

const out = Easing.out(Easing.quad);
const inn = Easing.in(Easing.quad);
const to = (value: number, duration: number, easing = out) => withTiming(value, { duration, easing });
/** Lets go of a value so it springs back to rest, overshooting as `damping` allows. */
const release = (rest: number, stiffness: number, damping: number, velocity = 0) =>
  withSpring(rest, { stiffness, damping, velocity });
/** Quick back-and-forth around rest, `times` over, then a settle. */
const shake = (amount: number, beat: number, times: number) =>
  withSequence(
    to(-amount, beat / 2),
    withRepeat(withSequence(to(amount, beat), to(-amount, beat)), times),
    release(0, 600, 14),
  );

/**
 * Each built-in category moves like the thing it shows, on springs, when
 * it's tapped or picked. A user-made category hops.
 */
export const MOTIONS = {
  /** A phone on vibrate. */
  buzz: {
    play: (r, u) => {
      r.x.set(shake(1.1 * u, 36, 4));
      r.rotate.set(shake(3, 36, 4));
    },
  },
  /** Wound back, then struck down from the handle. */
  swing: {
    origin: '19% 81%',
    play: (r) => {
      r.rotate.set(withSequence(to(-22, 170), release(0, 520, 13, 1100)));
    },
  },
  /** A shirt on a hanger. */
  sway: {
    origin: '50% 12%',
    play: (r) => {
      r.rotate.set(withSequence(to(13, 130), release(0, 170, 5)));
    },
  },
  /** Lifted, then set down with a bounce. */
  lift: {
    play: (r, u) => {
      r.y.set(withSequence(to(-4 * u, 160), release(0, 420, 10)));
      r.rotate.set(withSequence(to(-9, 160), release(0, 300, 8)));
    },
  },
  /** The lid lifts and rattles back down. */
  lid: {
    partOrigin: '50% 29%',
    play: (r, u) => {
      r.partY.set(withSequence(to(-3.5 * u, 130), release(0, 600, 10)));
      r.partRotate.set(withSequence(to(-12, 130), release(0, 600, 7, 300)));
    },
  },
  /** Sat on: squashed, then sprung back. */
  squash: {
    origin: '50% 90%',
    play: (r) => {
      r.scaleY.set(withSequence(to(0.8, 110), release(1, 420, 7)));
      r.scaleX.set(withSequence(to(1.12, 110), release(1, 420, 7)));
    },
  },
  /** A hop and a rock on the suspension. */
  bounce: {
    origin: '50% 88%',
    play: (r, u) => {
      r.y.set(withSequence(to(-3 * u, 120), release(0, 500, 6)));
      r.rotate.set(withSequence(to(-4, 120), release(0, 500, 6, 200)));
    },
  },
  /** The bullet twists up out of its case and back. */
  twist: {
    play: (r, u) => {
      r.partY.set(withSequence(to(-3 * u, 200), withSpring(0, { stiffness: 300, damping: 14 })));
      r.rotate.set(withSequence(to(-6, 100), release(0, 400, 8, 150)));
    },
  },
  /** A controller's rumble. */
  rumble: {
    play: (r) => {
      r.rotate.set(shake(7, 60, 3));
    },
  },
  /** A jump that lands with a squash. */
  hop: {
    origin: '50% 100%',
    play: (r, u) => {
      r.y.set(withSequence(to(-5 * u, 170), to(0, 150, inn)));
      r.scaleY.set(withSequence(to(1.06, 170), to(1, 150, inn), to(0.86, 70), release(1, 500, 9)));
      r.scaleX.set(withSequence(to(0.95, 170), to(1, 150, inn), to(1.1, 70), release(1, 500, 9)));
    },
  },
} satisfies Record<string, Motion>;

export type MotionName = keyof typeof MOTIONS;
