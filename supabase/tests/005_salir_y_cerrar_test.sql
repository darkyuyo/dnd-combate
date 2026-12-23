-- Salir de la sala (jugador) y cerrar la sala (DM).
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
insert into public.rooms (id, name, code, dm_id, status, round) values
  ('eeeeeeee-0000-0000-0000-000000000001', 'Mesa', 'AAAA', 'aaaaaaaa-0000-0000-0000-000000000001', 'combat', 1);
insert into public.combatants (id, room_id, kind, owner_id, name, modifier, hp, max_hp, temp_hp, initiative, init_order) values
  ('f1000000-0000-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000001', 'player', 'bbbbbbbb-0000-0000-0000-000000000001', 'Aria', 2, 24, 30, 0, 20, 1),
  ('f2000000-0000-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000001', 'player', 'bbbbbbbb-0000-0000-0000-000000000002', 'Brom', 1, 20, 20, 0, 15, 2),
  ('f3000000-0000-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000001', 'player', 'bbbbbbbb-0000-0000-0000-000000000003', 'Kael', 3, 12, 18, 0, 5, 4);
insert into public.combatants (id, room_id, kind, name, initiative, init_order) values
  ('e1000000-0000-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000001', 'enemy', 'Goblin', 10, 3);
insert into public.enemy_secrets (combatant_id, room_id, hp, max_hp, temp_hp, modifier) values
  ('e1000000-0000-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000001', 7, 7, 0, 2);
update public.rooms set current_combatant_id = 'f2000000-0000-0000-0000-000000000001'
 where id = 'eeeeeeee-0000-0000-0000-000000000001';
-- -----------------------------------

set local role authenticated;

-- ===== Salir =====
-- Alguien sin personaje en la sala no puede "salir".
set local request.jwt.claim.sub = 'cccccccc-0000-0000-0000-000000000001';
select throws_ok($$ select public.leave_room('eeeeeeee-0000-0000-0000-000000000001') $$,
  'P0002', 'sin_personaje', 'Sin personaje en la sala no hay de dónde salir');

-- Aria sale (no es su turno): el orden se cierra sin huecos y el turno no cambia.
set local request.jwt.claim.sub = 'bbbbbbbb-0000-0000-0000-000000000001';
select lives_ok($$ select public.leave_room('eeeeeeee-0000-0000-0000-000000000001') $$, 'Aria sale de la sala');
select is((select count(*)::int from public.combatants where id = 'f1000000-0000-0000-0000-000000000001'), 0,
  'Su personaje ya no está');
select is(public.get_room_preview('AAAA') ->> 'my_combatant_id', null, 'Aria ya no es miembro de la sala');
set local request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000001';
select is((select string_agg(name || ':' || init_order, ',' order by init_order) from public.combatants
            where room_id = 'eeeeeeee-0000-0000-0000-000000000001'),
  'Brom:1,Goblin:2,Kael:3', 'El orden se corrió sin huecos');
select is((select current_combatant_id from public.rooms where id = 'eeeeeeee-0000-0000-0000-000000000001'),
  'f2000000-0000-0000-0000-000000000001'::uuid, 'Sigue siendo el turno de Brom');

-- Brom sale en su turno: pasa al siguiente (Goblin), misma ronda.
set local request.jwt.claim.sub = 'bbbbbbbb-0000-0000-0000-000000000002';
select lives_ok($$ select public.leave_room('eeeeeeee-0000-0000-0000-000000000001') $$, 'Brom sale en su turno');
set local request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000001';
select is((select current_combatant_id::text || ' r' || round from public.rooms where id = 'eeeeeeee-0000-0000-0000-000000000001'),
  'e1000000-0000-0000-0000-000000000001 r1', 'El turno pasa al Goblin en la misma ronda');

-- Kael (último del orden) sale en su turno: vuelve al primero y sube la ronda.
reset role;
update public.rooms set current_combatant_id = 'f3000000-0000-0000-0000-000000000001'
 where id = 'eeeeeeee-0000-0000-0000-000000000001';
set local role authenticated;
set local request.jwt.claim.sub = 'bbbbbbbb-0000-0000-0000-000000000003';
select lives_ok($$ select public.leave_room('eeeeeeee-0000-0000-0000-000000000001') $$, 'Kael sale en su turno');
set local request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000001';
select is((select current_combatant_id::text || ' r' || round from public.rooms where id = 'eeeeeeee-0000-0000-0000-000000000001'),
  'e1000000-0000-0000-0000-000000000001 r2', 'Era el último: vuelve al primero y empieza la ronda 2');

-- ===== Cerrar =====
set local request.jwt.claim.sub = 'bbbbbbbb-0000-0000-0000-000000000001';
select lives_ok($$ select public.join_room('AAAA', 'Aria', 24, 30, 0, 2) $$, 'Aria vuelve a entrar');
select throws_ok($$ select public.close_room('eeeeeeee-0000-0000-0000-000000000001') $$,
  '42501', 'sin_permiso', 'Un jugador no puede cerrar la sala');

set local request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000001';
select lives_ok($$ select public.close_room('eeeeeeee-0000-0000-0000-000000000001') $$, 'El DM cierra la sala');
select is((select status::text from public.rooms where id = 'eeeeeeee-0000-0000-0000-000000000001'), 'closed',
  'La sala queda cerrada');

set local request.jwt.claim.sub = 'bbbbbbbb-0000-0000-0000-000000000001';
select is((select status::text from public.rooms where id = 'eeeeeeee-0000-0000-0000-000000000001'), 'closed',
  'Aria sigue viendo la sala, ahora cerrada');
select throws_ok($$ select public.next_turn('eeeeeeee-0000-0000-0000-000000000001', null, 0) $$,
  '42501', 'sin_permiso', 'Ni pasar turnos');

set local request.jwt.claim.sub = 'bbbbbbbb-0000-0000-0000-000000000002';
select is(public.get_room_preview('AAAA') ->> 'status', 'closed', 'La vista previa dice que está cerrada');
select throws_ok($$ select public.join_room('AAAA', 'Brom', 20, 20, 0, 1) $$,
  '55000', 'sala_cerrada', 'No se puede entrar a una sala cerrada');

set local request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000001';
select throws_ok($$ select public.next_turn('eeeeeeee-0000-0000-0000-000000000001', null, 0) $$,
  '55000', 'estado_invalido', 'El DM tampoco sigue el combate en una sala cerrada');

select * from finish();
rollback;
