import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, type TextInput, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

import { CategoryTile } from '@/components/warranty/category-tile';
import { DEFAULT_CATEGORIES } from '@/constants/categories';
import {
  Button,
  ConfirmTray,
  Field,
  Icon,
  Note,
  Page,
  PressScale,
  Row,
  Section,
  Tray,
  TrayHeader,
  duration,
  ease,
  haptics,
  rowInset,
  usePalette,
} from '@/design';
import {
  findCategory,
  useAddCategory,
  useCategoryOptions,
  useCustomCategories,
  useDeleteCategory,
} from '@/features/categories/queries';
import type { CategoryRow } from '@/lib/database.types';

const TILE = 36;
const glide = LinearTransition.duration(duration.swap).easing(ease.out);
/** How long an inline error stays. */
const ERROR_FOR = 5000;

export default function CategoriesScreen() {
  const router = useRouter();
  const { data: custom } = useCustomCategories();
  const add = useAddCategory();
  const remove = useDeleteCategory();
  const [adding, setAdding] = useState(false);
  const [toRemove, setToRemove] = useState<CategoryRow | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(null), ERROR_FOR);
    return () => clearTimeout(timer);
  }, [error]);

  function addCategory(name: string) {
    setError(null);
    // Added to the list at once; a failure takes it back out and says so.
    add.mutate(name, {
      onSuccess: () => haptics.success(),
      onError: (cause) => {
        haptics.error();
        setError(cause instanceof Error ? cause.message : `Couldn't add “${name}”. Please try again.`);
      },
    });
  }

  function removeCategory() {
    if (!toRemove) return;
    setRemoveError(null);
    remove.mutate(toRemove.id, {
      onSuccess: () => {
        haptics.success();
        setToRemove(null);
      },
      onError: (cause) => {
        haptics.error();
        setRemoveError(cause instanceof Error ? cause.message : "Couldn't remove it. Please try again.");
      },
    });
  }

  const yours = custom ?? [];

  return (
    <Page title="Categories" subtitle="Group purchases your way, with your own next to the built-in ones." onBack={() => router.back()}>
      {error ? <Note tone="danger">{error}</Note> : null}

      <Animated.View layout={glide}>
        <Section
          title="Yours"
          inset={rowInset(TILE)}
          footer={
            yours.length
              ? 'Removing one leaves purchases already in it as they are.'
              : 'Add one for anything the built-in categories don’t cover.'
          }>
          {yours.map((category) => {
            // Still being saved: it can't be removed until it has a real id.
            const pending = category.id.startsWith('pending-');
            return (
              <Row
                key={category.id}
                leading={<CategoryTile category={category.name} size={TILE} tappable />}
                title={category.name}
                trailing={
                  pending ? undefined : (
                    <RemoveButton
                      label={`Remove ${category.name}`}
                      onPress={() => {
                        haptics.tap();
                        setRemoveError(null);
                        setToRemove(category);
                      }}
                    />
                  )
                }
              />
            );
          })}
          <AddRow onPress={() => setAdding(true)} />
        </Section>
      </Animated.View>

      <Animated.View layout={glide}>
        <Section title="Built-in" inset={rowInset(TILE)}>
          {DEFAULT_CATEGORIES.map((category) => (
            <Row key={category.key} leading={<CategoryTile category={category.label} size={TILE} tappable />} title={category.label} />
          ))}
        </Section>
      </Animated.View>

      <AddCategoryTray visible={adding} onClose={() => setAdding(false)} onAdd={addCategory} />

      <ConfirmTray
        visible={toRemove !== null}
        onClose={() => setToRemove(null)}
        onConfirm={removeCategory}
        icon="trash"
        destructive
        busy={remove.isPending}
        error={removeError}
        title={toRemove ? `Remove “${toRemove.name}”?` : 'Remove category?'}
        message="It won't be offered for new purchases. Purchases already in it keep it."
        confirmLabel="Remove"
      />
    </Page>
  );
}

/** The last row of "Yours": opens the tray to name a new category. */
function AddRow({ onPress }: { onPress: () => void }) {
  const p = usePalette();
  const tile = (
    <View style={[styles.tile, { backgroundColor: p.accentSoft }]}>
      <Icon name="add" size={18} color={p.solid} strokeWidth={2} />
    </View>
  );
  return <Row leading={tile} title="Add a category" chevron={false} onPress={onPress} />;
}

function RemoveButton({ label, onPress }: { label: string; onPress: () => void }) {
  const p = usePalette();
  return (
    <PressScale
      onPress={onPress}
      scaleTo={0.9}
      fill={[p.well, p.fillPress]}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.remove}>
      <Icon name="trash" size={18} color={p.ink3} strokeWidth={1.7} />
    </PressScale>
  );
}

/** A small form in a tray: one name, checked against what's already there. */
function AddCategoryTray({
  visible,
  onClose,
  onAdd,
}: {
  visible: boolean;
  onClose: () => void;
  onAdd: (name: string) => void;
}) {
  const options = useCategoryOptions();
  const input = useRef<TextInput>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Focused once the tray has slid in: `autoFocus` fires before its window
  // is on screen, and the keyboard never comes up.
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => input.current?.focus(), duration.enter);
    return () => clearTimeout(timer);
  }, [visible]);

  function submit() {
    const name = draft.trim();
    if (!name) return;
    const existing = findCategory(options, name);
    if (existing) {
      haptics.error();
      setError(`“${existing.label}” is already a category.`);
      return;
    }
    onAdd(name);
    onClose();
  }

  return (
    <Tray
      visible={visible}
      onClose={onClose}
      onClosed={() => {
        setDraft('');
        setError(null);
      }}>
      <TrayHeader title="New category" />
      <View style={styles.form}>
        <Field
          ref={input}
          label="Name"
          value={draft}
          onChangeText={(text) => {
            setDraft(text);
            setError(null);
          }}
          placeholder="e.g. Cameras"
          autoCapitalize="words"
          returnKeyType="done"
          submitBehavior="submit"
          onSubmitEditing={submit}
          error={error ?? undefined}
        />
        <Button title="Add category" disabled={!draft.trim()} onPress={submit} />
      </View>
    </Tray>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: 10,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  remove: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -6,
  },
  form: {
    gap: 16,
  },
});
