// Prueba de punta a punta contra la API real: dos sesiones anónimas (DM y jugador)
// y un tercero ajeno. Uso: node --env-file=.env.local scripts/e2e-anon.mjs
import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const client = () => createClient(url, key, { auth: { persistSession: false } });

let failed = 0;
const check = (cond, msg) => {
  console.log(`${cond ? 'ok    ' : 'FALLA '} ${msg}`);
  if (!cond) failed++;
};

const dm = client();
const player = client();
const outsider = client();
for (const c of [dm, player, outsider]) {
  const { data, error } = await c.auth.signInAnonymously();
  if (error) throw error;
  check(data.user?.is_anonymous === true, `sesión anónima ${data.user.id.slice(0, 8)}`);
}

const { data: room, error: e1 } = await dm.rpc('create_room', { p_name: 'Prueba e2e' });
check(!e1 && /^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{4}$/.test(room?.code), `DM crea sala ${room?.code}`);

const { data: me, error: e2 } = await player.rpc('join_room', {
  p_code: room.code, p_name: 'Aria', p_hp: 24, p_max_hp: 30, p_temp_hp: 8, p_modifier: 2,
});
check(!e2 && me?.name === 'Aria', 'Jugador se une');

const { error: e3 } = await dm.rpc('add_combatants', {
  p_room: room.id, p_kind: 'enemy', p_name: 'Goblin', p_count: 2, p_max_hp: 7, p_modifier: 2, p_hidden: false,
});
const { error: e4 } = await dm.rpc('add_combatants', {
  p_room: room.id, p_kind: 'enemy', p_name: 'Ogro', p_count: 1, p_max_hp: 59, p_modifier: -1, p_hidden: true,
});
check(!e3 && !e4, 'DM agrega Goblin x2 y un Ogro oculto');

const dmDamage = await dm.rpc('apply_damage', { p_combatant: me.id, p_amount: 5 });
check(dmDamage.error?.code === '42501', 'DM NO puede dañar al jugador (42501)');
const directUpdate = await player.from('combatants').update({ hp: 999 }).eq('id', me.id);
check(directUpdate.error?.code === '42501', 'Jugador NO puede hacer UPDATE directo (42501)');
const selfDamage = await player.rpc('apply_damage', { p_combatant: me.id, p_amount: 5 });
check(!selfDamage.error, 'Jugador sí puede aplicarse daño');

const { data: seen } = await player.from('combatants').select('name,hp,max_hp,temp_hp,modifier,status').eq('room_id', room.id);
const names = (seen ?? []).map((c) => c.name).sort().join(',');
check(names === 'Aria,Goblin 1,Goblin 2', `Jugador ve: ${names} (sin el Ogro oculto)`);
const goblin = seen?.find((c) => c.name === 'Goblin 1');
check(goblin && goblin.hp === null && goblin.modifier === null && goblin.status === 'ileso',
  'Jugador ve al Goblin sin vida ni modificador, solo "ileso"');
const aria = seen?.find((c) => c.name === 'Aria');
check(aria && `${aria.hp}/${aria.max_hp} +${aria.temp_hp}` === '24/30 +3', 'Daño gastó temporales: 24/30 +3');
const { data: secrets } = await player.from('enemy_secrets').select('*');
check(secrets?.length === 0, 'Jugador no lee enemy_secrets');
const { data: dmSecrets } = await dm.from('enemy_secrets').select('*');
check(dmSecrets?.length === 3, 'DM lee los 3 secretos');

const tables = ['rooms', 'combatants', 'enemy_secrets', 'rolls', 'claim_requests'];
for (const t of tables) {
  const { data } = await outsider.from(t).select('*');
  check(data?.length === 0, `Ajeno no lee ${t}`);
}

console.log(failed ? `\n${failed} FALLA(S)` : '\nTodo OK');
process.exit(failed ? 1 : 0);
