import { StyleSheet, View } from 'react-native';

import { Icon, type IconName, Row, Section, Tray, TrayHeader, rowInset, usePalette } from '@/design';
import { PURCHASE_SORTS, type PurchaseSort } from '@/features/purchases/sort';

const TILE = 36;

const SORT_ICONS: Record<PurchaseSort, IconName> = {
  expiry: 'hourglass',
  recent: 'clock',
  purchase_date: 'calendar',
  price: 'wallet',
  name: 'sort',
};

const SORT_NOTES: Record<PurchaseSort, string> = {
  expiry: 'Soonest first, grouped by state',
  recent: 'Newest first',
  purchase_date: 'Newest first',
  price: 'Highest first',
  name: 'A to Z',
};

/** The purchases list's order, one tick for the current one. */
export function SortTray({
  visible,
  value,
  onClose,
  onSelect,
}: {
  visible: boolean;
  value: PurchaseSort;
  onClose: () => void;
  onSelect: (sort: PurchaseSort) => void;
}) {
  const p = usePalette();
  return (
    <Tray visible={visible} onClose={onClose}>
      <TrayHeader title="Sort by" />
      <Section inset={rowInset(TILE)}>
        {PURCHASE_SORTS.map((option) => (
          <Row
            key={option.key}
            title={option.label}
            subtitle={SORT_NOTES[option.key]}
            leading={
              <View style={[styles.tile, { backgroundColor: p.tile }]}>
                <Icon name={SORT_ICONS[option.key]} size={18} color={p.ink2} strokeWidth={1.6} />
              </View>
            }
            chevron={false}
            trailing={value === option.key ? <Icon name="check" size={20} color={p.solid} strokeWidth={2} /> : undefined}
            onPress={() => onSelect(option.key)}
          />
        ))}
      </Section>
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
});
