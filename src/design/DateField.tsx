import {
  addDays,
  addMonths,
  format,
  isAfter,
  isBefore,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { FieldButton } from './Field';
import { haptics } from './haptics';
import { Icon } from './icons';
import { usePalette } from './palette';
import { font } from './tokens';
import { Tray, TrayHeader } from './Tray';
import { Txt } from './Txt';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/**
 * A date field that opens the app's own month calendar in a tray, so picking
 * a date looks and works the same on iOS and Android. Tapping a day picks it
 * and closes the tray.
 */
export function DateField({
  label,
  value,
  onChange,
  hint,
  error,
  maximumDate,
  minimumDate,
}: {
  label: string;
  /** ISO `yyyy-MM-dd`, or empty. */
  value: string;
  onChange: (next: string) => void;
  hint?: string;
  error?: string;
  maximumDate?: Date;
  minimumDate?: Date;
}) {
  const [open, setOpen] = useState(false);
  const selected = ISO.test(value) ? parseISO(value) : null;

  return (
    <>
      <FieldButton
        label={label}
        value={selected ? format(selected, 'd MMM yyyy') : null}
        placeholder="Choose a date"
        trailingIcon="calendar"
        hint={hint}
        error={error}
        onPress={() => setOpen(true)}
      />
      <Tray visible={open} onClose={() => setOpen(false)}>
        <Calendar
          title={label}
          selected={selected}
          maximumDate={maximumDate}
          minimumDate={minimumDate}
          onPick={(date) => {
            haptics.selection();
            onChange(format(date, 'yyyy-MM-dd'));
            setOpen(false);
          }}
        />
      </Tray>
    </>
  );
}

function Calendar({
  title,
  selected,
  maximumDate,
  minimumDate,
  onPick,
}: {
  title: string;
  selected: Date | null;
  maximumDate?: Date;
  minimumDate?: Date;
  onPick: (date: Date) => void;
}) {
  const p = usePalette();
  const today = startOfDay(new Date());
  const [month, setMonth] = useState(() => startOfMonth(selected ?? today));
  const first = startOfWeek(month);
  const days = Array.from({ length: 42 }, (_, i) => addDays(first, i));
  // Always six rows, even when the last is all next month (drawn empty). The
  // tray sits on the bottom edge and sizes to its content, so a month with a
  // different row count would move the header and chevrons under the finger.
  const rows = [0, 1, 2, 3, 4, 5].map((r) => days.slice(r * 7, r * 7 + 7));

  const max = maximumDate ? startOfDay(maximumDate) : null;
  const min = minimumDate ? startOfDay(minimumDate) : null;
  const canNext = !max || isBefore(addMonths(month, 1), addDays(max, 1));
  const canPrev = !min || isAfter(month, min);

  return (
    <View>
      <TrayHeader title={title} />
      <View style={styles.monthRow}>
        <Txt variant="headline" accessibilityRole="header" accessibilityLiveRegion="polite">
          {format(month, 'MMMM yyyy')}
        </Txt>
        <View style={styles.monthNav}>
          <NavButton label="Previous month" icon="back" disabled={!canPrev} onPress={() => setMonth(addMonths(month, -1))} />
          <NavButton label="Next month" icon="forward" disabled={!canNext} onPress={() => setMonth(addMonths(month, 1))} />
        </View>
      </View>
      <View style={styles.week}>
        {WEEKDAYS.map((day, i) => (
          <Txt key={i} variant="captionStrong" tone="ink3" style={styles.weekday}>
            {day}
          </Txt>
        ))}
      </View>
      {rows.map((row, r) => (
        <View key={r} style={styles.week}>
          {row.map((day) => {
            const inMonth = isSameMonth(day, month);
            const disabled = (max && isAfter(day, max)) || (min && isBefore(day, min));
            const isSelected = !!selected && isSameDay(day, selected);
            const isToday = isSameDay(day, today);
            if (!inMonth) return <View key={day.toISOString()} style={styles.cell} />;
            return (
              <Pressable
                key={day.toISOString()}
                disabled={!!disabled}
                onPress={() => onPick(day)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected, disabled: !!disabled }}
                accessibilityLabel={format(day, 'EEEE d MMMM yyyy')}
                style={styles.cell}>
                {({ pressed }) => (
                  <View
                    style={[
                      styles.day,
                      isSelected
                        ? { backgroundColor: p.solid }
                        : pressed
                          ? { backgroundColor: p.fillPress }
                          : isToday
                            ? { borderWidth: 1.5, borderColor: p.solid }
                            : null,
                    ]}>
                    <Txt
                      style={[
                        styles.dayText,
                        {
                          color: isSelected ? p.onSolid : disabled ? p.ink3 : isToday ? p.solid : p.ink,
                          opacity: disabled ? 0.5 : 1,
                        },
                      ]}>
                      {format(day, 'd')}
                    </Txt>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function NavButton({
  label,
  icon,
  disabled,
  onPress,
}: {
  label: string;
  icon: 'back' | 'forward';
  disabled: boolean;
  onPress: () => void;
}) {
  const p = usePalette();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.nav,
        { backgroundColor: pressed ? p.fillPress : p.well, opacity: disabled ? 0.4 : 1 },
      ]}>
      <Icon name={icon} size={18} color={p.ink} strokeWidth={1.8} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  monthNav: {
    flexDirection: 'row',
    gap: 8,
  },
  nav: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  week: {
    flexDirection: 'row',
  },
  weekday: {
    flex: 1,
    textAlign: 'center',
    paddingVertical: 6,
  },
  cell: {
    flex: 1,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  day: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayText: {
    ...font('500'),
    fontSize: 15,
    lineHeight: 20,
    fontVariant: ['tabular-nums'],
  },
});
