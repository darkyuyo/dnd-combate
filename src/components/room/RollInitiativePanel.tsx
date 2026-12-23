import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { rollInitiative, type Combatant } from '@/api/rooms';
import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { parseIntStrict } from '@/domain/hp';
import { errorMessage } from '@/lib/errors';
import { colors } from '@/theme/colors';
import { fonts } from '@/theme/fonts';

/** `animate`: la tiró la app (se muestra el dado rodando); con el dado físico no hace falta. */
type Props = { me: Combatant; onRolled: (d20: number, total: number, animate: boolean) => void };

/** El jugador tira su iniciativa: d20 + modificador en el servidor, o escribe su dado físico. */
export function RollInitiativePanel({ me, onRolled }: Props) {
  const mod = me.modifier ?? 0;
  const modText = mod >= 0 ? `+${mod}` : `${mod}`;
  const [manual, setManual] = useState('');
  const [busy, setBusy] = useState<'auto' | 'manual' | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function roll(kind: 'auto' | 'manual') {
    let value: number | undefined;
    if (kind === 'manual') {
      const n = parseIntStrict(manual);
      if (n === null || n < 1 || n > 20) {
        setError('Escribe lo que sacó tu d20: un número del 1 al 20.');
        return;
      }
      value = n;
    }
    setBusy(kind);
    setError(null);
    try {
      const total = await rollInitiative(me.id, value);
      onRolled(total - mod, total, kind === 'auto');
    } catch (e) {
      setError(errorMessage(e));
      setBusy(null);
    }
  }

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>¡Tira tu iniciativa!</Text>
      <Text style={styles.muted}>d20 {modText} (tu modificador)</Text>
      <Button label={`Tirar d20 ${modText}`} onPress={() => roll('auto')} loading={busy === 'auto'} disabled={!!busy} />
      <View style={styles.divider}>
        <View style={styles.line} />
        <Text style={styles.muted}>o con tu dado físico</Text>
        <View style={styles.line} />
      </View>
      <View style={styles.manualRow}>
        <Field label="Lo que sacó tu d20" placeholder="1-20" value={manual} onChangeText={setManual}
          keyboardType="number-pad" maxLength={2} onSubmitEditing={() => roll('manual')} />
        <View style={styles.manualButton}>
          <Button label="Usar" variant="secondary" onPress={() => roll('manual')} loading={busy === 'manual'}
            disabled={!!busy} />
        </View>
      </View>
      <Text style={styles.muted}>Se suma tu modificador ({modText}).</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 12,
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.gold,
  },
  title: { color: colors.gold, fontSize: 24, fontFamily: fonts.display },
  muted: { color: colors.muted, fontSize: 15 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
  manualRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  manualButton: { width: 110 },
  error: { color: colors.danger, fontSize: 15 },
});
