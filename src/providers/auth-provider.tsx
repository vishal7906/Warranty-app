import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Alert } from 'react-native';

import { isSupabaseConfigured } from '@/lib/env';
import { supabase } from '@/lib/supabase';
import { queryPersister } from '@/providers/query-provider';

// Closes the auth popup left over from a redirect on web.
WebBrowser.maybeCompleteAuthSession();

type AuthContextValue = {
  session: Session | null;
  /** False until the persisted session has been read from storage. */
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Emails a reset link that opens back into the app. */
  sendPasswordReset: (email: string) => Promise<void>;
  /**
   * True while signed in through a password-reset link. The app holds the
   * user on the reset screen until `updatePassword` succeeds, so a recovery
   * session is never a way into the app without choosing a new password.
   */
  isRecoveringPassword: boolean;
  updatePassword: (password: string) => Promise<void>;
  /** Permanently deletes the account, its purchases and receipt files, then signs out. */
  deleteAccount: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Where Supabase should send the user after an OAuth handshake or a
 * confirmation link. Resolves to the app's scheme in a build
 * (`warrantyapp://`) and to the dev-server URL in Expo Go, so both have to be
 * on the redirect allow-list in Supabase → Authentication → URL Configuration.
 */
export const authRedirectUrl = Linking.createURL('/');

/** Collects both the query string and the fragment, whichever carries the auth payload. */
function parseAuthParams(url: string): URLSearchParams {
  const combined = new URLSearchParams();
  const queryIndex = url.indexOf('?');
  const hashIndex = url.indexOf('#');

  if (queryIndex !== -1) {
    const end = hashIndex > queryIndex ? hashIndex : url.length;
    for (const [key, value] of new URLSearchParams(url.slice(queryIndex + 1, end))) {
      combined.set(key, value);
    }
  }
  if (hashIndex !== -1) {
    for (const [key, value] of new URLSearchParams(url.slice(hashIndex + 1))) {
      combined.set(key, value);
    }
  }
  return combined;
}

/**
 * Turns a returned auth URL into a session. `detectSessionInUrl` is off for
 * React Native, so this is done by hand. Handles both the implicit flow
 * (tokens in the fragment) and PKCE (`?code=`), so switching `flowType` later
 * needs no changes here.
 *
 * @returns whether the URL actually carried a session.
 */
async function completeSessionFromUrl(url: string): Promise<boolean> {
  const params = parseAuthParams(url);

  const errorDescription = params.get('error_description') ?? params.get('error');
  if (errorDescription) throw new Error(errorDescription.replace(/\+/g, ' '));

  const code = params.get('code');
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw error;
    return true;
  }

  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  if (accessToken && refreshToken) {
    const { error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (error) throw error;
    return true;
  }

  return false;
}

/** Picks up sessions from links opened while the app is backgrounded or cold. */
function useSessionFromDeepLink(setRecovering: (recovering: boolean) => void) {
  const url = Linking.useURL();

  useEffect(() => {
    if (!url) return;
    // Flagged before the session lands, so the app never flashes past the
    // reset screen on the way in.
    const isRecovery = parseAuthParams(url).get('type') === 'recovery';
    if (isRecovery) setRecovering(true);

    void completeSessionFromUrl(url).catch((cause) => {
      // A link without an auth payload is normal; sign-in surfaces real errors.
      // A reset link is the exception: nothing else would tell the user it failed.
      if (!isRecovery) return;
      setRecovering(false);
      Alert.alert(
        'Reset link did not work',
        cause instanceof Error ? `${cause.message} Request a new link and try again.` : 'Request a new link and try again.'
      );
    });
  }, [url, setRecovering]);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  // Nothing to restore when Supabase is unconfigured, so start settled.
  const [isLoading, setIsLoading] = useState(isSupabaseConfigured);
  const [isRecoveringPassword, setIsRecoveringPassword] = useState(false);
  const queryClient = useQueryClient();

  useSessionFromDeepLink(setIsRecoveringPassword);

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setIsLoading(false);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      setIsLoading(false);
      if (event === 'PASSWORD_RECOVERY') setIsRecoveringPassword(true);
      if (event === 'SIGNED_OUT') {
        setIsRecoveringPassword(false);
        // The cache is persisted to disk, so without this the next account on
        // this device would open to the previous one's purchases.
        queryClient.clear();
        void queryPersister.removeClient();
      }
    });

    return () => subscription.subscription.unsubscribe();
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      isLoading,
      signIn: async (email, password) => {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      },
      signUp: async (email, password, name) => {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { name }, emailRedirectTo: authRedirectUrl },
        });
        if (error) throw error;
      },
      signInWithGoogle: async () => {
        // On web, let supabase-js perform a normal full-page redirect.
        if (process.env.EXPO_OS === 'web') {
          const { error } = await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: { redirectTo: authRedirectUrl },
          });
          if (error) throw error;
          return;
        }

        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: authRedirectUrl, skipBrowserRedirect: true },
        });
        if (error) throw error;
        if (!data.url) {
          throw new Error('Google sign-in is not enabled for this Supabase project.');
        }

        const result = await WebBrowser.openAuthSessionAsync(data.url, authRedirectUrl);
        // 'cancel' and 'dismiss' mean the user backed out; not an error.
        if (result.type !== 'success') return;

        const signedIn = await completeSessionFromUrl(result.url);
        if (!signedIn) throw new Error('Google did not return a session. Please try again.');
      },
      signOut: async () => {
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
      },
      sendPasswordReset: async (email) => {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: authRedirectUrl,
        });
        if (error) throw error;
      },
      isRecoveringPassword,
      updatePassword: async (password) => {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        setIsRecoveringPassword(false);
      },
      deleteAccount: async () => {
        const { error } = await supabase.functions.invoke('delete-account', { method: 'POST' });
        if (error) {
          // A non-2xx response carries the server's own message in its body.
          const body = await error.context?.json?.().catch(() => null);
          throw new Error(body?.error ?? error.message);
        }
        // The user is already gone server-side; only the local session is left.
        await supabase.auth.signOut({ scope: 'local' });
      },
    }),
    [session, isLoading, isRecoveringPassword]
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthContextValue {
  const context = use(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
