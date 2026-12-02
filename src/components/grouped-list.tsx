import { SymbolView } from 'expo-symbols';
import { Children, Fragment, isValidElement, type ComponentProps, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type SymbolName = ComponentProps<typeof SymbolView>['name'];

const TILE_SIZE = 30;
const ROW_PADDING = Spacing.three;

/**
 * An inset grouped section, as in the iOS Settings app: an optional caption
 * above, rows on one rounded card with hairlines between them, and an
 * optional footnote below.
 */
export function ListSection({
  title,
  footer,
  iconInset = false,
  children,
}: {
  title?: string;
  footer?: string;
  /** Starts the separators at the label rather than the card edge, for rows with icon tiles. */
  iconInset?: boolean;
  children: ReactNode;
}) {
  const colors = useTheme();
  const rows = Children.toArray(children).filter(isValidElement);

  return (
    <View style={{ gap: Spacing.two }}>
      {title ? (
        <Text
          accessibilityRole="header"
          style={{
            color: colors.textSecondary,
            fontSize: 13,
            fontWeight: '600',
            letterSpacing: 0.3,
            paddingHorizontal: ROW_PADDING,
          }}>
          {title.toUpperCase()}
        </Text>
      ) : null}
      <View
        style={{
          backgroundColor: colors.backgroundElement,
          borderRadius: Radius.card,
          borderCurve: 'continuous',
          overflow: 'hidden',
        }}>
        {rows.map((row, index) => (
          <Fragment key={row.key ?? index}>
            {index > 0 ? (
              <View
                style={{
                  height: 0.5,
                  backgroundColor: colors.separator,
                  marginLeft: iconInset ? ROW_PADDING + TILE_SIZE + Spacing.three : ROW_PADDING,
                }}
              />
            ) : null}
            {row}
          </Fragment>
        ))}
      </View>
      {footer ? (
        <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 18, paddingHorizontal: ROW_PADDING }}>
          {footer}
        </Text>
      ) : null}
    </View>
  );
}

/** The colored rounded-square icon that leads a settings row. */
export function IconTile({ symbol, color }: { symbol: SymbolName; color: string }) {
  return (
    <View
      style={{
        width: TILE_SIZE,
        height: TILE_SIZE,
        borderRadius: Radius.tile,
        borderCurve: 'continuous',
        backgroundColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <SymbolView name={symbol} tintColor="#FFFFFF" size={17} weight="semibold" />
    </View>
  );
}

export function ListRow({
  title,
  subtitle,
  value,
  icon,
  iconColor,
  accessory,
  onPress,
  destructive = false,
  disabled = false,
  selected,
}: {
  title: string;
  subtitle?: string;
  /** Right-aligned secondary text, e.g. the current setting. */
  value?: string;
  icon?: SymbolName;
  iconColor?: string;
  /** Defaults to a chevron when the row is tappable. `checkmark` shows only while `selected`. */
  accessory?: 'chevron' | 'checkmark' | 'none' | ReactNode;
  onPress?: () => void;
  destructive?: boolean;
  disabled?: boolean;
  selected?: boolean;
}) {
  const colors = useTheme();
  const resolvedAccessory = accessory ?? (onPress ? 'chevron' : 'none');

  const trailing =
    resolvedAccessory === 'chevron' ? (
      <SymbolView
        name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
        tintColor={colors.neutral}
        size={13}
        weight="semibold"
      />
    ) : resolvedAccessory === 'checkmark' ? (
      <View style={{ width: 20, alignItems: 'center' }}>
        {selected ? (
          <SymbolView
            name={{ ios: 'checkmark', android: 'check', web: 'check' }}
            tintColor={colors.tint}
            size={17}
            weight="semibold"
          />
        ) : null}
      </View>
    ) : resolvedAccessory === 'none' ? null : (
      resolvedAccessory
    );

  const content = (pressed: boolean) => (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.three,
        minHeight: 48,
        paddingHorizontal: ROW_PADDING,
        paddingVertical: Spacing.two + 2,
        backgroundColor: pressed ? colors.backgroundSelected : 'transparent',
        opacity: disabled ? 0.4 : 1,
      }}>
      {icon ? <IconTile symbol={icon} color={iconColor ?? colors.tint} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: destructive ? colors.danger : colors.text, fontSize: 17 }}>{title}</Text>
        {subtitle ? (
          <Text style={{ color: colors.textSecondary, fontSize: 13 }} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text
          numberOfLines={1}
          style={{ color: colors.textSecondary, fontSize: 17, flexShrink: 1, fontVariant: ['tabular-nums'] }}>
          {value}
        </Text>
      ) : null}
      {trailing}
    </View>
  );

  if (!onPress) return content(false);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, selected }}
      accessibilityLabel={value ? `${title}, ${value}` : title}
      disabled={disabled}
      onPress={onPress}>
      {({ pressed }) => content(pressed)}
    </Pressable>
  );
}
