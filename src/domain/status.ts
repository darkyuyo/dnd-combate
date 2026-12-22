import type { Database } from '@/types/database';

import { colors } from '@/theme/colors';

export type HpStatus = Database['public']['Enums']['hp_status'];

// Lo que ven los jugadores de un enemigo (nunca su vida): Ileso 100 %, Herido 51-99 %,
// Malherido 26-50 %, Casi muerto 1-25 %, Caído 0. Un jugador en 0 queda Inconsciente.
const LABELS: Record<HpStatus, string> = {
  ileso: 'Ileso',
  herido: 'Herido',
  malherido: 'Malherido',
  casi_muerto: 'Casi muerto',
  caido: 'Caído',
  inconsciente: 'Inconsciente',
};

const COLORS: Record<HpStatus, string> = {
  ileso: colors.hp,
  herido: '#C9C24A',
  malherido: colors.accent,
  casi_muerto: colors.danger,
  caido: colors.muted,
  inconsciente: colors.muted,
};

export function statusLabel(s: HpStatus): string {
  return LABELS[s];
}

export function statusColor(s: HpStatus): string {
  return COLORS[s];
}
