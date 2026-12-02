import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { type StatusTone, toneColors } from '@/components/warranty/status';
import { Txt, font, radius, usePalette } from '@/design';

/**
 * Each built-in category's emoji, from Microsoft's Fluent Emoji 3D set (MIT,
 * see assets/images/categories/LICENSE). Bundled as images rather than typed
 * as emoji, so a category looks the same on iOS and Android. The emoji is a
 * category's only colour: the tiles and cards around it stay neutral.
 */
const CATEGORY_EMOJI: Record<string, number> = {
  electronics: require('@/assets/images/categories/electronics.png'),
  hardware: require('@/assets/images/categories/hardware.png'),
  fashion: require('@/assets/images/categories/fashion.png'),
  sport: require('@/assets/images/categories/sport.png'),
  'home & kitchen': require('@/assets/images/categories/home.png'),
  furniture: require('@/assets/images/categories/furniture.png'),
  automotive: require('@/assets/images/categories/automotive.png'),
  'beauty & personal care': require('@/assets/images/categories/beauty.png'),
  'toys & games': require('@/assets/images/categories/toys.png'),
  other: require('@/assets/images/categories/other.png'),
};

/**
 * A category's picture at `size`: its emoji (no category reads as "Other"),
 * or for a category the user made themselves, its first letter in the same
 * footprint.
 */
export function CategoryGlyph({ category, size }: { category: string | null | undefined; size: number }) {
  const p = usePalette();
  const name = category?.trim().toLowerCase();
  const emoji = name ? CATEGORY_EMOJI[name] : CATEGORY_EMOJI.other;
  if (emoji) {
    return <Image source={emoji} style={{ width: size, height: size }} contentFit="contain" accessible={false} />;
  }
  return (
    <Txt
      maxFontSizeMultiplier={1}
      style={[styles.letter, { width: size, fontSize: Math.round(size * 0.72), lineHeight: size, color: p.ink2 }]}
      accessible={false}>
      {category?.trim().charAt(0).toUpperCase() || '?'}
    </Txt>
  );
}

/**
 * A purchase's category as its emoji on a neutral tile. `status` adds the
 * warranty's state as a small dot on the corner.
 */
export function CategoryTile({
  category,
  size = 40,
  onWell = true,
  status,
}: {
  category: string | null | undefined;
  size?: number;
  /** What the tile sits on: it takes the other ground, and the status dot's ring matches it. */
  onWell?: boolean;
  status?: StatusTone;
}) {
  const p = usePalette();
  return (
    <View
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: size >= 40 ? radius.tile : radius.chip,
          backgroundColor: onWell ? p.tile : p.well,
        },
      ]}>
      <CategoryGlyph category={category} size={Math.round(size * 0.7)} />
      {status ? (
        <View
          style={[styles.dot, { backgroundColor: toneColors(p, status).solid, borderColor: onWell ? p.well : p.bg }]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
    borderCurve: 'continuous',
  },
  letter: {
    ...font('600'),
    textAlign: 'center',
  },
  dot: {
    position: 'absolute',
    right: -3,
    bottom: -3,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
});
