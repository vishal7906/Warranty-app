import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';

import { TextLink } from './Button';
import { haptics } from './haptics';
import { Icon, type IconName } from './icons';
import { usePalette } from './palette';
import { PressScale } from './PressScale';
import { SelectionMark } from './SelectionMark';
import { type Tone, Txt } from './Txt';
import { radius } from './tokens';

/** Long enough to tell a tap from the start of a scroll, short enough to feel instant. */
export const ROW_PRESS_DELAY = 70;
/** Grouped lists: 16pt in from the group's edge. */
const ROW_PAD = 16;
const LEADING_GAP = 12;
/** Room for a row's plain glyph. */
const ICON_BOX = 24;

/** A section's heading: grey, quiet, with an optional link on the right. */
export function SectionHeader({
  title,
  action,
}: {
  title: string;
  action?: { label: string; onPress: () => void; accessibilityLabel?: string };
}) {
  return (
    <View style={styles.header}>
      <Txt variant="section" tone="ink2" accessibilityRole="header" numberOfLines={1} style={styles.headerTitle}>
        {title}
      </Txt>
      {action ? (
        <TextLink title={action.label} onPress={action.onPress} accessibilityLabel={action.accessibilityLabel} chevron />
      ) : null}
    </View>
  );
}

/**
 * Rows grouped on one rounded well, with an optional heading above and a
 * note below. Hairlines between rows start where the text does, so they
 * read as dividing the rows rather than the leading tiles.
 */
export function Section({
  title,
  action,
  footer,
  inset = ROW_PAD,
  style,
  children,
}: {
  title?: string;
  action?: { label: string; onPress: () => void; accessibilityLabel?: string };
  footer?: ReactNode;
  /** Where hairlines start: ROW_PAD, plus a leading tile's width and gap. */
  inset?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const p = usePalette();
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <View style={[styles.section, style]}>
      {title ? <SectionHeader title={title} action={action} /> : null}
      <View style={[styles.group, { backgroundColor: p.well }]}>
        {rows.map((row, i) => (
          <Fragment key={row.key ?? i}>
            {i > 0 ? <View style={[styles.hairline, { marginLeft: inset, backgroundColor: p.line }]} /> : null}
            {row}
          </Fragment>
        ))}
      </View>
      {footer ? (
        <Txt variant="footnote" tone="ink3" style={styles.footer}>
          {footer}
        </Txt>
      ) : null}
    </View>
  );
}

/** Where a Section's hairlines start for rows with a leading tile of `size`. */
export const rowInset = (size: number) => ROW_PAD + size + LEADING_GAP;
/** Where a Section's hairlines start for rows with an `icon`. */
export const ROW_ICON_INSET = rowInset(ICON_BOX);

type RowProps = {
  title: string;
  subtitle?: ReactNode;
  /**
   * Grey by default. `solid` shows a string subtitle as the row's current
   * choice, in the brand colour (a setting that is on).
   */
  subtitleTone?: Tone;
  /** A plain grey glyph before the text, like a list glyph; red on destructive rows. */
  icon?: IconName;
  /** A tile, an avatar: anything drawn before the text. Wins over `icon`. */
  leading?: ReactNode;
  /** Shown on the right in grey, before the chevron: a fact, a current setting. */
  value?: string;
  /** Lets the value be copied (invoice and serial numbers). */
  valueSelectable?: boolean;
  /** Drawn on the right, before the chevron: a badge, a control. */
  trailing?: ReactNode;
  /** Defaults to on for rows that open something. */
  chevron?: boolean;
  destructive?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
};

/**
 * One line in a Section. Rows that go somewhere get a chevron and a soft
 * highlight while held (never a scale: rows sit edge to edge).
 */
export function Row({
  title,
  subtitle,
  subtitleTone = 'ink2',
  icon,
  leading,
  value,
  valueSelectable = false,
  trailing,
  chevron,
  destructive = false,
  onPress,
  disabled,
  accessibilityLabel,
}: RowProps) {
  const p = usePalette();
  const showChevron = chevron ?? !!onPress;
  const label = accessibilityLabel ?? [title, typeof subtitle === 'string' ? subtitle : null, value].filter(Boolean).join(', ');

  const content = (
    <>
      {leading ??
        (icon ? (
          <View style={styles.icon}>
            <Icon name={icon} size={22} color={destructive ? p.danger : p.ink2} strokeWidth={1.6} />
          </View>
        ) : null)}
      <View style={styles.text}>
        <Txt variant="bodyStrong" tone={destructive ? 'danger' : 'ink'} numberOfLines={1}>
          {title}
        </Txt>
        {subtitle ? (
          typeof subtitle === 'string' ? (
            <Txt variant={subtitleTone === 'solid' ? 'label' : 'footnote'} tone={subtitleTone} numberOfLines={1}>
              {subtitle}
            </Txt>
          ) : (
            subtitle
          )
        ) : null}
      </View>
      {value ? (
        <Txt variant="callout" tone="ink2" numberOfLines={1} selectable={valueSelectable} style={styles.value}>
          {value}
        </Txt>
      ) : null}
      {trailing}
      {showChevron ? <Icon name="forward" size={18} color={p.ink3} strokeWidth={1.8} /> : null}
    </>
  );

  if (!onPress) {
    // A row holding a control (a switch) leaves it reachable on its own.
    return (
      <View style={styles.row} accessible={!trailing} accessibilityLabel={trailing ? undefined : label}>
        {content}
      </View>
    );
  }

  return (
    <PressScale
      onPress={onPress}
      disabled={disabled}
      scaleTo={1}
      fill={[p.well, p.fillPress]}
      pressDelay={ROW_PRESS_DELAY}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.row}>
      {content}
    </PressScale>
  );
}

/**
 * One option in a list of choices, laid out like a Row, with a round
 * SelectionMark on the right. `multiple` makes it a checkbox (it toggles);
 * otherwise it's a radio button and picking the chosen one again does nothing.
 */
export function ChoiceRow({
  label,
  selected,
  onSelect,
  multiple = false,
  disabled = false,
}: {
  label: string;
  selected: boolean;
  onSelect: () => void;
  multiple?: boolean;
  disabled?: boolean;
}) {
  const p = usePalette();
  return (
    <PressScale
      onPress={() => {
        if (selected && !multiple) return;
        haptics.selection();
        onSelect();
      }}
      disabled={disabled}
      scaleTo={1}
      fill={[p.well, p.fillPress]}
      pressDelay={ROW_PRESS_DELAY}
      accessibilityRole={multiple ? 'checkbox' : 'radio'}
      accessibilityState={{ checked: selected, disabled }}
      accessibilityLabel={label}
      style={styles.row}>
      <Txt variant="bodyStrong" numberOfLines={1} style={styles.text}>
        {label}
      </Txt>
      <SelectionMark selected={selected} />
    </PressScale>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 4,
    minHeight: 22,
  },
  headerTitle: {
    flexShrink: 1,
  },
  group: {
    borderRadius: radius.card,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  hairline: {
    height: StyleSheet.hairlineWidth,
  },
  footer: {
    paddingHorizontal: ROW_PAD,
  },
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: LEADING_GAP,
    paddingHorizontal: ROW_PAD,
    paddingVertical: 12,
  },
  icon: {
    width: ICON_BOX,
    alignItems: 'center',
  },
  text: {
    flex: 1,
    gap: 2,
  },
  value: {
    maxWidth: '62%',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
});
