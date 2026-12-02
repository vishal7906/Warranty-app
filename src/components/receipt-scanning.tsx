import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { LabelSwap, Txt, duration, ease, radius, rgba, type, usePalette } from '@/design';
import type { PickedReceipt } from '@/features/receipts/pick';

const FRAME_W = 176;
const FRAME_H = 224;
/** The glow trailing the scan line. */
const BEAM_H = 64;
/** One pass, from just above the photo until its glow has left the bottom. */
const SWEEP_MS = 2100;
/** How long each caption stays. */
const CAPTION_MS = 1800;
/** How far the viewfinder corners sit outside the photo. */
const BRACKET_GAP = 10;
const BRACKET = 24;

/** What the server picks out of a receipt, said one at a time while it works. */
const CAPTIONS = ['Finding the product', 'Picking out the price', 'Checking the dates', 'Looking for the warranty'];

// The photo settles in from slightly smaller, like it's been laid on the scanner.
function frameIn() {
  'worklet';
  const config = { duration: duration.enter, easing: ease.out };
  return {
    initialValues: { opacity: 0, transform: [{ scale: 0.94 }] },
    animations: { opacity: withTiming(1, config), transform: [{ scale: withTiming(1, config) }] },
  };
}

/**
 * The receipt being read: the photo in a viewfinder, with a line of light
 * sweeping down it, and a caption naming what's being looked for. The
 * animation explains the wait rather than decorating it. With Reduce Motion
 * the line stays off and the captions only cross-fade.
 */
export function ReceiptScanning({ receipt }: { receipt: PickedReceipt }) {
  const p = usePalette();
  const reduceMotion = useReducedMotion();
  const sweep = useSharedValue(0);
  const [caption, setCaption] = useState(0);

  useEffect(() => {
    if (reduceMotion) return;
    // Always top to bottom, entering above the photo and leaving fully below
    // it, so the jump back to the top happens out of sight. A gentle curve,
    // so the line is always moving: no dead pause at either end.
    sweep.set(withRepeat(withTiming(1, { duration: SWEEP_MS, easing: Easing.inOut(Easing.sin) }), -1, false));
    return () => cancelAnimation(sweep);
  }, [reduceMotion, sweep]);

  useEffect(() => {
    const timer = setInterval(() => setCaption((i) => (i + 1) % CAPTIONS.length), CAPTION_MS);
    return () => clearInterval(timer);
  }, []);

  // The line rides the beam's bottom edge: it starts just above the photo and
  // ends a full glow's height below it, both clipped by the frame.
  const beamStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(sweep.get(), [0, 1], [-BEAM_H - 4, FRAME_H + 4]) }],
  }));

  const corner = { borderColor: p.solid };

  return (
    <View style={styles.root}>
      <Animated.View
        entering={reduceMotion ? FadeIn.duration(duration.enter) : frameIn}
        style={styles.viewfinder}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden>
        <View
          style={[
            styles.frame,
            {
              backgroundColor: p.tile,
              borderColor: p.line,
              boxShadow: p.dark ? undefined : '0px 10px 24px -10px rgba(16, 24, 40, 0.35)',
            },
          ]}>
          <Image source={{ uri: receipt.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
          {reduceMotion ? null : (
            <Animated.View pointerEvents="none" style={[styles.beam, beamStyle]}>
              <View
                style={[
                  StyleSheet.absoluteFill,
                  { experimental_backgroundImage: `linear-gradient(180deg, ${rgba(p.solid, 0)}, ${rgba(p.solid, 0.26)})` },
                ]}
              />
              <View style={[styles.line, { backgroundColor: p.solid, boxShadow: `0px 0px 12px 2px ${rgba(p.solid, 0.7)}` }]} />
            </Animated.View>
          )}
        </View>
        <View style={[styles.corner, styles.topLeft, corner]} />
        <View style={[styles.corner, styles.topRight, corner]} />
        <View style={[styles.corner, styles.bottomLeft, corner]} />
        <View style={[styles.corner, styles.bottomRight, corner]} />
      </Animated.View>

      <View style={styles.copy} accessible accessibilityLiveRegion="polite" accessibilityLabel="Reading your receipt">
        <Txt variant="title" style={styles.center}>
          Reading your receipt
        </Txt>
        {/* Fixed height, so a caption swapping in never nudges the text below. */}
        <View style={styles.caption}>
          <LabelSwap text={CAPTIONS[caption]} style={[type.callout, styles.center, { color: p.ink2 }]} />
        </View>
      </View>

      {/* True of the usual path: scanReceipt sends the photo to the
          parse-receipt function, and only reads it on the phone as a fallback. */}
      <Txt variant="footnote" tone="ink3" style={styles.center}>
        {'Your photo goes to our server to be read.\nIt takes a few seconds.'}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    gap: 18,
    paddingTop: 22,
    paddingBottom: 10,
    paddingHorizontal: 12,
  },
  viewfinder: {
    width: FRAME_W + BRACKET_GAP * 2,
    height: FRAME_H + BRACKET_GAP * 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  frame: {
    width: FRAME_W,
    height: FRAME_H,
    borderRadius: radius.card,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  beam: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: BEAM_H,
    justifyContent: 'flex-end',
  },
  line: {
    height: 2,
    borderRadius: 1,
  },
  corner: {
    position: 'absolute',
    width: BRACKET,
    height: BRACKET,
  },
  topLeft: {
    top: 0,
    left: 0,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderTopLeftRadius: 14,
  },
  topRight: {
    top: 0,
    right: 0,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderTopRightRadius: 14,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: 14,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: 14,
  },
  copy: {
    alignItems: 'center',
    gap: 4,
  },
  caption: {
    height: 22,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    textAlign: 'center',
  },
});
