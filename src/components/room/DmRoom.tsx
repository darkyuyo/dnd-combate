import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import {
  closeRoom,
  nextTurn,
  revealCombatant,
  rollInitiative,
  setInitiativeOrder,
  startCombat,
  type Combatant,
  type EnemySecret,
  type RoomState,
} from '@/api/rooms';
import { Button } from '@/components/Button';
import { ConfirmButton } from '@/components/ConfirmButton';
import { DiceRollOverlay, type DiceResult } from '@/components/DiceRoll';
import { initiativeOrder, missingInitiative } from '@/domain/initiative';
import { useAction } from '@/hooks/useAction';
import { colors } from '@/theme/colors';
import { fonts } from '@/theme/fonts';

import { AddCombatantsForm } from './AddCombatantsForm';
import { CombatantCard } from './CombatantCard';
import { HpEditor } from './HpEditor';
import { InitiativeList } from './InitiativeList';
import { SharePanel } from './SharePanel';

type Props = { state: RoomState; reload: () => void };

const dragHint = Platform.OS === 'web' ? 'arrastra las tarjetas' : 'mantén apretada una tarjeta y arrástrala';

/**
 * Vista del DM, pensada para notebook (dos columnas) y usable en celular (una columna).
 * En espera: arma la mesa e inicia. En iniciativa: tira por quien falte y ajusta el orden.
 * En combate: pasa los turnos y cambia la vida de enemigos y aliados (la de los jugadores es de ellos).
 */
export function DmRoom({ state, reload }: Props) {
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const { room, combatants, secrets } = state;
  const { busy, error, run } = useAction(reload);
  const [dice, setDice] = useState<DiceResult[] | null>(null);
  const inLobby = room.status === 'lobby';
  const inCombat = room.status === 'combat';
  // Combatiente con el editor de vida abierto (uno a la vez, para no llenar la pantalla).
  const [editing, setEditing] = useState<string | null>(null);
  const order = initiativeOrder(combatants);
  const current = combatants.find((c) => c.id === room.current_combatant_id) ?? null;

  const missing = missingInitiative(combatants);
  const missingNpcs = missing.filter((c) => c.kind !== 'player');

  const revealButton = (c: Combatant) =>
    c.is_hidden ? (
      <Button label="Revelar" size="small" variant="secondary" loading={busy === `reveal:${c.id}`}
        onPress={() => run(`reveal:${c.id}`, () => revealCombatant(c.id))} />
    ) : null;

  const hpToggle = (c: Combatant) =>
    c.kind !== 'player' ? (
      <Button label={editing === c.id ? 'Cerrar vida' : 'Vida'} size="small" variant="secondary"
        onPress={() => setEditing(editing === c.id ? null : c.id)} />
    ) : null;
  const hpFooter = (c: Combatant) =>
    editing === c.id && c.kind !== 'player' ? (
      <HpEditor combatantId={c.id} onChanged={reload} current={hpOf(c, secrets[c.id])} />
    ) : null;

  const turnBar = inCombat ? (
    <View style={styles.turnBar}>
      <Text style={styles.turnRound}>Ronda {room.round}</Text>
      <Text style={styles.turnName} numberOfLines={1}>Turno de {current?.name ?? '—'}</Text>
      <Button label="Siguiente turno →" loading={busy === 'next'}
        onPress={() => run('next', () => nextTurn(room.id, room.current_combatant_id, room.round))} />
    </View>
  ) : (
    <View style={styles.section}>
      <Button label="Empezar el combate (ronda 1)" loading={busy === 'next'} disabled={order.length === 0}
        onPress={() => run('next', () => nextTurn(room.id, room.current_combatant_id, room.round))} />
      <Text style={styles.muted}>
        {missing.some((c) => c.kind === 'player')
          ? 'Puedes empezar aunque falten jugadores: entran al orden cuando tiren.'
          : 'Cuando estén todos, empieza: el primero del orden tiene el turno.'}
      </Text>
    </View>
  );

  const main = inLobby ? (
    <View style={styles.section}>
      <Text style={styles.title}>En la mesa ({combatants.length})</Text>
      {combatants.length === 0 ? (
        <Text style={styles.muted}>Comparte el código y agrega enemigos o aliados.</Text>
      ) : (
        combatants.map((c) => <CombatantCard key={c.id} combatant={c} secret={secrets[c.id]} actions={revealButton(c)} />)
      )}
      <Button label="Iniciar combate: tirar iniciativa" loading={busy === 'start'} disabled={combatants.length === 0}
        onPress={() => run('start', () => startCombat(room.id))} />
    </View>
  ) : (
    <>
      {inCombat ? turnBar : null}
      {inCombat && missing.length === 0 ? null : (
      <View style={styles.section}>
        <View style={styles.rowBetween}>
          <Text style={styles.title}>Faltan tirar ({missing.length})</Text>
          {missingNpcs.length > 0 ? (
            <Button label={`Tirar por enemigos y aliados (${missingNpcs.length})`} size="small" loading={busy === 'roll-npcs'}
              onPress={() =>
                run('roll-npcs', async () => {
                  const results: DiceResult[] = [];
                  try {
                    for (const c of missingNpcs) results.push(diceFor(c, await rollInitiative(c.id)));
                  } finally {
                    if (results.length > 0) setDice(results);
                  }
                })
              } />
          ) : null}
        </View>
        {missing.length === 0 ? (
          <Text style={styles.muted}>Ya tiraron todos.</Text>
        ) : (
          missing.map((c) => (
            <CombatantCard
              key={c.id}
              combatant={c}
              secret={secrets[c.id]}
              actions={
                <>
                  <Button label={c.kind === 'player' ? 'Tirar por él (ausente)' : 'Tirar d20'} size="small"
                    variant={c.kind === 'player' ? 'secondary' : 'primary'} loading={busy === `roll:${c.id}`}
                    onPress={() => run(`roll:${c.id}`, async () => setDice([diceFor(c, await rollInitiative(c.id))]))} />
                  {revealButton(c)}
                  {hpToggle(c)}
                </>
              }
              footer={hpFooter(c)}
            />
          ))
        )}
      </View>
      )}
      {inCombat ? null : turnBar}

      <View style={styles.section}>
        <InitiativeList
          combatants={combatants}
          secrets={secrets}
          currentId={room.current_combatant_id}
          footer={hpFooter}
          onReorder={(ids) => run('move', () => setInitiativeOrder(room.id, ids))}
          canDrag={(c) => editing !== c.id}
          actions={(c) => (
            <>
              {revealButton(c)}
              {hpToggle(c)}
            </>
          )}
        />
        <Text style={styles.muted}>
          Empates: va primero el de mayor modificador. Para cambiar el orden, {dragHint}; todos ven el cambio.
        </Text>
      </View>
    </>
  );

  return (
    <View style={styles.wrap}>
      <View>
        <Text style={styles.kicker}>Eres el DM de</Text>
        <Text style={styles.roomName}>{room.name}</Text>
        <Text style={styles.phase}>{inLobby ? 'Sala de espera' : inCombat ? 'Combate' : 'Iniciativa'}</Text>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={[styles.cols, wide && styles.colsWide]}>
        <View style={[styles.col, wide && styles.mainCol]}>{main}</View>
        <View style={[styles.col, wide && styles.sideCol]}>
          <SharePanel code={room.code} initiallyOpen={inLobby} />
          <AddCombatantsForm roomId={room.id} onAdded={reload} />
          <ConfirmButton
            label="Cerrar sala"
            warning="Se termina la partida para todos: nadie podrá seguir ni unirse con este código."
            confirmLabel="Sí, cerrar"
            loading={busy === 'close'}
            onConfirm={async () => {
              if (await run('close', () => closeRoom(room.id))) router.dismissTo('/');
            }}
          />
        </View>
      </View>
      <DiceRollOverlay rolls={dice} onClose={() => setDice(null)} />
    </View>
  );
}

/** Vida a la vista del DM: la de los enemigos llega aparte, en sus secretos. */
function hpOf(c: Combatant, secret?: EnemySecret) {
  const src = c.kind === 'enemy' ? secret : c;
  if (!src || src.hp === null || src.max_hp === null) return undefined;
  return { hp: src.hp, maxHp: src.max_hp, tempHp: src.temp_hp ?? 0 };
}

function diceFor(c: Combatant, total: number): DiceResult {
  const modifier = c.modifier ?? 0;
  return { label: c.name, d20: total - modifier, modifier };
}

const styles = StyleSheet.create({
  wrap: { gap: 16 },
  kicker: { color: colors.muted, fontSize: 15 },
  roomName: { color: colors.text, fontSize: 30, fontFamily: fonts.display },
  phase: { color: colors.accent, fontSize: 16, fontFamily: fonts.displayMedium, marginTop: 4 },
  error: { color: colors.danger, fontSize: 16 },
  cols: { gap: 24 },
  colsWide: { flexDirection: 'row', alignItems: 'flex-start' },
  col: { gap: 16 },
  mainCol: { flex: 3 },
  sideCol: { flex: 2 },
  section: { gap: 10 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' },
  title: { color: colors.gold, fontSize: 16, fontFamily: fonts.display, letterSpacing: 1 },
  muted: { color: colors.muted, fontSize: 14 },
  turnBar: {
    gap: 8,
    padding: 16,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colors.gold,
    backgroundColor: colors.turnBg,
  },
  turnRound: { color: colors.gold, fontSize: 15, fontFamily: fonts.display, letterSpacing: 2 },
  turnName: { color: colors.text, fontSize: 26, fontFamily: fonts.display },
});
