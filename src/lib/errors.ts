// Las funciones SQL lanzan códigos cortos (raise exception 'sala_no_encontrada').
// Aquí se traducen a mensajes para la persona que usa la app.
const MESSAGES: Record<string, string> = {
  no_autenticado: 'Tu sesión expiró. Recarga la página.',
  nombre_invalido: 'Escribe un nombre.',
  vida_invalida: 'La vida actual debe estar entre 0 y la vida máxima (máximo 9999).',
  cantidad_invalida: 'Cantidad inválida.',
  modificador_invalido: 'El modificador debe estar entre -20 y 20.',
  sala_no_encontrada: 'No existe una sala con ese código.',
  dm_no_puede_unirse: 'Eres el DM de esta sala.',
  ya_tienes_personaje: 'Ya tienes un personaje en esta sala.',
  sin_permiso: 'No tienes permiso para hacer eso.',
  tipo_invalido: 'Tipo de combatiente inválido.',
  solo_enemigos_ocultos: 'Solo los enemigos pueden estar ocultos.',
  estado_invalido: 'La sala ya no está en ese paso. Se actualizó la pantalla.',
  combate_no_iniciado: 'El DM todavía no inicia el combate.',
  iniciativa_ya_tirada: 'Ya tiraste tu iniciativa.',
  dado_invalido: 'El dado debe estar entre 1 y 20.',
  orden_invalido: 'Alguien tiró mientras ordenabas. Se actualizó el orden: inténtalo de nuevo.',
  combatiente_no_encontrado: 'Ese combatiente ya no existe.',
  sala_cerrada: 'Esta sala ya se cerró.',
  sin_personaje: 'Ya no tienes un personaje en esta sala.',
  turno_desfasado: 'El turno ya había cambiado. Se actualizó la pantalla.',
  sin_combatientes: 'No queda nadie en pie en el orden de iniciativa.',
};

export function errorMessage(e: unknown): string {
  const raw =
    e && typeof e === 'object' && 'message' in e && typeof e.message === 'string' ? e.message : String(e);
  if (MESSAGES[raw]) return MESSAGES[raw];
  if (/fetch|network|Failed to fetch/i.test(raw)) return 'Sin conexión. Revisa tu internet e inténtalo de nuevo.';
  return raw;
}
