-- Un jugador no lee la vida de un enemigo ni ve ocultos; tiradas secretas; "Turno del DM".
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

set local role authenticated;

-- ===== P1 antes del combate =====
set local request.jwt.claim.sub = 'bbbbbbbb-0000-0000-0000-000000000001';

select is((select count(*)::int from public.combatants where id = 'e1000000-0000-0000-0000-000000000001'), 1,
  'P1: ve al enemigo visible');
select ok((select hp is null and max_hp is null and temp_hp is null and modifier is null
             from public.combatants where id = 'e1000000-0000-0000-0000-000000000001'),
  'P1: la fila del enemigo no trae vida, temporales ni modificador');
select is((select count(*)::int from public.enemy_secrets), 0,
  'P1: no lee enemy_secrets');
select is((select status::text from public.combatants where id = 'e1000000-0000-0000-0000-000000000001'), 'ileso',
  'P1: ve el estado Ileso del enemigo');
select is((select count(*)::int from public.combatants where id = 'e2000000-0000-0000-0000-000000000001'), 0,
  'P1: NO ve al enemigo oculto');
select is((select count(*)::int from public.combatants where room_id = 'eeeeeeee-0000-0000-0000-000000000001'), 4,
  'P1: ve 2 jugadores, el aliado y el enemigo visible');
select throws_ok($$ select public.reveal_combatant('e2000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'P1: no puede revelar enemigos');
select throws_ok($$ select public.roll_dice('eeeeeeee-0000-0000-0000-000000000001', 'd20', 0, true) $$,
  '42501', null, 'P1: no puede tirar en secreto');

-- ===== DM =====
set local request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000001';

select is((select count(*)::int from public.enemy_secrets), 2, 'DM: lee los secretos de sus enemigos');
select is((select count(*)::int from public.combatants where room_id = 'eeeeeeee-0000-0000-0000-000000000001'), 5,
  'DM: ve también al oculto');
select lives_ok($$ select public.apply_damage('e1000000-0000-0000-0000-000000000001', 3) $$, 'DM: daña al Goblin (4/7)');
select lives_ok($$ select public.start_combat('eeeeeeee-0000-0000-0000-000000000001') $$, 'DM: inicia el combate');
select lives_ok($$ select public.roll_initiative('e1000000-0000-0000-0000-000000000001', 15) $$, 'DM: iniciativa del Goblin');
select lives_ok($$ select public.roll_initiative('e2000000-0000-0000-0000-000000000001') $$, 'DM: iniciativa del Ogro oculto');
select lives_ok($$ select public.set_initiative_order('eeeeeeee-0000-0000-0000-000000000001',
                     array['e2000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000001']::uuid[]) $$,
  'DM: ajusta el orden (Ogro primero)');
select is(public.next_turn('eeeeeeee-0000-0000-0000-000000000001', null, 0), true, 'DM: arranca el combate');
select lives_ok($$ select public.roll_dice('eeeeeeee-0000-0000-0000-000000000001', 'd20', 0, true) $$, 'DM: tirada secreta');
select is((select count(*)::int from public.rolls where is_secret), 3,
  'DM: ve sus tiradas secretas (2 iniciativas de enemigos + 1)');

-- ===== P1 durante el turno del oculto =====
set local request.jwt.claim.sub = 'bbbbbbbb-0000-0000-0000-000000000001';

select is((select status::text from public.combatants where id = 'e1000000-0000-0000-0000-000000000001'), 'herido',
  'P1: ve al Goblin como Herido (57%)');
select ok((select current_combatant_id is not null from public.rooms
            where id = 'eeeeeeee-0000-0000-0000-000000000001'), 'P1: hay un turno activo');
select is((select count(*)::int from public.combatants c
             join public.rooms r on r.current_combatant_id = c.id
            where r.id = 'eeeeeeee-0000-0000-0000-000000000001'), 0,
  'P1: el combatiente de turno no le llega (mostrará "Turno del DM")');
select is((select count(*)::int from public.rolls), 0,
  'P1: no ve tiradas secretas ni iniciativas de enemigos');
select throws_ok($$ select public.roll_initiative('e1000000-0000-0000-0000-000000000001', 20) $$,
  '42501', null, 'P1: no puede tirar iniciativa por un enemigo');

-- ===== DM revela =====
set local request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000001';
select lives_ok($$ select public.reveal_combatant('e2000000-0000-0000-0000-000000000001') $$, 'DM: revela al Ogro');

set local request.jwt.claim.sub = 'bbbbbbbb-0000-0000-0000-000000000001';
select is((select name from public.combatants where id = 'e2000000-0000-0000-0000-000000000001'), 'Ogro',
  'P1: ahora ve al Ogro');
select ok((select hp is null from public.combatants where id = 'e2000000-0000-0000-0000-000000000001'),
  'P1: pero sigue sin ver su vida');

select * from finish();
rollback;
