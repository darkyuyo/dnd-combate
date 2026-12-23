import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { leaveRoom, type RoomState } from '@/api/rooms';
import { ConfirmButton } from '@/components/ConfirmButton';
import { DiceRollOverlay, type DiceResult } from '@/components/DiceRoll';
import { HpBar } from '@/components/HpBar';
import { missingInitiative } from '@/domain/initiative';
import { useAction } from '@/hooks/useAction';
import { colors } from '@/theme/colors';
import { fonts } from '@/theme/fonts';

import { CombatantCard } from './CombatantCard';
import { HpEditor } from './HpEditor';
import { InitiativeList } from './InitiativeList';
import { RollInitiativePanel } from './RollInitiativePanel';

type Props = { state: RoomState; userId: string | null; reload: () => void };

/**
 * Vista del jugador, pensada para celular: tirar su iniciativa, ver el orden (el mismo que ve el DM),
 * saber de quién es el turno y llevar su propia vida.
 */
export function PlayerRoom({ state, userId, reload }: Props) {
  const { room, combatants, secrets } = state;
  const me = combatants.find((c) => c.kind === 'player' && c.owner_id === userId) ?? null;
  const { busy, error, run } = useAction();
  const [lastRoll, setLastRoll] = useState<{ d20: number; total: number } | null>(null);
  const [dice, setDice] = useState<DiceResult[] | null>(null);
  const inLobby = room.status === 'lobby';
  const missing = missingInitiative(combatants);
  const inCombat = room.status === 'combat';
  const myTurn = inCombat && !!me && room.current_combatant_id === me.id;
  // Si le toca a un enemigo oculto, el jugador no lo recibe: se muestra como turno del DM.
  const current = combatants.find((c) => c.id === room.current_combatant_id) ?? null;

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
          {inCombat ? (
            myTurn ? (
              <View style={[styles.turn, styles.myTurn]}>
                <Text style={styles.myTurnText}>¡Es tu turno!</Text>
                <Text style={styles.turnRound}>Ronda {room.round}</Text>
              </View>
            ) : (
              <View style={styles.turn}>
                <Text style={styles.turnRound}>Ronda {room.round}</Text>
                <Text style={styles.turnText} numberOfLines={1}>{current ? `Turno de ${current.name}` : 'Turno del DM'}</Text>
              </View>
            )
          ) : null}

          {me && me.initiative === null ? (
            <RollInitiativePanel me={me} onRolled={(d20, total, animate) => {
                setLastRoll({ d20, total });
                if (animate) setDice([{ label: 'Tu iniciativa', d20, modifier: me.modifier ?? 0 }]);
              }} />
          ) : me && !inCombat ? (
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

          {me && me.hp !== null && me.max_hp !== null ? (
            <View style={styles.hpBox}>
              <Text style={styles.boxLabel}>Tu vida</Text>
              <HpBar hp={me.hp} maxHp={me.max_hp} tempHp={me.temp_hp ?? 0} />
              <HpEditor combatantId={me.id} onChanged={reload} large
                current={{ hp: me.hp, maxHp: me.max_hp, tempHp: me.temp_hp ?? 0 }} />
            </View>
          ) : null}

          <InitiativeList combatants={combatants} secrets={secrets} myUserId={userId}
            currentId={room.current_combatant_id} />

          {missing.length > 0 ? (
            <Text style={styles.muted}>Faltan tirar: {missing.map((c) => c.name).join(', ')}</Text>
          ) : !inCombat ? (
            <Text style={styles.muted}>Ya tiraron todos. Esperando a que el DM empiece.</Text>
          ) : null}
        </>
      )}
      {me ? (
        <View style={styles.leave}>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <ConfirmButton
            label="Salir de la sala"
            warning={`${me.name} se quita de la mesa. Para volver tendrás que unirte de nuevo.`}
            confirmLabel="Sí, salir"
            loading={busy === 'leave'}
            onConfirm={async () => {
              if (await run('leave', () => leaveRoom(room.id))) router.dismissTo('/');
            }}
          />
        </View>
      ) : null}
      <DiceRollOverlay rolls={dice} onClose={() => setDice(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 20 },
  header: { gap: 4 },
  title: { color: colors.text, fontSize: 30, fontFamily: fonts.display },
  code: { color: colors.gold, fontSize: 18, fontFamily: fonts.display, letterSpacing: 4 },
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
  boxLabel: { color: colors.gold, fontSize: 15, fontFamily: fonts.displayMedium },
  myInit: { color: colors.gold, fontSize: 56, fontWeight: '800' },
  section: { gap: 10 },
  sectionTitle: { color: colors.gold, fontSize: 16, fontFamily: fonts.display, letterSpacing: 1 },
  muted: { color: colors.muted, fontSize: 15 },
  leave: { gap: 8, marginTop: 16 },
  error: { color: colors.danger, fontSize: 15 },
  turn: {
    padding: 16,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    gap: 4,
  },
  myTurn: { borderWidth: 3, borderColor: colors.gold, backgroundColor: colors.turnBg, paddingVertical: 24 },
  myTurnText: { color: colors.gold, fontSize: 34, fontFamily: fonts.display, textAlign: 'center' },
  turnRound: { color: colors.muted, fontSize: 14, fontFamily: fonts.display, letterSpacing: 2 },
  turnText: { color: colors.text, fontSize: 22, fontFamily: fonts.display },
  hpBox: {
    gap: 12,
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
