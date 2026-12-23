import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { colors } from '@/theme/colors';

type Props = {
  label: string;
  /** Qué pasa si se confirma, en una frase. */
  warning: string;
  confirmLabel: string;
  onConfirm: () => void;
  loading?: boolean;
};

/**
 * Botón para acciones que no se deshacen: el primer toque pide confirmar en el mismo lugar.
 * (Alert.alert no muestra nada en la web, por eso la confirmación va en pantalla.)
 */
export function ConfirmButton({ label, warning, confirmLabel, onConfirm, loading }: Props) {
  const [asking, setAsking] = useState(false);

  if (!asking) return <Button label={label} variant="danger" onPress={() => setAsking(true)} />;
  return (
    <View style={styles.box}>
      <Text style={styles.warning}>{warning}</Text>
      <View style={styles.row}>
        <View style={styles.grow}>
          <Button label="Cancelar" variant="secondary" disabled={loading} onPress={() => setAsking(false)} />
        </View>
        <View style={styles.grow}>
          <Button label={confirmLabel} variant="danger" loading={loading} onPress={onConfirm} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 12, padding: 16, borderRadius: 12, borderWidth: 1, borderColor: colors.danger, backgroundColor: colors.surface },
  warning: { color: colors.text, fontSize: 16 },
  row: { flexDirection: 'row', gap: 10 },
  grow: { flex: 1 },
});
