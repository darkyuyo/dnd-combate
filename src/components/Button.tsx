import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { colors } from '@/theme/colors';

type Props = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  /** small: para acciones dentro de una fila (mínimo 44 px, sigue siendo cómodo al tacto). */
  size?: 'normal' | 'small';
  disabled?: boolean;
  loading?: boolean;
};

/** Botón grande (mínimo 56 px de alto) para usar con una mano en el celular. */
export function Button({ label, onPress, variant = 'primary', size = 'normal', disabled, loading }: Props) {
  const primary = variant === 'primary';
  const small = size === 'small';
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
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
        <ActivityIndicator color={primary ? colors.bg : colors.text} />
      ) : (
        <Text style={[styles.label, small && styles.labelSmall, primary ? styles.labelPrimary : styles.labelSecondary]}>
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
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  small: { minHeight: 44, borderRadius: 10, paddingHorizontal: 14 },
  primary: { backgroundColor: colors.accent },
  danger: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.danger },
  secondary: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.8 },
  label: { fontSize: 18, fontWeight: '700' },
  labelSmall: { fontSize: 15 },
  labelPrimary: { color: colors.bg },
  labelSecondary: { color: colors.text },
});
