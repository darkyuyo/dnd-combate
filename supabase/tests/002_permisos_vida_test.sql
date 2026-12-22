-- Permisos de vida: solo el jugador edita la suya (el DM NO); aliados y enemigos solo el DM.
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

-- ===== DM =====
set local role authenticated;
set local request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000001';

select is((select hp || '/' || max_hp || ' +' || temp_hp from public.combatants
            where id = 'f1000000-0000-0000-0000-000000000001'), '24/30 +8',
  'DM: ve la vida y temporales del jugador');
select throws_ok($$ select public.apply_damage('f1000000-0000-0000-0000-000000000001', 5) $$,
  '42501', null, 'DM: NO puede dañar a un jugador');
select throws_ok($$ select public.heal('f1000000-0000-0000-0000-000000000001', 5) $$,
  '42501', null, 'DM: NO puede curar a un jugador');
select throws_ok($$ select public.set_temp_hp('f1000000-0000-0000-0000-000000000001', 3) $$,
  '42501', null, 'DM: NO puede cambiar temporales de un jugador');
select throws_ok($$ update public.combatants set hp = 1 where id = 'f1000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'DM: tampoco por UPDATE directo');
select throws_ok($$ select public.join_room('AAAA', 'DM', 10, 10, 0, 0) $$,
  '42501', null, 'DM: no puede unirse como jugador a su propia sala');

select lives_ok($$ select public.apply_damage('a1000000-0000-0000-0000-000000000001', 3) $$,
  'DM: puede dañar a un aliado');
select lives_ok($$ select public.set_temp_hp('a1000000-0000-0000-0000-000000000001', 4) $$,
  'DM: puede dar temporales a un aliado');
select lives_ok($$ select public.apply_damage('e1000000-0000-0000-0000-000000000001', 2) $$,
  'DM: puede dañar a un enemigo');
select is((select hp from public.enemy_secrets where combatant_id = 'e1000000-0000-0000-0000-000000000001'), 5,
  'DM: ve la vida real del enemigo');

-- ===== P2 (otro jugador) =====
set local request.jwt.claim.sub = 'bbbbbbbb-0000-0000-0000-000000000002';

select is((select hp || '/' || max_hp || ' +' || temp_hp from public.combatants
            where id = 'f1000000-0000-0000-0000-000000000001'), '24/30 +8',
  'P2: ve la vida y temporales de P1');
select is((select hp || '/' || max_hp || ' +' || temp_hp from public.combatants
            where id = 'a1000000-0000-0000-0000-000000000001'), '7/10 +4',
  'P2: ve la vida y temporales del aliado');
select throws_ok($$ select public.apply_damage('f1000000-0000-0000-0000-000000000001', 5) $$,
  '42501', null, 'P2: no puede dañar a P1');
select throws_ok($$ select public.heal('f1000000-0000-0000-0000-000000000001', 5) $$,
  '42501', null, 'P2: no puede curar a P1');
select throws_ok($$ select public.apply_damage('a1000000-0000-0000-0000-000000000001', 1) $$,
  '42501', null, 'P2: no puede dañar al aliado');
select throws_ok($$ select public.heal('e1000000-0000-0000-0000-000000000001', 1) $$,
  '42501', null, 'P2: no puede curar a un enemigo');

-- ===== P1 (dueño) =====
set local request.jwt.claim.sub = 'bbbbbbbb-0000-0000-0000-000000000001';

select lives_ok($$ select public.apply_damage('f1000000-0000-0000-0000-000000000001', 5) $$,
  'P1: puede dañarse a sí mismo');
select is((select hp || '/' || max_hp || ' +' || temp_hp from public.combatants
            where id = 'f1000000-0000-0000-0000-000000000001'), '24/30 +3',
  'P1: el daño gastó primero los temporales');
select lives_ok($$ select public.set_temp_hp('f1000000-0000-0000-0000-000000000001', 6) $$,
  'P1: puede fijar sus temporales');

reset role;
select is((select hp || '/' || max_hp || ' +' || temp_hp from public.combatants
            where id = 'f1000000-0000-0000-0000-000000000001'), '24/30 +6',
  'Estado final de P1 coherente');

select * from finish();
rollback;
