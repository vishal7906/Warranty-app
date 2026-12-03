import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { CategoryTile } from '@/components/warranty/category-tile';
import { CoverBar, coverLeft, describeEnd, remainingParts, statusTone } from '@/components/warranty/status';
import { GUTTER, PressScale, SectionHeader, Txt, radius, usePalette } from '@/design';
import type { ExpiringItem } from '@/features/purchases/expiring-item';
import { getWarrantyInfo } from '@/features/purchases/warranty';

const GAP = 12;
const MAX_CARD = 220;

/**
 * The warranties closest to running out, as a row of cards the width of a
 * thumb's swipe, each led by its category's emoji. Each leads with how long
 * is left, since that is what the row is for; the bar under it shows how much
 * of the cover is gone.
 */
export function EndingSoon({
  items,
  urgent,
  onOpen,
  onSeeAll,
}: {
  items: ExpiringItem[];
  /** Whether any of them is within the expiring window, which sets the heading. */
  urgent: boolean;
  onOpen: (id: string) => void;
  onSeeAll: () => void;
}) {
  const { width } = useWindowDimensions();
  // About a card and a half on a phone, so the row reads as scrollable.
  const cardWidth = Math.min(MAX_CARD, Math.round((width - GUTTER * 2 - GAP) / 1.55));

  if (items.length === 0) return null;

  return (
    <View style={styles.root}>
      <SectionHeader
        title={urgent ? 'Ending soon' : 'Ending next'}
        action={{ label: 'See all', onPress: onSeeAll, accessibilityLabel: 'See all warranties by end date' }}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={cardWidth + GAP}
        snapToAlignment="start"
        style={styles.rail}
        contentContainerStyle={styles.railContent}>
        {items.map((item) => (
          <EndingCard key={item.id} item={item} width={cardWidth} onPress={() => onOpen(item.id)} />
        ))}
      </ScrollView>
    </View>
  );
}

function EndingCard({ item, width, onPress }: { item: ExpiringItem; width: number; onPress: () => void }) {
  const p = usePalette();
  const info = getWarrantyInfo(item);
  const tone = statusTone(info.status);
  const { value, unit } = remainingParts(info.daysRemaining ?? 0);
  const end = describeEnd(item, info);

  return (
    <PressScale
      onPress={onPress}
      fill={[p.well, p.fillPress]}
      pressDelay={60}
      accessibilityRole="button"
      accessibilityLabel={`${item.product_name}, ${value === 'Today' ? 'warranty ends today' : `${value} ${unit}`}, ${end}`}
      style={[styles.card, { width }]}>
      <CategoryTile category={item.category} size={40} />
      <View style={styles.countdown}>
        <Txt variant="hero" tone={tone === 'warn' ? 'warn' : 'ink'} numberOfLines={1}>
          {value}
        </Txt>
        <Txt variant="footnote" tone="ink2" numberOfLines={1}>
          {unit}
        </Txt>
      </View>
      <View style={styles.meta}>
        <Txt variant="bodyStrong" numberOfLines={1}>
          {item.product_name}
        </Txt>
        <Txt variant="footnote" tone="ink2" numberOfLines={1}>
          {end}
        </Txt>
      </View>
      <CoverBar left={coverLeft(item)} tone={tone} />
    </PressScale>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 10,
  },
  // Runs edge to edge: cards slide out under the screen's sides, not the gutter.
  rail: {
    marginHorizontal: -GUTTER,
  },
  railContent: {
    paddingHorizontal: GUTTER,
    gap: GAP,
  },
  card: {
    borderRadius: radius.card,
    borderCurve: 'continuous',
    padding: 16,
    gap: 14,
  },
  countdown: {
    gap: 0,
  },
  meta: {
    gap: 2,
  },
});
