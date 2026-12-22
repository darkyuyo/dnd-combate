import { StyleSheet, Text, View } from 'react-native';

import { formatHp, hpBarParts } from '@/domain/hp';
import { colors } from '@/theme/colors';

type Props = { hp: number; maxHp: number; tempHp: number };

/** Barra de vida con los temporales en celeste al final y el texto "24/30 +8". */
export function HpBar({ hp, maxHp, tempHp }: Props) {
  const parts = hpBarParts(hp, maxHp, tempHp);
  return (
    <View style={styles.row}>
      <View style={styles.track}>
        <View style={[styles.hp, { flex: parts.hp }]} />
        <View style={[styles.temp, { flex: parts.temp }]} />
        <View style={{ flex: Math.max(0, 1 - parts.hp - parts.temp) }} />
      </View>
      <Text style={styles.text}>
        {formatHp(hp, maxHp, 0)}
        {tempHp > 0 ? <Text style={styles.tempText}> +{tempHp}</Text> : null}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  track: {
    flex: 1,
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
    flexDirection: 'row',
    backgroundColor: colors.border,
  },
  hp: { backgroundColor: colors.hp },
  temp: { backgroundColor: colors.tempHp },
  text: { color: colors.text, fontSize: 15, fontVariant: ['tabular-nums'], minWidth: 72, textAlign: 'right' },
  tempText: { color: colors.tempHp },
});
