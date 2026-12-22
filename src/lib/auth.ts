import { supabase } from './supabase';

/**
 * Devuelve el id del usuario. Si no hay sesión guardada, inicia una sesión anónima.
 * La sesión persiste en el dispositivo, así el jugador conserva su personaje al recargar.
 */
export async function ensureSession(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session.user.id;

  const { data: signIn, error } = await supabase.auth.signInAnonymously();
  if (error || !signIn.user) {
    throw new Error(error?.message ?? 'No se pudo iniciar la sesión anónima');
  }
  return signIn.user.id;
}
