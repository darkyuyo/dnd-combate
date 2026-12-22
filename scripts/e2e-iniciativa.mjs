// Etapa 3 de punta a punta: DM y jugadores ven el mismo orden de iniciativa.
// Cada cliente lee como la app (combatants ordenados por init_order, filtrados por RLS)
// y escucha rooms por Realtime. Uso: node --env-file=.env.local scripts/e2e-iniciativa.mjs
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

const room = await rpc(dm, 'create_room', { p_name: 'Prueba iniciativa' });
const aria = await rpc(p1, 'join_room', { p_code: room.code, p_name: 'Aria', p_hp: 24, p_max_hp: 30, p_temp_hp: 0, p_modifier: 2 });
const brom = await rpc(p2, 'join_room', { p_code: room.code, p_name: 'Brom', p_hp: 20, p_max_hp: 20, p_temp_hp: 0, p_modifier: 1 });

// Cada jugador escucha la sala como useRoom y cuenta los avisos.
const notices = new Map();
const channels = [];
for (const [name, c] of [['Aria', p1], ['Brom', p2]]) {
  notices.set(name, 0);
  let ready;
  const isReady = new Promise((r) => (ready = r));
  channels.push([c, c
    .channel(`room:${room.id}`)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${room.id}` },
      () => notices.set(name, notices.get(name) + 1))
    .on('system', {}, (m) => m.extension === 'postgres_changes' && m.status === 'ok' && ready())
    .subscribe()]);
  await Promise.race([isReady, sleep(30000)]);
}

// --- Armar la mesa ----------------------------------------------------------
await rpc(dm, 'add_combatants', { p_room: room.id, p_kind: 'enemy', p_name: 'Goblin', p_count: 2, p_max_hp: 7, p_modifier: 2, p_hidden: false });
await rpc(dm, 'add_combatants', { p_room: room.id, p_kind: 'enemy', p_name: 'Ogro', p_count: 1, p_max_hp: 59, p_modifier: -1, p_hidden: true });
await rpc(dm, 'add_combatants', { p_room: room.id, p_kind: 'ally', p_name: 'Guardia', p_count: 1, p_max_hp: 10, p_modifier: 0, p_hidden: false });

const order = async (c) => {
  const { data, error } = await c.from('combatants').select('id, name, initiative, init_order, is_hidden')
    .eq('room_id', room.id).not('init_order', 'is', null).order('init_order');
  if (error) throw error;
  return data;
};
const all = async (c) => (await c.from('combatants').select('id, name, kind, initiative').eq('room_id', room.id)).data;
const names = (rows) => rows.map((r) => r.name).join(', ');

const dmAll = await all(dm);
check(dmAll.length === 6 && dmAll.some((c) => c.name === 'Goblin 2'), 'DM ve 6 en la mesa: Goblin 1-2, Ogro, Guardia y 2 jugadores');
check((await all(p1)).length === 5, 'Aria ve 5 (el Ogro oculto no le llega)');

const { error: early } = await p1.rpc('roll_initiative', { p_combatant: aria.id });
check(early?.message === 'combate_no_iniciado', 'No se puede tirar antes de iniciar');

// --- Iniciativa -------------------------------------------------------------
await rpc(dm, 'start_combat', { p_room: room.id });
const { data: st } = await p1.from('rooms').select('status').eq('id', room.id).single();
check(st?.status === 'initiative', 'Aria ve la sala en fase de iniciativa');

const ariaTotal = await rpc(p1, 'roll_initiative', { p_combatant: aria.id, p_manual: 15 });
check(ariaTotal === 17, 'Aria usa su dado físico: 15 + 2 = 17');
const { error: twice } = await p1.rpc('roll_initiative', { p_combatant: aria.id });
check(twice?.message === 'iniciativa_ya_tirada', 'Aria no puede volver a tirar');
const goblin1 = dmAll.find((c) => c.name === 'Goblin 1');
const { error: notMine } = await p1.rpc('roll_initiative', { p_combatant: goblin1.id });
check(notMine?.message === 'sin_permiso', 'Aria no puede tirar por un enemigo');

const bromTotal = await rpc(p2, 'roll_initiative', { p_combatant: brom.id });
check(bromTotal >= 2 && bromTotal <= 21, `Brom tira en el servidor: ${bromTotal}`);

for (const c of dmAll.filter((c) => c.kind !== 'player')) await rpc(dm, 'roll_initiative', { p_combatant: c.id });

const sameOrder = async (label) => {
  await sleep(300);
  const [od, o1, o2] = await Promise.all([order(dm), order(p1), order(p2)]);
  const dmVisible = od.filter((c) => !c.is_hidden).map((c) => c.id).join();
  check(o1.map((c) => c.id).join() === dmVisible && o2.map((c) => c.id).join() === dmVisible,
    `${label}: mismo orden para todos (${names(od)})`);
  return od;
};

let od = await sameOrder('Todos tiraron');
check(od.length === 6, 'El DM tiene a los 6 en el orden');
const sorted = od.every((c, i) => i === 0 || od[i - 1].initiative >= c.initiative);
check(sorted, 'El orden va de mayor a menor iniciativa');

// Empates: mismo total → mayor modificador primero (el DM ve los modificadores).
const { data: secrets } = await dm.from('enemy_secrets').select('combatant_id, modifier').eq('room_id', room.id);
const { data: dmRows } = await dm.from('combatants').select('id, modifier').eq('room_id', room.id);
const modOf = (id) => dmRows.find((r) => r.id === id)?.modifier ?? secrets.find((s) => s.combatant_id === id)?.modifier;
const tiesOk = od.every((c, i) => i === 0 || od[i - 1].initiative !== c.initiative || modOf(od[i - 1].id) >= modOf(c.id));
check(tiesOk, 'Empates resueltos por modificador');

// Los jugadores no ven las tiradas de los enemigos (revelarían su modificador).
const { data: p1Rolls } = await p1.from('rolls').select('combatant_id').eq('room_id', room.id);
const enemyIds = new Set(dmAll.filter((c) => c.kind === 'enemy').map((c) => c.id));
check(p1Rolls.length === 3 && !p1Rolls.some((r) => enemyIds.has(r.combatant_id)),
  'Aria ve 3 tiradas (Aria, Brom, Guardia), ninguna de enemigos');

check(notices.get('Aria') > 0 && notices.get('Brom') > 0,
  `Los jugadores recibieron avisos en vivo (Aria ${notices.get('Aria')}, Brom ${notices.get('Brom')})`);

// --- Ajuste manual del DM ---------------------------------------------------
const ids = od.map((c) => c.id);
const swapped = [ids[1], ids[0], ...ids.slice(2)];
await rpc(dm, 'set_initiative_order', { p_room: room.id, p_order: swapped });
od = await sameOrder('DM intercambia los dos primeros');
check(od.map((c) => c.id).join() === swapped.join(), 'El orden guardado es el del DM');

const { error: pOrder } = await p1.rpc('set_initiative_order', { p_room: room.id, p_order: swapped });
check(pOrder?.message === 'sin_permiso', 'Un jugador no puede cambiar el orden');

// --- Revelar al oculto ------------------------------------------------------
const ogro = dmAll.find((c) => c.name === 'Ogro');
await rpc(dm, 'reveal_combatant', { p_combatant: ogro.id });
od = await sameOrder('DM revela al Ogro');
check((await order(p1)).length === 6, 'Aria ahora ve al Ogro en el orden');

// --- Llega tarde ------------------------------------------------------------
const p3 = client();
await p3.auth.signInAnonymously();
const kael = await rpc(p3, 'join_room', { p_code: room.code, p_name: 'Kael', p_hp: 12, p_max_hp: 18, p_temp_hp: 5, p_modifier: 3 });
const kaelTotal = await rpc(p3, 'roll_initiative', { p_combatant: kael.id });
od = await sameOrder(`Kael llega tarde y tira ${kaelTotal}`);
const [o3] = await Promise.all([order(p3)]);
check(o3.map((c) => c.id).join() === od.map((c) => c.id).join() && od.length === 7,
  'Kael ve el mismo orden, con él insertado (7)');

for (const [c, ch] of channels) await c.removeChannel(ch);
console.log(failed ? `\n${failed} FALLA(S)` : '\nTodo OK');
process.exit(failed ? 1 : 0);
