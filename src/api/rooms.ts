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

export type EnemySecret = Database['public']['Tables']['enemy_secrets']['Row'];
export type CombatantKind = Database['public']['Enums']['combatant_kind'];

/**
 * Estado completo de la sala que esta sesión puede leer. RLS filtra: los jugadores no reciben
 * enemigos ocultos y enemy_secrets les llega vacío; el DM recibe todo.
 */
export type RoomState = { room: Room; combatants: Combatant[]; secrets: Record<string, EnemySecret> };

export async function fetchRoomState(roomId: string): Promise<RoomState> {
  const [roomRes, combRes, secRes] = await Promise.all([
    supabase.from('rooms').select('*').eq('id', roomId).single(),
    supabase.from('combatants').select('*').eq('room_id', roomId).order('created_at'),
    supabase.from('enemy_secrets').select('*').eq('room_id', roomId),
  ]);
  if (roomRes.error) throw roomRes.error;
  if (combRes.error) throw combRes.error;
  if (secRes.error) throw secRes.error;
  const secrets: Record<string, EnemySecret> = {};
  for (const s of secRes.data) secrets[s.combatant_id] = s;
  return { room: roomRes.data, combatants: combRes.data, secrets };
}

// --- DM ----------------------------------------------------------------------

export type NewCombatants = {
  kind: Exclude<CombatantKind, 'player'>;
  name: string;
  count: number;
  maxHp: number;
  modifier: number;
  hidden: boolean;
};

/** "Goblin" x4 crea Goblin 1 a 4 (si ya existen, la numeración continúa). */
export async function addCombatants(roomId: string, input: NewCombatants): Promise<void> {
  const { error } = await supabase.rpc('add_combatants', {
    p_room: roomId,
    p_kind: input.kind,
    p_name: input.name,
    p_count: input.count,
    p_max_hp: input.maxHp,
    p_modifier: input.modifier,
    p_hidden: input.kind === 'enemy' && input.hidden,
  });
  if (error) throw error;
}

export async function revealCombatant(combatantId: string): Promise<void> {
  const { error } = await supabase.rpc('reveal_combatant', { p_combatant: combatantId });
  if (error) throw error;
}

/** Pasa la sala de la espera a la fase de iniciativa. */
export async function startCombat(roomId: string): Promise<void> {
  const { error } = await supabase.rpc('start_combat', { p_room: roomId });
  if (error) throw error;
}

/** Orden completo (todos los que ya tiraron), de primero a último. */
export async function setInitiativeOrder(roomId: string, order: string[]): Promise<void> {
  const { error } = await supabase.rpc('set_initiative_order', { p_room: roomId, p_order: order });
  if (error) throw error;
}

// --- DM y jugadores ----------------------------------------------------------

/** d20 + modificador, tirado en el servidor; o el dado físico (1-20) si se pasa manual. Devuelve el total. */
export async function rollInitiative(combatantId: string, manual?: number): Promise<number> {
  const { data, error } = await supabase.rpc('roll_initiative', {
    p_combatant: combatantId,
    ...(manual === undefined ? {} : { p_manual: manual }),
  });
  if (error) throw error;
  return data;
}
