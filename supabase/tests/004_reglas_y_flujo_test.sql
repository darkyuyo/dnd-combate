-- Reglas de vida, creación, iniciativa, turnos, llegada tardía, recuperar personaje y nuevo combate.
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

-- ===== Reglas de vida (P1: Aria 24/30 +8) =====
set local request.jwt.claim.sub = 'bbbbbbbb-0000-0000-0000-000000000001';

select lives_ok($$ select public.apply_damage('f1000000-0000-0000-0000-000000000001', 5) $$, '5 de daño');
select is((select hp || '/' || max_hp || ' +' || temp_hp from public.combatants where id = 'f1000000-0000-0000-0000-000000000001'),
  '24/30 +3', 'El daño gasta primero los temporales');
select lives_ok($$ select public.apply_damage('f1000000-0000-0000-0000-000000000001', 10) $$, '10 de daño');
select is((select hp || '/' || max_hp || ' +' || temp_hp from public.combatants where id = 'f1000000-0000-0000-0000-000000000001'),
  '17/30 +0', 'El resto del daño baja la vida');
select lives_ok($$ select public.heal('f1000000-0000-0000-0000-000000000001', 100) $$, 'Curar 100');
select is((select hp || '/' || max_hp || ' +' || temp_hp from public.combatants where id = 'f1000000-0000-0000-0000-000000000001'),
  '30/30 +0', 'La curación no supera el máximo ni recupera temporales');
select throws_ok($$ select public.apply_damage('f1000000-0000-0000-0000-000000000001', -1) $$, '22023', null, 'Daño negativo rechazado');
select throws_ok($$ select public.heal('f1000000-0000-0000-0000-000000000001', -3) $$, '22023', null, 'Curación negativa rechazada');
select throws_ok($$ select public.set_temp_hp('f1000000-0000-0000-0000-000000000001', -2) $$, '22023', null, 'Temporales negativos rechazados');
select lives_ok($$ select public.apply_damage('f1000000-0000-0000-0000-000000000001', 500) $$, 'Daño masivo');
select is((select hp || ' ' || status from public.combatants where id = 'f1000000-0000-0000-0000-000000000001'),
  '0 inconsciente', 'Vida mínima 0; jugador en 0 queda Inconsciente');
select lives_ok($$ select public.heal('f1000000-0000-0000-0000-000000000001', 3) $$, 'Curar 3 desde 0');
select is((select status::text from public.combatants where id = 'f1000000-0000-0000-0000-000000000001'),
  'casi_muerto', 'Vuelve en sí: Casi muerto (10%)');

-- ===== DM: sala, enemigos y estados =====
set local request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000001';

select ok((public.create_room('Nueva mesa')).code ~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}$',
  'create_room genera un código de 4 caracteres sin ambiguos');
select throws_ok($$ select public.create_room('   ') $$, '22023', null, 'Nombre de sala vacío rechazado');

select lives_ok($$ select public.add_combatants('eeeeeeee-0000-0000-0000-000000000001', 'enemy', 'Kobold', 4, 5, 2, false) $$,
  'Kobold x4');
select is((select string_agg(name, ',' order by name) from public.combatants
            where room_id = 'eeeeeeee-0000-0000-0000-000000000001' and name like 'Kobold%'),
  'Kobold 1,Kobold 2,Kobold 3,Kobold 4', '"Kobold x4" crea Kobold 1 a 4');
select lives_ok($$ select public.add_combatants('eeeeeeee-0000-0000-0000-000000000001', 'enemy', 'Kobold', 2, 5, 2, true) $$,
  'Kobold x2 ocultos');
select is((select string_agg(name, ',' order by name) from public.combatants
            where room_id = 'eeeeeeee-0000-0000-0000-000000000001' and name like 'Kobold%' and is_hidden),
  'Kobold 5,Kobold 6', 'Continúa la numeración y respeta "oculto"');
select is((select count(*)::int from public.combatants c join public.enemy_secrets s on s.combatant_id = c.id
            where c.name like 'Kobold%' and c.hp is null and s.hp = 5 and s.max_hp = 5 and s.modifier = 2), 6,
  'Valores de enemigos solo en enemy_secrets');
select throws_ok($$ select public.add_combatants('eeeeeeee-0000-0000-0000-000000000001', 'ally', 'Perro', 1, 5, 0, true) $$,
  '22023', null, 'Solo los enemigos pueden estar ocultos');
select throws_ok($$ select public.add_combatants('eeeeeeee-0000-0000-0000-000000000001', 'player', 'X', 1, 5, 0, false) $$,
  '22023', null, 'El DM no crea jugadores');

select lives_ok($$ select public.heal('e2000000-0000-0000-0000-000000000001', 50) $$, 'Curar enemigo lleno');
select is((select hp from public.enemy_secrets where combatant_id = 'e2000000-0000-0000-0000-000000000001'), 59,
  'Curación de enemigo limitada al máximo');
select lives_ok($$ select public.apply_damage('e1000000-0000-0000-0000-000000000001', 100) $$, 'Goblin a 0');
select is((select status::text from public.combatants where id = 'e1000000-0000-0000-0000-000000000001'), 'caido',
  'Enemigo en 0 queda Caído');

-- ===== Iniciativa y turnos =====
select throws_ok($$ select public.roll_initiative('f1000000-0000-0000-0000-000000000001', 10) $$,
  '55000', null, 'No se tira iniciativa antes de iniciar el combate');
select lives_ok($$ select public.start_combat('eeeeeeee-0000-0000-0000-000000000001') $$, 'Iniciar combate');
select throws_ok($$ select public.start_combat('eeeeeeee-0000-0000-0000-000000000001') $$,
  '55000', null, 'No se inicia dos veces');
select is(public.roll_initiative('f1000000-0000-0000-0000-000000000001', 20), 22,
  'DM tira por un jugador ausente (dado físico 20 + 2)');
select is(public.roll_initiative('e1000000-0000-0000-0000-000000000001', 15), 17, 'Goblin 15 + 2');
select is(public.roll_initiative('e2000000-0000-0000-0000-000000000001', 1), 0, 'Ogro 1 - 1');
select throws_ok($$ select public.roll_initiative('f1000000-0000-0000-0000-000000000001', 21) $$,
  '22023', null, 'Dado físico fuera de 1-20 rechazado');

set local request.jwt.claim.sub = 'bbbbbbbb-0000-0000-0000-000000000002';
select is(public.roll_initiative('f2000000-0000-0000-0000-000000000001', 16), 17,
  'P2 tira su dado físico: 16 + 1 = 17 (empata con el Goblin)');
select throws_ok($$ select public.roll_initiative('f2000000-0000-0000-0000-000000000001') $$,
  '55000', null, 'El jugador no puede repetir su tirada');
select throws_ok($$ select public.roll_initiative('f1000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'P2 no tira por P1');
select lives_ok($$ select public.apply_damage('f2000000-0000-0000-0000-000000000001', 100) $$, 'P2 queda en 0');

set local request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000001';
select is((select string_agg(name, ',' order by init_order) from public.combatants
            where room_id = 'eeeeeeee-0000-0000-0000-000000000001' and init_order is not null),
  'Aria,Goblin 1,Brom,Ogro', 'Orden de mayor a menor; empate 17 lo gana el modificador mayor (Goblin +2)');
select throws_ok($$ select public.set_initiative_order('eeeeeeee-0000-0000-0000-000000000001',
                     array['f1000000-0000-0000-0000-000000000001']::uuid[]) $$,
  '22023', null, 'Orden manual incompleto rechazado');
select lives_ok($$ select public.set_initiative_order('eeeeeeee-0000-0000-0000-000000000001', array[
                     'f1000000-0000-0000-0000-000000000001', 'f2000000-0000-0000-0000-000000000001',
                     'e1000000-0000-0000-0000-000000000001', 'e2000000-0000-0000-0000-000000000001']::uuid[]) $$,
  'Ajuste manual: Brom antes que el Goblin');

select is(public.next_turn('eeeeeeee-0000-0000-0000-000000000001', null, 0), true, 'Arranca el combate');
select is((select (select name from public.combatants where id = current_combatant_id) || ' r' || round || ' ' || status
             from public.rooms where id = 'eeeeeeee-0000-0000-0000-000000000001'),
  'Aria r1 combat', 'Turno de Aria, ronda 1');
select is(public.next_turn('eeeeeeee-0000-0000-0000-000000000001', null, 0), false,
  'next_turn con estado viejo no hace nada');
select is(public.next_turn('eeeeeeee-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000001', 1), true, 'Siguiente');
select is((select current_combatant_id from public.rooms where id = 'eeeeeeee-0000-0000-0000-000000000001'),
  'f2000000-0000-0000-0000-000000000001'::uuid, 'Brom Inconsciente sigue en el orden');
select is(public.next_turn('eeeeeeee-0000-0000-0000-000000000001', 'f2000000-0000-0000-0000-000000000001', 1), true, 'Siguiente');
select is((select current_combatant_id from public.rooms where id = 'eeeeeeee-0000-0000-0000-000000000001'),
  'e2000000-0000-0000-0000-000000000001'::uuid, 'El Goblin Caído se salta');
select is(public.next_turn('eeeeeeee-0000-0000-0000-000000000001', 'e2000000-0000-0000-0000-000000000001', 1), true, 'Siguiente');
select is((select (select name from public.combatants where id = current_combatant_id) || ' r' || round
             from public.rooms where id = 'eeeeeeee-0000-0000-0000-000000000001'),
  'Aria r2', 'Vuelve al inicio en la ronda 2');

-- ===== Llega tarde (P3) =====
set local request.jwt.claim.sub = 'bbbbbbbb-0000-0000-0000-000000000003';
select lives_ok($$ select public.join_room('aaaa', 'Cira', 15, 18, 0, 3) $$, 'P3 se une en pleno combate (código en minúsculas)');
select throws_ok($$ select public.join_room('AAAA', 'Cira 2', 15, 18, 0, 3) $$, '23505', null, 'Un personaje por usuario y sala');
select throws_ok($$ select public.join_room('AAAA', 'Mal', 20, 18, 0, 3) $$, '22023', null, 'Vida actual mayor que la máxima rechazada');
select is(public.roll_initiative((select id from public.combatants where name = 'Cira'), 10), 13, 'P3 tira 10 + 3');
select is((select string_agg(name, ',' order by init_order) from public.combatants
            where room_id = 'eeeeeeee-0000-0000-0000-000000000001' and init_order is not null),
  'Aria,Brom,Goblin 1,Cira', 'P3 ve el orden sin el Ogro oculto');
set local request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000001';
select is((select string_agg(name, ',' order by init_order) from public.combatants
            where room_id = 'eeeeeeee-0000-0000-0000-000000000001' and init_order is not null),
  'Aria,Brom,Goblin 1,Cira,Ogro', 'DM: P3 se insertó en el orden respetando el ajuste manual');

-- ===== Recuperar personaje (Aria desde otro dispositivo: usuario cccc…) =====
set local request.jwt.claim.sub = 'cccccccc-0000-0000-0000-000000000001';
select ok((public.get_room_preview('AAAA') -> 'players') @> '[{"name": "Aria"}]', 'La vista previa lista a Aria');
select lives_ok($$ select public.request_claim('f1000000-0000-0000-0000-000000000001') $$, 'Pide recuperar a Aria');
select is((select count(*)::int from public.claim_requests), 1, 'El solicitante ve su solicitud');
select is((select count(*)::int from public.combatants where room_id = 'eeeeeeee-0000-0000-0000-000000000001'), 0,
  'Mientras no se apruebe, no ve la sala');

set local request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000001';
select lives_ok($$ select public.resolve_claim((select id from public.claim_requests where status = 'pending'), true) $$,
  'El DM aprueba');
select is((select owner_id from public.combatants where id = 'f1000000-0000-0000-0000-000000000001'),
  'cccccccc-0000-0000-0000-000000000001'::uuid, 'owner_id cambiado');

set local request.jwt.claim.sub = 'bbbbbbbb-0000-0000-0000-000000000001';
select throws_ok($$ select public.heal('f1000000-0000-0000-0000-000000000001', 1) $$, '42501', null,
  'El dispositivo anterior ya no controla a Aria');
set local request.jwt.claim.sub = 'cccccccc-0000-0000-0000-000000000001';
select lives_ok($$ select public.heal('f1000000-0000-0000-0000-000000000001', 1) $$, 'El nuevo dispositivo sí');

-- ===== Nuevo combate =====
set local request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000001';
select lives_ok($$ select public.new_combat('eeeeeeee-0000-0000-0000-000000000001') $$, 'Nuevo combate');
select is((select count(*)::int from public.combatants
            where room_id = 'eeeeeeee-0000-0000-0000-000000000001' and kind = 'enemy'), 0, 'Borra enemigos');
select is((select count(*)::int from public.combatants
            where room_id = 'eeeeeeee-0000-0000-0000-000000000001' and (initiative is not null or init_order is not null)), 0,
  'Borra iniciativas');
select is((select string_agg(name || ' ' || hp, ',' order by name) from public.combatants
            where room_id = 'eeeeeeee-0000-0000-0000-000000000001'),
  'Aria 4,Brom 0,Cira 15,Guardia 10', 'Conserva jugadores, aliados y su vida');
select is((select status || ' r' || round || ' ' || coalesce(current_combatant_id::text, '-') from public.rooms
            where id = 'eeeeeeee-0000-0000-0000-000000000001'), 'lobby r0 -', 'La sala vuelve a espera');

reset role;
select ok((select version from public.rooms where id = 'eeeeeeee-0000-0000-0000-000000000001') > 20,
  'Cada cambio incrementó rooms.version');

select * from finish();
rollback;
