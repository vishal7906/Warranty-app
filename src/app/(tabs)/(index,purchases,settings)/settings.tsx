import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

import { unsyncedAtSignOut } from '@/components/sync-notes';
import { DEFAULT_CATEGORIES } from '@/constants/categories';
import {
  Avatar,
  ConfirmTray,
  Icon,
  Note,
  Page,
  ROW_ICON_INSET,
  Row,
  Section,
  SectionHeader,
  Segmented,
  Txt,
  duration,
  ease,
  haptics,
  type IconName,
  usePalette,
} from '@/design';
import { useCustomCategories } from '@/features/categories/queries';
import { exportData, type ExportFormat } from '@/features/export/report';
import { useAvatarImage, useProfile } from '@/features/profile/queries';
import { useOutboxSummary } from '@/features/purchases/queries';
import { formatHour } from '@/features/profile/reminders';
import { EXPIRING_SOON_DAYS, UPCOMING_DAYS } from '@/features/purchases/warranty';
import { PRIVACY_POLICY_URL } from '@/lib/env';
import { errorMessage, logError } from '@/lib/errors';
import { useAuth } from '@/providers/auth-provider';
import { type AppearanceMode, useAppearance } from '@/store/appearance';

/** Sections below a message glide down when it appears, rather than jumping. */
const glide = LinearTransition.duration(duration.swap).easing(ease.out);
/** How long an inline error stays. */
const ERROR_FOR = 5000;

const VERSION = Constants.expoConfig?.version;

const APPEARANCE_OPTIONS: { key: AppearanceMode; label: string; icon: IconName }[] = [
  { key: 'system', label: 'System', icon: 'system' },
  { key: 'light', label: 'Light', icon: 'light' },
  { key: 'dark', label: 'Dark', icon: 'dark' },
];

export default function SettingsScreen() {
  const p = usePalette();
  const router = useRouter();
  const { session, signOut, deleteAccount } = useAuth();
  const { data: profile } = useProfile();
  const avatarImage = useAvatarImage();
  const { data: customCategories } = useCustomCategories();
  const outbox = useOutboxSummary();
  const appearance = useAppearance((s) => s.mode);
  const setAppearance = useAppearance((s) => s.setMode);

  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<'sign-out' | 'delete' | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  // Signing out swaps the whole navigator, so it waits for the tray to
  // finish closing rather than cutting it off.
  const signOutConfirmed = useRef(false);

  // Each error clears itself; a newer one restarts the clock.
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(null), ERROR_FOR);
    return () => clearTimeout(timer);
  }, [error]);

  const email = session?.user.email ?? '';
  const name = profile?.name?.trim() || (session?.user.user_metadata?.name as string | undefined)?.trim() || '';

  async function handleExport(format: ExportFormat) {
    if (exporting) return;
    setError(null);
    setExporting(format);
    try {
      await exportData(format, session?.user.email);
    } catch (cause) {
      haptics.error();
      logError('export', cause);
      setError(errorMessage(cause, "Couldn't export your data."));
    } finally {
      setExporting(null);
    }
  }

  async function handleSignOutClosed() {
    if (!signOutConfirmed.current) return;
    signOutConfirmed.current = false;
    try {
      await signOut();
    } catch (cause) {
      haptics.error();
      logError('sign out', cause);
      setError(errorMessage(cause, "Couldn't sign out."));
    }
  }

  async function handleDelete() {
    setDeleteError(null);
    setDeleting(true);
    try {
      // Success signs out, which unmounts this screen.
      await deleteAccount();
    } catch (cause) {
      haptics.error();
      setDeleting(false);
      logError('delete account', cause);
      setDeleteError(errorMessage(cause, "Couldn't delete your account."));
    }
  }

  // Changes still only on this phone, refused ones included: signing out leaves them behind.
  const unsyncedWarning = unsyncedAtSignOut(outbox.pending + outbox.failed.length);
  const remindersOn = profile?.notifications_enabled ?? false;
  const customCount = customCategories?.length ?? 0;
  const categoriesSummary = customCount
    ? `${DEFAULT_CATEGORIES.length} built-in · ${customCount} of your own`
    : `${DEFAULT_CATEGORIES.length} built-in`;

  return (
    <Page title="Settings" inTabs>
      <Section>
        <Row
          leading={<Avatar name={name || email} size={52} image={avatarImage} />}
          title={name || 'Your profile'}
          subtitle={email}
          onPress={() => router.push('/profile')}
          accessibilityLabel={`${name || 'Your profile'}, ${email}. Edit profile`}
        />
      </Section>

      <Section title="Preferences" inset={ROW_ICON_INSET}>
        <Row
          icon="bell"
          title="Reminders"
          subtitle={profile ? (remindersOn ? `On · ${formatHour(profile.reminder_hour)}` : 'Off') : undefined}
          subtitleTone={remindersOn ? 'solid' : 'ink3'}
          onPress={() => router.push('/reminders')}
        />
        <Row
          icon="tag"
          title="Categories"
          subtitle={categoriesSummary}
          onPress={() => router.push('/categories')}
        />
      </Section>

      <View style={styles.block}>
        <SectionHeader title="Appearance" />
        <Segmented options={APPEARANCE_OPTIONS} value={appearance} onChange={setAppearance} accessibilityLabel="Appearance" />
        <Txt variant="footnote" tone="ink3" style={styles.blockFooter}>
          {"System follows your phone's light or dark setting."}
        </Txt>
      </View>

      <Section
        title="Your data"
        inset={ROW_ICON_INSET}
        footer="Every purchase with its warranty details, ready to share or keep. Receipt files aren't included.">
        <Row
          icon="pdf"
          title="Export as PDF"
          subtitle="A report with your claims too"
          chevron={false}
          trailing={exporting === 'pdf' ? <ActivityIndicator color={p.ink3} /> : undefined}
          disabled={exporting === 'csv'}
          onPress={() => void handleExport('pdf')}
        />
        <Row
          icon="csv"
          title="Export as CSV"
          subtitle="For Excel, Numbers or Google Sheets"
          chevron={false}
          trailing={exporting === 'csv' ? <ActivityIndicator color={p.ink3} /> : undefined}
          disabled={exporting === 'pdf'}
          onPress={() => void handleExport('csv')}
        />
      </Section>

      {error ? <Note tone="danger">{error}</Note> : null}

      <Animated.View layout={glide} style={styles.group}>
        <Section
          title="Warranty status"
          inset={ROW_ICON_INSET}
          footer="How close to its end a warranty gets before it's marked as ending soon or upcoming.">
          <Row leading={<StateGlyph icon="hourglass" color={p.warnSolid} />} title="Ending soon" value={`${EXPIRING_SOON_DAYS} days or less`} />
          <Row leading={<StateGlyph icon="calendar" color={p.okSolid} />} title="Upcoming" value={`${UPCOMING_DAYS} days or less`} />
        </Section>

        <Section inset={ROW_ICON_INSET}>
          {PRIVACY_POLICY_URL ? (
            <Row icon="shield" title="Privacy policy" onPress={() => void WebBrowser.openBrowserAsync(PRIVACY_POLICY_URL)} />
          ) : null}
          <Row
            icon="logout"
            title="Sign out"
            chevron={false}
            disabled={deleting}
            onPress={() => setConfirming('sign-out')}
          />
          <Row
            icon="trash"
            title="Delete account"
            destructive
            chevron={false}
            disabled={deleting}
            onPress={() => {
              setDeleteError(null);
              setConfirming('delete');
            }}
          />
        </Section>

        {VERSION ? (
          <Txt variant="caption" tone="ink3" style={styles.version}>
            {Constants.expoConfig?.name} · Version {VERSION}
          </Txt>
        ) : null}
      </Animated.View>

      <ConfirmTray
        visible={confirming === 'sign-out'}
        onClose={() => setConfirming(null)}
        onConfirm={() => {
          signOutConfirmed.current = true;
          setConfirming(null);
        }}
        onClosed={() => void handleSignOutClosed()}
        icon="logout"
        destructive
        title="Sign out?"
        message={unsyncedWarning ?? 'Your purchases stay safe in your account. Sign in again to see them on this phone.'}
        confirmLabel={unsyncedWarning ? 'Sign out anyway' : 'Sign out'}
      />

      <ConfirmTray
        visible={confirming === 'delete'}
        onClose={() => setConfirming(null)}
        onConfirm={() => void handleDelete()}
        icon="trash"
        destructive
        busy={deleting}
        error={deleteError}
        title="Delete your account?"
        message="This permanently deletes your account, every purchase and all receipt files. It can't be undone."
        confirmLabel="Delete account"
        holdLabel="Hold to delete account"
      />
    </Page>
  );
}

/**
 * A row's glyph in a warranty state's colour. The only colour in the list:
 * these rows explain what the amber and green mean everywhere else.
 */
function StateGlyph({ icon, color }: { icon: IconName; color: string }) {
  return (
    <View style={styles.glyph} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Icon name={icon} size={22} color={color} strokeWidth={1.6} />
    </View>
  );
}

const styles = StyleSheet.create({
  // Matches the page's own rhythm between sections.
  group: {
    gap: 28,
  },
  // Laid out like a Section, with a control in place of its rows.
  block: {
    gap: 10,
  },
  blockFooter: {
    paddingHorizontal: 16,
  },
  version: {
    textAlign: 'center',
    marginTop: -8,
  },
  // The room a row's own glyph takes, so these line up with the rest.
  glyph: {
    width: 24,
    alignItems: 'center',
  },
});
