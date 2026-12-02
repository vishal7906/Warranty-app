import { Dimensions, StyleSheet } from 'react-native';
import { Easing } from 'react-native-reanimated';

// After the YourGPT app's design system: greys do the work, one brand colour
// carries the action, and every press, swap and arrival moves on the same few
// curves. Everything here is drawn by the app itself, so a screen looks the
// same on iOS and Android.

/** Page side padding, the same on every screen. */
export const GUTTER = 20;
/** Smallest touch target. */
export const HIT = 44;
/** Room left at the top of a page for the floating back button. */
export const TOP_BAR = 44;

/** Corners step down concentrically: a control inside a surface uses the next one. */
export const radius = {
  chip: 8,
  tile: 12,
  control: 14,
  card: 20,
  surface: 24,
  pill: 999,
} as const;

/**
 * How far a finger travels on a tray before the tray's drag takes over. Once
 * it does, the button under the finger is cancelled, so the system's own
 * slop (~8pt) lost taps that drifted a little.
 */
export const DRAG_SLOP = 14;
/** How far a floating tray stands off the screen's sides and bottom. */
export const SHEET_EDGE = 8;
/** Corner radius of a floating tray (its bottom corners may grow: see floatingBottom). */
export const SHEET_RADIUS = radius.surface + 8;

// Apple doesn't give apps the screen's corner radius, so these are iPhone
// values in points, keyed by screen size (short x long side).
const SCREEN_CORNERS: Record<string, number> = {
  '375x812': 39,
  '414x896': 39,
  '390x844': 47.33,
  '428x926': 53.33,
  '393x852': 55,
  '430x932': 55,
  '402x874': 62,
  '420x912': 62,
  '440x956': 62,
};

function screenCornerRadius() {
  const { width, height } = Dimensions.get('screen');
  const short = Math.round(Math.min(width, height));
  const long = Math.round(Math.max(width, height));
  if (short >= 700) return 18;
  return SCREEN_CORNERS[`${short}x${long}`] ?? 55;
}

/**
 * Where a floating tray sits, given the bottom safe-area inset of the window
 * it draws in: `offset` from the screen's bottom, the least bottom padding
 * (`clearance`) its content needs to clear the system UI, and its bottom
 * corners' radius. iOS draws the home indicator over content, so the tray
 * hugs the edge and follows the screen's corners; Android's navigation bar
 * is a strip of its own, so the tray stands above it.
 */
export function floatingBottom(insetBottom: number) {
  if (process.env.EXPO_OS !== 'ios') {
    return { offset: insetBottom + SHEET_EDGE, clearance: 0, bottomRadius: SHEET_RADIUS };
  }
  return {
    offset: SHEET_EDGE,
    clearance: Math.max(0, insetBottom - SHEET_EDGE),
    bottomRadius: insetBottom > 0 ? Math.max(SHEET_RADIUS, screenCornerRadius() - SHEET_EDGE) : SHEET_RADIUS,
  };
}

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const ease = {
  /** Default for anything arriving, and for press feedback. */
  out: Easing.bezier(0.23, 1, 0.32, 1),
  /** Larger surfaces: sheets, first-time reveals. */
  sheet: Easing.bezier(0.32, 0.72, 0, 1),
  /** Content swapping in place. */
  inOut: Easing.bezier(0.45, 0, 0.25, 1),
};

/** Milliseconds. Leaving is always quicker than arriving. */
export const duration = {
  press: 120,
  release: 240,
  exit: 160,
  swap: 250,
  enter: 320,
} as const;

/** Critically damped: settles without wobble. Opacity never springs. */
export const spring = { damping: 28, stiffness: 320, mass: 1 } as const;
/** A touch of overshoot, for small things popping in (a tick, a tile). */
export const springPop = { damping: 15, stiffness: 260, mass: 0.8 } as const;

type Weight = '400' | '500' | '600' | '700';

// Inter on both platforms, each weight its own embedded cut (see the
// expo-font plugin in app.json). Setting fontWeight on top of a cut would
// make iOS look for a bolder face in a family of one, so it is left out.
const INTER: Record<Weight, string> = {
  '400': 'Inter-Regular',
  '500': 'Inter-Medium',
  '600': 'Inter-SemiBold',
  '700': 'Inter-Bold',
};

export function font(weight: Weight) {
  return { fontFamily: INTER[weight] };
}

/**
 * Letter spacing for headings, from the size: about -2% of it for display
 * text, easing to nothing by body sizes (Inter's dynamic metrics).
 */
export function headingTracking(fontSize: number): number {
  const em = -0.0223 + 0.185 * Math.exp(-0.1745 * fontSize);
  return Math.min(0, Math.round(fontSize * em * 100) / 100);
}

const heading = (fontSize: number, lineHeight: number, weight: Weight) => ({
  ...font(weight),
  fontSize,
  lineHeight,
  letterSpacing: headingTracking(fontSize),
});

export const type = StyleSheet.create({
  /** The one big number on a screen: a total, a countdown. */
  hero: { ...heading(36, 42, '600'), fontVariant: ['tabular-nums'] },
  /** Page titles that scroll with the content. */
  largeTitle: heading(28, 36, '600'),
  /** Sign-in titles and the welcome headline. */
  display: heading(28, 36, '700'),
  /** Sheet and dialog titles, numbers on cards. */
  title: heading(20, 28, '600'),
  /** Button labels, emphasised titles. */
  headline: heading(15, 20, '600'),
  body: { ...font('400'), fontSize: 15, lineHeight: 22, letterSpacing: -0.1 },
  /** Row titles: medium, so they hold their weight next to regular subtitles. */
  bodyStrong: { ...font('500'), fontSize: 15, lineHeight: 22, letterSpacing: -0.1 },
  callout: { ...font('400'), fontSize: 14, lineHeight: 20, letterSpacing: -0.1 },
  calloutStrong: { ...font('600'), fontSize: 14, lineHeight: 20, letterSpacing: -0.1 },
  /** Field labels. */
  label: { ...font('500'), fontSize: 13, lineHeight: 18 },
  /** Headings over grouped rows, in grey: easy to scan, quiet to look at. */
  section: heading(15, 20, '600'),
  footnote: { ...font('400'), fontSize: 13, lineHeight: 18 },
  caption: { ...font('400'), fontSize: 12, lineHeight: 16, letterSpacing: 0.1 },
  captionStrong: { ...font('600'), fontSize: 12, lineHeight: 16, letterSpacing: 0.1 },
  /** Typed text in a field: 16pt, so iOS never zooms. */
  input: { ...font('400'), fontSize: 16, letterSpacing: -0.1, includeFontPadding: false },
});

export type TypeVariant = keyof typeof type;
