import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { colors } from '@/theme/colors';
import { fonts } from '@/theme/fonts';

type Props = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  /** small: para acciones dentro de una fila (mínimo 44 px, sigue siendo cómodo al tacto). */
  size?: 'normal' | 'small';
  disabled?: boolean;
  loading?: boolean;
  /** Para lectores de pantalla, si la etiqueta visible es una abreviatura. */
  accessibilityLabel?: string;
};

/** Botón grande (mínimo 56 px de alto) para usar con una mano en el celular. */
export function Button({ label, onPress, variant = 'primary', size = 'normal', disabled, loading, accessibilityLabel }: Props) {
  const primary = variant === 'primary';
  const small = size === 'small';
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        small && styles.small,
        primary ? styles.primary : variant === 'danger' ? styles.danger : styles.secondary,
        inactive && styles.disabled,
        pressed && !inactive && styles.pressed,
      ]}>
      {loading ? (
        <ActivityIndicator color={primary ? colors.onPrimary : colors.text} />
      ) : (
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
          style={[styles.label, small && styles.labelSmall, primary ? styles.labelPrimary : styles.labelSecondary]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 56,
    borderRadius: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  small: { minHeight: 44, borderRadius: 10, paddingHorizontal: 14 },
  primary: { backgroundColor: colors.primary, borderWidth: 1, borderColor: colors.primaryBorder },
  danger: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.danger },
  secondary: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.8 },
  label: { fontSize: 18, fontFamily: fonts.display, letterSpacing: 0.5 },
  labelSmall: { fontSize: 15 },
  labelPrimary: { color: colors.onPrimary },
  labelSecondary: { color: colors.text },
});
