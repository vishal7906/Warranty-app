import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { getProfile, setAvatar, updateProfile, type ProfileChanges } from '@/features/profile/api';
import type { PickedReceipt } from '@/features/receipts/pick';
import { useSignedUrl } from '@/features/receipts/queries';
import type { ProfileRow } from '@/lib/database.types';

export const profileKeys = {
  all: ['profile'] as const,
};

export function useProfile() {
  return useQuery({ queryKey: profileKeys.all, queryFn: getProfile });
}

/**
 * Applies the change to the cached profile straight away, so switches and
 * checkmarks respond on tap, and rolls it back if the save fails.
 */
export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes: ProfileChanges) => updateProfile(changes),
    onMutate: async (changes) => {
      await queryClient.cancelQueries({ queryKey: profileKeys.all });
      const previous = queryClient.getQueryData<ProfileRow>(profileKeys.all);
      if (previous) queryClient.setQueryData<ProfileRow>(profileKeys.all, { ...previous, ...changes });
      return { previous };
    },
    onError: (_error, _changes, context) => {
      if (context?.previous) queryClient.setQueryData(profileKeys.all, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: profileKeys.all }),
  });
}

/** Sets the profile picture, or removes it with `null`. */
export function useSetAvatar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ current, file }: { current: string | null; file: PickedReceipt | null }) => setAvatar(current, file),
    onSuccess: (profile) => queryClient.setQueryData(profileKeys.all, profile),
  });
}

/**
 * The user's profile picture, ready for `Avatar`, or nothing while there is
 * none. Cached by its path, since every signed URL for it is different.
 */
export function useAvatarImage(): { uri: string; cacheKey: string } | undefined {
  const { data: profile } = useProfile();
  const { data: uri } = useSignedUrl(profile?.avatar_path);
  return uri && profile?.avatar_path ? { uri, cacheKey: profile.avatar_path } : undefined;
}

/** The device's IANA time zone, e.g. `Asia/Kolkata`. */
export function deviceTimeZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? null;
  } catch {
    return null;
  }
}

/**
 * Keeps the profile's time zone matching the device, so reminders arrive at
 * the chosen local hour, including after the user travels.
 */
export function useSyncTimeZone() {
  const { data: profile } = useProfile();
  const { mutate } = useUpdateProfile();
  const timeZone = deviceTimeZone();
  // One attempt per zone: a failed save rolls the cache back to the old zone,
  // which would otherwise retrigger this effect in a loop while offline.
  const attempted = useRef<string | null>(null);

  useEffect(() => {
    if (!profile || !timeZone || profile.timezone === timeZone) return;
    if (attempted.current === timeZone) return;
    attempted.current = timeZone;
    mutate({ timezone: timeZone });
  }, [profile, timeZone, mutate]);
}
