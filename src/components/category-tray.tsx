import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { CategoryTile } from '@/components/warranty/category-tile';
import { Button, Field, Icon, type IconName, Row, Section, Tray, TrayHeader, rowInset, usePalette } from '@/design';
import { findCategory, useAddCategory, useCategoryOptions } from '@/features/categories/queries';

const TILE = 36;

/**
 * Every category in a tray, the current one ticked. `pick` (the purchase
 * form) lets the user add their own; `filter` (the purchases list) starts
 * with "All categories".
 */
export function CategoryTray({
  visible,
  onClose,
  value,
  onSelect,
  mode = 'pick',
}: {
  visible: boolean;
  onClose: () => void;
  value: string | null;
  onSelect: (category: string | null) => void;
  mode?: 'pick' | 'filter';
}) {
  const p = usePalette();
  const options = useCategoryOptions();
  const addCategory = useAddCategory();
  const [draft, setDraft] = useState('');
  const picking = mode === 'pick';

  function submitCustom() {
    const trimmed = draft.trim();
    if (!trimmed) return;
    // Typing an existing name picks that category rather than adding a twin.
    const existing = findCategory(options, trimmed);
    if (!existing) addCategory.mutate(trimmed);
    setDraft('');
    onSelect(existing?.label ?? trimmed);
  }

  const check = <Icon name="check" size={20} color={p.solid} strokeWidth={2} />;
  const tile = (icon: IconName) => (
    <View style={[styles.tile, { backgroundColor: p.tile }]}>
      <Icon name={icon} size={18} color={p.ink2} strokeWidth={1.6} />
    </View>
  );

  return (
    <Tray
      visible={visible}
      onClose={onClose}
      snapPoints={['78%']}
      header={<TrayHeader title={picking ? 'Category' : 'Filter by category'} />}>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Section inset={rowInset(TILE)}>
          {picking ? null : (
            <Row
              title="All categories"
              leading={tile('filter')}
              chevron={false}
              trailing={value === null ? check : undefined}
              onPress={() => onSelect(null)}
            />
          )}
          {options.map((option) => (
            <Row
              key={option.key}
              title={option.label}
              leading={<CategoryTile category={option.label} size={TILE} />}
              chevron={false}
              trailing={option.label.toLowerCase() === value?.toLowerCase() ? check : undefined}
              onPress={() => onSelect(option.label)}
            />
          ))}
        </Section>
        {picking ? (
          <View style={styles.add}>
            <View style={styles.addField}>
              <Field label="Add your own" value={draft} onChangeText={setDraft} placeholder="e.g. Cameras" returnKeyType="done" onSubmitEditing={submitCustom} />
            </View>
            <Button title="Add" kind="secondary" size="small" disabled={!draft.trim()} onPress={submitCustom} style={styles.addButton} />
          </View>
        ) : null}
      </ScrollView>
    </Tray>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 24,
    paddingBottom: 8,
  },
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: 10,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  add: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
  },
  addField: {
    flex: 1,
  },
  addButton: {
    height: 52,
  },
});
