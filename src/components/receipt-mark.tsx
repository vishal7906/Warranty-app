import Svg, { Defs, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

/*
 * The app's icon, as vectors so it can be animated and stay sharp at any
 * size: a folder seen from the front. Its back is the whole tile, its pocket
 * runs across the bottom, and a receipt rises out of the pocket inside
 * glowing scan brackets, with a scan line across it. scripts/build-app-icons.py
 * draws the same design for the app icon: change the numbers in both. Its
 * blurs are stood in for here by layered strokes, and its shading by
 * gradients whose stops come from its formulas.
 *
 * Drawn on a grid of 100 units over the icon, centred on the origin, y
 * running down.
 */

/** The tile: its half-side and corner rounding. */
export const TILE = { half: 50, radius: 24 } as const;
const POCKET_TOP = 4;
const NOTCH_DEPTH = 9.4;
const RECEIPT = { top: -36.5, teeth: 7, toothDepth: 3.4, halfTop: 29.5, bottom: 20, halfBottom: 26.5 } as const;
/** The scan brackets round the receipt's visible part (outer edges, arm length, corner rounding). */
const BRACKETS = { half: 36.5, top: -43.5, bottom: 7.5, arm: 10.5, radius: 5.5 } as const;
export const BRACKET_WIDTH = 3.1;
/** The scan line across the receipt: where it rests, half its length, its core's thickness. */
export const SCAN_LINE = { y: -15.75, half: 46, width: 1.5 } as const;

export const INK = '#4F8EFF';
const SHADE = '#0A2A78';
const BRACKET_GLOW = '#BFDFFF';
const SCAN_CORE = '#EAF7FF';
const SCAN_GLOW = '#6FC6FF';

/** Absolute M, L, C and Z commands, every number an x and y pair. */
export type Segments = (readonly [string, number[]])[];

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

const KAPPA = 0.5523;

/** A quarter-circle corner from `from`, turning at `at`, ending at `to`. */
function corner(from: readonly [number, number], at: readonly [number, number], to: readonly [number, number]): Segments[number] {
  return [
    'C',
    [
      from[0] + (at[0] - from[0]) * KAPPA,
      from[1] + (at[1] - from[1]) * KAPPA,
      to[0] + (at[0] - to[0]) * KAPPA,
      to[1] + (at[1] - to[1]) * KAPPA,
      to[0],
      to[1],
    ],
  ];
}

/** The tile, which is the folder's back. */
export const TILE_PATH: Segments = (() => {
  const { half: h, radius: r } = TILE;
  return [
    ['M', [-h, -h + r]],
    corner([-h, -h + r], [-h, -h], [-h + r, -h]),
    ['L', [h - r, -h]],
    corner([h - r, -h], [h, -h], [h, -h + r]),
    ['L', [h, h - r]],
    corner([h, h - r], [h, h], [h - r, h]),
    ['L', [-h + r, h]],
    corner([-h + r, h], [-h, h], [-h, h - r]),
    ['Z', []],
  ];
})();

/** The pocket's top edge, across the tile: flat, with a dip in the middle so more of the receipt shows. */
export const EDGE_PATH: Segments = (() => {
  const t = POCKET_TOP;
  const d = NOTCH_DEPTH;
  return [
    ['M', [-TILE.half, t]],
    ['L', [-23, t]],
    ['C', [-19.6, t, -18.1, t + 0.8, -16.2, t + 2.7]],
    ['L', [-10.8, t + 8.1]],
    ['C', [-9.8, t + 9.1, -8.8, t + d, -7.4, t + d]],
    ['L', [7.4, t + d]],
    ['C', [8.8, t + d, 9.8, t + 9.1, 10.8, t + 8.1]],
    ['L', [16.2, t + 2.7]],
    ['C', [18.1, t + 0.8, 19.6, t, 23, t]],
    ['L', [TILE.half, t]],
  ];
})();

/** The pocket's front: the edge, then down the tile's sides and round its bottom corners. */
const FRONT_PATH: Segments = (() => {
  const { half: h, radius: r } = TILE;
  return [
    ...EDGE_PATH,
    ['L', [h, h - r]],
    corner([h, h - r], [h, h], [h - r, h]),
    ['L', [-h + r, h]],
    corner([-h + r, h], [-h, h], [-h, h - r]),
    ['Z', []],
  ];
})();

/** The receipt: torn in a zigzag along the top, narrowing a little toward the bottom, which the pocket hides. */
const RECEIPT_PATH: Segments = (() => {
  const { top, teeth, toothDepth, halfTop, bottom, halfBottom } = RECEIPT;
  const tooth = (halfTop * 2) / teeth;
  const path: Segments = [['M', [-halfTop, top]]];
  for (let i = 0; i < teeth; i++) {
    const x = -halfTop + i * tooth;
    path.push(['L', [x + tooth / 2, top + toothDepth]], ['L', [x + tooth, top]]);
  }
  path.push(['L', [halfBottom, bottom]], ['L', [-halfBottom, bottom]], ['Z', []]);
  return path;
})();

/** The soft shadow the tile casts on what it sits on, for the launch: an ellipse under its bottom edge. */
export const TILE_SHADOW_PATH: Segments = (() => {
  const cy = TILE.half - 1;
  const rx = TILE.half - 6;
  const ry = 8;
  return [
    ['M', [-rx, cy]],
    corner([-rx, cy], [-rx, cy - ry], [0, cy - ry]),
    corner([0, cy - ry], [rx, cy - ry], [rx, cy]),
    corner([rx, cy], [rx, cy + ry], [0, cy + ry]),
    corner([0, cy + ry], [-rx, cy + ry], [-rx, cy]),
    ['Z', []],
  ];
})();

/** The four brackets, each an L with a rounded corner, along the stroke's middle. */
export const BRACKETS_PATH: Segments = (() => {
  const { half, top, bottom, arm, radius: r } = BRACKETS;
  const inset = BRACKET_WIDTH / 2;
  const path: Segments = [];
  for (const sx of [-1, 1]) {
    for (const [sy, y] of [
      [-1, top],
      [1, bottom],
    ] as const) {
      const cx = sx * (half - inset);
      const cy = y - sy * inset;
      path.push(['M', [cx, cy - sy * arm]], ['L', [cx, cy - sy * r]], corner([cx, cy - sy * r], [cx, cy], [cx - sx * r, cy]), [
        'L',
        [cx - sx * arm, cy],
      ]);
    }
  }
  return path;
})();

/**
 * One shape of the mark: a path filled with a colour or one of
 * MarkGradients' gradients (`gradient`, the part after the id), or stroked;
 * `dy` moves it down. Widths and dashes are in grid units.
 */
export type Layer = {
  path: Segments;
  dy?: number;
  fill?: string;
  gradient?: string;
  stroke?: string;
  width?: number;
  dash?: readonly [number, number];
  cap?: 'round' | 'butt';
  opacity: number;
};

/** The folder's back, then its sides curving away. */
export const BACK_LAYERS: Layer[] = [
  { path: TILE_PATH, gradient: 'back', opacity: 1 },
  { path: TILE_PATH, gradient: 'back-sides', opacity: 1 },
];

/** The shadow the receipt casts on the back, softest first, then the receipt. */
export const RECEIPT_LAYERS: Layer[] = [
  { path: RECEIPT_PATH, dy: 1.8, stroke: SHADE, width: 5, opacity: 0.05 },
  { path: RECEIPT_PATH, dy: 1.8, stroke: SHADE, width: 2.4, opacity: 0.09 },
  { path: RECEIPT_PATH, dy: 1.8, fill: SHADE, opacity: 0.16 },
  { path: RECEIPT_PATH, gradient: 'paper', opacity: 1 },
];

/**
 * The pocket: the shadow its edge casts up onto the receipt (half hidden by
 * the front, drawn next), the front and its rounding, the light along its
 * edge, and stitching under it.
 */
export const POCKET_LAYERS: Layer[] = [
  { path: EDGE_PATH, stroke: SHADE, width: 3.2, cap: 'butt', opacity: 0.08 },
  { path: EDGE_PATH, stroke: SHADE, width: 1.6, cap: 'butt', opacity: 0.12 },
  { path: FRONT_PATH, gradient: 'front', opacity: 1 },
  { path: FRONT_PATH, gradient: 'front-sides', opacity: 1 },
  { path: EDGE_PATH, dy: 0.55, stroke: '#FFFFFF', width: 1.1, cap: 'butt', opacity: 0.75 },
  { path: EDGE_PATH, dy: 5.2, stroke: '#FFFFFF', width: 0.75, dash: [2.6, 1.9], cap: 'butt', opacity: 0.32 },
];

/** The brackets' glow, widest first, then the white stroke itself. */
export const BRACKET_LAYERS: Layer[] = [
  { width: BRACKET_WIDTH + 5, opacity: 0.04 },
  { width: BRACKET_WIDTH + 3.4, opacity: 0.07 },
  { width: BRACKET_WIDTH + 2, opacity: 0.12 },
  { width: BRACKET_WIDTH + 0.9, opacity: 0.22 },
].map((glow): Layer => ({ path: BRACKETS_PATH, stroke: BRACKET_GLOW, ...glow }));
BRACKET_LAYERS.push({ path: BRACKETS_PATH, stroke: '#FFFFFF', width: BRACKET_WIDTH, opacity: 1 });

/** The scan line's glow, tallest first, then its core: each a band fading out to its edges and ends. */
export const SCAN_LAYERS = [
  { height: 8, fill: 'scan-glow', opacity: 0.28 },
  { height: 3.2, fill: 'scan-glow', opacity: 0.6 },
  { height: SCAN_LINE.width, fill: 'scan-core', opacity: 1 },
] as const;

/** A band of the scan line, `height` tall, centred on `y`, at scale `s`. */
export function scanBandPath(y: number, height: number, s: number) {
  'worklet';
  const x = (SCAN_LINE.half * s).toFixed(2);
  const y0 = ((y - height / 2) * s).toFixed(2);
  const y1 = ((y + height / 2) * s).toFixed(2);
  return `M-${x} ${y0}H${x}V${y1}H-${x}Z`;
}

/** A line printed on the receipt, from x `from` to `to` at `y`. */
export type Print = { y: number; from: number; to: number };
export const PRINTS: Print[] = [
  { y: -21.5, from: -18.5, to: 18.5 },
  { y: -10, from: -18.5, to: 7.5 },
];
export const PRINT_WIDTH = 5.4;

/** A printed line, drawn `progress` of the way along, at scale `s`, moved down by `dy`. */
export function printPath({ y, from, to }: Print, progress: number, s: number, dy = 0) {
  'worklet';
  const at = ((y + dy) * s).toFixed(2);
  return `M${(from * s).toFixed(2)} ${at}L${((from + (to - from) * progress) * s).toFixed(2)} ${at}`;
}

/** A layer's props that never change: what it is filled or stroked with, under MarkGradients `id`. */
export function layerPaint(layer: Layer, id: string) {
  return layer.stroke
    ? {
        fill: 'none',
        stroke: layer.stroke,
        strokeLinecap: layer.cap ?? 'round',
        strokeLinejoin: 'round' as const,
      }
    : { fill: layer.gradient ? `url(#${id}-${layer.gradient})` : layer.fill };
}

export type LayerShape = {
  d: string;
  fillOpacity?: number;
  strokeWidth?: number;
  strokeOpacity?: number;
  strokeDasharray?: number[];
};

/** A layer's props at scale `s`, moved down by `dy`, at `opacity` of its own. */
export function layerShape(layer: Layer, s: number, dy = 0, opacity = 1): LayerShape {
  'worklet';
  const d = place(layer.path, s, dy + (layer.dy ?? 0));
  if (!layer.stroke) return { d, fillOpacity: layer.opacity * opacity };
  return {
    d,
    strokeWidth: (layer.width ?? 1) * s,
    strokeOpacity: layer.opacity * opacity,
    strokeDasharray: layer.dash ? [layer.dash[0] * s, layer.dash[1] * s] : undefined,
  };
}

/**
 * The mark's gradients, each bounded by whatever it fills: `{id}-back`,
 * `{id}-back-sides`, `{id}-paper`, `{id}-front`, `{id}-front-sides`,
 * `{id}-shadow`, and the scan line's `{id}-scan-glow` and `{id}-scan-core`,
 * which fade to every edge of their band.
 */
export function MarkGradients({ id }: { id: string }) {
  return (
    <Defs>
      {/* Darkening toward the pocket, with a little light along the top. */}
      <LinearGradient id={`${id}-back`} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#447FEF" />
        <Stop offset="0.1" stopColor="#3C77EB" />
        <Stop offset="0.2" stopColor="#336FE6" />
        <Stop offset="0.3" stopColor="#2D66DD" />
        <Stop offset="0.4" stopColor="#285CCB" />
        <Stop offset="0.5" stopColor="#224FB2" />
        <Stop offset="0.54" stopColor="#1F4AA7" />
      </LinearGradient>
      <LinearGradient id={`${id}-back-sides`} x1="0" y1="0" x2="1" y2="0">
        <Stop offset="0" stopColor={SHADE} stopOpacity={0.2} />
        <Stop offset="0.07" stopColor={SHADE} stopOpacity={0.05} />
        <Stop offset="0.14" stopColor={SHADE} stopOpacity={0} />
        <Stop offset="0.86" stopColor={SHADE} stopOpacity={0} />
        <Stop offset="0.93" stopColor={SHADE} stopOpacity={0.05} />
        <Stop offset="1" stopColor={SHADE} stopOpacity={0.2} />
      </LinearGradient>
      <LinearGradient id={`${id}-paper`} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#FFF8EA" />
        <Stop offset="0.88" stopColor="#F1E6D2" />
      </LinearGradient>
      {/* A gloss under the edge, deepening to the bottom. */}
      <LinearGradient id={`${id}-front`} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#9BBEFC" />
        <Stop offset="0.087" stopColor="#8AB2FA" />
        <Stop offset="0.174" stopColor="#7CA8F8" />
        <Stop offset="0.261" stopColor="#70A0F7" />
        <Stop offset="0.348" stopColor="#699AF5" />
        <Stop offset="0.565" stopColor="#5B8FF1" />
        <Stop offset="0.739" stopColor="#5086EE" />
        <Stop offset="0.87" stopColor="#457BE5" />
        <Stop offset="1" stopColor="#376ACE" />
      </LinearGradient>
      <LinearGradient id={`${id}-front-sides`} x1="0" y1="0" x2="1" y2="0">
        <Stop offset="0" stopColor={SHADE} stopOpacity={0.17} />
        <Stop offset="0.08" stopColor={SHADE} stopOpacity={0.04} />
        <Stop offset="0.16" stopColor={SHADE} stopOpacity={0} />
        <Stop offset="0.84" stopColor={SHADE} stopOpacity={0} />
        <Stop offset="0.92" stopColor={SHADE} stopOpacity={0.04} />
        <Stop offset="1" stopColor={SHADE} stopOpacity={0.17} />
      </LinearGradient>
      <RadialGradient id={`${id}-shadow`} cx="0.5" cy="0.5" r="0.5">
        <Stop offset="0" stopColor={SHADE} stopOpacity={0.5} />
        <Stop offset="0.5" stopColor={SHADE} stopOpacity={0.3} />
        <Stop offset="1" stopColor={SHADE} stopOpacity={0} />
      </RadialGradient>
      <RadialGradient id={`${id}-scan-glow`} cx="0.5" cy="0.5" r="0.5">
        <Stop offset="0" stopColor={SCAN_GLOW} stopOpacity={1} />
        <Stop offset="0.45" stopColor={SCAN_GLOW} stopOpacity={0.5} />
        <Stop offset="1" stopColor={SCAN_GLOW} stopOpacity={0} />
      </RadialGradient>
      <RadialGradient id={`${id}-scan-core`} cx="0.5" cy="0.5" r="0.5">
        <Stop offset="0" stopColor={SCAN_CORE} stopOpacity={1} />
        <Stop offset="0.7" stopColor={SCAN_CORE} stopOpacity={0.9} />
        <Stop offset="1" stopColor={SCAN_CORE} stopOpacity={0} />
      </RadialGradient>
    </Defs>
  );
}

const STATIC = [...BACK_LAYERS, ...RECEIPT_LAYERS].map((layer) => ({ layer, shape: layerShape(layer, 1) }));
const STATIC_TOP = [...POCKET_LAYERS, ...BRACKET_LAYERS].map((layer) => ({ layer, shape: layerShape(layer, 1) }));
const STATIC_PRINTS = PRINTS.map((print) => printPath(print, 1, 1));
const STATIC_SCAN = SCAN_LAYERS.map((layer) => scanBandPath(SCAN_LINE.y, layer.height, 1));

/** The app icon, rounded as a tile: `size` is its side. */
export function ReceiptMark({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="-50 -50 100 100">
      <MarkGradients id="mark" />
      {STATIC.map(({ layer, shape }, i) => (
        <Path key={`under-${i}`} {...layerPaint(layer, 'mark')} {...shape} />
      ))}
      {STATIC_PRINTS.map((d, i) => (
        <Path key={`print-${i}`} d={d} stroke={INK} strokeWidth={PRINT_WIDTH} strokeLinecap="round" />
      ))}
      {STATIC_TOP.map(({ layer, shape }, i) => (
        <Path key={`over-${i}`} {...layerPaint(layer, 'mark')} {...shape} />
      ))}
      {SCAN_LAYERS.map((layer, i) => (
        <Path key={`scan-${i}`} d={STATIC_SCAN[i]} fill={`url(#mark-${layer.fill})`} fillOpacity={layer.opacity} />
      ))}
    </Svg>
  );
}
