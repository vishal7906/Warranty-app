import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, StyleSheet, type TextInput, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

import { PhotoMenu } from '@/components/photo-menu';
import {
  Avatar,
  Button,
  EmptyState,
  Field,
  Icon,
  type MenuAnchor,
  Note,
  Page,
  PressScale,
  Skeleton,
  SkeletonGroup,
  Txt,
  duration,
  ease,
  haptics,
  measureAnchor,
  radius,
  usePalette,
} from '@/design';
import { useAvatarImage, useProfile, useSetAvatar, useUpdateProfile } from '@/features/profile/queries';
import type { PickedReceipt } from '@/features/receipts/pick';
import type { ProfileRow } from '@/lib/database.types';
import { errorMessage } from '@/lib/errors';
import { useAuth } from '@/providers/auth-provider';

const AVATAR = 88;
const BADGE = 30;
const glide = LinearTransition.duration(duration.swap).easing(ease.out);

export default function ProfileScreen() {
  const router = useRouter();
  const { data: profile, isLoading, error, refetch } = useProfile();
  const back = () => router.back();

  if (isLoading) {
    return (
      <Page title="Profile" showLargeTitle={false} onBack={back}>
        <SkeletonGroup style={styles.skeleton}>
          <View style={styles.header}>
            <Skeleton width={AVATAR} height={AVATAR} radius={AVATAR / 2} />
            <Skeleton width={140} height={22} />
            <Skeleton width={190} height={14} />
          </View>
          <Skeleton height={52} radius={radius.control} />
          <Skeleton height={52} radius={radius.control} />
        </SkeletonGroup>
      </Page>
    );
  }

  if (!profile) {
    return (
      <Page title="Profile" showLargeTitle={false} onBack={back}>
        <EmptyState
          tone="danger"
          icon="alert"
          title="Couldn't load your profile"
          message={error ? errorMessage(error) : 'Check your connection and try again.'}
          action={{
            label: 'Try again',
            icon: 'refresh',
            kind: 'secondary',
            onPress: () => refetch(),
          }}
        />
      </Page>
    );
  }

  return <ProfileForm profile={profile} onDone={back} />;
}

/** Split out so the fields are seeded once, from a profile that has already loaded. */
function ProfileForm({ profile, onDone }: { profile: ProfileRow; onDone: () => void }) {
  const { session } = useAuth();
  const p = usePalette();
  const update = useUpdateProfile();
  const setAvatar = useSetAvatar();
  const avatarImage = useAvatarImage();
  const avatarRef = useRef<View>(null);
  const [photoMenu, setPhotoMenu] = useState<MenuAnchor | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const currencyRef = useRef<TextInput>(null);
  const [name, setName] = useState(profile.name ?? '');
  const [currency, setCurrency] = useState(profile.default_currency);
  const [errors, setErrors] = useState<{ name?: string; currency?: string }>({});
  const [saveError, setSaveError] = useState<string | null>(null);

  const email = session?.user.email ?? '';
  const shownName = name.trim() || profile.name || '';
  const changed = name.trim() !== (profile.name ?? '') || currency.trim().toUpperCase() !== profile.default_currency;

  function savePhoto(file: PickedReceipt | null) {
    setPhotoError(null);
    setAvatar.mutate(
      { current: profile.avatar_path, file },
      {
        onSuccess: () => haptics.success(),
        onError: (cause) => {
          haptics.error();
          setPhotoError(errorMessage(cause, file ? "Couldn't save the photo." : "Couldn't remove the photo."));
        },
      }
    );
  }

  async function handleSave() {
    Keyboard.dismiss();
    const nextName = name.trim();
    const nextCurrency = currency.trim().toUpperCase();
    const nextErrors = {
      name: nextName ? undefined : 'Enter your name.',
      currency: /^[A-Z]{3}$/.test(nextCurrency) ? undefined : 'Use a 3-letter code, like INR or USD.',
    };
    setErrors(nextErrors);
    setSaveError(null);
    if (nextErrors.name || nextErrors.currency) {
      haptics.error();
      return;
    }

    try {
      await update.mutateAsync({
        name: nextName,
        default_currency: nextCurrency,
      });
    } catch (cause) {
      haptics.error();
      setSaveError(errorMessage(cause, "Couldn't save your changes."));
      return;
    }
    haptics.success();
    onDone();
  }

  return (
    <Page title="Profile" showLargeTitle={false} onBack={onDone}>
      <View style={styles.header}>
        <View ref={avatarRef} collapsable={false}>
          <PressScale
            onPress={() => {
              setPhotoError(null);
              measureAnchor(avatarRef, setPhotoMenu);
            }}
            disabled={setAvatar.isPending}
            scaleTo={0.95}
            accessibilityRole="button"
            accessibilityLabel={profile.avatar_path ? 'Profile photo. Change or remove it' : 'Add a profile photo'}>
            <Avatar name={shownName || email} size={AVATAR} image={avatarImage} />
            {setAvatar.isPending ? (
              <View style={styles.busy}>
                <ActivityIndicator color="#FFFFFF" />
              </View>
            ) : null}
            <View style={[styles.badge, { backgroundColor: p.ink, borderColor: p.bg }]}>
              <Icon name="camera" size={15} color={p.bg} strokeWidth={2} />
            </View>
          </PressScale>
        </View>
        <View style={styles.identity}>
          <Txt variant="title" numberOfLines={1} accessibilityRole="header">
            {shownName || 'Your profile'}
          </Txt>
          {email ? (
            <Txt variant="footnote" tone="ink2" numberOfLines={1} selectable>
              {email}
            </Txt>
          ) : null}
        </View>
      </View>

      {photoError ? <Note tone="danger">{photoError}</Note> : null}

      <View style={styles.form}>
        <Field
          label="Name"
          value={name}
          onChangeText={setName}
          placeholder="Your name"
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => currencyRef.current?.focus()}
          error={errors.name}
        />
        <Field
          ref={currencyRef}
          label="Default currency"
          value={currency}
          onChangeText={(text) => setCurrency(text.toUpperCase())}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={3}
          returnKeyType="done"
          onSubmitEditing={() => void handleSave()}
          hint="Used for new purchases. You can still change it on each one."
          error={errors.currency}
        />
        {saveError ? <Note tone="danger">{saveError}</Note> : null}
        <Animated.View layout={glide}>
          <Button title="Save changes" onPress={() => void handleSave()} busy={update.isPending} disabled={!changed} />
        </Animated.View>
      </View>

      <PhotoMenu
        anchor={photoMenu}
        align="center"
        onRemove={profile.avatar_path ? () => savePhoto(null) : undefined}
        onClose={() => setPhotoMenu(null)}
        onPicked={savePhoto}
        onError={setPhotoError}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  skeleton: {
    gap: 16,
  },
  header: {
    alignItems: 'center',
    gap: 14,
    paddingTop: 8,
  },
  identity: {
    alignItems: 'center',
    gap: 2,
    maxWidth: '100%',
  },
  form: {
    gap: 16,
  },
  busy: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: BADGE,
    height: BADGE,
    borderRadius: BADGE / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
