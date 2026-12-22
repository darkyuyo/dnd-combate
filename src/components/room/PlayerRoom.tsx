import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { RoomState } from '@/api/rooms';
import { missingInitiative } from '@/domain/initiative';
import { colors } from '@/theme/colors';

import { CombatantCard } from './CombatantCard';
import { InitiativeList } from './InitiativeList';
import { RollInitiativePanel } from './RollInitiativePanel';

type Props = { state: RoomState; userId: string | null };

/** Vista del jugador, pensada para celular: tirar su iniciativa y ver el orden, el mismo que ve el DM. */
export function PlayerRoom({ state, userId }: Props) {
  const { room, combatants, secrets } = state;
  const me = combatants.find((c) => c.kind === 'player' && c.owner_id === userId) ?? null;
  const [lastRoll, setLastRoll] = useState<{ d20: number; total: number } | null>(null);
  const inLobby = room.status === 'lobby';
  const missing = missingInitiative(combatants);

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.title}>{room.name}</Text>
        <Text style={styles.code}>{room.code}</Text>
      </View>

      {inLobby ? (
        <>
          <View style={styles.box}>
            <Text style={styles.boxText}>Esperando a que el DM inicie el combate…</Text>
          </View>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>En la mesa ({combatants.length})</Text>
            {combatants.map((c) => (
              <CombatantCard key={c.id} combatant={c} secret={secrets[c.id]} mine={c.id === me?.id} />
            ))}
          </View>
        </>
      ) : (
        <>
          {me && me.initiative === null ? (
            <RollInitiativePanel me={me} onRolled={(d20, total) => setLastRoll({ d20, total })} />
          ) : me ? (
            <View style={styles.box}>
              <Text style={styles.boxLabel}>Tu iniciativa</Text>
              <Text style={styles.myInit}>{me.initiative}</Text>
              {lastRoll && lastRoll.total === me.initiative ? (
                <Text style={styles.boxText}>
                  d20: {lastRoll.d20} {(me.modifier ?? 0) >= 0 ? '+' : '−'} {Math.abs(me.modifier ?? 0)}
                </Text>
              ) : null}
            </View>
          ) : null}

          <InitiativeList combatants={combatants} secrets={secrets} myUserId={userId} />

          {missing.length > 0 ? (
            <Text style={styles.muted}>Faltan tirar: {missing.map((c) => c.name).join(', ')}</Text>
          ) : (
            <Text style={styles.muted}>Ya tiraron todos.</Text>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 20 },
  header: { gap: 4 },
  title: { color: colors.text, fontSize: 28, fontWeight: '700' },
  code: { color: colors.accent, fontSize: 18, fontWeight: '700', letterSpacing: 4 },
  box: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    gap: 4,
  },
  boxText: { color: colors.text, fontSize: 17, textAlign: 'center' },
  boxLabel: { color: colors.muted, fontSize: 15 },
  myInit: { color: colors.accent, fontSize: 56, fontWeight: '800' },
  section: { gap: 10 },
  sectionTitle: { color: colors.muted, fontSize: 15, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1 },
  muted: { color: colors.muted, fontSize: 15 },
});
