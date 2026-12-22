import { StyleSheet, Text, View } from 'react-native';

import type { Combatant } from '@/api/rooms';
import { colors } from '@/theme/colors';

import { HpBar } from './HpBar';

type Props = { combatants: Combatant[]; highlightOwnerId?: string | null };

/** Jugadores de la sala, en orden de llegada. Todos ven la vida de los jugadores. */
export function PlayerList({ combatants, highlightOwnerId }: Props) {
  const players = combatants.filter((c) => c.kind === 'player');
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Jugadores ({players.length})</Text>
      {players.length === 0 ? (
        <Text style={styles.empty}>Todavía no hay jugadores. Comparte el código o el QR.</Text>
      ) : (
        players.map((p) => {
          const mine = !!highlightOwnerId && p.owner_id === highlightOwnerId;
          return (
            <View key={p.id} style={[styles.card, mine && styles.mine]}>
              <Text style={styles.name} numberOfLines={1}>
                {p.name}
                {mine ? <Text style={styles.you}>  (tú)</Text> : null}
              </Text>
              <HpBar hp={p.hp ?? 0} maxHp={p.max_hp ?? 1} tempHp={p.temp_hp ?? 0} />
            </View>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  title: { color: colors.muted, fontSize: 15, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1 },
  empty: { color: colors.muted, fontSize: 16 },
  card: {
    gap: 8,
    padding: 14,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  mine: { borderColor: colors.accent },
  name: { color: colors.text, fontSize: 18, fontWeight: '600' },
  you: { color: colors.accent, fontSize: 15, fontWeight: '400' },
});
