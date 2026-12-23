import type { Combatant } from '@/api/rooms';

/**
 * Orden de iniciativa tal como lo guarda el servidor (init_order: 1 es el primero).
 * El servidor ya resolvió empates por modificador y el ajuste manual del DM;
 * aquí solo se ordena. Un jugador recibe la misma lista sin los enemigos ocultos.
 */
export function initiativeOrder(combatants: Combatant[]): Combatant[] {
  return combatants
    .filter((c) => c.init_order !== null)
    .sort((a, b) => (a.init_order ?? 0) - (b.init_order ?? 0));
}

/** Quienes todavía no tienen iniciativa. */
export function missingInitiative(combatants: Combatant[]): Combatant[] {
  return combatants.filter((c) => c.initiative === null);
}
