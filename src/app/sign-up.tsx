import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Keyboard, StyleSheet, type TextInput } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

import { AuthScreen, OrDivider, SwitchLink } from '@/components/auth/auth-screen';
import { GoogleButton, MIN_PASSWORD_LENGTH, PasswordField } from '@/components/auth/auth-fields';
import { Button, Field, Note, duration, ease, haptics } from '@/design';
import { errorMessage, logError } from '@/lib/errors';
import { useAuth } from '@/providers/auth-provider';

const glide = LinearTransition.duration(duration.swap).easing(ease.out);

type Invalid = { email?: string; password?: string };

export default function SignUpScreen() {
  const router = useRouter();
  const { signUp, signInWithGoogle } = useAuth();
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [invalid, setInvalid] = useState<Invalid>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  // Editing again is the answer to an error, or a fresh attempt after a notice.
  function clearMessages() {
    if (error) setError(null);
    if (notice) setNotice(null);
    if (invalid.email || invalid.password) setInvalid({});
  }

  async function handleSubmit() {
    const address = email.trim();
    const missing: Invalid = {
      email: address ? undefined : 'Enter your email.',
      password: password.length >= MIN_PASSWORD_LENGTH ? undefined : `Use at least ${MIN_PASSWORD_LENGTH} characters.`,
    };
    setError(null);
    setNotice(null);
    setInvalid(missing);
    if (missing.email || missing.password) {
      haptics.error();
      return;
    }

    Keyboard.dismiss();
    setBusy(true);
    try {
      await signUp(address, password, name.trim());
      // With email confirmation enabled there is no session yet, so the auth
      // guard will not move us automatically.
      haptics.success();
      setNotice('Account created. Check your inbox to confirm, then sign in.');
    } catch (cause) {
      haptics.error();
      logError('sign up', cause);
      setError(errorMessage(cause, "Couldn't create your account."));
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogle() {
    setError(null);
    setNotice(null);
    setInvalid({});
    setGoogleBusy(true);
    try {
      await signInWithGoogle();
    } catch (cause) {
      haptics.error();
      logError('google sign in', cause);
      setError(errorMessage(cause, "Couldn't sign in with Google."));
    } finally {
      setGoogleBusy(false);
    }
  }

  const back = () => router.back();

  return (
    <AuthScreen
      title="Create your account"
      detail="Keep every receipt in one place and hear about a warranty before it ends."
      onBack={back}
      footer={notice ? null : <SwitchLink prompt="Already have an account?" title="Sign in" onPress={back} />}>
      <Field
        label="Name"
        value={name}
        onChangeText={(text) => {
          setName(text);
          clearMessages();
        }}
        placeholder="Your name"
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => emailRef.current?.focus()}
      />
      <Field
        ref={emailRef}
        label="Email"
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          clearMessages();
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
          clearMessages();
        }}
        error={invalid.password}
        hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
        placeholder="Choose a password"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={() => void handleSubmit()}
      />

      {error ? (
        <Animated.View layout={glide}>
          <Note tone="danger">{error}</Note>
        </Animated.View>
      ) : null}
      {notice ? (
        <Animated.View layout={glide}>
          <Note tone="success">{notice}</Note>
        </Animated.View>
      ) : null}

      {/* Once the account exists, the next step is signing in; editing a
          field brings the form's own buttons back. */}
      {notice ? (
        <Animated.View layout={glide} style={styles.actions}>
          <Button title="Back to sign in" onPress={back} />
        </Animated.View>
      ) : (
        <Animated.View layout={glide} style={styles.actions}>
          <Button title="Create account" onPress={() => void handleSubmit()} busy={busy} disabled={googleBusy} />
          <OrDivider />
          <GoogleButton onPress={() => void handleGoogle()} busy={googleBusy} disabled={busy} />
        </Animated.View>
      )}
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  actions: {
    gap: 14,
    marginTop: 8,
  },
});
