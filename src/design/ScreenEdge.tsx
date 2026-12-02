import { StyleSheet, View } from 'react-native';

import { rgba } from './color';
import { usePalette } from './palette';

/** How far the soft edge runs past the area it protects. */
export const EDGE_LEAD = { top: 18, bottom: 22 };

/**
 * Content scrolling under the status bar goes soft instead of being cut: a
 * wash of the page colour, solid across the area it protects and clearing
 * just past it. Drawn the same on iOS and Android.
 */
export function ScreenEdge({ side, hold }: { side: 'top' | 'bottom'; hold: number }) {
  const p = usePalette();
  const height = hold + EDGE_LEAD[side];
  if (height <= 0) return null;
  const solid = Math.round((hold / height) * 100);
  const direction = side === 'top' ? '180deg' : '0deg';
  return (
    <View
      pointerEvents="none"
      style={[
        styles.edge,
        side === 'top' ? { top: 0 } : { bottom: 0 },
        {
          height,
          // Solid across the area it protects, so nothing reads through
          // beside a floating button or the compact title, then clearing.
          experimental_backgroundImage: `linear-gradient(${direction}, ${p.bg} 0%, ${p.bg} ${solid}%, ${rgba(p.bg, 0)} 100%)`,
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  edge: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 5,
  },
});
