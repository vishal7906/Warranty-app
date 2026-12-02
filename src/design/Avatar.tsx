import { StyleSheet, View } from 'react-native';

import { usePalette } from './palette';
import { font } from './tokens';
import { Txt } from './Txt';

/** Initials on the brand tint. */
export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const p = usePalette();
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || '?';
  return (
    <View
      style={[styles.root, { width: size, height: size, borderRadius: size / 2, backgroundColor: p.accentSoft }]}>
      <Txt maxFontSizeMultiplier={1.2} style={[styles.text, { color: p.solid, fontSize: size * 0.38, lineHeight: size * 0.5 }]}>
        {initials}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    ...font('600'),
  },
});
