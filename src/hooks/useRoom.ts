import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { fetchRoomState, type RoomState } from '@/api/rooms';
import { errorMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

/**
 * Estado de la sala, siempre recargado completo desde la base:
 * - cuando cambia rooms.version (Realtime; cualquier cambio en la sala lo incrementa),
 * - al (re)conectar el canal de Realtime,
 * - al volver la app o la pestaña a primer plano.
 * Nunca se aplican cambios parciales en el cliente.
 */
export function useRoom(roomId: string) {
  const [state, setState] = useState<RoomState | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Una recarga a la vez; si llegan avisos mientras tanto, se hace una más al terminar.
  const inFlight = useRef(false);
  const pending = useRef(false);
  const alive = useRef(true);

  const reload = useCallback(async () => {
    if (inFlight.current) {
      pending.current = true;
      return;
    }
    inFlight.current = true;
    try {
      do {
        pending.current = false;
        const next = await fetchRoomState(roomId);
        if (!alive.current) return;
        setState(next);
        setError(null);
      } while (pending.current);
    } catch (e) {
      if (alive.current) setError(errorMessage(e));
    } finally {
      inFlight.current = false;
    }
  }, [roomId]);

  useEffect(() => {
    alive.current = true;

    // La primera carga ocurre al suscribirse. Si Realtime falla, también se carga
    // (sin avisos en vivo, pero con datos; al volver a primer plano se recarga).
    const channel = supabase
      .channel(`room:${roomId}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` }, () => {
        reload();
      })
      // La escucha de cambios queda lista un poco después de SUBSCRIBED; un cambio en ese
      // intervalo no llega como aviso, así que se recarga también cuando Realtime confirma.
      .on('system', {}, (msg: { extension?: string; status?: string }) => {
        if (msg.extension === 'postgres_changes' && msg.status === 'ok') reload();
      })
      .subscribe((status) => {
        // SUBSCRIBED también llega al reconectar, cuando se pudieron perder avisos: recargar todo.
        if (status === 'SUBSCRIBED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') reload();
      });

    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') reload();
    });

    return () => {
      alive.current = false;
      sub.remove();
      supabase.removeChannel(channel);
    };
  }, [roomId, reload]);

  return { state, error, reload };
}
