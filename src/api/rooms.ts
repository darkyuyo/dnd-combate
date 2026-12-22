import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

export type Room = Database['public']['Tables']['rooms']['Row'];
export type Combatant = Database['public']['Tables']['combatants']['Row'];
export type RoomStatus = Database['public']['Enums']['room_status'];

/** Lo que devuelve get_room_preview: lo mínimo para decidir qué pantalla mostrar, antes de ser miembro. */
export type RoomPreview = {
  id: string;
  name: string;
  code: string;
  status: RoomStatus;
  is_dm: boolean;
  my_combatant_id: string | null;
  players: { id: string; name: string }[];
};

export async function createRoom(name: string): Promise<Room> {
  const { data, error } = await supabase.rpc('create_room', { p_name: name });
  if (error) throw error;
  return data;
}

/** null si no existe una sala con ese código. */
export async function getRoomPreview(code: string): Promise<RoomPreview | null> {
  const { data, error } = await supabase.rpc('get_room_preview', { p_code: code });
  if (error) throw error;
  return (data as RoomPreview | null) ?? null;
}

export type JoinInput = { name: string; hp: number; maxHp: number; tempHp: number; modifier: number };

export async function joinRoom(code: string, input: JoinInput): Promise<Combatant> {
  const { data, error } = await supabase.rpc('join_room', {
    p_code: code,
    p_name: input.name,
    p_hp: input.hp,
    p_max_hp: input.maxHp,
    p_temp_hp: input.tempHp,
    p_modifier: input.modifier,
  });
  if (error) throw error;
  return data;
}

export type RoomState = { room: Room; combatants: Combatant[] };

/** Estado completo de la sala que esta sesión puede leer (RLS filtra ocultos y secretos). */
export async function fetchRoomState(roomId: string): Promise<RoomState> {
  const [roomRes, combRes] = await Promise.all([
    supabase.from('rooms').select('*').eq('id', roomId).single(),
    supabase.from('combatants').select('*').eq('room_id', roomId).order('created_at'),
  ]);
  if (roomRes.error) throw roomRes.error;
  if (combRes.error) throw combRes.error;
  return { room: roomRes.data, combatants: combRes.data };
}
