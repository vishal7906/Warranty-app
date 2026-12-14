import { type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GUTTER, Icon, type IconName, PressScale, Txt, duration, radius } from '@/design';

/**
 * The dark stage full-screen viewers (receipts, product photos) are drawn on.
 * It stays dark in both themes, so what's shown is what you see.
 */
export const STAGE = '#0B0B0D';
export const ON_STAGE = '#FFFFFF';
export const ON_STAGE_2 = 'rgba(255, 255, 255, 0.64)';

/** The bar over the stage: Close, a title, and the viewer's actions, on a fade of the stage colour. */
export function StageBar({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.bar,
        {
          paddingTop: insets.top,
          experimental_backgroundImage: `linear-gradient(180deg, ${STAGE} 0%, ${STAGE} 70%, rgba(11, 11, 13, 0) 100%)`,
        },
      ]}>
      <View style={styles.barRow}>
        <StageButton icon="close" label="Close" onPress={onClose} />
        <View style={styles.titleBlock} accessible accessibilityRole="header">
          <Txt variant="headline" numberOfLines={1} style={{ color: ON_STAGE }}>
            {title}
          </Txt>
          {subtitle ? (
            <Txt variant="caption" numberOfLines={1} style={{ color: ON_STAGE_2 }}>
              {subtitle}
            </Txt>
          ) : null}
        </View>
        <View style={styles.actions}>{children}</View>
      </View>
    </View>
  );
}

/** A round button that reads on the dark stage in either theme. */
export function StageButton({
  icon,
  label,
  onPress,
  disabled = false,
  busy = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
}) {
  return (
    <PressScale
      onPress={onPress}
      disabled={disabled || busy}
      dimmed={disabled}
      scaleTo={0.92}
      fill={['rgba(255, 255, 255, 0.12)', 'rgba(255, 255, 255, 0.22)']}
      hitSlop={2}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, busy }}
      style={styles.stageButton}>
      {busy ? <ActivityIndicator size="small" color={ON_STAGE} /> : <Icon name={icon} size={20} color={ON_STAGE} strokeWidth={1.7} />}
    </PressScale>
  );
}

/** Why there's nothing to show, centred on the stage. */
export function StageMessage({ icon, title, message, children }: { icon: IconName; title: string; message: string; children?: ReactNode }) {
  return (
    <View style={styles.message}>
      <View style={styles.messageBadge}>
        <Icon name={icon} size={26} color={ON_STAGE_2} strokeWidth={1.6} />
      </View>
      <Txt variant="title" style={[styles.textCenter, { color: ON_STAGE }]}>
        {title}
      </Txt>
      <Txt variant="callout" style={[styles.textCenter, { color: ON_STAGE_2 }]}>
        {message}
      </Txt>
      {children}
    </View>
  );
}

/** A short note near the bottom (a failed share, say); the viewer clears it. */
export function StageNotice({ children }: { children: string | null }) {
  const insets = useSafeAreaInsets();
  if (!children) return null;
  return (
    <Animated.View
      entering={FadeIn.duration(duration.swap)}
      exiting={FadeOut.duration(duration.exit)}
      pointerEvents="none"
      style={[styles.notice, { bottom: insets.bottom + 24 }]}>
      <Txt variant="footnote" style={{ color: ON_STAGE }} accessibilityLiveRegion="polite">
        {children}
      </Txt>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: GUTTER - 4,
    paddingBottom: 12,
  },
  barRow: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  titleBlock: {
    flex: 1,
    alignItems: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  stageButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 32,
  },
  messageBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 6,
  },
  textCenter: {
    textAlign: 'center',
  },
  notice: {
    position: 'absolute',
    alignSelf: 'center',
    maxWidth: '86%',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
});
