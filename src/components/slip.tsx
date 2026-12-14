import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';

import { PressScale, Txt, radius, usePalette } from '@/design';

const NOTCH = 18;

/**
 * A grey card cut like a receipt slip: the main part, a dashed tear line with
 * a notch at each side, and a stub under it. Pressable when given `onPress`.
 */
export function Slip({
  children,
  stub,
  onPress,
  accessibilityLabel,
}: {
  children: ReactNode;
  stub?: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const p = usePalette();
  const content = (
    <>
      <View style={styles.body}>{children}</View>
      {stub ? (
        <>
          <View style={styles.tear} accessible={false}>
            <View style={[styles.notch, styles.notchLeft, { backgroundColor: p.bg }]} />
            <Svg height={2} style={styles.dashes}>
              <Line x1="0" y1="1" x2="100%" y2="1" stroke={p.line} strokeWidth={1.5} strokeDasharray="5 5" />
            </Svg>
            <View style={[styles.notch, styles.notchRight, { backgroundColor: p.bg }]} />
          </View>
          <View style={styles.stub}>{stub}</View>
        </>
      ) : null}
    </>
  );

  if (!onPress) {
    return (
      <View style={[styles.card, { backgroundColor: p.well }]} accessible={!!accessibilityLabel} accessibilityLabel={accessibilityLabel}>
        {content}
      </View>
    );
  }
  return (
    <PressScale
      onPress={onPress}
      scaleTo={0.98}
      fill={[p.well, p.fillPress]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={styles.card}>
      {content}
    </PressScale>
  );
}

/**
 * A span of time as a bar, filled with how much of it has gone, with what
 * it runs from and to underneath. Amber when `soon`, grey otherwise.
 */
export function SlipSpan({ gone, soon, from, to }: { gone: number; soon: boolean; from: string; to: string }) {
  const p = usePalette();
  return (
    <View style={styles.span}>
      <View style={[styles.track, { backgroundColor: p.track }]}>
        <View
          style={[styles.gone, { width: `${Math.min(1, Math.max(0, gone)) * 100}%`, backgroundColor: soon ? p.warnSolid : p.ink3 }]}
        />
      </View>
      <View style={styles.ends}>
        <Txt variant="caption" tone="ink3">
          {from}
        </Txt>
        <Txt variant="caption" tone="ink3">
          {to}
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    borderCurve: 'continuous',
  },
  body: {
    padding: 20,
    paddingBottom: 18,
    gap: 2,
  },
  tear: {
    height: NOTCH,
    justifyContent: 'center',
  },
  dashes: {
    marginHorizontal: NOTCH / 2 + 8,
  },
  notch: {
    position: 'absolute',
    width: NOTCH,
    height: NOTCH,
    borderRadius: NOTCH / 2,
  },
  notchLeft: {
    left: -NOTCH / 2,
  },
  notchRight: {
    right: -NOTCH / 2,
  },
  stub: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 18,
    gap: 14,
  },
  span: {
    gap: 8,
  },
  track: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  gone: {
    height: '100%',
    borderRadius: 2,
  },
  ends: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
});
