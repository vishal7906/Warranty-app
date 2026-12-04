import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { BRAND } from '@/design';

/*
 * The app's mark: a receipt being scanned, with a camera's viewfinder corners
 * around it and the scan line across it. Above the line the receipt has been
 * read (brand blue); below it, not yet (pale). Its header is the warranty
 * shield and tick (warrantyFill in scripts/icon-glyphs.json).
 *
 * Drawn on a grid of 100 units centred on the origin, y running down. The app
 * icon is drawn from the same numbers by scripts/build-app-icons.swift: change
 * them in both.
 */

export const UNREAD = '#C9D7F2';
const WHITE = '#FFFFFF';

export const PAPER = { left: -31, top: -42, right: 31, bottom: 40 } as const;
const PAPER_CORNER = 6;
const TEETH = 6;
const TOOTH_DEPTH = 4.5;
/** The paper is stroked as well as filled, so the round join softens the zigzag's points. */
export const PAPER_STROKE = 1.6;

const FRAME = { halfWidth: 43, halfHeight: 53, radius: 12, arm: 10 } as const;
export const FRAME_STROKE = 4.6;
/** From the centre to the outside of the viewfinder's stroke, top or bottom. */
export const MARK_HALF_HEIGHT = FRAME.halfHeight + FRAME_STROKE / 2;

/** Where the scan line rests. */
export const BEAM_Y = 4.5;
export const BEAM_WIDTH = 3.8;
/** The soft glow around the scan line: this tall, brightest at the line. */
const GLOW = 10;
/** How far the scan line runs either side of the centre, outside the receipt. */
const BEAM_REACH = 39;
/** The gap the scan line leaves either side of the receipt's edges. */
const BEAM_GAP = 4.5;
/** The run above the scan line that is tinted toward it. */
const SWEPT = 26;

/** The mark's share of the app icon's side. */
export const MARK_SCALE = 0.7;

const SHIELD =
  'M18.7088 3.49534C16.8165 2.55382 14.5009 2 12 2C9.4991 2 7.1835 2.55382 5.29116 3.49534C4.36318 3.95706 3.89919 4.18792 3.4496 4.91378C3 5.63965 3 6.34248 3 7.74814V11.2371C3 16.9205 7.54236 20.0804 10.173 21.4338C10.9067 21.8113 11.2735 22 12 22C12.7265 22 13.0933 21.8113 13.8269 21.4338C16.4576 20.0804 21 16.9205 21 11.2371L21 7.74814C21 6.34249 21 5.63966 20.5504 4.91378C20.1008 4.18791 19.6368 3.95706 18.7088 3.49534Z';
const TICK = 'M9 11.5C9 11.5 10.4079 11.7519 11 13.5C11 13.5 12.5 10.5 15 9.5';

/** Absolute M, L, C, Q and Z commands, every number an x and y pair. */
export type Segments = (readonly [string, number[]])[];

/** Parses an absolute path, turning H and V into L so every command takes x and y pairs. */
function parse(d: string): Segments {
  let x = 0;
  let y = 0;
  return Array.from(d.matchAll(/([MLHVCQZ])([^MLHVCQZ]*)/g), ([, command, args]) => {
    const n = args.trim() ? args.trim().split(/[\s,]+/).map(Number) : [];
    if (command === 'H') x = n[0];
    else if (command === 'V') y = n[0];
    else if (n.length) {
      x = n[n.length - 2];
      y = n[n.length - 1];
    }
    return command === 'H' || command === 'V' ? (['L', [x, y]] as const) : ([command, n] as const);
  });
}

/** The path at scale `s` about the origin, moved down by `dy` first. */
export function place(path: Segments, s: number, dy = 0) {
  'worklet';
  let d = '';
  for (const [command, n] of path) {
    d += command;
    for (let i = 0; i < n.length; i += 2) d += `${(n[i] * s).toFixed(2)} ${((n[i + 1] + dy) * s).toFixed(2)} `;
  }
  return d;
}

function line(x0: number, x1: number, y: number): Segments {
  return [
    ['M', [x0, y]],
    ['L', [x1, y]],
  ];
}

/** The receipt: rounded at the top, torn off in a zigzag at the bottom. */
export const PAPER_PATH: Segments = (() => {
  const { left, top, right, bottom } = PAPER;
  const r = PAPER_CORNER;
  const base = bottom - TOOTH_DEPTH;
  const tooth = (right - left) / TEETH;
  const path: Segments = [
    ['M', [left, base]],
    ['L', [left, top + r]],
    ['Q', [left, top, left + r, top]],
    ['L', [right - r, top]],
    ['Q', [right, top, right, top + r]],
    ['L', [right, base]],
  ];
  for (let i = 0; i < TEETH; i++) {
    const x = right - i * tooth;
    path.push(['L', [x - tooth / 2, bottom]], ['L', [x - tooth, base]]);
  }
  path.push(['Z', []]);
  return path;
})();

export const FRAME_PATH: Segments = (() => {
  const { halfWidth: w, halfHeight: h, radius: r, arm } = FRAME;
  const path: Segments = [];
  for (const [sx, sy] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    path.push(
      ['M', [sx * w, sy * (h - r - arm)]],
      ['L', [sx * w, sy * (h - r)]],
      ['Q', [sx * w, sy * h, sx * (w - r), sy * h]],
      ['L', [sx * (w - r - arm), sy * h]]
    );
  }
  return path;
})();

/** Something printed on the receipt: brand blue once the scan line has passed `y`, pale before. */
export type Print = { path: Segments; y: number; width: number; fill?: boolean };

const LEFT = PAPER.left + 9;
const RIGHT = PAPER.right - 9;
const HEADER_Y = -30;
/** Moves a path on the 24pt glyph grid into the receipt's header, at half size. */
function intoHeader(path: Segments): Segments {
  return path.map(([command, n]) => [command, n.map((v, i) => (i % 2 ? HEADER_Y - 5.6 : LEFT - 1.2) + v * 0.5)] as const);
}

/** The header (the shield, then the shop's name), two items, then an item and the total below the line. */
export const PRINTS: Print[] = [
  { path: intoHeader(parse(SHIELD)), y: HEADER_Y, width: 0.75, fill: true },
  { path: line(LEFT + 14, LEFT + 26, HEADER_Y), y: HEADER_Y, width: 4.4 },
  ...[
    { y: -18, left: 22, right: 7, width: 4 },
    { y: -7, left: 17, right: 7, width: 4 },
    { y: 15, left: 20, right: 7, width: 4 },
    { y: 25.5, left: 12, right: 11, width: 4.4 },
  ].map(({ y, left, right, width }) => ({
    path: [...line(LEFT, LEFT + left, y), ...line(RIGHT - right, RIGHT, y)],
    y,
    width,
  })),
];
/** The tick on the header's shield, in white. */
export const TICK_PATH = intoHeader(parse(TICK));
export const TICK_WIDTH = 1.1;

/** The scan line across the receipt, at `y`. */
export function beamPath(y: number, s: number, dy = 0) {
  'worklet';
  const at = ((y + dy) * s).toFixed(2);
  return `M${(PAPER.left * s).toFixed(2)} ${at}L${(PAPER.right * s).toFixed(2)} ${at}`;
}

/** The scan line either side of the receipt, at `y`. */
export function beamOutsidePath(y: number, s: number, dy = 0) {
  'worklet';
  const at = ((y + dy) * s).toFixed(2);
  const reach = (BEAM_REACH * s).toFixed(2);
  const left = ((PAPER.left - BEAM_GAP) * s).toFixed(2);
  const right = ((PAPER.right + BEAM_GAP) * s).toFixed(2);
  return `M-${reach} ${at}L${left} ${at}M${right} ${at}L${reach} ${at}`;
}

/** A band across the receipt, from `top` to `bottom`. */
function band(top: number, bottom: number, s: number, dy: number) {
  'worklet';
  const t = ((top + dy) * s).toFixed(2);
  const b = ((bottom + dy) * s).toFixed(2);
  const l = (PAPER.left * s).toFixed(2);
  const r = (PAPER.right * s).toFixed(2);
  return `M${l} ${t}L${r} ${t}L${r} ${b}L${l} ${b}Z`;
}

/** The part of the receipt the scan line has just passed over, above `y`, which is tinted toward it. */
export function sweptPath(y: number, s: number, dy = 0) {
  'worklet';
  // Below the paper's rounded corners, and never below the line itself.
  return band(Math.min(Math.max(y - SWEPT, PAPER.top + PAPER_CORNER), y), y, s, dy);
}

/** The glow around the scan line at `y`. */
export function glowPath(y: number, s: number, dy = 0) {
  'worklet';
  return band(y - GLOW / 2, y + GLOW / 2, s, dy);
}

/**
 * The mark's two gradients, each bounded by whatever it fills: `{id}-swept`,
 * clear at the top and deepening toward the scan line, and `{id}-glow`,
 * brightest in its middle.
 */
export function MarkGradients({ id }: { id: string }) {
  return (
    <Defs>
      <LinearGradient id={`${id}-swept`} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={BRAND} stopOpacity={0} />
        <Stop offset="1" stopColor={BRAND} stopOpacity={0.16} />
      </LinearGradient>
      <LinearGradient id={`${id}-glow`} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={BRAND} stopOpacity={0} />
        <Stop offset="0.5" stopColor={BRAND} stopOpacity={0.3} />
        <Stop offset="1" stopColor={BRAND} stopOpacity={0} />
      </LinearGradient>
    </Defs>
  );
}

const STATIC = {
  frame: place(FRAME_PATH, 1),
  paper: place(PAPER_PATH, 1),
  tick: place(TICK_PATH, 1),
  beam: beamPath(BEAM_Y, 1),
  beamOutside: beamOutsidePath(BEAM_Y, 1),
  swept: sweptPath(BEAM_Y, 1),
  glow: glowPath(BEAM_Y, 1),
};

/** The mark as it sits on the app icon: `size` is the tile's side, which the mark takes MARK_SCALE of. */
export function ScanMark({ size }: { size: number }) {
  const half = 50 / MARK_SCALE;
  return (
    <Svg width={size} height={size} viewBox={`${-half} ${-half} ${half * 2} ${half * 2}`}>
      <MarkGradients id="mark" />
      <Path d={STATIC.frame} fill="none" stroke={WHITE} strokeWidth={FRAME_STROKE} strokeLinecap="round" strokeLinejoin="round" />
      <Path d={STATIC.beamOutside} fill="none" stroke={WHITE} strokeWidth={BEAM_WIDTH} strokeLinecap="round" />
      <Path d={STATIC.paper} fill={WHITE} stroke={WHITE} strokeWidth={PAPER_STROKE} strokeLinejoin="round" />
      <Path d={STATIC.swept} fill="url(#mark-swept)" />
      {PRINTS.map((print, i) => {
        const color = print.y < BEAM_Y ? BRAND : UNREAD;
        return (
          <Path
            key={i}
            d={place(print.path, 1)}
            fill={print.fill ? color : 'none'}
            stroke={color}
            strokeWidth={print.width}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        );
      })}
      <Path d={STATIC.tick} fill="none" stroke={WHITE} strokeWidth={TICK_WIDTH} strokeLinecap="round" strokeLinejoin="round" />
      <Path d={STATIC.glow} fill="url(#mark-glow)" />
      <Path d={STATIC.beam} fill="none" stroke={BRAND} strokeWidth={BEAM_WIDTH} />
    </Svg>
  );
}
