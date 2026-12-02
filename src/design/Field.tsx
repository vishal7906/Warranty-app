import { forwardRef, type ReactElement, type ReactNode, useEffect, useRef, useState } from 'react';
import { StyleSheet, TextInput, type TextInputProps, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useFormFocus } from './FormScroll';
import { Icon, type IconName } from './icons';
import { usePalette } from './palette';
import { PressScale } from './PressScale';
import { duration, ease, radius, type } from './tokens';
import { Txt } from './Txt';

/** The label above a field, and the hint or error under it. */
function FieldFrame({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.root}>
      <Txt variant="label" tone="ink2">
        {label}
      </Txt>
      {children}
      {error ? (
        <Txt variant="footnote" tone="danger" selectable>
          {error}
        </Txt>
      ) : hint ? (
        <Txt variant="footnote" tone="ink2">
          {hint}
        </Txt>
      ) : null}
    </View>
  );
}

/** The ring's colour: brand while focused, red with an error, else invisible. */
function useRing(focused: boolean, invalid: boolean) {
  const p = usePalette();
  const ring = invalid ? p.danger : focused ? p.solid : p.well;
  const ringColor = useSharedValue(ring);
  useEffect(() => {
    ringColor.set(withTiming(ring, { duration: focused || invalid ? duration.swap : duration.exit, easing: ease.out }));
  }, [ring, focused, invalid, ringColor]);
  return useAnimatedStyle(() => ({ borderColor: ringColor.get() }));
}

type FieldProps = TextInputProps & {
  label: string;
  /** Under the field in grey: where a value came from, what to type. */
  hint?: string;
  /** Under the field in red, and rings it red. */
  error?: string;
  /** Inside the field on the right: a unit, a toggle. */
  accessory?: ReactNode;
};

/**
 * A filled field with its label above. Focus draws a brand ring; an error a
 * red one. The ring is always 1.5pt, so neither state shifts the layout.
 */
export const Field = forwardRef<TextInput, FieldProps>(function Field(
  { label, hint, error, accessory, onFocus, onBlur, style, multiline, ...props },
  ref
) {
  const p = usePalette();
  const [focused, setFocused] = useState(false);
  const ringStyle = useRing(focused, !!error);
  const formFocus = useFormFocus();
  const input = useRef<TextInput | null>(null);
  // Keep our own handle for revealing the field, and pass it on to the caller's ref.
  const setRef = (node: TextInput | null) => {
    input.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  };

  return (
    <FieldFrame label={label} hint={hint} error={error}>
      <Animated.View style={[styles.box, multiline && styles.multiline, { backgroundColor: p.well }, ringStyle]}>
        <TextInput
          ref={setRef}
          placeholderTextColor={p.ink3}
          selectionColor={p.solid}
          cursorColor={p.solid}
          keyboardAppearance={p.dark ? 'dark' : 'light'}
          accessibilityLabel={label}
          multiline={multiline}
          {...props}
          onFocus={(e) => {
            setFocused(true);
            if (formFocus && input.current) formFocus.reveal(input.current);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            formFocus?.release();
            onBlur?.(e);
          }}
          style={[type.input, styles.input, multiline && styles.inputMultiline, { color: p.ink }, style]}
        />
        {accessory ? <View style={styles.accessory}>{accessory}</View> : null}
      </Animated.View>
    </FieldFrame>
  );
});

/**
 * Looks like a Field but opens a picker: a date, a category. Shows the value,
 * or the placeholder in grey, with an optional glyph on each side.
 */
export function FieldButton({
  label,
  value,
  placeholder,
  leading,
  trailingIcon = 'forward',
  hint,
  error,
  onPress,
}: {
  label: string;
  value: string | null;
  placeholder?: string;
  /** Drawn before the value: a category's emoji. */
  leading?: ReactElement;
  trailingIcon?: IconName;
  hint?: string;
  error?: string;
  onPress: () => void;
}) {
  const p = usePalette();
  return (
    <FieldFrame label={label} hint={hint} error={error}>
      <PressScale
        onPress={onPress}
        scaleTo={0.99}
        fill={[p.well, p.fillPress]}
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value ?? placeholder ?? 'not set'}`}
        style={[styles.box, styles.button, { borderColor: error ? p.danger : 'transparent' }]}>
        {leading}
        <Txt numberOfLines={1} style={[type.input, styles.buttonText, { color: value ? p.ink : p.ink3 }]}>
          {value ?? placeholder}
        </Txt>
        <Icon name={trailingIcon} size={18} color={p.ink3} strokeWidth={1.8} />
      </PressScale>
    </FieldFrame>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 8,
  },
  box: {
    minHeight: 52,
    borderRadius: radius.control,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
  },
  multiline: {
    alignItems: 'flex-start',
  },
  input: {
    flex: 1,
    alignSelf: 'stretch',
    paddingHorizontal: 15,
    paddingVertical: 0,
  },
  inputMultiline: {
    minHeight: 96,
    paddingTop: 14,
    paddingBottom: 14,
    textAlignVertical: 'top',
  },
  accessory: {
    paddingRight: 14,
  },
  button: {
    gap: 10,
    paddingHorizontal: 15,
  },
  buttonText: {
    flex: 1,
  },
});
