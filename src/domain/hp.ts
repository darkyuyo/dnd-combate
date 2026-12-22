/** "24/30 +8": vida actual / máxima y, si hay, los temporales al final. */
export function formatHp(hp: number, maxHp: number, tempHp: number): string {
  return tempHp > 0 ? `${hp}/${maxHp} +${tempHp}` : `${hp}/${maxHp}`;
}

/** Proporciones para la barra: la vida y los temporales (en celeste, al final) sobre max_hp + temp_hp. */
export function hpBarParts(hp: number, maxHp: number, tempHp: number): { hp: number; temp: number } {
  const total = Math.max(1, maxHp + tempHp);
  return { hp: Math.max(0, hp) / total, temp: Math.max(0, tempHp) / total };
}

/** Valida y convierte un entero escrito por el usuario. Devuelve null si no es un entero. */
export function parseIntStrict(text: string): number | null {
  const t = text.trim();
  if (!/^-?\d+$/.test(t)) return null;
  return Number.parseInt(t, 10);
}
