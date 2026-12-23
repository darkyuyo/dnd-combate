import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { addCombatants, type NewCombatants } from '@/api/rooms';
import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { parseIntStrict } from '@/domain/hp';
import { errorMessage } from '@/lib/errors';
import { colors } from '@/theme/colors';
import { fonts } from '@/theme/fonts';

type Props = { roomId: string; onAdded: () => void };

const EMPTY = { name: '', count: '1', maxHp: '', modifier: '' };

/** Mismas reglas que add_combatants; la base las vuelve a validar. */
function validate(kind: NewCombatants['kind'], hidden: boolean, f: typeof EMPTY) {
  const name = f.name.trim();
  if (name.length < 1 || name.length > 36) return { error: 'Escribe un nombre (hasta 36 caracteres).' };
  const count = parseIntStrict(f.count);
  if (count === null || count < 1 || count > 30) return { error: 'La cantidad debe estar entre 1 y 30.' };
  const maxHp = parseIntStrict(f.maxHp);
  if (maxHp === null || maxHp < 1 || maxHp > 9999) return { error: 'La vida debe estar entre 1 y 9999.' };
  const modifier = f.modifier.trim() === '' ? 0 : parseIntStrict(f.modifier);
  if (modifier === null || modifier < -20 || modifier > 20)
    return { error: 'El modificador debe estar entre -20 y 20.' };
  return { value: { kind, name, count, maxHp, modifier, hidden: kind === 'enemy' && hidden } };
}

/** DM: agrega enemigos o PNJ aliados. "Goblin" con cantidad 4 crea Goblin 1 a 4. */
export function AddCombatantsForm({ roomId, onAdded }: Props) {
  const [kind, setKind] = useState<NewCombatants['kind']>('enemy');
  const [hidden, setHidden] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof EMPTY) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit() {
    const r = validate(kind, hidden, form);
    if (!r.value) {
      setError(r.error);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await addCombatants(roomId, r.value);
      setForm(EMPTY);
      setHidden(false); // que el próximo no quede oculto sin querer
      onAdded();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Agregar a la mesa</Text>
      <View style={styles.segment}>
        {(['enemy', 'ally'] as const).map((k) => (
          <Pressable
            key={k}
            accessibilityRole="radio"
            accessibilityState={{ selected: kind === k }}
            onPress={() => setKind(k)}
            style={[styles.segItem, kind === k && styles.segActive]}>
            <Text style={[styles.segText, kind === k && styles.segTextActive]}>
              {k === 'enemy' ? 'Enemigo' : 'PNJ aliado'}
            </Text>
          </Pressable>
        ))}
      </View>

      <Field label="Nombre" placeholder={kind === 'enemy' ? 'Goblin' : 'Guardia'} value={form.name}
        onChangeText={set('name')} maxLength={36} autoCapitalize="words" />
      <View style={styles.row}>
        <Field label="Cantidad" value={form.count} onChangeText={set('count')} keyboardType="number-pad" maxLength={2} />
        <Field label="Vida" value={form.maxHp} onChangeText={set('maxHp')} keyboardType="number-pad" maxLength={4} />
        <Field label="Mod. inic." placeholder="0" value={form.modifier} onChangeText={set('modifier')}
          keyboardType="numbers-and-punctuation" maxLength={3} />
      </View>

      {kind === 'enemy' ? (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: hidden }}
          onPress={() => setHidden((h) => !h)}
          style={styles.check}>
          <View style={[styles.box, hidden && styles.boxOn]}>{hidden ? <Text style={styles.tick}>✓</Text> : null}</View>
          <Text style={styles.checkText}>Oculto: los jugadores no lo ven hasta que lo reveles</Text>
        </Pressable>
      ) : null}

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button label="Agregar" onPress={submit} loading={busy} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 12,
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: { color: colors.gold, fontSize: 16, fontFamily: fonts.display, letterSpacing: 1 },
  segment: { flexDirection: 'row', borderRadius: 12, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  segItem: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceRaised },
  segActive: { backgroundColor: colors.primary },
  segText: { color: colors.text, fontSize: 16, fontFamily: fonts.displayMedium },
  segTextActive: { color: colors.onPrimary },
  row: { flexDirection: 'row', gap: 10 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  box: {
    width: 28,
    height: 28,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: colors.primary, borderColor: colors.primaryBorder },
  tick: { color: colors.onPrimary, fontSize: 18, fontWeight: '800' },
  checkText: { color: colors.text, fontSize: 15, flex: 1 },
  error: { color: colors.danger, fontSize: 15 },
});
