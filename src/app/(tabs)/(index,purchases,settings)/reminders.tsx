import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';

import {
  Button,
  ChoiceRow,
  EmptyState,
  Icon,
  Note,
  Page,
  ROW_ICON_INSET,
  Row,
  Section,
  Skeleton,
  SkeletonGroup,
  Switch,
  Tray,
  TrayHeader,
  Txt,
  duration,
  ease,
  haptics,
  radius,
  usePalette,
} from '@/design';
import type { ProfileChanges } from '@/features/profile/api';
import { useProfile, useUpdateProfile } from '@/features/profile/queries';
import { REMINDER_HOURS, REMINDER_MILESTONES, formatHour } from '@/features/profile/reminders';
import { useNotifications } from '@/providers/notifications-provider';

/** Groups below a banner or message glide down when it appears, rather than jumping. */
const glide = LinearTransition.duration(duration.swap).easing(ease.out);
/** Long enough to see the new choice tick before the tray goes. */
const CLOSE_AFTER_PICK = 220;
/** How long an inline message stays. */
const NOTE_FOR = 4000;

const TITLE = 'Reminders';
const SUBTITLE = 'A nudge before a warranty or return window runs out.';

export default function RemindersScreen() {
  const router = useRouter();
  const { data: profile, isLoading, error, refetch } = useProfile();
  const update = useUpdateProfile();
  const [pickingHour, setPickingHour] = useState(false);
  const [note, setNote] = useState<{ tone: 'danger' | 'info'; text: string } | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const back = () => router.back();

  useEffect(() => () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
  }, []);

  // Each message clears itself; a newer one restarts the clock.
  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), NOTE_FOR);
    return () => clearTimeout(timer);
  }, [note]);

  if (isLoading) {
    return (
      <Page title={TITLE} subtitle={SUBTITLE} onBack={back}>
        <SkeletonGroup style={styles.skeleton}>
          <Skeleton height={56} radius={radius.card} />
          <Skeleton height={4 * 52} radius={radius.card} />
          <Skeleton height={52} radius={radius.card} />
        </SkeletonGroup>
      </Page>
    );
  }

  if (!profile) {
    return (
      <Page title={TITLE} onBack={back}>
        <EmptyState
          tone="danger"
          icon="alert"
          title="Couldn't load your reminders"
          message={error instanceof Error ? error.message : 'Check your connection and try again.'}
          action={{ label: 'Try again', icon: 'refresh', kind: 'secondary', onPress: () => refetch() }}
        />
      </Page>
    );
  }

  const enabled = profile.notifications_enabled;

  // The profile updates on tap and rolls back if the save fails; the screen says so.
  function save(changes: ProfileChanges) {
    update.mutate(changes, {
      onError: (cause) => {
        haptics.error();
        setNote({
          tone: 'danger',
          text: cause instanceof Error ? cause.message : "Couldn't save that change. Check your connection and try again.",
        });
      },
    });
  }

  function toggleMilestone(days: number) {
    const selected = profile!.reminder_days.includes(days);
    // Turning every milestone off is what the main switch is for.
    if (selected && profile!.reminder_days.length === 1) {
      setNote({ tone: 'info', text: 'Keep at least one reminder, or turn reminders off above.' });
      return;
    }
    const next = selected
      ? profile!.reminder_days.filter((d) => d !== days)
      : [...profile!.reminder_days, days].sort((a, b) => b - a);
    save({ reminder_days: next });
  }

  function pickHour(hour: number) {
    save({ reminder_hour: hour });
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setPickingHour(false), CLOSE_AFTER_PICK);
  }

  return (
    <Page title={TITLE} subtitle={SUBTITLE} onBack={back}>
      {enabled ? <PermissionBanner /> : null}
      {note ? <Note tone={note.tone}>{note.text}</Note> : null}

      <Animated.View layout={glide}>
        <Section
          inset={ROW_ICON_INSET}
          footer="Each reminder is also saved to your inbox. Return windows get one 2 days before and one on the last day.">
          <Row
            icon="bell"
            title="Send reminders"
            trailing={
              <Switch
                value={enabled}
                onValueChange={(value) => save({ notifications_enabled: value })}
                accessibilityLabel="Send reminders"
              />
            }
          />
        </Section>
      </Animated.View>

      <Animated.View layout={glide}>
        <Section
          title="Before a warranty ends"
          footer={enabled ? 'Pick as many as you like.' : 'Turn reminders on to choose when they arrive.'}>
          {REMINDER_MILESTONES.map((milestone) => (
            <ChoiceRow
              key={milestone.days}
              multiple
              label={milestone.label}
              selected={profile.reminder_days.includes(milestone.days)}
              disabled={!enabled}
              onSelect={() => toggleMilestone(milestone.days)}
            />
          ))}
        </Section>
      </Animated.View>

      <Animated.View layout={glide}>
        <Section inset={ROW_ICON_INSET} footer={`Sent at this time in your time zone (${profile.timezone}).`}>
          <Row
            icon="clock"
            title="Time of day"
            value={formatHour(profile.reminder_hour)}
            disabled={!enabled}
            onPress={() => setPickingHour(true)}
          />
        </Section>
      </Animated.View>

      <Tray
        visible={pickingHour}
        onClose={() => setPickingHour(false)}
        snapPoints={['72%']}
        header={<TrayHeader title="Time of day" />}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.trayList}>
          <Section footer={`In your time zone (${profile.timezone}).`}>
            {REMINDER_HOURS.map((hour) => (
              <ChoiceRow
                key={hour}
                label={formatHour(hour)}
                selected={hour === profile.reminder_hour}
                onSelect={() => pickHour(hour)}
              />
            ))}
          </Section>
        </ScrollView>
      </Tray>
    </Page>
  );
}

/**
 * Shown when this phone won't display notifications: the switch above only
 * decides whether reminders are sent, so it says so and offers the one
 * action that helps.
 */
function PermissionBanner() {
  const p = usePalette();
  const { permission, requestPermission } = useNotifications();

  if (permission !== 'denied' && permission !== 'undetermined') return null;
  const denied = permission === 'denied';

  return (
    <Animated.View
      entering={FadeIn.duration(duration.swap)}
      exiting={FadeOut.duration(duration.exit)}
      accessibilityRole="alert"
      style={[styles.banner, { backgroundColor: p.well }]}>
      <View style={styles.bannerHead}>
        <View style={[styles.bannerIcon, { backgroundColor: p.warnFill }]}>
          <Icon name="bellOff" size={18} color={p.warn} strokeWidth={1.8} />
        </View>
        <View style={styles.bannerText}>
          <Txt variant="calloutStrong">Notifications are off on this phone</Txt>
          <Txt variant="footnote" tone="ink2">
            {denied
              ? 'Allow them in your phone’s settings to get reminders here. They still land in your inbox.'
              : 'Allow notifications so reminders reach you, not just your inbox.'}
          </Txt>
        </View>
      </View>
      <Button
        title={denied ? 'Open settings' : 'Allow notifications'}
        size="small"
        onPress={() => void (denied ? Linking.openSettings() : requestPermission())}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  skeleton: {
    gap: 28,
  },
  trayList: {
    paddingBottom: 8,
  },
  banner: {
    gap: 14,
    padding: 16,
    borderRadius: radius.card,
    borderCurve: 'continuous',
  },
  bannerHead: {
    flexDirection: 'row',
    gap: 12,
  },
  bannerIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerText: {
    flex: 1,
    gap: 2,
  },
});
