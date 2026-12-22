-- Alguien ajeno a la sala no lee nada; el cliente no puede escribir tablas directamente;
-- las funciones SECURITY DEFINER fijan search_path; RLS activo en todas las tablas.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

-- ---------- datos comunes ----------
insert into auth.users (id, aud, role) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-0000-0000-000000000003', 'authenticated', 'authenticated'),
  ('cccccccc-0000-0000-0000-000000000001', 'authenticated', 'authenticated');
insert into public.rooms (id, name, code, dm_id) values
  ('eeeeeeee-0000-0000-0000-000000000001', 'Mesa', 'AAAA', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('eeeeeeee-0000-0000-0000-000000000002', 'Otra', 'BBBB', 'cccccccc-0000-0000-0000-000000000001');
insert into public.combatants (id, room_id, kind, owner_id, name, modifier, hp, max_hp, temp_hp) values
  ('f1000000-0000-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000001', 'player', 'bbbbbbbb-0000-0000-0000-000000000001', 'Aria', 2, 24, 30, 8),
  ('f2000000-0000-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000001', 'player', 'bbbbbbbb-0000-0000-0000-000000000002', 'Brom', 1, 20, 20, 0),
  ('a1000000-0000-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000001', 'ally', null, 'Guardia', 0, 10, 10, 0);
insert into public.combatants (id, room_id, kind, name, is_hidden) values
  ('e1000000-0000-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000001', 'enemy', 'Goblin 1', false),
  ('e2000000-0000-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000001', 'enemy', 'Ogro', true),
  ('e3000000-0000-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000002', 'enemy', 'Lobo', false);
insert into public.enemy_secrets (combatant_id, room_id, hp, max_hp, temp_hp, modifier) values
  ('e1000000-0000-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000001', 7, 7, 0, 2),
  ('e2000000-0000-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000001', 59, 59, 0, -1),
  ('e3000000-0000-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000002', 11, 11, 0, 2);
-- -----------------------------------
insert into public.rolls (room_id, author_id, die, result, total) values
  ('eeeeeeee-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', 'd20', 12, 12);
insert into public.rolls (room_id, author_id, die, result, total, is_secret) values
  ('eeeeeeee-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'd20', 3, 3, true);
insert into public.claim_requests (room_id, combatant_id, requester_id) values
  ('eeeeeeee-0000-0000-0000-000000000001', 'f2000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000003');

-- ===== Ajeno a la sala 1 =====
set local role authenticated;
set local request.jwt.claim.sub = 'cccccccc-0000-0000-0000-000000000001';

select is((select count(*)::int from public.rooms where id = 'eeeeeeee-0000-0000-0000-000000000001'), 0,
  'Ajeno: no ve la sala');
select is((select count(*)::int from public.combatants where room_id = 'eeeeeeee-0000-0000-0000-000000000001'), 0,
  'Ajeno: no ve combatientes');
select is((select count(*)::int from public.enemy_secrets where room_id = 'eeeeeeee-0000-0000-0000-000000000001'), 0,
  'Ajeno: no ve secretos de enemigos');
select is((select count(*)::int from public.rolls where room_id = 'eeeeeeee-0000-0000-0000-000000000001'), 0,
  'Ajeno: no ve tiradas');
select is((select count(*)::int from public.claim_requests where room_id = 'eeeeeeee-0000-0000-0000-000000000001'), 0,
  'Ajeno: no ve solicitudes');
select is((select count(*)::int from public.rooms), 1,
  'Ajeno: solo ve su propia sala');

select throws_ok($$ select public.roll_dice('eeeeeeee-0000-0000-0000-000000000001', 'd20', 0, false) $$,
  '42501', null, 'Ajeno: no puede tirar dados en la sala');
select throws_ok($$ select public.apply_damage('f1000000-0000-0000-0000-000000000001', 5) $$,
  '42501', null, 'Ajeno: no puede dañar a un jugador');
select throws_ok($$ select public.apply_damage('e1000000-0000-0000-0000-000000000001', 5) $$,
  '42501', null, 'Ajeno: no puede dañar a un enemigo');
select throws_ok($$ select public.next_turn('eeeeeeee-0000-0000-0000-000000000001', null, 0) $$,
  '42501', null, 'Ajeno: no puede avanzar turnos');
select throws_ok($$ select public.add_combatants('eeeeeeee-0000-0000-0000-000000000001', 'enemy', 'Orco', 1, 10, 0, false) $$,
  '42501', null, 'Ajeno: no puede agregar combatientes');

select ok(public.get_room_preview('AAAA') ? 'players', 'Ajeno: la vista previa por código funciona');
select ok(public.get_room_preview('AAAA')::text !~ '"(hp|max_hp|temp_hp|modifier)"',
  'Ajeno: la vista previa no incluye vida ni modificadores');
select ok(public.get_room_preview('ZZZZ') is null, 'Código inexistente devuelve null');

-- ===== Miembro (P1): sin escritura directa =====
set local request.jwt.claim.sub = 'bbbbbbbb-0000-0000-0000-000000000001';

select is((select count(*)::int from public.rooms), 1, 'P1: ve solo la sala 1');
select is((select count(*)::int from public.combatants where room_id = 'eeeeeeee-0000-0000-0000-000000000002'), 0,
  'P1: no ve combatientes de otra sala');
select throws_ok($$ select public.roll_dice('eeeeeeee-0000-0000-0000-000000000002', 'd6', 0, false) $$,
  '42501', null, 'P1: no puede tirar en una sala ajena');

select throws_ok($$ insert into public.combatants (room_id, kind, owner_id, name, modifier, hp, max_hp, temp_hp)
                    values ('eeeeeeee-0000-0000-0000-000000000001', 'player', 'bbbbbbbb-0000-0000-0000-000000000001', 'X', 0, 1, 1, 0) $$,
  '42501', null, 'P1: INSERT directo rechazado');
select throws_ok($$ update public.combatants set hp = 999 where id = 'f1000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'P1: UPDATE directo de su propia vida rechazado (debe usar funciones)');
select throws_ok($$ delete from public.rolls $$, '42501', null, 'P1: DELETE directo rechazado');
select throws_ok($$ update public.rooms set round = 9 $$, '42501', null, 'P1: UPDATE directo de rooms rechazado');
select throws_ok($$ insert into public.rolls (room_id, author_id, die, result, total)
                    values ('eeeeeeee-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', 'd20', 20, 20) $$,
  '42501', null, 'P1: no puede inventar tiradas (se generan en el servidor)');

-- ===== Sin sesión (anon) =====
set local role anon;
select throws_ok($$ select count(*) from public.rooms $$, '42501', null, 'anon: no puede leer tablas');
select throws_ok($$ select public.create_room('x') $$, '42501', null, 'anon: no puede ejecutar funciones');

-- ===== Estructura =====
reset role;
select is((select count(*)::int
             from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('public', 'private') and p.prosecdef
              and coalesce(array_to_string(p.proconfig, ','), '') not like '%search_path=%'), 0,
  'Toda función SECURITY DEFINER fija search_path');
select is((select count(*)::int
             from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity), 0,
  'RLS activo en todas las tablas de public');
select is((select count(*)::int from pg_policies where schemaname = 'public' and cmd <> 'SELECT'), 0,
  'No hay políticas de escritura');

select * from finish();
rollback;
