import { forwardRef, useState } from 'react';
import { StyleSheet, type TextInput } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Button, Field, Icon, PressScale, duration, usePalette } from '@/design';

/** Supabase's default minimum; raising it in the dashboard means raising it here too. */
export const MIN_PASSWORD_LENGTH = 6;

type FieldProps = React.ComponentProps<typeof Field>;

/** A password field with a show/hide toggle inside it on the right. */
export const PasswordField = forwardRef<TextInput, Omit<FieldProps, 'secureTextEntry' | 'accessory'>>(
  function PasswordField(props, ref) {
    const p = usePalette();
    const [visible, setVisible] = useState(false);
    return (
      <Field
        ref={ref}
        autoCapitalize="none"
        autoCorrect={false}
        {...props}
        secureTextEntry={!visible}
        accessory={
          <PressScale
            scaleTo={0.88}
            hitSlop={10}
            onPress={() => setVisible((shown) => !shown)}
            accessibilityRole="button"
            accessibilityLabel={visible ? 'Hide password' : 'Show password'}
            style={styles.eye}>
            <Animated.View key={visible ? 'shown' : 'hidden'} entering={FadeIn.duration(duration.swap)}>
              <Icon name={visible ? 'view' : 'viewOff'} size={20} color={p.ink2} />
            </Animated.View>
          </PressScale>
        }
      />
    );
  }
);

/** The second way in, a neutral button with Google's own mark. */
export function GoogleButton({ onPress, busy, disabled }: { onPress: () => void; busy: boolean; disabled: boolean }) {
  return (
    <Button
      kind="secondary"
      title="Continue with Google"
      icon={<GoogleLogo size={18} />}
      onPress={onPress}
      busy={busy}
      disabled={disabled}
    />
  );
}

function GoogleLogo({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" fill="none">
      <Path
        d="M40 20.372c0-1.312-.116-2.557-.316-3.77h-18.76v7.489h10.741c-.481 2.457-1.892 4.532-3.984 5.944v4.98h6.408C37.842 31.545 40 26.432 40 20.372z"
        fill="#4285F4"
      />
      <Path
        d="M20.923 39.847c5.38 0 9.88-1.793 13.166-4.832l-6.408-4.98c-1.793 1.195-4.068 1.925-6.758 1.925-5.196 0-9.596-3.503-11.173-8.235H3.142v5.13c3.27 6.509 9.995 10.992 17.781 10.992z"
        fill="#34A853"
      />
      <Path
        d="M9.75 23.725a11.561 11.561 0 01-.631-3.802c0-1.328.232-2.606.63-3.802v-5.13H3.143a19.692 19.692 0 000 17.865l6.608-5.13z"
        fill="#FBBC05"
      />
      <Path
        d="M20.923 7.886c2.94 0 5.562 1.013 7.638 2.989l5.678-5.678C30.802 1.976 26.303 0 20.923 0 13.137 0 6.413 4.483 3.142 10.991l6.608 5.13c1.577-4.731 5.977-8.235 11.173-8.235z"
        fill="#EA4335"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  eye: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
