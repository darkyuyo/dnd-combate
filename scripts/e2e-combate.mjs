// Etapa 4 (turnos y vida) de punta a punta: el DM pasa los turnos y todos ven el mismo turno;
// cada uno cambia solo la vida que le corresponde y los demás la ven (o, del enemigo, solo el estado).
// Uso: node --env-file=.env.local scripts/e2e-combate.mjs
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
const rpcError = async (c, fn, args) => (await c.rpc(fn, args)).error?.message;

const dm = client();
const p1 = client();
const p2 = client();
for (const c of [dm, p1, p2]) {
  const { error } = await c.auth.signInAnonymously();
  if (error) throw error;
}

const room = await rpc(dm, 'create_room', { p_name: 'Prueba combate' });
const aria = await rpc(p1, 'join_room', { p_code: room.code, p_name: 'Aria', p_hp: 24, p_max_hp: 30, p_temp_hp: 0, p_modifier: 2 });
const brom = await rpc(p2, 'join_room', { p_code: room.code, p_name: 'Brom', p_hp: 20, p_max_hp: 20, p_temp_hp: 0, p_modifier: 1 });

// Brom escucha la sala como useRoom y cuenta los avisos.
let notices = 0;
let ready;
const isReady = new Promise((r) => (ready = r));
const channel = p2
  .channel(`room:${room.id}`)
  .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${room.id}` }, () => notices++)
  .on('system', {}, (m) => m.extension === 'postgres_changes' && m.status === 'ok' && ready())
  .subscribe();
await Promise.race([isReady, sleep(30000)]);

await rpc(dm, 'add_combatants', { p_room: room.id, p_kind: 'enemy', p_name: 'Goblin', p_count: 1, p_max_hp: 7, p_modifier: 2, p_hidden: false });
await rpc(dm, 'add_combatants', { p_room: room.id, p_kind: 'enemy', p_name: 'Ogro', p_count: 1, p_max_hp: 59, p_modifier: -1, p_hidden: true });
await rpc(dm, 'add_combatants', { p_room: room.id, p_kind: 'ally', p_name: 'Guardia', p_count: 1, p_max_hp: 10, p_modifier: 0, p_hidden: false });
const { data: all } = await dm.from('combatants').select('id, name').eq('room_id', room.id);
const id = Object.fromEntries(all.map((c) => [c.name, c.id]));
const nameOf = Object.fromEntries(all.map((c) => [c.id, c.name]));

// Dados físicos para que el orden sea fijo: Aria 20, Goblin 17, Brom 11, Ogro 4, Guardia 1.
await rpc(dm, 'start_combat', { p_room: room.id });
await rpc(p1, 'roll_initiative', { p_combatant: aria.id, p_manual: 18 });
await rpc(p2, 'roll_initiative', { p_combatant: brom.id, p_manual: 10 });
await rpc(dm, 'roll_initiative', { p_combatant: id.Goblin, p_manual: 15 });
await rpc(dm, 'roll_initiative', { p_combatant: id.Ogro, p_manual: 5 });
await rpc(dm, 'roll_initiative', { p_combatant: id.Guardia, p_manual: 1 });

const turnOf = async (c) => {
  const { data, error } = await c.from('rooms').select('status, round, current_combatant_id').eq('id', room.id).single();
  if (error) throw error;
  return data;
};
/** El DM pasa el turno con lo que ve su pantalla; DM y jugadores deben ver lo mismo. */
const next = async (label) => {
  const before = await turnOf(dm);
  const ok = await rpc(dm, 'next_turn', {
    p_room: room.id, p_expected_combatant: before.current_combatant_id, p_expected_round: before.round,
  });
  const [d, a, b] = await Promise.all([turnOf(dm), turnOf(p1), turnOf(p2)]);
  const same = [a, b].every((t) => t.round === d.round && t.current_combatant_id === d.current_combatant_id);
  check(ok && same && d.status === 'combat',
    `${label}: ronda ${d.round}, turno de ${nameOf[d.current_combatant_id]} (igual para los 3)`);
  return d;
};

// --- Turnos -----------------------------------------------------------------
check(await rpcError(p1, 'next_turn', { p_room: room.id, p_expected_combatant: null, p_expected_round: 0 }) === 'sin_permiso',
  'Un jugador no puede pasar el turno');

let t = await next('Empieza el combate');
check(t.round === 1 && t.current_combatant_id === aria.id, 'Ronda 1 empieza con Aria (la más alta)');
check(await rpc(dm, 'next_turn', { p_room: room.id, p_expected_combatant: null, p_expected_round: 0 }) === false,
  'Un "siguiente turno" con la pantalla vieja no salta dos turnos');

t = await next('Siguiente');
check(t.current_combatant_id === id.Goblin, 'Turno del Goblin');
t = await next('Siguiente');
check(t.current_combatant_id === brom.id, 'Turno de Brom');
t = await next('Siguiente');
check(t.current_combatant_id === id.Ogro, 'Turno del Ogro oculto');
const { data: ariaSees } = await p1.from('combatants').select('id').eq('id', id.Ogro);
check(ariaSees.length === 0, 'Aria no recibe al Ogro aunque sea su turno (la app muestra "Turno del DM")');
t = await next('Siguiente');
t = await next('Fin de la ronda');
check(t.round === 2 && t.current_combatant_id === aria.id, 'Ronda 2 vuelve a Aria');

// --- Vida del jugador ---------------------------------------------------------
const hpOf = async (c, cid) => (await c.from('combatants').select('hp, max_hp, temp_hp, status').eq('id', cid).single()).data;

await rpc(p1, 'set_temp_hp', { p_combatant: aria.id, p_value: 5 });
await rpc(p1, 'apply_damage', { p_combatant: aria.id, p_amount: 8 });
let h = await hpOf(p2, aria.id);
check(h.hp === 21 && h.temp_hp === 0, `Aria: temporal 5 y daño 8 → ${h.hp}/30 +${h.temp_hp} (primero se va la temporal); Brom lo ve`);
await rpc(p1, 'heal', { p_combatant: aria.id, p_amount: 100 });
h = await hpOf(p2, aria.id);
check(h.hp === 30 && h.status === 'ileso', 'Curar no pasa de la vida máxima (30/30, ileso)');
await rpc(p1, 'set_temp_hp', { p_combatant: aria.id, p_value: 4 });
await rpc(p1, 'set_temp_hp', { p_combatant: aria.id, p_value: 3 });
check((await hpOf(p1, aria.id)).temp_hp === 3, 'La temporal se reemplaza, no se suma');

check(await rpcError(p1, 'apply_damage', { p_combatant: brom.id, p_amount: 5 }) === 'sin_permiso',
  'Aria no puede cambiar la vida de Brom');
check(await rpcError(dm, 'apply_damage', { p_combatant: aria.id, p_amount: 5 }) === 'sin_permiso',
  'El DM no puede cambiar la vida de un jugador');
check(await rpcError(p1, 'apply_damage', { p_combatant: aria.id, p_amount: 10000 }) === 'cantidad_invalida'
  && await rpcError(p1, 'heal', { p_combatant: aria.id, p_amount: -1 }) === 'cantidad_invalida',
  'Cantidades fuera de 0–9999 se rechazan');

await rpc(p2, 'apply_damage', { p_combatant: brom.id, p_amount: 25 });
h = await hpOf(p1, brom.id);
check(h.hp === 0 && h.status === 'inconsciente', 'Brom a 0: inconsciente (no baja de 0)');

// --- Vida de enemigos y aliados (el DM) -----------------------------------------
await rpc(dm, 'set_temp_hp', { p_combatant: id.Guardia, p_value: 3 });
await rpc(dm, 'apply_damage', { p_combatant: id.Guardia, p_amount: 5 });
h = await hpOf(p1, id.Guardia);
check(h.hp === 8 && h.temp_hp === 0, 'Guardia (aliado): el DM le baja la vida y Aria la ve (8/10)');
check(await rpcError(p1, 'heal', { p_combatant: id.Guardia, p_amount: 1 }) === 'sin_permiso',
  'Un jugador no puede cambiar la vida de un aliado');

await rpc(dm, 'apply_damage', { p_combatant: id.Goblin, p_amount: 4 });
let g = await hpOf(p1, id.Goblin);
check(g.hp === null && g.max_hp === null && g.status === 'malherido',
  'Goblin con 3/7: Aria ve solo "malherido", sin números');
await rpc(dm, 'apply_damage', { p_combatant: id.Goblin, p_amount: 10 });
g = await hpOf(p1, id.Goblin);
const { data: secret } = await dm.from('enemy_secrets').select('hp').eq('combatant_id', id.Goblin).single();
check(g.status === 'caido' && secret.hp === 0, 'Goblin a 0: caído (el DM ve 0, Aria solo el estado)');

t = await next('Siguiente con el Goblin caído');
check(t.current_combatant_id === brom.id, 'El turno salta al Goblin caído y pasa a Brom');

await sleep(1500);
check(notices > 0, `Brom recibió avisos en vivo de cada cambio (${notices})`);

await p2.removeChannel(channel);
console.log(failed ? `\n${failed} FALLA(S)` : '\nTodo OK');
process.exit(failed ? 1 : 0);
