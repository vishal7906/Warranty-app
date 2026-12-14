import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';

import { ComingUp } from '@/components/home/coming-up';
import { CoverageSummary, type CoverageFilter } from '@/components/home/coverage-summary';
import { HomeHeader } from '@/components/home/home-header';
import { HomeSkeleton } from '@/components/home/home-skeleton';
import { NextDeadline } from '@/components/home/next-deadline';
import { OutboxNote } from '@/components/sync-notes';
import { EmptyState, Page, Txt, usePalette } from '@/design';
import { useUnreadCount } from '@/features/notifications/inbox';
import { useProfile } from '@/features/profile/queries';
import { usePurchases } from '@/features/purchases/queries';
import { upcomingDeadlines } from '@/features/purchases/deadlines';
import { summarizeWarranties } from '@/features/purchases/summary';
import { errorMessage } from '@/lib/errors';
import { usePullToRefresh } from '@/hooks/use-pull-to-refresh';
import { useAuth } from '@/providers/auth-provider';
import { useAddPurchase } from '@/store/add-purchase';
import { usePurchaseFilter } from '@/store/purchase-filter';

/** Deadlines listed after the next one; the rest are one tap away in Purchases. */
const AGENDA_LIMIT = 8;

export default function WarrantiesScreen() {
  const p = usePalette();
  const router = useRouter();
  const { session } = useAuth();
  const { data, isLoading, isPaused, refetch, error } = usePurchases();
  const pull = usePullToRefresh(refetch);
  const { data: unreadCount } = useUnreadCount();
  const { data: profile } = useProfile();
  const showAdd = useAddPurchase((s) => s.show);
  const resetFilters = usePurchaseFilter((s) => s.reset);
  const setSort = usePurchaseFilter((s) => s.setSort);
  const setStatus = usePurchaseFilter((s) => s.setStatus);

  const name =
    (session?.user.user_metadata?.name as string | undefined)?.trim() || session?.user.email?.split('@')[0] || 'there';
  const firstName = name.split(' ')[0];

  const purchases = useMemo(() => data ?? [], [data]);
  const summary = useMemo(
    () => summarizeWarranties(purchases, profile?.default_currency),
    [purchases, profile?.default_currency]
  );
  const deadlines = useMemo(() => upcomingDeadlines(purchases), [purchases]);
  const [next, ...later] = deadlines;

  // Tabs are peers: these switch to the Purchases tab, ordered by end date
  // and, for a count on the summary, filtered to what it counts.
  function showPurchases(filter: CoverageFilter = 'all') {
    resetFilters();
    setSort('expiry');
    if (filter !== 'all') setStatus(filter);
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
        icon="receipt"
        title="Keep your first slip"
        message="Scan a receipt or add a purchase, and we'll remind you before its return window or warranty runs out."
        action={{ label: 'Add a purchase', icon: 'add', onPress: showAdd }}
      />
    );
  } else {
    body = (
      <>
        <OutboxNote />
        <CoverageSummary summary={summary} onShow={showPurchases} />
        {next ? (
          <NextDeadline deadline={next} onOpen={openPurchase} />
        ) : (
          <View style={[styles.quiet, { backgroundColor: p.well }]}>
            <Txt variant="bodyStrong">Nothing coming up</Txt>
            <Txt variant="footnote" tone="ink2">
              None of your purchases has a return window or warranty still to run.
            </Txt>
          </View>
        )}
        <ComingUp
          deadlines={later.slice(0, AGENDA_LIMIT)}
          more={later.length > AGENDA_LIMIT}
          onOpen={openPurchase}
          onSeeAll={() => showPurchases()}
        />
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

const styles = StyleSheet.create({
  quiet: {
    borderRadius: 20,
    borderCurve: 'continuous',
    padding: 20,
    gap: 4,
  },
});
