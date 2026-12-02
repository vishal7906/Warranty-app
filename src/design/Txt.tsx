import { Text, type TextProps } from 'react-native';

import { type Palette, usePalette } from './palette';
import { type TypeVariant, type } from './tokens';

export type Tone = keyof Pick<
  Palette,
  'ink' | 'ink2' | 'ink3' | 'solid' | 'onSolid' | 'ok' | 'warn' | 'danger'
>;

/**
 * Text in the design system's scale and one of the palette's ink tones, so
 * screens never pick their own font, size or grey.
 */
export function Txt({
  variant = 'body',
  tone = 'ink',
  style,
  ...props
}: TextProps & { variant?: TypeVariant; tone?: Tone }) {
  const p = usePalette();
  return <Text {...props} style={[type[variant], { color: p[tone] }, style]} />;
}
