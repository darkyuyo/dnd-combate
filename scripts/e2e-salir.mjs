// Salir de la sala y cerrar la sala, de punta a punta: los demás se enteran en vivo.
// Uso: node --env-file=.env.local scripts/e2e-salir.mjs
import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const client = () => createClient(url, key, { auth: { persistSession: false } });

let failed = 0;
const check = (cond, msg) => {
  console.log(`${cond ? 'ok    ' : 'FALLA '} ${msg}`);
  if (!cond) failed++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rpc = async (c, fn, args) => {
  const { data, error } = await c.rpc(fn, args);
  if (error) throw new Error(`${fn}: ${error.message}`);
  return data;
};

const dm = client();
const p1 = client();
const p2 = client();
for (const c of [dm, p1, p2]) {
  const { error } = await c.auth.signInAnonymously();
  if (error) throw error;
}

const room = await rpc(dm, 'create_room', { p_name: 'Prueba salir' });
await rpc(p1, 'join_room', { p_code: room.code, p_name: 'Aria', p_hp: 24, p_max_hp: 30, p_temp_hp: 0, p_modifier: 2 });
await rpc(p2, 'join_room', { p_code: room.code, p_name: 'Brom', p_hp: 20, p_max_hp: 20, p_temp_hp: 0, p_modifier: 1 });

// Brom escucha la sala como useRoom y guarda el último estado que le llega.
const seen = [];
let ready;
const isReady = new Promise((r) => (ready = r));
const channel = p2
  .channel(`room:${room.id}`)
  .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${room.id}` },
    (m) => seen.push(m.new.status))
  .on('system', {}, (m) => m.extension === 'postgres_changes' && m.status === 'ok' && ready())
  .subscribe();
await Promise.race([isReady, sleep(30000)]);
const waitFor = async (cond, ms = 10000) => {
  for (let t = 0; t < ms && !cond(); t += 100) await sleep(100);
  return cond();
};

// --- Salir --------------------------------------------------------------------
const before = seen.length;
await rpc(p1, 'leave_room', { p_room: room.id });
check(await waitFor(() => seen.length > before), 'Brom recibe un aviso en vivo cuando Aria sale');
const { data: left } = await p2.from('combatants').select('name').eq('room_id', room.id);
check(left.map((c) => c.name).join() === 'Brom', 'Brom ya no ve a Aria en la mesa');
const { data: ariaRoom } = await p1.from('rooms').select('id').eq('id', room.id);
check(ariaRoom.length === 0, 'Aria ya no puede leer la sala');
const preview = await rpc(p1, 'get_room_preview', { p_code: room.code });
check(preview.my_combatant_id === null && preview.status === 'lobby', 'Aria puede volver a unirse con el código');

// --- Cerrar -------------------------------------------------------------------
const { error: notDm } = await p2.rpc('close_room', { p_room: room.id });
check(notDm?.message === 'sin_permiso', 'Un jugador no puede cerrar la sala');

await rpc(dm, 'close_room', { p_room: room.id });
check(await waitFor(() => seen.at(-1) === 'closed'), 'Brom recibe en vivo que la sala se cerró');
const { data: closed } = await p2.from('rooms').select('status').eq('id', room.id).single();
check(closed.status === 'closed', 'Al recargar, Brom ve la sala cerrada');
const { error: joinClosed } = await p1.rpc('join_room',
  { p_code: room.code, p_name: 'Aria', p_hp: 24, p_max_hp: 30, p_temp_hp: 0, p_modifier: 2 });
check(joinClosed?.message === 'sala_cerrada', 'Nadie puede unirse a una sala cerrada');

await p2.removeChannel(channel);
console.log(failed ? `\n${failed} FALLA(S)` : '\nTodo OK');
process.exit(failed ? 1 : 0);
