import { StyleSheet, View } from 'react-native';

import { GUTTER, Skeleton, SkeletonGroup, radius, usePalette } from '@/design';

/** The home screen's shape while its purchases load: the coverage card, a row of cards, and a few rows. */
export function HomeSkeleton() {
  const p = usePalette();
  return (
    <SkeletonGroup style={styles.root}>
      <View style={[styles.card, { backgroundColor: p.well }]}>
        <Skeleton width={110} height={12} />
        <Skeleton width={160} height={34} radius={10} />
        <Skeleton width={190} height={12} />
        <Skeleton height={8} radius={4} style={styles.bar} />
        <View style={styles.chips}>
          <Skeleton width={84} height={36} radius={18} color={p.fillRaised} />
          <Skeleton width={110} height={36} radius={18} color={p.fillRaised} />
          <Skeleton width={84} height={36} radius={18} color={p.fillRaised} />
        </View>
      </View>
      <View style={styles.block}>
        <Skeleton width={100} height={14} style={styles.heading} />
        <View style={styles.rail}>
          {[0, 1].map((i) => (
            <View key={i} style={[styles.tileCard, { backgroundColor: p.well }]}>
              <Skeleton width={36} height={36} radius={radius.chip} color={p.tile} />
              <Skeleton width={70} height={30} radius={8} />
              <Skeleton width={120} height={12} />
              <Skeleton height={4} radius={2} />
            </View>
          ))}
        </View>
      </View>
      <View style={styles.block}>
        <Skeleton width={120} height={14} style={styles.heading} />
        <View style={[styles.group, { backgroundColor: p.well }]}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={styles.row}>
              <Skeleton width={40} height={40} radius={radius.tile} color={p.tile} />
              <View style={styles.rowText}>
                <Skeleton width="60%" height={13} />
                <Skeleton width="40%" height={11} />
              </View>
              <Skeleton width={56} height={20} radius={10} />
            </View>
          ))}
        </View>
      </View>
    </SkeletonGroup>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 28,
  },
  card: {
    borderRadius: radius.surface,
    borderCurve: 'continuous',
    padding: 20,
    gap: 10,
  },
  bar: {
    marginTop: 8,
  },
  chips: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  block: {
    gap: 12,
  },
  heading: {
    marginLeft: 4,
  },
  rail: {
    flexDirection: 'row',
    gap: 12,
    marginRight: -GUTTER,
    overflow: 'hidden',
  },
  tileCard: {
    width: 200,
    borderRadius: radius.card,
    borderCurve: 'continuous',
    padding: 16,
    gap: 14,
  },
  group: {
    borderRadius: radius.card,
    borderCurve: 'continuous',
    paddingVertical: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  rowText: {
    flex: 1,
    gap: 8,
  },
});
