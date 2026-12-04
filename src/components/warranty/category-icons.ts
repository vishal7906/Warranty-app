import type { MotionName } from '@/components/warranty/category-motion';

/**
 * The built-in categories' icons: filled, rounded glyphs on a 24 grid, each in
 * one hue. A shape is drawn in the full hue, or with `soft` in the same hue
 * see-through (SOFT_OPACITY), so the light part tracks whatever the glyph sits
 * on (a white tile, a dark one, a tinted chip). Shapes are drawn in order and fill
 * even-odd, so a later subpath inside an earlier one cuts a hole.
 */
export type CategoryShape = {
  d: string;
  soft?: boolean;
  /** Also draw the shape mirrored across the glyph's vertical centre line. */
  mirror?: boolean;
  /** Part of the icon's one loose piece, which its motion moves on its own. Drawn above the rest. */
  part?: boolean;
};

export type CategoryIcon = {
  hue: string;
  shapes: CategoryShape[];
  /** How it moves when tapped or picked. */
  motion: MotionName;
  /** An SVG transform for the whole glyph, such as a tilt. */
  transform?: string;
};

/** How see-through a `soft` shape is. Stronger in dark mode, where a faint one turns muddy. */
export const SOFT_OPACITY = { light: 0.42, dark: 0.55 };

const n = (v: number) => +v.toFixed(3);

/** A rounded rectangle. */
function rr(x: number, y: number, w: number, h: number, r: number) {
  const a = `A${n(r)} ${n(r)} 0 0 1`;
  return (
    `M${n(x + r)} ${n(y)}H${n(x + w - r)}${a} ${n(x + w)} ${n(y + r)}V${n(y + h - r)}` +
    `${a} ${n(x + w - r)} ${n(y + h)}H${n(x + r)}${a} ${n(x)} ${n(y + h - r)}V${n(y + r)}${a} ${n(x + r)} ${n(y)}Z`
  );
}

function circle(cx: number, cy: number, r: number) {
  return `M${n(cx - r)} ${n(cy)}A${n(r)} ${n(r)} 0 1 0 ${n(cx + r)} ${n(cy)}A${n(r)} ${n(r)} 0 1 0 ${n(cx - r)} ${n(cy)}Z`;
}

const PHONE_SCREEN = rr(7.25, 3.25, 9.5, 17.5, 2);
const PAD = 'M6.7 8.95H8.3V10.45H9.8V12.05H8.3V13.55H6.7V12.05H5.2V10.45H6.7Z';
const BUTTONS = circle(15.9, 12.3, 1.15) + circle(18.1, 10.1, 1.15);

export const CATEGORY_ICONS: Record<string, CategoryIcon> = {
  electronics: {
    motion: 'buzz',
    hue: '#6366F1',
    shapes: [
      { d: PHONE_SCREEN, soft: true },
      { d: rr(5.5, 1.5, 13, 21, 3.5) + PHONE_SCREEN },
      { d: rr(10.25, 4.75, 3.5, 1.5, 0.75) },
    ],
  },
  hardware: {
    motion: 'swing',
    hue: '#F97316',
    transform: 'rotate(45 12 12)',
    shapes: [
      { d: rr(10.25, 7.5, 3.5, 15, 1.75), soft: true },
      {
        d: 'M8.3 3H13.4L17.3 4.6C17.72 4.77 18 5.18 18 5.64V6.86C18 7.32 17.72 7.73 17.3 7.9L13.4 9.5H8.3C7.31 9.5 6.5 8.69 6.5 7.7V4.8C6.5 3.81 7.31 3 8.3 3Z',
      },
    ],
  },
  fashion: {
    motion: 'sway',
    hue: '#8B5CF6',
    shapes: [
      {
        d: 'M15 3.5H17.6C18.9 3.5 20.1 4.3 20.6 5.5L22.1 9.6C22.4 10.4 22 11.3 21.2 11.6L18.6 12.5C18 12.7 17.4 12.6 17 12.3H16Z',
        soft: true,
        mirror: true,
      },
      {
        d: 'M7 5.2C7 4.25 7.75 3.5 8.7 3.5H9.4C9.8 5 10.8 6 12 6C13.2 6 14.2 5 14.6 3.5H15.3C16.25 3.5 17 4.25 17 5.2V19.8C17 20.75 16.25 21.5 15.3 21.5H8.7C7.75 21.5 7 20.75 7 19.8Z',
      },
    ],
  },
  sport: {
    motion: 'lift',
    hue: '#65A30D',
    transform: 'rotate(-45 12 12)',
    shapes: [
      { d: rr(6, 10.75, 12, 2.5, 1.25), soft: true },
      { d: rr(5, 5.5, 3.5, 13, 1.75), mirror: true },
      { d: rr(2.25, 8, 3.5, 8, 1.4), mirror: true },
    ],
  },
  'home & kitchen': {
    motion: 'lid',
    hue: '#14B8A6',
    shapes: [
      {
        d: 'M4.5 10C3.95 10 3.5 9.55 3.5 9C3.5 6.8 7.3 5.25 12 5.25C16.7 5.25 20.5 6.8 20.5 9C20.5 9.55 20.05 10 19.5 10Z',
        soft: true,
        part: true,
      },
      { d: rr(10.25, 3, 3.5, 2.75, 1.2), part: true },
      { d: 'M5.5 11H18.5C19.05 11 19.5 11.45 19.5 12V17.5C19.5 19.16 18.16 20.5 16.5 20.5H7.5C5.84 20.5 4.5 19.16 4.5 17.5V12C4.5 11.45 4.95 11 5.5 11Z' },
      { d: rr(2, 12.25, 3.5, 2.5, 1.25), mirror: true },
    ],
  },
  furniture: {
    motion: 'squash',
    hue: '#0EA5E9',
    shapes: [
      { d: rr(4.5, 5, 15, 9, 3), soft: true },
      { d: rr(5, 13, 14, 5.5, 1.2) },
      { d: rr(2, 10, 4.5, 9.5, 2.25), mirror: true },
      { d: rr(3.5, 18.5, 2, 3, 0.9), mirror: true },
    ],
  },
  automotive: {
    motion: 'bounce',
    hue: '#F43F5E',
    shapes: [
      { d: 'M7.4 4H16.6C17.45 4 18.2 4.55 18.5 5.35L20.2 10H3.8L5.5 5.35C5.8 4.55 6.55 4 7.4 4Z', soft: true },
      { d: rr(1.5, 8.3, 2.6, 1.8, 0.9), mirror: true },
      { d: rr(4, 16.5, 3.5, 4.5, 1.25), mirror: true },
      { d: rr(2.5, 9.5, 19, 8.5, 2.75) + circle(6.75, 13.5, 1.6) + circle(17.25, 13.5, 1.6) + rr(10, 14.4, 4, 1.4, 0.7) },
    ],
  },
  'beauty & personal care': {
    motion: 'twist',
    hue: '#EC4899',
    shapes: [
      { d: rr(8.5, 10.5, 7, 3.5, 1), soft: true },
      { d: 'M9.5 11V6.8C9.5 5.6 10.15 4.5 11.2 3.95L13.4 2.75C13.95 2.45 14.5 2.85 14.5 3.45V11Z', part: true },
      { d: rr(7.5, 13.5, 9, 8.5, 2) },
    ],
  },
  'toys & games': {
    motion: 'rumble',
    hue: '#EAB308',
    shapes: [
      { d: PAD + BUTTONS, soft: true },
      {
        d:
          'M7 5.5H17C19.8 5.5 21.6 7.6 22 10.4L22.6 15.2C22.9 17.6 21.1 19.5 19 19.5C17.7 19.5 16.8 18.8 16.1 17.9L15.2 16.5H8.8L7.9 17.9C7.2 18.8 6.3 19.5 5 19.5C2.9 19.5 1.1 17.6 1.4 15.2L2 10.4C2.4 7.6 4.2 5.5 7 5.5Z' +
          PAD +
          BUTTONS,
      },
    ],
  },
  other: {
    motion: 'hop',
    hue: '#64748B',
    shapes: [
      { d: rr(2.5, 3.5, 19, 5, 1.6), soft: true },
      { d: rr(4, 9.5, 16, 11.5, 2) + rr(9.5, 12, 5, 1.8, 0.9) },
    ],
  },
};
