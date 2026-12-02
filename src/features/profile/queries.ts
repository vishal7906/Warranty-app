import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { getProfile, updateProfile, type ProfileChanges } from '@/features/profile/api';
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
