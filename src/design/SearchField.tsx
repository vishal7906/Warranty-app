import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Icon } from './icons';
import { usePalette } from './palette';
import { radius, type } from './tokens';

/** A filled search field: magnifier, the text, and a clear button once there is text. */
export function SearchField({
  value,
  onChangeText,
  placeholder = 'Search',
}: {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
}) {
  const p = usePalette();
  return (
    <View style={[styles.box, { backgroundColor: p.well }]}>
      <Icon name="search" size={18} color={p.ink3} strokeWidth={1.8} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={p.ink3}
        selectionColor={p.solid}
        cursorColor={p.solid}
        keyboardAppearance={p.dark ? 'dark' : 'light'}
        returnKeyType="search"
        autoCorrect={false}
        clearButtonMode="never"
        accessibilityLabel={placeholder}
        style={[type.input, styles.input, { color: p.ink }]}
      />
      {value ? (
        <Pressable
          onPress={() => onChangeText('')}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          style={[styles.clear, { backgroundColor: p.ink3 }]}>
          <Icon name="close" size={12} color={p.bg} strokeWidth={2.4} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 46,
    paddingHorizontal: 14,
    borderRadius: radius.control,
    borderCurve: 'continuous',
  },
  input: {
    flex: 1,
    alignSelf: 'stretch',
    paddingVertical: 0,
  },
  clear: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
