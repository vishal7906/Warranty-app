import { Image } from 'expo-image';
import { useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { spring } from '@/design';

const MAX_SCALE = 5;
const DOUBLE_TAP_SCALE = 2.5;

function clamp(value: number, min: number, max: number) {
  'worklet';
  return Math.min(Math.max(value, min), max);
}

/**
 * An image that pinches, pans and double-taps to zoom the same way on iOS and
 * Android (a scroll view only zooms on iOS). Gestures run on the UI thread;
 * letting go eases back inside the image's edges, and zooming out past 1x
 * springs home.
 */
export function ZoomableImage({
  uri,
  cacheKey,
  accessibilityLabel,
}: {
  uri: string;
  /** A key that outlives the URL (a storage path), so a picture already drawn elsewhere shows at once. */
  cacheKey?: string;
  accessibilityLabel: string;
}) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);
  const { width, height } = size;

  // How far the zoomed image may move before its edge would come inside the frame.
  const settle = (nextScale: number) => {
    'worklet';
    const maxX = (width * (nextScale - 1)) / 2;
    const maxY = (height * (nextScale - 1)) / 2;
    const toX = clamp(x.get(), -maxX, maxX);
    const toY = clamp(y.get(), -maxY, maxY);
    x.set(withSpring(toX, spring));
    y.set(withSpring(toY, spring));
    savedX.set(toX);
    savedY.set(toY);
  };

  const pinch = Gesture.Pinch()
    .onUpdate((e) => {
      scale.set(clamp(savedScale.get() * e.scale, 0.8, MAX_SCALE));
    })
    .onEnd(() => {
      const next = clamp(scale.get(), 1, MAX_SCALE);
      scale.set(withSpring(next, spring));
      savedScale.set(next);
      settle(next);
    });

  const pan = Gesture.Pan()
    .averageTouches(true)
    .onUpdate((e) => {
      if (savedScale.get() <= 1 && scale.get() <= 1) return;
      x.set(savedX.get() + e.translationX);
      y.set(savedY.get() + e.translationY);
    })
    .onEnd(() => {
      settle(savedScale.get());
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    // Fingers that move are pinching or panning, not tapping: fail at once
    // rather than hold those gestures until the tap times out.
    .maxDistance(16)
    .onEnd((e) => {
      if (savedScale.get() > 1) {
        scale.set(withSpring(1, spring));
        savedScale.set(1);
        x.set(withSpring(0, spring));
        y.set(withSpring(0, spring));
        savedX.set(0);
        savedY.set(0);
        return;
      }
      // Zoom towards where the finger tapped.
      const toX = clamp((width / 2 - e.x) * (DOUBLE_TAP_SCALE - 1), -(width * (DOUBLE_TAP_SCALE - 1)) / 2, (width * (DOUBLE_TAP_SCALE - 1)) / 2);
      const toY = clamp((height / 2 - e.y) * (DOUBLE_TAP_SCALE - 1), -(height * (DOUBLE_TAP_SCALE - 1)) / 2, (height * (DOUBLE_TAP_SCALE - 1)) / 2);
      scale.set(withSpring(DOUBLE_TAP_SCALE, spring));
      savedScale.set(DOUBLE_TAP_SCALE);
      x.set(withSpring(toX, spring));
      y.set(withSpring(toY, spring));
      savedX.set(toX);
      savedY.set(toY);
    });

  // Whichever starts first wins: a pinch (with its pan) or a double tap.
  const gesture = Gesture.Race(Gesture.Simultaneous(pinch, pan), doubleTap);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: scale.get() }],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <View
        style={styles.frame}
        collapsable={false}
        onLayout={(e: LayoutChangeEvent) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
        accessible
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint="Pinch or double-tap to zoom.">
        <Animated.View style={[styles.fill, style]}>
          <Image source={{ uri, cacheKey }} style={styles.fill} contentFit="contain" transition={200} />
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  frame: {
    flex: 1,
    overflow: 'hidden',
  },
  fill: {
    flex: 1,
  },
});
