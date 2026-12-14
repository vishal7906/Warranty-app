import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { usePalette } from './palette';
import { font } from './tokens';
import { Txt } from './Txt';

/** The user's picture when there is one, otherwise initials on the brand tint. */
export function Avatar({
  name,
  size = 40,
  image,
}: {
  name: string;
  size?: number;
  /** `cacheKey` keeps the picture cached across signed URLs that change. */
  image?: { uri: string; cacheKey?: string };
}) {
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
      {image ? (
        <Image
          source={image}
          style={[StyleSheet.absoluteFill, { borderRadius: size / 2 }]}
          contentFit="cover"
          transition={150}
          accessibilityIgnoresInvertColors
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  text: {
    ...font('600'),
  },
});
