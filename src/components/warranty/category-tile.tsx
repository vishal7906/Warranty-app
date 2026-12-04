import { type ReactNode, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';

import { CATEGORY_ICONS, type CategoryIcon, type CategoryShape, SOFT_OPACITY } from '@/components/warranty/category-icons';
import { MOTIONS, type MotionName, useRig } from '@/components/warranty/category-motion';
import { type StatusTone, toneColors } from '@/components/warranty/status';
import { PressScale, Txt, font, haptics, radius, usePalette } from '@/design';

const MIRROR = 'matrix(-1 0 0 1 24 0)';
/** Stands in for "no key yet", so a glyph told to play on mount does. */
const UNPLAYED = Symbol('unplayed');

function Shapes({ icon, shapes, size }: { icon: CategoryIcon; shapes: CategoryShape[]; size: number }) {
  const p = usePalette();
  const softOpacity = p.dark ? SOFT_OPACITY.dark : SOFT_OPACITY.light;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <G transform={icon.transform}>
        {shapes.flatMap((shape, i) => {
          const paint = {
            d: shape.d,
            fill: icon.hue,
            fillRule: 'evenodd' as const,
            fillOpacity: shape.soft ? softOpacity : 1,
          };
          return shape.mirror
            ? [<Path key={i} {...paint} />, <Path key={`${i}m`} {...paint} transform={MIRROR} />]
            : [<Path key={i} {...paint} />];
        })}
      </G>
    </Svg>
  );
}

function Letter({ category, size }: { category: string | null | undefined; size: number }) {
  const p = usePalette();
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
 * A glyph that plays its motion each time `playKey` changes, and on mount
 * with `playOnMount`. Its loose part, if any, is drawn on a layer of its own
 * above the rest, so the motion can move it alone.
 */
function MovingGlyph({
  motion: name,
  size,
  playKey,
  playOnMount,
  base,
  part,
}: {
  motion: MotionName;
  size: number;
  playKey: unknown;
  playOnMount: boolean;
  base: ReactNode;
  part?: ReactNode;
}) {
  const rig = useRig();
  const motion = MOTIONS[name];
  const played = useRef<unknown>(playOnMount ? UNPLAYED : playKey);

  useEffect(() => {
    if (Object.is(played.current, playKey)) return;
    played.current = playKey;
    motion.play(rig, size / 24);
  }, [playKey, motion, rig, size]);

  const whole = useAnimatedStyle(() => ({
    transform: [
      { translateX: rig.x.get() },
      { translateY: rig.y.get() },
      { rotate: `${rig.rotate.get()}deg` },
      { scaleX: rig.scaleX.get() },
      { scaleY: rig.scaleY.get() },
    ],
  }));
  const loose = useAnimatedStyle(() => ({
    transform: [{ translateY: rig.partY.get() }, { rotate: `${rig.partRotate.get()}deg` }],
  }));

  return (
    <Animated.View style={[{ width: size, height: size }, 'origin' in motion && { transformOrigin: motion.origin }, whole]}>
      {base}
      {part ? (
        <Animated.View
          style={[StyleSheet.absoluteFill, 'partOrigin' in motion && { transformOrigin: motion.partOrigin }, loose]}>
          {part}
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

/**
 * A category's picture at `size`: its icon (no category reads as "Other"),
 * or for a category the user made themselves, its first letter in the same
 * footprint. The icon is a category's only colour: the tiles and cards around
 * it stay neutral.
 *
 * Given a `playKey`, it moves like the thing it shows each time the key
 * changes (and on mount with `playOnMount`); without one it stays still and
 * costs no animation.
 */
export function CategoryGlyph({
  category,
  size,
  playKey,
  playOnMount = false,
}: {
  category: string | null | undefined;
  size: number;
  playKey?: unknown;
  playOnMount?: boolean;
}) {
  const name = category?.trim().toLowerCase();
  const icon = name ? CATEGORY_ICONS[name] : CATEGORY_ICONS.other;
  const still = playKey === undefined;

  if (!icon) {
    const letter = <Letter category={category} size={size} />;
    return still ? letter : <MovingGlyph motion="hop" size={size} playKey={playKey} playOnMount={playOnMount} base={letter} />;
  }
  if (still) return <Shapes icon={icon} shapes={icon.shapes} size={size} />;

  const loose = icon.shapes.filter((shape) => shape.part);
  return (
    <MovingGlyph
      motion={icon.motion}
      size={size}
      playKey={playKey}
      playOnMount={playOnMount}
      base={<Shapes icon={icon} shapes={loose.length ? icon.shapes.filter((shape) => !shape.part) : icon.shapes} size={size} />}
      part={loose.length ? <Shapes icon={icon} shapes={loose} size={size} /> : undefined}
    />
  );
}

/**
 * A purchase's category as its icon on a neutral tile. `status` adds the
 * warranty's state as a small dot on the corner. With `tappable`, tapping
 * the tile plays the icon's motion; leave it off inside a row that's
 * tappable itself.
 */
export function CategoryTile({
  category,
  size = 40,
  onWell = true,
  status,
  tappable = false,
}: {
  category: string | null | undefined;
  size?: number;
  /** What the tile sits on: it takes the other ground, and the status dot's ring matches it. */
  onWell?: boolean;
  status?: StatusTone;
  tappable?: boolean;
}) {
  const p = usePalette();
  const [taps, setTaps] = useState(0);
  const tile = [
    styles.tile,
    {
      width: size,
      height: size,
      borderRadius: size >= 40 ? radius.tile : radius.chip,
      backgroundColor: onWell ? p.tile : p.well,
    },
  ];
  const content = (
    <>
      <CategoryGlyph category={category} size={Math.round(size * 0.7)} playKey={tappable ? taps : undefined} />
      {status ? (
        <View
          style={[styles.dot, { backgroundColor: toneColors(p, status).solid, borderColor: onWell ? p.well : p.bg }]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
      ) : null}
    </>
  );

  if (!tappable) return <View style={tile}>{content}</View>;
  return (
    <PressScale
      scaleTo={0.92}
      hitSlop={6}
      onPress={() => {
        haptics.selection();
        setTaps((n) => n + 1);
      }}
      // Play, not a control: screen readers skip it.
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={tile}>
      {content}
    </PressScale>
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
