import { useEffect, useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { haptics } from './haptics';
import { Icon, type IconName } from './icons';
import { usePalette } from './palette';
import { radius, spring } from './tokens';
import { Txt } from './Txt';

const PAD = 3;

/**
 * One choice out of a few, as equal segments on a track with a raised thumb
 * that springs to the chosen one, each with an optional glyph before its
 * label. Drawn by the app, so it looks the same on iOS and Android.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: {
  options: { key: T; label: string; icon?: IconName }[];
  value: T;
  onChange: (next: T) => void;
  accessibilityLabel?: string;
}) {
  const p = usePalette();
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex((option) => option.key === value));
  const segment = width > 0 ? (width - PAD * 2) / options.length : 0;

  const x = useSharedValue(index * segment);
  useEffect(() => {
    x.set(withSpring(index * segment, spring));
  }, [index, segment, x]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      onLayout={(e: LayoutChangeEvent) => {
        const next = e.nativeEvent.layout.width;
        // Place the thumb without animating on the first measure.
        if (width === 0) x.set(index * ((next - PAD * 2) / options.length));
        setWidth(next);
      }}
      style={[styles.track, { backgroundColor: p.well }]}>
      {segment > 0 ? (
        <Animated.View
          style={[
            styles.thumb,
            {
              width: segment,
              backgroundColor: p.dark ? p.fillRaised : p.card,
              boxShadow: p.dark ? undefined : '0px 1px 3px rgba(0, 0, 0, 0.12)',
            },
            thumb,
          ]}
        />
      ) : null}
      {options.map((option) => {
        const selected = option.key === value;
        // Fitted to its segment only when it has the segment to itself: text
        // fitted inside a row re-measures smaller on every render, so a label
        // beside a glyph (short by design) truncates instead.
        const label = (
          <Txt
            variant={selected ? 'calloutStrong' : 'callout'}
            numberOfLines={1}
            adjustsFontSizeToFit={!option.icon}
            maxFontSizeMultiplier={1.3}
            style={[option.icon ? styles.label : null, { color: selected ? p.ink : p.ink2 }]}>
            {option.label}
          </Txt>
        );
        return (
          <Pressable
            key={option.key}
            onPress={() => {
              if (selected) return;
              haptics.selection();
              onChange(option.key);
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={option.label}
            style={styles.segment}>
            {option.icon ? (
              <View style={styles.withIcon}>
                <Icon name={option.icon} size={18} color={selected ? p.ink : p.ink2} strokeWidth={selected ? 1.8 : 1.6} />
                {label}
              </View>
            ) : (
              label
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    height: 44,
    padding: PAD,
    borderRadius: radius.control,
    borderCurve: 'continuous',
  },
  thumb: {
    position: 'absolute',
    top: PAD,
    bottom: PAD,
    left: PAD,
    borderRadius: radius.control - PAD,
    borderCurve: 'continuous',
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  withIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
  },
  label: {
    flexShrink: 1,
  },
});
