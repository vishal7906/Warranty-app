import { useRoute, useRouter, useScrollToTop } from "expo-router";
import { useNavigationState } from "expo-router/react-navigation";
import { useMemo, useRef, useState } from "react";
import { RefreshControl, ScrollView, SectionList, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CategoryTray } from "@/components/category-tray";
import { PurchaseListRow } from "@/components/purchases/purchase-list-row";
import { SortTray } from "@/components/purchases/sort-tray";
import { OutboxNote } from "@/components/sync-notes";
import { CategoryGlyph } from "@/components/warranty/category-tile";
import {
  Chip,
  ConfirmTray,
  EmptyState,
  FloatingBack,
  GUTTER,
  RoundButton,
  ScreenEdge,
  SearchField,
  Skeleton,
  SkeletonGroup,
  TOP_BAR,
  Txt,
  haptics,
  radius,
  usePalette,
  useTabBarSpace,
} from "@/design";
import { useDeletePurchase, usePendingPurchases, usePurchases } from "@/features/purchases/queries";
import { usePullToRefresh } from "@/hooks/use-pull-to-refresh";
import { sortPurchases } from "@/features/purchases/sort";
import { WARRANTY_SECTION_ORDER, getWarrantyInfo, type WarrantyStatus } from "@/features/purchases/warranty";
import type { PurchaseRow } from "@/lib/database.types";
import { errorMessage } from "@/lib/errors";
import { useAddPurchase } from "@/store/add-purchase";
import { usePurchaseFilter } from "@/store/purchase-filter";

/** `status` is null for the single, unheaded section every sort but expiry uses. */
type Section = { status: WarrantyStatus | null; data: PurchaseRow[] };

const STATUS_LABEL: Record<WarrantyStatus, string> = {
  expiring: "Ending soon",
  upcoming: "Next few months",
  active: "Covered",
  expired: "Expired",
  none: "No warranty",
};

export default function PurchasesScreen() {
  const p = usePalette();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabBarSpace = useTabBarSpace();
  const { data, isLoading, isPaused, refetch, error } = usePurchases();
  const pending = usePendingPurchases();
  const pull = usePullToRefresh(refetch);
  const remove = useDeletePurchase();
  const showAdd = useAddPurchase((s) => s.show);
  // Local, not in the store: each copy of this screen keeps its own search.
  const [query, setQuery] = useState("");
  const status = usePurchaseFilter((s) => s.status);
  const category = usePurchaseFilter((s) => s.category);
  const sort = usePurchaseFilter((s) => s.sort);
  const setStatus = usePurchaseFilter((s) => s.setStatus);
  const setCategory = usePurchaseFilter((s) => s.setCategory);
  const setSort = usePurchaseFilter((s) => s.setSort);
  const resetFilters = usePurchaseFilter((s) => s.reset);

  const [sortOpen, setSortOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [toDelete, setToDelete] = useState<PurchaseRow | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const list = useRef<SectionList<PurchaseRow, Section>>(null);
  useScrollToTop(list);
  // Pushed onto another screen rather than shown as its stack's first screen,
  // as the Purchases tab is. (`router.canDismiss()` also counts stacks
  // outside the tab, so it showed a back button on the tab itself.)
  const route = useRoute();
  const pushed = useNavigationState((state) => state.routes[0]?.key !== route.key);
  // Selected filters are plain ink: the list's colour is kept for deadlines.
  const selectedTint = { ink: p.bg, fill: p.ink };

  const total = data?.length ?? 0;

  // Search and category narrow the list first; the status chips then count within that.
  const base = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortPurchases(data ?? [], sort).filter((purchase) => {
      if (category && (purchase.category ?? "").toLowerCase() !== category.toLowerCase()) return false;
      if (q && ![purchase.product_name, purchase.brand, purchase.seller].some((field) => field?.toLowerCase().includes(q))) return false;
      return true;
    });
  }, [data, category, query, sort]);

  const counts = useMemo(() => {
    const result: Record<WarrantyStatus, number> = { expiring: 0, upcoming: 0, active: 0, expired: 0, none: 0 };
    for (const purchase of base) result[getWarrantyInfo(purchase).status] += 1;
    return result;
  }, [base]);

  const sections = useMemo<Section[]>(() => {
    const matching = status === "all" ? base : base.filter((purchase) => getWarrantyInfo(purchase).status === status);
    // Grouping by state only reads well when the list is ordered by expiry.
    if (sort !== "expiry") return matching.length ? [{ status: null, data: matching }] : [];
    return WARRANTY_SECTION_ORDER.map((s) => ({
      status: s,
      data: matching.filter((purchase) => getWarrantyInfo(purchase).status === s),
    })).filter((section) => section.data.length > 0);
  }, [base, status, sort]);

  const shown = sections.reduce((sum, section) => sum + section.data.length, 0);
  const isFiltered = query.trim() !== "" || status !== "all" || category !== null;

  function confirmDelete() {
    if (!toDelete) return;
    setDeleteError(null);
    remove.mutate(toDelete, {
      onSuccess: () => {
        haptics.success();
        setToDelete(null);
      },
      onError: (cause) => {
        haptics.error();
        setDeleteError(errorMessage(cause, "Couldn't delete the purchase."));
      },
    });
  }

  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <View style={styles.titleText}>
          <Txt variant="largeTitle" accessibilityRole="header">
            Purchases
          </Txt>
          <Txt variant="body" tone="ink2">
            {total === 0 ? (isLoading ? " " : "Nothing added yet") : isFiltered ? `${shown} of ${total} shown` : `${total} purchase${total === 1 ? "" : "s"}`}
          </Txt>
        </View>
        {total > 0 ? (
          <View style={styles.actions}>
            <RoundButton icon="filter" label={category ? `Filter by category, ${category}` : "Filter by category"} badge={category !== null} onPress={() => setFilterOpen(true)} />
            <RoundButton icon="sort" label="Sort" onPress={() => setSortOpen(true)} />
          </View>
        ) : null}
      </View>

      <OutboxNote />

      {total > 0 ? (
        <>
          <SearchField value={query} onChangeText={setQuery} placeholder="Search name, brand or seller" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRail} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
            {category ? (
              <Chip
                label={category}
                icon={<CategoryGlyph category={category} size={18} playKey={category} playOnMount />}
                selected
                tint={selectedTint}
                onPress={() => setCategory(null)}
                onClear={() => setCategory(null)}
              />
            ) : null}
            <Chip label="All" count={base.length} selected={status === "all"} tint={selectedTint} onPress={() => setStatus("all")} />
            {WARRANTY_SECTION_ORDER.filter((s) => counts[s] > 0 || status === s).map((s) => (
              <Chip
                key={s}
                label={STATUS_LABEL[s]}
                count={counts[s]}
                tint={selectedTint}
                selected={status === s}
                onPress={() => {
                  haptics.selection();
                  setStatus(status === s ? "all" : s);
                }}
              />
            ))}
          </ScrollView>
        </>
      ) : null}
    </View>
  );

  let empty: React.ReactElement;
  if (isLoading) {
    empty = <ListSkeleton />;
  } else if (isPaused) {
    empty = <EmptyState icon="globe" title="You're offline" message="Your purchases will appear here once you're back online." />;
  } else if (error && !data) {
    empty = (
      <EmptyState
        tone="danger"
        icon="alert"
        title="Couldn't load your purchases"
        message={errorMessage(error)}
        action={{ label: "Try again", icon: "refresh", kind: "secondary", onPress: () => refetch() }}
      />
    );
  } else if (total === 0) {
    empty = (
      <EmptyState
        icon="purchases"
        title="No purchases yet"
        message="Add one, or scan its receipt, to start tracking its warranty."
        action={{ label: "Add a purchase", icon: "add", onPress: showAdd }}
      />
    );
  } else {
    empty = (
      <EmptyState
        icon="search"
        title="No matches"
        message="Nothing fits this search and these filters."
        action={{
          label: "Clear filters",
          kind: "secondary",
          onPress: () => {
            setQuery("");
            resetFilters();
          },
        }}
      />
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      <SectionList
        ref={list}
        sections={sections}
        keyExtractor={(item) => item.id}
        stickySectionHeadersEnabled={false}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{
          paddingHorizontal: GUTTER,
          paddingTop: insets.top + (pushed ? TOP_BAR : 0) + 12,
          paddingBottom: tabBarSpace + 28,
        }}
        refreshControl={data ? <RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={p.ink3} colors={[p.solid]} /> : undefined}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        renderSectionHeader={({ section }) => <StatusHeader section={section} />}
        renderItem={({ item, index, section }) => (
          <PurchaseListRow
            purchase={item}
            sync={pending.get(item.id)?.state}
            first={index === 0}
            last={index === section.data.length - 1}
            onOpen={(id) => router.push({ pathname: "/purchase/[id]", params: { id } })}
            onLongPress={(purchase) => {
              haptics.tap();
              setDeleteError(null);
              setToDelete(purchase);
            }}
          />
        )}
      />
      <ScreenEdge side="top" hold={insets.top + (pushed ? TOP_BAR : 0)} />
      {pushed ? <FloatingBack onPress={() => router.back()} /> : null}

      <SortTray
        visible={sortOpen}
        value={sort}
        onClose={() => setSortOpen(false)}
        onSelect={(next) => {
          haptics.selection();
          setSort(next);
          setSortOpen(false);
        }}
      />
      <CategoryTray
        mode="filter"
        visible={filterOpen}
        value={category}
        onClose={() => setFilterOpen(false)}
        onSelect={(next) => {
          haptics.selection();
          setCategory(next);
          setFilterOpen(false);
        }}
      />
      <ConfirmTray
        visible={toDelete !== null}
        onClose={() => setToDelete(null)}
        onConfirm={confirmDelete}
        icon="trash"
        destructive
        busy={remove.isPending}
        error={deleteError}
        title={toDelete ? `Delete ${toDelete.product_name}?` : "Delete purchase?"}
        message="Its warranty tracking and reminders go with it. This can't be undone."
        confirmLabel="Delete purchase"
      />
    </View>
  );
}

function StatusHeader({ section }: { section: Section }) {
  if (!section.status) return <View style={styles.sectionGap} />;
  // Quiet grey, like every heading: the countdown column carries the state.
  return (
    <View style={styles.sectionHeader} accessibilityRole="header">
      <Txt variant="section" tone="ink2">
        {STATUS_LABEL[section.status]}
      </Txt>
      <Txt variant="section" tone="ink3" style={styles.count}>
        {section.data.length}
      </Txt>
    </View>
  );
}

/** The list's shape while it loads: one group of rows. */
function ListSkeleton() {
  const p = usePalette();
  return (
    <SkeletonGroup style={[styles.skeleton, { backgroundColor: p.well }]}>
      {[0, 1, 2, 3, 4].map((i) => (
        <View key={i} style={styles.skeletonRow}>
          <Skeleton width={40} height={40} radius={radius.tile} color={p.tile} />
          <View style={styles.skeletonText}>
            <Skeleton width="55%" height={13} />
            <Skeleton width="75%" height={11} />
          </View>
          <Skeleton width={36} height={13} />
        </View>
      ))}
    </SkeletonGroup>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    gap: 16,
    marginBottom: 8,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  titleText: {
    flex: 1,
    gap: 4,
  },
  actions: {
    flexDirection: "row",
    gap: 8,
    paddingTop: 4,
  },
  // The chips run edge to edge, scrolling under the screen's sides.
  chipRail: {
    marginHorizontal: -GUTTER,
  },
  chips: {
    gap: 8,
    paddingHorizontal: GUTTER,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingTop: 20,
    paddingBottom: 10,
    paddingHorizontal: 4,
  },
  sectionGap: {
    height: 12,
  },
  count: {
    fontVariant: ["tabular-nums"],
  },
  skeleton: {
    marginTop: 20,
    borderRadius: radius.card,
    borderCurve: "continuous",
    paddingVertical: 4,
  },
  skeletonRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  skeletonText: {
    flex: 1,
    gap: 8,
  },
});
