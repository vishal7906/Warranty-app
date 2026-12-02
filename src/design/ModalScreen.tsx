import type { ReactNode } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RoundButton } from './Button';
import { FormScroll } from './FormScroll';
import { usePalette } from './palette';
import { EDGE_LEAD, ScreenEdge } from './ScreenEdge';
import { GUTTER } from './tokens';
import { Txt } from './Txt';

/**
 * A full-screen task with its own bar: a close button, the title, and room
 * for one action. The content scrolls as a form, keeping the focused field
 * clear of the keyboard. Used for routes presented over the app (a claim,
 * an edit), so they look the same on iOS and Android.
 */
export function ModalScreen({
  title,
  onClose,
  closeLabel = 'Close',
  trailing,
  contentStyle,
  children,
}: {
  title: string;
  onClose: () => void;
  closeLabel?: string;
  trailing?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      <View style={[styles.bar, { paddingTop: insets.top }]}>
        <View style={styles.barRow}>
          <RoundButton icon="close" label={closeLabel} onPress={onClose} />
          <Txt variant="headline" numberOfLines={1} accessibilityRole="header" style={styles.title}>
            {title}
          </Txt>
          <View style={styles.trailing}>{trailing}</View>
        </View>
      </View>
      <View style={styles.root}>
        <FormScroll
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
          style={styles.root}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }, contentStyle]}>
          {children}
        </FormScroll>
        {/* Content passing under the bar or the home indicator goes soft
            instead of being cut. */}
        <ScreenEdge side="top" hold={0} />
        <ScreenEdge side="bottom" hold={insets.bottom} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  bar: {
    paddingHorizontal: GUTTER - 4,
  },
  barRow: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  title: {
    flex: 1,
    textAlign: 'center',
  },
  // Same width as the close button, so the title stays centred.
  trailing: {
    minWidth: 40,
    alignItems: 'flex-end',
  },
  content: {
    paddingHorizontal: GUTTER,
    // Starts clear of the top fade, which only shows once content scrolls under it.
    paddingTop: EDGE_LEAD.top,
    gap: 28,
  },
});
