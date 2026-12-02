import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import { useRouter } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';

import {
  EmptyState,
  Icon,
  Page,
  PressScale,
  ROW_PRESS_DELAY,
  RoundButton,
  Section,
  Skeleton,
  SkeletonGroup,
  Txt,
  radius,
  rowInset,
  usePalette,
} from '@/design';
import { reminderKind, useInbox, useMarkAllRead, type InboxItem } from '@/features/notifications/inbox';
import { usePullToRefresh } from '@/hooks/use-pull-to-refresh';

const TILE = 36;

type Group = { title: string; items: InboxItem[] };

/** "Today", "Yesterday", "This week", then "Earlier": newest first, as the inbox arrives. */
function groupByDay(items: InboxItem[], now = new Date()): Group[] {
  const groups: Group[] = [];
  for (const item of items) {
    const days = differenceInCalendarDays(now, parseISO(item.created_at));
    const title = days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : days < 7 ? 'This week' : 'Earlier';
    const last = groups[groups.length - 1];
    if (last?.title === title) last.items.push(item);
    else groups.push({ title, items: [item] });
  }
  return groups;
}

/** The time for today and yesterday, the weekday this week, the date before that. */
function when(createdAt: string, now = new Date()): string {
  const date = parseISO(createdAt);
  const days = differenceInCalendarDays(now, date);
  if (days <= 1) return format(date, 'p');
  if (days < 7) return format(date, 'EEE');
  return format(date, days < 365 ? 'd MMM' : 'd MMM yyyy');
}

export default function NotificationsScreen() {
  const p = usePalette();
  const router = useRouter();
  const { data, isLoading, refetch, error } = useInbox();
  const pull = usePullToRefresh(refetch);
  const { mutate: markAllRead } = useMarkAllRead();

  // Opening the inbox counts as reading it. The list itself isn't refetched,
  // so this visit still shows which reminders were new.
  useEffect(() => {
    markAllRead();
  }, [markAllRead]);

  const items = useMemo(() => data ?? [], [data]);
  const groups = useMemo(() => groupByDay(items), [items]);
  const newCount = items.filter((item) => item.read_at === null).length;
  const back = () => router.back();
  const openSettings = () => router.push('/reminders');

  let body: React.ReactNode;
  if (isLoading) {
    body = <InboxSkeleton />;
  } else if (error && !data) {
    body = (
      <EmptyState
        tone="danger"
        icon="alert"
        title="Couldn't load notifications"
        message={error instanceof Error ? error.message : 'Check your connection and try again.'}
        action={{ label: 'Try again', icon: 'refresh', kind: 'secondary', onPress: () => refetch() }}
      />
    );
  } else if (items.length === 0) {
    body = (
      <EmptyState
        icon="bell"
        title="No reminders yet"
        message="When a warranty or return window is about to run out, the reminder lands here too."
        action={{ label: 'Reminder settings', kind: 'secondary', onPress: openSettings }}
      />
    );
  } else {
    body = groups.map((group) => (
      <Section key={group.title} title={group.title} inset={rowInset(TILE)}>
        {group.items.map((item) => (
          <InboxRow
            key={item.id}
            item={item}
            onPress={() => router.push({ pathname: '/purchase/[id]', params: { id: item.purchase_id } })}
          />
        ))}
      </Section>
    ));
  }

  return (
    <Page
      title="Notifications"
      subtitle={newCount ? `${newCount} new` : undefined}
      onBack={back}
      actions={<RoundButton icon="settings" label="Reminder settings" floating onPress={openSettings} />}
      refreshControl={
        data ? <RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={p.ink3} colors={[p.solid]} /> : undefined
      }>
      {body}
    </Page>
  );
}

/**
 * One reminder: what it counts down to as a glyph, the title and the full
 * message, and when it arrived. New ones carry a brand dot and a bolder title
 * for the visit in which they're first seen.
 */
function InboxRow({ item, onPress }: { item: InboxItem; onPress: () => void }) {
  const p = usePalette();
  const unread = item.read_at === null;
  const kind = reminderKind(item);
  const time = when(item.created_at);

  return (
    <PressScale
      onPress={onPress}
      scaleTo={1}
      fill={[p.well, p.fillPress]}
      pressDelay={ROW_PRESS_DELAY}
      accessibilityRole="button"
      accessibilityLabel={[unread ? 'New' : null, item.title, item.body, time].filter(Boolean).join('. ')}
      accessibilityHint="Opens the purchase"
      style={styles.row}>
      <View style={[styles.tile, { backgroundColor: p.tile }]}>
        <Icon name={kind === 'return' ? 'receipt' : 'shield'} size={18} color={p.ink2} strokeWidth={1.6} />
      </View>
      <View style={styles.text}>
        <View style={styles.head}>
          <Txt variant={unread ? 'headline' : 'bodyStrong'} numberOfLines={1} style={styles.title}>
            {item.title}
          </Txt>
          {unread ? <View style={[styles.dot, { backgroundColor: p.solid }]} /> : null}
          <Txt variant="caption" tone={unread ? 'solid' : 'ink3'} style={styles.time}>
            {time}
          </Txt>
        </View>
        {item.body ? (
          <Txt variant="footnote" tone="ink2" numberOfLines={3}>
            {item.body}
          </Txt>
        ) : null}
      </View>
    </PressScale>
  );
}

function InboxSkeleton() {
  const p = usePalette();
  return (
    <SkeletonGroup style={styles.skeleton}>
      <Skeleton width={70} height={16} />
      <View style={[styles.skeletonGroup, { backgroundColor: p.well }]}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={styles.row}>
            <Skeleton width={TILE} height={TILE} radius={10} />
            <View style={[styles.text, styles.skeletonText]}>
              <Skeleton width="55%" height={14} />
              <Skeleton width="90%" height={12} />
            </View>
          </View>
        ))}
      </View>
    </SkeletonGroup>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: 10,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    gap: 2,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    flex: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  time: {
    fontVariant: ['tabular-nums'],
  },
  skeleton: {
    gap: 10,
  },
  skeletonGroup: {
    borderRadius: radius.card,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  skeletonText: {
    gap: 8,
    paddingTop: 2,
  },
});
