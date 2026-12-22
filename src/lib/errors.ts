// Las funciones SQL lanzan códigos cortos (raise exception 'sala_no_encontrada').
// Aquí se traducen a mensajes para la persona que usa la app.
const MESSAGES: Record<string, string> = {
  no_autenticado: 'Tu sesión expiró. Recarga la página.',
  nombre_invalido: 'Escribe un nombre.',
  vida_invalida: 'La vida actual debe estar entre 0 y la vida máxima (máximo 9999).',
  cantidad_invalida: 'Los temporales deben ser 0 o más (máximo 9999).',
  modificador_invalido: 'El modificador debe estar entre -20 y 20.',
  sala_no_encontrada: 'No existe una sala con ese código.',
  dm_no_puede_unirse: 'Eres el DM de esta sala.',
  ya_tienes_personaje: 'Ya tienes un personaje en esta sala.',
  sin_permiso: 'No tienes permiso para hacer eso.',
};

export function errorMessage(e: unknown): string {
  const raw =
    e && typeof e === 'object' && 'message' in e && typeof e.message === 'string' ? e.message : String(e);
  if (MESSAGES[raw]) return MESSAGES[raw];
  if (/fetch|network|Failed to fetch/i.test(raw)) return 'Sin conexión. Revisa tu internet e inténtalo de nuevo.';
  return raw;
}
