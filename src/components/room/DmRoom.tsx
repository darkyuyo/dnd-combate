import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import {
  revealCombatant,
  rollInitiative,
  setInitiativeOrder,
  startCombat,
  type Combatant,
  type RoomState,
} from '@/api/rooms';
import { Button } from '@/components/Button';
import { missingInitiative, moveInOrder } from '@/domain/initiative';
import { useAction } from '@/hooks/useAction';
import { colors } from '@/theme/colors';

import { AddCombatantsForm } from './AddCombatantsForm';
import { CombatantCard } from './CombatantCard';
import { InitiativeList } from './InitiativeList';
import { SharePanel } from './SharePanel';

type Props = { state: RoomState; reload: () => void };

/**
 * Vista del DM, pensada para notebook (dos columnas) y usable en celular (una columna).
 * En espera: arma la mesa e inicia. En iniciativa: tira por quien falte y ajusta el orden.
 */
export function DmRoom({ state, reload }: Props) {
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const { room, combatants, secrets } = state;
  const { busy, error, run } = useAction(reload);
  const inLobby = room.status === 'lobby';

  const missing = missingInitiative(combatants);
  const missingNpcs = missing.filter((c) => c.kind !== 'player');

  const revealButton = (c: Combatant) =>
    c.is_hidden ? (
      <Button label="Revelar" size="small" variant="secondary" loading={busy === `reveal:${c.id}`}
        onPress={() => run(`reveal:${c.id}`, () => revealCombatant(c.id))} />
    ) : null;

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
      <View style={styles.section}>
        <View style={styles.rowBetween}>
          <Text style={styles.title}>Faltan tirar ({missing.length})</Text>
          {missingNpcs.length > 0 ? (
            <Button label={`Tirar por enemigos y aliados (${missingNpcs.length})`} size="small" loading={busy === 'roll-npcs'}
              onPress={() =>
                run('roll-npcs', async () => {
                  for (const c of missingNpcs) await rollInitiative(c.id);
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
                    onPress={() => run(`roll:${c.id}`, () => rollInitiative(c.id))} />
                  {revealButton(c)}
                </>
              }
            />
          ))
        )}
      </View>

      <View style={styles.section}>
        <InitiativeList
          combatants={combatants}
          secrets={secrets}
          actions={(c, i, order) => {
            const ids = order.map((o) => o.id);
            const move = (dir: -1 | 1) => {
              const next = moveInOrder(ids, i, dir);
              if (next) run(`move:${c.id}`, () => setInitiativeOrder(room.id, next));
            };
            return (
              <>
                <Button label="↑ Subir" size="small" variant="secondary" disabled={i === 0 || !!busy}
                  onPress={() => move(-1)} />
                <Button label="↓ Bajar" size="small" variant="secondary" disabled={i === order.length - 1 || !!busy}
                  onPress={() => move(1)} />
                {revealButton(c)}
              </>
            );
          }}
        />
        <Text style={styles.muted}>
          Empates: va primero el de mayor modificador. Usa Subir y Bajar para el ajuste manual; todos ven el cambio.
        </Text>
      </View>
    </>
  );

  return (
    <View style={styles.wrap}>
      <View>
        <Text style={styles.kicker}>Eres el DM de</Text>
        <Text style={styles.roomName}>{room.name}</Text>
        <Text style={styles.phase}>{inLobby ? 'Sala de espera' : 'Iniciativa'}</Text>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={[styles.cols, wide && styles.colsWide]}>
        <View style={[styles.col, wide && styles.mainCol]}>{main}</View>
        <View style={[styles.col, wide && styles.sideCol]}>
          <SharePanel code={room.code} initiallyOpen={inLobby} />
          <AddCombatantsForm roomId={room.id} onAdded={reload} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 16 },
  kicker: { color: colors.muted, fontSize: 15 },
  roomName: { color: colors.text, fontSize: 28, fontWeight: '700' },
  phase: { color: colors.accent, fontSize: 16, fontWeight: '700', marginTop: 4 },
  error: { color: colors.danger, fontSize: 16 },
  cols: { gap: 24 },
  colsWide: { flexDirection: 'row', alignItems: 'flex-start' },
  col: { gap: 16 },
  mainCol: { flex: 3 },
  sideCol: { flex: 2 },
  section: { gap: 10 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' },
  title: { color: colors.muted, fontSize: 15, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1 },
  muted: { color: colors.muted, fontSize: 14 },
});
