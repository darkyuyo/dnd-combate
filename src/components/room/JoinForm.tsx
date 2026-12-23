import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { joinRoom, type RoomPreview } from '@/api/rooms';
import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { parseIntStrict } from '@/domain/hp';
import { errorMessage } from '@/lib/errors';
import { colors } from '@/theme/colors';
import { fonts } from '@/theme/fonts';

type Props = { preview: RoomPreview; onJoined: () => void };

/** Mismas reglas que join_room; la base las vuelve a validar. Devuelve el mensaje del primer error. */
function validate(f: { name: string; hp: string; maxHp: string; tempHp: string; modifier: string }) {
  const name = f.name.trim();
  if (name.length < 1 || name.length > 40) return { error: 'Escribe un nombre (hasta 40 caracteres).' };
  const maxHp = parseIntStrict(f.maxHp);
  if (maxHp === null || maxHp < 1 || maxHp > 9999) return { error: 'La vida máxima debe estar entre 1 y 9999.' };
  const hp = parseIntStrict(f.hp);
  if (hp === null || hp < 0 || hp > maxHp) return { error: 'La vida actual debe estar entre 0 y la vida máxima.' };
  const tempHp = f.tempHp.trim() === '' ? 0 : parseIntStrict(f.tempHp);
  if (tempHp === null || tempHp < 0 || tempHp > 9999) return { error: 'Los temporales deben ser 0 o más.' };
  const modifier = f.modifier.trim() === '' ? 0 : parseIntStrict(f.modifier);
  if (modifier === null || modifier < -20 || modifier > 20)
    return { error: 'El modificador de iniciativa debe estar entre -20 y 20.' };
  return { value: { name, hp, maxHp, tempHp, modifier } };
}

export function JoinForm({ preview, onJoined }: Props) {
  const [form, setForm] = useState({ name: '', hp: '', maxHp: '', tempHp: '', modifier: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit() {
    const r = validate(form);
    if (!r.value) {
      setError(r.error);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await joinRoom(preview.code, r.value);
      onJoined();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.kicker}>Entrar a la sala</Text>
        <Text style={styles.title}>{preview.name}</Text>
        <Text style={styles.code}>{preview.code}</Text>
      </View>

      <Field label="Nombre del personaje" value={form.name} onChangeText={set('name')} maxLength={40}
        autoCapitalize="words" autoFocus returnKeyType="next" />
      <View style={styles.row}>
        <Field label="Vida actual" value={form.hp} onChangeText={set('hp')} keyboardType="number-pad" maxLength={4} />
        <Field label="Vida máxima" value={form.maxHp} onChangeText={set('maxHp')} keyboardType="number-pad" maxLength={4} />
      </View>
      <View style={styles.row}>
        <Field label="Temporales" hint="Opcional" placeholder="0" value={form.tempHp} onChangeText={set('tempHp')}
          keyboardType="number-pad" maxLength={4} />
        <Field label="Mod. iniciativa" hint="Puede ser negativo" placeholder="0" value={form.modifier}
          onChangeText={set('modifier')} keyboardType="numbers-and-punctuation" maxLength={3} />
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button label="Entrar" onPress={submit} loading={busy} />
      {preview.players.length > 0 ? (
        <Text style={styles.muted}>Ya están: {preview.players.map((p) => p.name).join(', ')}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 16 },
  header: { gap: 4, marginBottom: 8 },
  kicker: { color: colors.muted, fontSize: 15 },
  title: { color: colors.text, fontSize: 30, fontFamily: fonts.display },
  code: { color: colors.gold, fontSize: 18, fontFamily: fonts.display, letterSpacing: 4 },
  row: { flexDirection: 'row', gap: 12 },
  error: { color: colors.danger, fontSize: 16 },
  muted: { color: colors.muted, fontSize: 14 },
});
