import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { RefreshControl } from 'react-native';

import { CoverageCard, type CoverageFilter } from '@/components/home/coverage-card';
import { EndingSoon } from '@/components/home/ending-soon';
import { HomeHeader } from '@/components/home/home-header';
import { HomeSkeleton } from '@/components/home/home-skeleton';
import { RecentPurchases } from '@/components/home/recent-purchases';
import { OutboxNote } from '@/components/sync-notes';
import { EmptyState, Page, usePalette } from '@/design';
import { useUnreadCount } from '@/features/notifications/inbox';
import { useProfile } from '@/features/profile/queries';
import { usePendingPurchases, usePurchases } from '@/features/purchases/queries';
import { summarizeWarranties } from '@/features/purchases/summary';
import { getWarrantyInfo, selectExpiringSoon } from '@/features/purchases/warranty';
import { errorMessage } from '@/lib/errors';
import { usePullToRefresh } from '@/hooks/use-pull-to-refresh';
import { useAuth } from '@/providers/auth-provider';
import { useAddPurchase } from '@/store/add-purchase';
import { usePurchaseFilter } from '@/store/purchase-filter';

/** Cards in the "Ending soon" row; the rest are one tap away in See all. */
const ENDING_LIMIT = 6;
/** Most recently added purchases listed at the bottom. */
const RECENT_LIMIT = 4;

export default function WarrantiesScreen() {
  const p = usePalette();
  const router = useRouter();
  const { session } = useAuth();
  const { data, isLoading, isPaused, refetch, error } = usePurchases();
  const pending = usePendingPurchases();
  const pull = usePullToRefresh(refetch);
  const { data: unreadCount } = useUnreadCount();
  const { data: profile } = useProfile();
  const showAdd = useAddPurchase((s) => s.show);
  const resetFilters = usePurchaseFilter((s) => s.reset);
  const setStatus = usePurchaseFilter((s) => s.setStatus);
  const setSort = usePurchaseFilter((s) => s.setSort);

  const name =
    (session?.user.user_metadata?.name as string | undefined)?.trim() || session?.user.email?.split('@')[0] || 'there';
  const firstName = name.split(' ')[0];

  const purchases = useMemo(() => data ?? [], [data]);
  const summary = useMemo(
    () => summarizeWarranties(purchases, profile?.default_currency),
    [purchases, profile?.default_currency]
  );
  const ending = useMemo(() => selectExpiringSoon(purchases, ENDING_LIMIT), [purchases]);
  const urgent = ending.some((item) => getWarrantyInfo(item).status === 'expiring');
  const recent = useMemo(
    () => [...purchases].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, RECENT_LIMIT),
    [purchases]
  );

  // Tabs are peers: "see all" switches to the Purchases tab with the filter set.
  function showPurchases(filter: CoverageFilter | 'ending') {
    resetFilters();
    if (filter === 'ending') setSort('expiry');
    else if (filter !== 'all') setStatus(filter);
    router.navigate('/(tabs)/(purchases)/purchases');
  }

  function openPurchase(id: string) {
    router.push({ pathname: '/purchase/[id]', params: { id } });
  }

  let body: React.ReactNode;
  if (isLoading) {
    body = <HomeSkeleton />;
  } else if (isPaused) {
    body = <EmptyState icon="globe" title="You're offline" message="Your warranties will appear here once you're back online." />;
  } else if (error && !data) {
    body = (
      <EmptyState
        tone="danger"
        icon="alert"
        title="Couldn't load your warranties"
        message={errorMessage(error)}
        action={{ label: 'Try again', icon: 'refresh', kind: 'secondary', onPress: () => refetch() }}
      />
    );
  } else if (purchases.length === 0) {
    body = (
      <EmptyState
        icon="warranty"
        title="Track your first warranty"
        message="Add a purchase or scan its receipt, and we'll remind you before its warranty runs out."
        action={{ label: 'Add a purchase', icon: 'add', onPress: showAdd }}
      />
    );
  } else {
    body = (
      <>
        <OutboxNote />
        <CoverageCard summary={summary} onShow={showPurchases} />
        <EndingSoon items={ending} urgent={urgent} onOpen={openPurchase} onSeeAll={() => showPurchases('ending')} />
        <RecentPurchases items={recent} pending={pending} total={purchases.length} onOpen={openPurchase} onSeeAll={() => showPurchases('all')} />
      </>
    );
  }

  return (
    <Page
      inTabs
      refreshControl={
        data ? <RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={p.ink3} colors={[p.solid]} /> : undefined
      }>
      <HomeHeader
        name={firstName}
        hasUnread={(unreadCount ?? 0) > 0}
        onProfile={() => router.push('/profile')}
        onBell={() => router.push('/notifications')}
      />
      {body}
    </Page>
  );
}
