import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Keyboard, StyleSheet, type TextInput, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

import { AuthScreen, OrDivider, SwitchLink } from '@/components/auth/auth-screen';
import { GoogleButton, PasswordField } from '@/components/auth/auth-fields';
import { Button, Field, Note, TextLink, duration, ease, haptics } from '@/design';
import { useAuth } from '@/providers/auth-provider';

// Blocks below an error glide down to make room for it.
const glide = LinearTransition.duration(duration.swap).easing(ease.out);

type Invalid = { email?: string; password?: string };

export default function SignInScreen() {
  const router = useRouter();
  const { signIn, signInWithGoogle } = useAuth();
  const passwordRef = useRef<TextInput>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [invalid, setInvalid] = useState<Invalid>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  // Typing again is the answer to an error, so it clears.
  function clearErrors() {
    if (error) setError(null);
    if (invalid.email || invalid.password) setInvalid({});
  }

  async function handleSubmit() {
    const address = email.trim();
    const missing: Invalid = {
      email: address ? undefined : 'Enter your email.',
      password: password ? undefined : 'Enter your password.',
    };
    setError(null);
    setInvalid(missing);
    if (missing.email || missing.password) {
      haptics.error();
      if (!missing.email) passwordRef.current?.focus();
      return;
    }

    Keyboard.dismiss();
    setBusy(true);
    try {
      await signIn(address, password);
    } catch (cause) {
      haptics.error();
      setError(cause instanceof Error ? cause.message : 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogle() {
    setError(null);
    setInvalid({});
    setGoogleBusy(true);
    try {
      await signInWithGoogle();
    } catch (cause) {
      haptics.error();
      setError(cause instanceof Error ? cause.message : 'Could not sign in with Google.');
    } finally {
      setGoogleBusy(false);
    }
  }

  return (
    <AuthScreen
      mark
      title="Welcome back"
      detail="Never lose a receipt or forget a warranty again."
      footer={<SwitchLink prompt="New here?" title="Create an account" onPress={() => router.push('/sign-up')} />}>
      <Field
        label="Email"
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          clearErrors();
        }}
        error={invalid.email}
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <PasswordField
        ref={passwordRef}
        label="Password"
        value={password}
        onChangeText={(text) => {
          setPassword(text);
          clearErrors();
        }}
        error={invalid.password}
        placeholder="Your password"
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={() => void handleSubmit()}
      />
      <View style={styles.forgot}>
        <TextLink
          title="Forgot password?"
          onPress={() => {
            const address = email.trim();
            router.push({ pathname: '/forgot-password', params: address ? { email: address } : {} });
          }}
        />
      </View>

      {error ? (
        <Animated.View layout={glide}>
          <Note tone="danger">{error}</Note>
        </Animated.View>
      ) : null}

      <Animated.View layout={glide} style={styles.actions}>
        <Button title="Sign in" onPress={() => void handleSubmit()} busy={busy} disabled={googleBusy} />
        <OrDivider />
        <GoogleButton onPress={() => void handleGoogle()} busy={googleBusy} disabled={busy} />
      </Animated.View>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  forgot: {
    alignItems: 'flex-end',
    marginTop: -4,
  },
  actions: {
    gap: 14,
    marginTop: 8,
  },
});
