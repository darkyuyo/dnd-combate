import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { Combatant, EnemySecret } from '@/api/rooms';
import { initiativeOrder } from '@/domain/initiative';
import { colors } from '@/theme/colors';
import { fonts } from '@/theme/fonts';

import { CombatantCard } from './CombatantCard';

type Props = {
  combatants: Combatant[];
  secrets: Record<string, EnemySecret>;
  myUserId?: string | null;
  /** Combatiente al que le toca (rooms.current_combatant_id). */
  currentId?: string | null;
  /** Acciones del DM por fila: recibe el combatiente, su índice y el orden completo. */
  actions?: (c: Combatant, index: number, order: Combatant[]) => ReactNode;
  footer?: (c: Combatant) => ReactNode;
};

/**
 * Orden de iniciativa, el mismo para todos: el que guarda el servidor (init_order).
 * Los jugadores lo reciben sin los enemigos ocultos; la numeración es la de su lista.
 */
export function InitiativeList({ combatants, secrets, myUserId, currentId, actions, footer }: Props) {
  const order = initiativeOrder(combatants);
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Orden de iniciativa</Text>
      {order.length === 0 ? (
        <Text style={styles.empty}>Nadie tiró todavía.</Text>
      ) : (
        order.map((c, i) => (
          <CombatantCard
            key={c.id}
            combatant={c}
            secret={secrets[c.id]}
            position={i + 1}
            mine={!!myUserId && c.kind === 'player' && c.owner_id === myUserId}
            current={!!currentId && c.id === currentId}
            actions={actions?.(c, i, order)}
            footer={footer?.(c)}
          />
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  title: { color: colors.gold, fontSize: 16, fontFamily: fonts.display, letterSpacing: 1 },
  empty: { color: colors.muted, fontSize: 16 },
});
