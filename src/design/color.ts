// Small colour helpers for building the palette, so it needs no colour library.

type RGB = [number, number, number];

function parse(hex: string): RGB {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.replace(/./g, (c) => c + c) : h.slice(0, 6);
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function format([r, g, b]: RGB): string {
  return `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

/** `amount` of `a` blended into `b` (0 is all `b`, 1 is all `a`). */
export function mix(amount: number, a: string, b: string): string {
  const x = parse(a);
  const y = parse(b);
  return format([0, 1, 2].map((i) => x[i] * amount + y[i] * (1 - amount)) as RGB);
}

/** `hex` at an opacity, as an rgba() string. */
export function rgba(hex: string, alpha: number): string {
  const [r, g, b] = parse(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const lighten = (amount: number, hex: string) => mix(amount, '#FFFFFF', hex);
export const darken = (amount: number, hex: string) => mix(amount, '#000000', hex);
