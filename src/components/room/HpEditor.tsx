import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { applyDamage, heal, setTempHp } from '@/api/rooms';
import { Button } from '@/components/Button';
import { parseIntStrict } from '@/domain/hp';
import { useAction } from '@/hooks/useAction';
import { colors } from '@/theme/colors';

type Props = {
  combatantId: string;
  /** Se llama tras cada cambio (recargar la sala), aunque Realtime también avisa. */
  onChanged: () => void;
  /** Más grande, para el panel "Tu vida" del jugador. */
  large?: boolean;
};

/**
 * Un número y tres botones: Daño (descuenta primero la temporal), Curar (hasta la máxima)
 * y Temporal (reemplaza el valor; 0 la quita). Los permisos los valida el servidor.
 */
export function HpEditor({ combatantId, onChanged, large }: Props) {
  const [text, setText] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const { busy, error, run } = useAction(onChanged);

  const submit = async (key: 'damage' | 'heal' | 'temp') => {
    const n = parseIntStrict(text);
    const min = key === 'temp' ? 0 : 1;
    if (n === null || n < min || n > 9999) {
      setLocalError(key === 'temp' ? 'Escribe un número entre 0 y 9999.' : 'Escribe un número entre 1 y 9999.');
      return;
    }
    setLocalError(null);
    const fn = key === 'damage' ? applyDamage : key === 'heal' ? heal : setTempHp;
    if (await run(`${key}`, () => fn(combatantId, n))) setText('');
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <TextInput
          value={text}
          onChangeText={(t) => setText(t.replace(/[^0-9]/g, '').slice(0, 4))}
          keyboardType="number-pad"
          inputMode="numeric"
          placeholder="0"
          placeholderTextColor={colors.muted}
          selectionColor={colors.accent}
          accessibilityLabel="Cantidad de vida"
          maxLength={4}
          style={[styles.input, large && styles.inputLarge]}
        />
        <Text style={styles.hint}>puntos de golpe</Text>
      </View>
      <View style={styles.buttons}>
        <View style={styles.cell}>
          <Button label="Daño" variant="danger" size={large ? 'normal' : 'small'} loading={busy === 'damage'}
            disabled={!!busy} onPress={() => submit('damage')} />
        </View>
        <View style={styles.cell}>
          <Button label="Curar" variant="secondary" size={large ? 'normal' : 'small'} loading={busy === 'heal'}
            disabled={!!busy} onPress={() => submit('heal')} />
        </View>
        <View style={styles.cell}>
          <Button label="Temp." accessibilityLabel="Vida temporal" variant="secondary" size={large ? 'normal' : 'small'} loading={busy === 'temp'}
            disabled={!!busy} onPress={() => submit('temp')} />
        </View>
      </View>
      {localError || error ? <Text style={styles.error}>{localError ?? error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: {
    width: 84,
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  inputLarge: { width: 96, minHeight: 56, fontSize: 24 },
  buttons: { flexDirection: 'row', gap: 8 },
  cell: { flex: 1 },
  hint: { color: colors.muted, fontSize: 14 },
  error: { color: colors.danger, fontSize: 14 },
});
