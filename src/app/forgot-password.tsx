import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Keyboard, StyleSheet } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

import { AuthScreen } from '@/components/auth/auth-screen';
import { Button, Field, Note, duration, ease, haptics } from '@/design';
import { errorMessage, logError } from '@/lib/errors';
import { useAuth } from '@/providers/auth-provider';

const glide = LinearTransition.duration(duration.swap).easing(ease.out);

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { sendPasswordReset } = useAuth();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [invalid, setInvalid] = useState<string | undefined>();
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit() {
    const address = email.trim();
    if (!address) {
      haptics.error();
      setNotice(null);
      setError(null);
      setInvalid('Enter the email you signed up with.');
      return;
    }

    Keyboard.dismiss();
    setInvalid(undefined);
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await sendPasswordReset(address);
      haptics.success();
      setNotice(`If ${address} has an account, a reset link is on its way. Open it on this device.`);
    } catch (cause) {
      haptics.error();
      logError('password reset', cause);
      setError(errorMessage(cause, "Couldn't send the reset link."));
    } finally {
      setBusy(false);
    }
  }

  const back = () => router.back();
  const sent = Boolean(notice);

  return (
    <AuthScreen
      title="Reset your password"
      detail="Enter your account email and we'll send you a link to choose a new password."
      onBack={back}>
      <Field
        label="Email"
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          setInvalid(undefined);
          setError(null);
        }}
        error={invalid}
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="send"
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

      {/* Once a link is out, going back to sign in is the next step and
          sending another is the fallback. */}
      <Animated.View layout={glide} style={styles.actions}>
        <Button
          title={sent ? 'Send it again' : 'Send reset link'}
          kind={sent ? 'secondary' : 'primary'}
          onPress={() => void handleSubmit()}
          busy={busy}
        />
        {sent ? <Button title="Back to sign in" onPress={back} /> : null}
      </Animated.View>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  actions: {
    gap: 12,
    marginTop: 8,
  },
});
