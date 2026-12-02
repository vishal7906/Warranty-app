import { useColorScheme } from 'react-native';

import { darken, lighten, mix, rgba } from './color';

/** The one accent. It marks action and state, never decoration. */
export const BRAND = '#2B6FF3';

export type Palette = {
  dark: boolean;
  /** Page. */
  bg: string;
  /** Raised content on the page. */
  card: string;
  /** Recessed areas: grouped rows, cards on the page, fields. */
  well: string;
  /** A tile or chip that sits on a well. */
  tile: string;
  /** Neutral fills for things on the page, at rest and pressed. */
  fill: string;
  fillPress: string;
  /** The same, for a button or pill that sits on a well or a card. */
  fillRaised: string;
  fillRaisedPress: string;
  /** The brand colour: primary buttons, links, selection. */
  solid: string;
  /** Top and bottom of the primary button's gradient, the only gradient. */
  solidTop: string;
  solidBottom: string;
  onSolid: string;
  /** The brand colour, faint: an avatar's ground, a selected chip. */
  accentSoft: string;
  /** The home screen's hero card: the brand colour deepened, white on it. */
  heroTop: string;
  heroBottom: string;
  /** Secondary text on the hero. */
  onHero2: string;
  /** Chips on the hero, at rest and pressed, and a bar's track. */
  heroFill: string;
  heroFillPress: string;
  heroTrack: string;
  ink: string;
  ink2: string;
  ink3: string;
  line: string;
  /** A track under a progress bar: a step stronger than a hairline. */
  track: string;
  // Warranty state. `*` for text, `*Solid` for dots and bars, `*Fill` behind text.
  ok: string;
  okSolid: string;
  okFill: string;
  warn: string;
  warnSolid: string;
  warnFill: string;
  danger: string;
  dangerSolid: string;
  dangerFill: string;
};

function build(dark: boolean): Palette {
  const bg = dark ? '#111215' : '#FFFFFF';
  const ink = dark ? '#F5F6F8' : '#1A1D26';
  // Every grey is the ink laid over the page, so they are one family.
  const tint = (amount: number) => mix(amount, ink, bg);
  return {
    dark,
    bg,
    card: dark ? tint(0.09) : '#FFFFFF',
    well: dark ? tint(0.065) : tint(0.042),
    tile: dark ? tint(0.13) : '#FFFFFF',
    fill: tint(dark ? 0.1 : 0.06),
    fillPress: tint(dark ? 0.16 : 0.11),
    fillRaised: tint(dark ? 0.17 : 0.075),
    fillRaisedPress: tint(dark ? 0.23 : 0.12),
    solid: dark ? lighten(0.08, BRAND) : BRAND,
    solidTop: lighten(0.07, BRAND),
    solidBottom: darken(0.06, BRAND),
    onSolid: '#FFFFFF',
    accentSoft: rgba(BRAND, dark ? 0.22 : 0.1),
    // A step darker in dark mode, so it doesn't glare off a black page.
    heroTop: dark ? '#2F68E6' : '#3D7EFF',
    heroBottom: dark ? '#173A9C' : '#1C4FD6',
    onHero2: 'rgba(255, 255, 255, 0.78)',
    heroFill: 'rgba(255, 255, 255, 0.14)',
    heroFillPress: 'rgba(255, 255, 255, 0.22)',
    heroTrack: 'rgba(255, 255, 255, 0.22)',
    ink,
    ink2: tint(dark ? 0.66 : 0.62),
    ink3: tint(dark ? 0.44 : 0.42),
    line: tint(dark ? 0.15 : 0.1),
    track: tint(dark ? 0.2 : 0.12),
    ok: dark ? '#4ADE80' : '#15803D',
    okSolid: dark ? '#34C77B' : '#22A55A',
    okFill: dark ? 'rgba(52, 199, 123, 0.16)' : '#E6F6EC',
    warn: dark ? '#FDBA74' : '#B45309',
    warnSolid: dark ? '#FB923C' : '#F08A24',
    warnFill: dark ? 'rgba(251, 146, 60, 0.16)' : '#FEF1E4',
    danger: dark ? '#FF8F86' : '#C2372F',
    dangerSolid: '#E5484D',
    dangerFill: dark ? 'rgba(255, 99, 92, 0.16)' : '#FBE8E6',
  };
}

const LIGHT = build(false);
const DARK = build(true);

/** The palette for the current light or dark appearance. Both are built once. */
export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? DARK : LIGHT;
}
