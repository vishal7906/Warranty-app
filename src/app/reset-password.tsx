import { useRef, useState } from 'react';
import { Keyboard, StyleSheet, type TextInput } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

import { AuthScreen } from '@/components/auth/auth-screen';
import { MIN_PASSWORD_LENGTH, PasswordField } from '@/components/auth/auth-fields';
import { Button, Note, duration, ease, haptics } from '@/design';
import { errorMessage, logError } from '@/lib/errors';
import { useAuth } from '@/providers/auth-provider';

const glide = LinearTransition.duration(duration.swap).easing(ease.out);

type Invalid = { password?: string; confirm?: string };

/** Shown only while signed in through a reset link; saving lets the user into the app. */
export default function ResetPasswordScreen() {
  const { updatePassword, signOut } = useAuth();
  const confirmRef = useRef<TextInput>(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [invalid, setInvalid] = useState<Invalid>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function clearErrors() {
    if (error) setError(null);
    if (invalid.password || invalid.confirm) setInvalid({});
  }

  async function handleSubmit() {
    setError(null);
    if (password.length < MIN_PASSWORD_LENGTH) {
      haptics.error();
      setInvalid({ password: `Use at least ${MIN_PASSWORD_LENGTH} characters.` });
      return;
    }
    if (password !== confirm) {
      haptics.error();
      setInvalid({ confirm: 'The passwords do not match.' });
      return;
    }

    Keyboard.dismiss();
    setInvalid({});
    setBusy(true);
    try {
      // On success the auth guard moves on to the app, so this screen unmounts.
      await updatePassword(password);
      haptics.success();
    } catch (cause) {
      haptics.error();
      logError('update password', cause);
      setError(errorMessage(cause, "Couldn't update your password."));
      setBusy(false);
    }
  }

  return (
    <AuthScreen title="Set a new password" detail="Choose a new password for your account.">
      <PasswordField
        label="New password"
        value={password}
        onChangeText={(text) => {
          setPassword(text);
          clearErrors();
        }}
        error={invalid.password}
        hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
        placeholder="New password"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => confirmRef.current?.focus()}
      />
      <PasswordField
        ref={confirmRef}
        label="Confirm password"
        value={confirm}
        onChangeText={(text) => {
          setConfirm(text);
          clearErrors();
        }}
        error={invalid.confirm}
        placeholder="Type it again"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="done"
        onSubmitEditing={() => void handleSubmit()}
      />

      {error ? (
        <Animated.View layout={glide}>
          <Note tone="danger">{error}</Note>
        </Animated.View>
      ) : null}

      <Animated.View layout={glide} style={styles.actions}>
        <Button title="Save password" onPress={() => void handleSubmit()} busy={busy} />
        {/* Leaving signs the reset session out, so it is never a way into the app. */}
        <Button title="Cancel" kind="secondary" onPress={() => void signOut()} disabled={busy} />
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
