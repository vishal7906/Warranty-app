import { Fragment } from "react";
import { Pressable, Text, View } from "react-native";

import { Radius, Spacing } from "@/constants/theme";
import { formatMoneyCompact } from "@/features/purchases/format";
import type { WarrantySummary } from "@/features/purchases/summary";
import { useTheme } from "@/hooks/use-theme";

type Stat = {
  key: string;
  value: string;
  label: string;
  accessibilityLabel: string;
  color?: string;
  onPress: () => void;
};

/** Three headline numbers above the home screen's lists. */
export function WarrantySummaryStrip({ summary, onShowAll, onShowExpiring }: { summary: WarrantySummary; onShowAll: () => void; onShowExpiring: () => void }) {
  const colors = useTheme();

  const covered = formatMoneyCompact(summary.coveredValue, summary.currency);
  const stats: Stat[] = [
    {
      key: "active",
      value: String(summary.activeCount),
      label: "Active",
      accessibilityLabel: `${summary.activeCount} active warranties`,
      onPress: onShowAll,
    },
    {
      key: "covered",
      // A "+" marks that purchases in other currencies aren't in the total.
      value: summary.hasOtherCurrencies ? `${covered}+` : covered,
      label: "Value covered",
      accessibilityLabel: `${covered} of purchases under warranty${summary.hasOtherCurrencies ? ", plus some in other currencies" : ""}`,
      onPress: onShowAll,
    },
    {
      key: "expiring",
      value: String(summary.expiringCount),
      label: "Expiring soon",
      accessibilityLabel: `${summary.expiringCount} expiring within 30 days`,
      color: summary.expiringCount > 0 ? colors.warning : undefined,
      onPress: onShowExpiring,
    },
  ];

  return (
    <View
      style={{
        flexDirection: "row",
        marginHorizontal: Spacing.three,
        backgroundColor: colors.backgroundElement,
        borderRadius: Radius.card,
        borderCurve: "continuous",
        boxShadow: "0 1px 2px rgba(0, 0, 0, 0.05)",
        overflow: "hidden",
      }}
    >
      {stats.map((stat, index) => (
        <Fragment key={stat.key}>
          {index > 0 ? <View style={{ width: 0.5, marginVertical: Spacing.three, backgroundColor: colors.separator }} /> : null}
          <Pressable accessibilityRole="button" accessibilityLabel={stat.accessibilityLabel} onPress={stat.onPress} style={{ flex: 1 }}>
            {({ pressed }) => (
              <View
                style={{
                  gap: 2,
                  paddingVertical: Spacing.three,
                  paddingHorizontal: Spacing.two,
                  alignItems: "center",
                  backgroundColor: pressed ? colors.backgroundSelected : "transparent",
                }}
              >
                <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: stat.color ?? colors.text, fontSize: 22, fontWeight: "700", fontVariant: ["tabular-nums"] }}>
                  {stat.value}
                </Text>
                <Text numberOfLines={1} style={{ color: colors.textSecondary, fontSize: 13 }}>
                  {stat.label}
                </Text>
              </View>
            )}
          </Pressable>
        </Fragment>
      ))}
    </View>
  );
}
