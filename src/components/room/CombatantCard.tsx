import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { Combatant, EnemySecret } from '@/api/rooms';
import { HpBar } from '@/components/HpBar';
import { statusColor, statusLabel } from '@/domain/status';
import { colors } from '@/theme/colors';
import { fonts } from '@/theme/fonts';

const KIND_LABEL = { player: 'Jugador', ally: 'Aliado', enemy: 'Enemigo' } as const;
const KIND_COLOR = { player: colors.accent, ally: colors.hp, enemy: colors.danger } as const;

type Props = {
  combatant: Combatant;
  /** Solo lo recibe el DM: con él se muestra la vida del enemigo en vez de su estado. */
  secret?: EnemySecret;
  /** Posición en el orden de iniciativa (1 = primero). */
  position?: number;
  mine?: boolean;
  /** Es su turno: borde y etiqueta resaltados. */
  current?: boolean;
  /** Acciones a la derecha (botones del DM). */
  actions?: ReactNode;
  /** Contenido extra debajo de las acciones (el editor de vida del DM). */
  footer?: ReactNode;
  /** Se puede arrastrar para cambiar el orden: muestra el agarre. */
  draggable?: boolean;
};

/**
 * Una fila de la mesa. Qué se ve depende de quién mira, y la base ya lo filtró:
 * vida de jugadores y aliados, para todos; vida y modificador de enemigos, solo el DM
 * (llega en `secret`); a los jugadores, del enemigo solo les llega el estado.
 */
export function CombatantCard({ combatant: c, secret, position, mine, current, actions, footer, draggable }: Props) {
  const isEnemy = c.kind === 'enemy';
  const hp = isEnemy ? secret?.hp : c.hp;
  const maxHp = isEnemy ? secret?.max_hp : c.max_hp;
  const tempHp = isEnemy ? secret?.temp_hp : c.temp_hp;
  const modifier = isEnemy ? secret?.modifier : c.modifier;
  const down = c.status === 'caido' || c.status === 'inconsciente';
  // Sin vida a la vista (un jugador mirando a un enemigo): solo el estado, junto a las etiquetas.
  const showBar = hp !== null && hp !== undefined && !!maxHp;

  return (
    <View style={[styles.card, mine && styles.mine, down && styles.down, current && styles.current]}>
      {current ? <Text style={styles.turnTag}>{mine ? "▶ TU TURNO" : "▶ SU TURNO"}</Text> : null}
      <View style={styles.top}>
        {position !== undefined ? <Text style={styles.position}>{position}</Text> : null}
        <View style={styles.titleCol}>
          <Text style={styles.name} numberOfLines={1}>
            {c.name}
            {mine ? <Text style={styles.you}>  (tú)</Text> : null}
          </Text>
          <View style={styles.badges}>
            <Text style={[styles.badge, { color: KIND_COLOR[c.kind], borderColor: KIND_COLOR[c.kind] }]}>
              {KIND_LABEL[c.kind]}
            </Text>
            {c.is_hidden ? <Text style={[styles.badge, styles.hidden]}>Oculto</Text> : null}
            {modifier !== null && modifier !== undefined ? (
              <Text style={styles.meta}>mod {modifier >= 0 ? `+${modifier}` : modifier}</Text>
            ) : null}
            {!showBar ? (
              <Text style={[styles.status, { color: statusColor(c.status) }]}>{statusLabel(c.status)}</Text>
            ) : null}
          </View>
        </View>
        {c.initiative !== null ? (
          <View style={styles.init}>
            <Text style={styles.initValue}>{c.initiative}</Text>
            <Text style={styles.initLabel}>inic.</Text>
          </View>
        ) : null}
        {draggable ? (
          <Text style={styles.grip} accessibilityLabel="Arrastrar para cambiar el orden">⠿</Text>
        ) : null}
      </View>

      {showBar ? <HpBar hp={hp} maxHp={maxHp} tempHp={tempHp ?? 0} /> : null}
      {down && showBar ? <Text style={styles.downText}>{statusLabel(c.status)}</Text> : null}

      {actions ? <View style={styles.actions}>{actions}</View> : null}
      {footer}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 10,
    padding: 14,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  mine: { borderColor: colors.accent },
  down: { opacity: 0.6 },
  current: { borderColor: colors.gold, borderWidth: 3, backgroundColor: colors.turnBg, opacity: 1 },
  turnTag: { color: colors.gold, fontSize: 13, fontFamily: fonts.display, letterSpacing: 1.5 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  position: { color: colors.muted, fontSize: 22, fontWeight: '800', minWidth: 28, textAlign: 'center' },
  titleCol: { flex: 1, gap: 4 },
  name: { color: colors.text, fontSize: 18, fontFamily: fonts.displayMedium },
  you: { color: colors.accent, fontSize: 15 },
  badges: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  badge: {
    fontSize: 12,
    fontWeight: '700',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
    overflow: 'hidden',
  },
  hidden: { color: colors.muted, borderColor: colors.muted },
  meta: { color: colors.muted, fontSize: 13 },
  init: { alignItems: 'center', minWidth: 48 },
  initValue: { color: colors.text, fontSize: 26, fontWeight: '800', fontVariant: ['tabular-nums'] },
  initLabel: { color: colors.muted, fontSize: 11 },
  status: { fontSize: 16, fontWeight: '600' },
  downText: { color: colors.muted, fontSize: 14 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  grip: { color: colors.muted, fontSize: 24, lineHeight: 28, marginLeft: -4 },
});
