import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { applyDamage, heal, setTempHp } from '@/api/rooms';
import { parseIntStrict } from '@/domain/hp';
import { useAction } from '@/hooks/useAction';
import { colors } from '@/theme/colors';
import { fonts } from '@/theme/fonts';

type Props = {
  combatantId: string;
  /** Se llama tras cada cambio (recargar la sala), aunque Realtime también avisa. */
  onChanged: () => void;
  /** Más grande, para el panel "Tu vida" del jugador. */
  large?: boolean;
  /** Vida actual, si se conoce: con ella cada botón muestra cómo quedaría. */
  current?: { hp: number; maxHp: number; tempHp: number };
};

type Kind = 'damage' | 'heal' | 'temp';

const MAX = 9999;
const QUICK = [1, 5, 10];

const ACTIONS: { kind: Kind; label: string; icon: string; color: string; a11y: string }[] = [
  { kind: 'damage', label: 'Daño', icon: '⚔︎', color: colors.danger, a11y: 'Aplicar daño' },
  { kind: 'heal', label: 'Curar', icon: '✚', color: colors.hp, a11y: 'Curar' },
  { kind: 'temp', label: 'Temp.', icon: '✦', color: colors.tempHp, a11y: 'Poner vida temporal' },
];

/** Cómo quedaría la vida: el daño se come primero la temporal; curar no pasa de la máxima. */
function preview(kind: Kind, n: number, c: NonNullable<Props['current']>): string {
  if (kind === 'damage') {
    const rest = Math.max(0, n - c.tempHp);
    const temp = Math.max(0, c.tempHp - n);
    const hp = Math.max(0, c.hp - rest);
    return temp > 0 ? `${hp}/${c.maxHp} +${temp}` : `${hp}/${c.maxHp}`;
  }
  if (kind === 'heal') return `${Math.min(c.maxHp, c.hp + n)}/${c.maxHp}`;
  return n > 0 ? `+${n} temp.` : 'sin temp.';
}

/**
 * Cantidad (escrita o con − / + y atajos) y tres acciones: Daño (descuenta primero la temporal),
 * Curar (hasta la máxima) y Temporal (reemplaza el valor; 0 la quita). Los permisos los valida el servidor.
 */
export function HpEditor({ combatantId, onChanged, large, current }: Props) {
  const [text, setText] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const { busy, error, run } = useAction(onChanged);
  const amount = parseIntStrict(text) ?? 0;

  const setAmount = (n: number) => {
    setLocalError(null);
    setText(n <= 0 ? '' : String(Math.min(MAX, n)));
  };

  const submit = async (kind: Kind) => {
    const n = parseIntStrict(text) ?? (kind === 'temp' ? 0 : null);
    const min = kind === 'temp' ? 0 : 1;
    if (n === null || n < min || n > MAX) {
      setLocalError(kind === 'temp' ? 'Escribe un número entre 0 y 9999.' : 'Primero elige cuántos puntos.');
      return;
    }
    setLocalError(null);
    const fn = kind === 'damage' ? applyDamage : kind === 'heal' ? heal : setTempHp;
    if (await run(kind, () => fn(combatantId, n))) setText('');
  };

  return (
    <View style={[styles.wrap, large && styles.wrapLarge]}>
      <View style={styles.amountRow}>
        <Step label="−" a11y="Restar 1" onPress={() => setAmount(amount - 1)} disabled={amount <= 0} />
        <View style={styles.amountBox}>
          <TextInput
            value={text}
            onChangeText={(t) => {
              setLocalError(null);
              setText(t.replace(/[^0-9]/g, '').slice(0, 4));
            }}
            keyboardType="number-pad"
            inputMode="numeric"
            placeholder="0"
            placeholderTextColor={colors.border}
            selectionColor={colors.accent}
            accessibilityLabel="Puntos de golpe"
            maxLength={4}
            style={[styles.input, large && styles.inputLarge]}
          />
          <Text style={styles.unit}>puntos de golpe</Text>
        </View>
        <Step label="+" a11y="Sumar 1" onPress={() => setAmount(amount + 1)} />
      </View>

      <View style={styles.quickRow}>
        {QUICK.map((q) => (
          <Pressable key={q} accessibilityRole="button" accessibilityLabel={`Sumar ${q}`}
            onPress={() => setAmount(amount + q)}
            style={({ pressed }) => [styles.chip, pressed && styles.pressed]}>
            <Text style={styles.chipText}>+{q}</Text>
          </Pressable>
        ))}
        <Pressable accessibilityRole="button" accessibilityLabel="Borrar la cantidad" onPress={() => setAmount(0)}
          disabled={!text} style={({ pressed }) => [styles.chip, !text && styles.disabled, pressed && styles.pressed]}>
          <Text style={styles.chipText}>Borrar</Text>
        </Pressable>
      </View>

      <View style={styles.actions}>
        {ACTIONS.map((a) => {
          const inactive = !!busy;
          return (
            <Pressable
              key={a.kind}
              accessibilityRole="button"
              accessibilityLabel={a.a11y}
              accessibilityState={{ disabled: inactive, busy: busy === a.kind }}
              disabled={inactive}
              onPress={() => submit(a.kind)}
              style={({ pressed }) => [
                styles.action,
                large && styles.actionLarge,
                { borderColor: a.color, backgroundColor: `${a.color}1F` },
                inactive && busy !== a.kind && styles.disabled,
                pressed && styles.pressed,
              ]}>
              {busy === a.kind ? (
                <ActivityIndicator color={a.color} />
              ) : (
                <>
                  <Text style={[styles.actionIcon, { color: a.color }]}>{a.icon}</Text>
                  <Text style={[styles.actionLabel, large && styles.actionLabelLarge]} numberOfLines={1}>
                    {a.label}
                  </Text>
                  {current && (amount > 0 || a.kind === 'temp') ? (
                    <Text style={styles.actionPreview} numberOfLines={1}>→ {preview(a.kind, amount, current)}</Text>
                  ) : null}
                </>
              )}
            </Pressable>
          );
        })}
      </View>
      {localError || error ? <Text style={styles.error}>{localError ?? error}</Text> : null}
    </View>
  );
}

function Step({ label, a11y, onPress, disabled }: { label: string; a11y: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} onPress={onPress} disabled={disabled}
      style={({ pressed }) => [styles.step, disabled && styles.disabled, pressed && styles.pressed]}>
      <Text style={styles.stepText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
  },
  wrapLarge: { padding: 14, gap: 14 },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  amountBox: { flex: 1, alignItems: 'center' },
  input: {
    alignSelf: 'stretch',
    minHeight: 52,
    color: colors.gold,
    fontSize: 32,
    fontFamily: fonts.display,
    textAlign: 'center',
    padding: 0,
  },
  inputLarge: { minHeight: 60, fontSize: 40 },
  unit: { color: colors.muted, fontSize: 12, marginTop: -2 },
  step: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { color: colors.text, fontSize: 26, lineHeight: 30, fontWeight: '600' },
  quickRow: { flexDirection: 'row', gap: 8, justifyContent: 'center', flexWrap: 'wrap' },
  chip: {
    minHeight: 36,
    minWidth: 52,
    paddingHorizontal: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: { color: colors.accent, fontSize: 14, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 8 },
  action: {
    flex: 1,
    minHeight: 64,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    gap: 2,
  },
  actionLarge: { minHeight: 76 },
  actionIcon: { fontSize: 18, lineHeight: 22 },
  actionLabel: { color: colors.text, fontSize: 15, fontFamily: fonts.display, letterSpacing: 0.5 },
  actionLabelLarge: { fontSize: 17 },
  actionPreview: { color: colors.muted, fontSize: 12, fontVariant: ['tabular-nums'] },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.75 },
  error: { color: colors.danger, fontSize: 14, textAlign: 'center' },
});
