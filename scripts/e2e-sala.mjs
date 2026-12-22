// Etapa 2 de punta a punta: dos sesiones anónimas (DM y jugador) se ven en la sala.
// Reproduce lo que hace la app: el DM se suscribe a rooms por Realtime y recarga al cambiar version.
// Uso: node --env-file=.env.local scripts/e2e-sala.mjs
import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const client = () => createClient(url, key, { auth: { persistSession: false } });

let failed = 0;
const check = (cond, msg) => {
  console.log(`${cond ? 'ok    ' : 'FALLA '} ${msg}`);
  if (!cond) failed++;
};
const waitFor = (promise, ms, what) =>
  Promise.race([promise, new Promise((_, rej) => setTimeout(() => rej(new Error(`timeout: ${what}`)), ms))]);

const dm = client();
const player = client();
for (const c of [dm, player]) {
  const { error } = await c.auth.signInAnonymously();
  if (error) throw error;
}

// 1. El DM crea la sala.
const { data: room, error: e1 } = await dm.rpc('create_room', { p_name: 'Prueba sala' });
check(!e1 && /^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{4}$/.test(room?.code), `DM crea sala ${room?.code}`);

// 2. El DM se suscribe como lo hace useRoom.
let resolveUpdate;
const updated = new Promise((r) => (resolveUpdate = r));
// Lista de verdad cuando llega "Subscribed to PostgreSQL" (un poco después de SUBSCRIBED;
// con Realtime recién arrancado, como en CI, puede tardar varios segundos).
let resolveReady;
const ready = new Promise((r) => (resolveReady = r));
const channel = dm
  .channel(`room:${room.id}`)
  .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${room.id}` },
    (payload) => resolveUpdate(payload))
  .on('system', {}, (m) => m.extension === 'postgres_changes' && m.status === 'ok' && resolveReady())
  .subscribe();
await waitFor(ready, 30000, 'suscripción Realtime del DM');
check(true, 'DM suscrito a la sala por Realtime');

// 3. El jugador abre /sala/CODIGO: la vista previa lo manda al formulario.
const { data: prev1, error: e2 } = await player.rpc('get_room_preview', { p_code: room.code.toLowerCase() });
check(!e2 && prev1?.id === room.id && !prev1.is_dm && prev1.my_combatant_id === null,
  'Vista previa: el jugador no es DM ni miembro (código en minúsculas también sirve)');
const { data: notMember } = await player.from('rooms').select('id').eq('id', room.id);
check(notMember?.length === 0, 'Antes de unirse, el jugador no lee la sala');

const { data: prevNone } = await player.rpc('get_room_preview', { p_code: 'ZZZZ' === room.code ? 'YYYY' : 'ZZZZ' });
check(prevNone === null, 'Un código que no existe devuelve null');

// 4. El jugador se une.
const { data: me, error: e3 } = await player.rpc('join_room', {
  p_code: room.code, p_name: 'Aria', p_hp: 24, p_max_hp: 30, p_temp_hp: 8, p_modifier: 2,
});
check(!e3 && me?.name === 'Aria', 'Jugador se une');

// 5. El DM recibe el aviso y, al recargar, ve al jugador.
try {
  const payload = await waitFor(updated, 10000, 'aviso Realtime al DM');
  check(payload.new.version > room.version, `DM recibe el aviso (version ${room.version} → ${payload.new.version})`);
} catch (e) {
  check(false, e.message);
}
const { data: dmView } = await dm.from('combatants').select('name, hp, max_hp, temp_hp').eq('room_id', room.id);
check(dmView?.length === 1 && dmView[0].name === 'Aria' && dmView[0].temp_hp === 8, 'DM ve a Aria 24/30 +8');

// 6. El jugador ya es miembro: lee la sala y se ve a sí mismo.
const { data: prev2 } = await player.rpc('get_room_preview', { p_code: room.code });
check(prev2?.my_combatant_id === me.id, 'Vista previa: ahora el jugador tiene personaje');
const { data: roomRow } = await player.from('rooms').select('name, status').eq('id', room.id).single();
check(roomRow?.name === 'Prueba sala' && roomRow.status === 'lobby', 'Jugador lee la sala (en espera)');

// 7. Errores que muestra el formulario.
const { error: dup } = await player.rpc('join_room', {
  p_code: room.code, p_name: 'Otra', p_hp: 1, p_max_hp: 1, p_temp_hp: 0, p_modifier: 0,
});
check(dup?.message === 'ya_tienes_personaje', 'Unirse dos veces: ya_tienes_personaje');
const { error: dmJoin } = await dm.rpc('join_room', {
  p_code: room.code, p_name: 'DM', p_hp: 1, p_max_hp: 1, p_temp_hp: 0, p_modifier: 0,
});
check(dmJoin?.message === 'dm_no_puede_unirse', 'El DM no puede unirse como jugador');

await dm.removeChannel(channel);
console.log(failed ? `\n${failed} FALLA(S)` : '\nTodo OK');
process.exit(failed ? 1 : 0);
