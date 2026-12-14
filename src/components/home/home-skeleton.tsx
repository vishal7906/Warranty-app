import { StyleSheet, View } from "react-native";

import { Skeleton, SkeletonGroup, radius, usePalette } from "@/design";

/** The home screen's shape while its purchases load: the total, the next deadline's slip, and a few agenda rows. */
export function HomeSkeleton() {
  const p = usePalette();
  return (
    <SkeletonGroup style={styles.root}>
      <View style={styles.summary}>
        <Skeleton width={110} height={12} />
        <Skeleton width={170} height={34} radius={10} />
        <View style={styles.legend}>
          {[64, 90, 64].map((width, i) => (
            <Skeleton key={i} width={width} height={12} />
          ))}
        </View>
      </View>
      <View style={[styles.slip, { backgroundColor: p.well }]}>
        <Skeleton width={130} height={12} color={p.fillRaised} />
        <Skeleton width={150} height={34} radius={10} color={p.fillRaised} />
        <View style={styles.what}>
          <Skeleton width={40} height={40} radius={radius.tile} color={p.fillRaised} />
          <View style={styles.rowText}>
            <Skeleton width="70%" height={14} color={p.fillRaised} />
            <Skeleton width="50%" height={12} color={p.fillRaised} />
          </View>
        </View>
        <Skeleton height={4} radius={2} color={p.fillRaised} style={styles.bar} />
      </View>
      <View style={styles.agenda}>
        <Skeleton width={110} height={14} style={styles.monthTitle} />
        <View style={[styles.group, { backgroundColor: p.well }]}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={styles.row}>
              <Skeleton width={40} height={40} radius={radius.tile} color={p.fillRaised} />
              <View style={styles.rowText}>
                <Skeleton width="60%" height={13} color={p.fillRaised} />
                <Skeleton width="40%" height={11} color={p.fillRaised} />
              </View>
              <Skeleton width={70} height={12} color={p.fillRaised} />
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
  summary: {
    gap: 10,
    paddingHorizontal: 4,
  },
  legend: {
    flexDirection: "row",
    gap: 18,
    marginTop: 4,
  },
  slip: {
    borderRadius: radius.card,
    borderCurve: "continuous",
    padding: 20,
    gap: 10,
  },
  what: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  bar: {
    marginTop: 24,
  },
  agenda: {
    gap: 10,
  },
  monthTitle: {
    marginLeft: 4,
  },
  group: {
    borderRadius: radius.card,
    borderCurve: "continuous",
    paddingVertical: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  rowText: {
    flex: 1,
    gap: 8,
  },
});
