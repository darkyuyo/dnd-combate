-- Etapa 1 · Funciones
-- Toda escritura pasa por aquí. Las SECURITY DEFINER fijan search_path = ''.
-- Códigos de error (el cliente los traduce):
--   28000 no_autenticado · 42501 sin_permiso · P0002 no encontrado
--   22023 valor inválido · 55000 estado inválido · 23505 duplicado

-- ===========================================================================
-- Auxiliares privados (se ejecutan con los permisos de la función que los llama)
-- ===========================================================================

create function private.uid() returns uuid
language plpgsql stable set search_path = '' as $$
declare
  v uuid := auth.uid();
begin
  if v is null then
    raise exception 'no_autenticado' using errcode = '28000';
  end if;
  return v;
end $$;

-- Entero uniforme en [1, p_max] con bytes criptográficos
create function private.rand_int(p_max int) returns int
language plpgsql volatile set search_path = '' as $$
declare
  b bytea := extensions.gen_random_bytes(4);
begin
  return ((get_byte(b, 0)::bigint * 16777216
         + get_byte(b, 1) * 65536
         + get_byte(b, 2) * 256
         + get_byte(b, 3)) % p_max + 1)::int;
end $$;

create function private.die_sides(p_die public.die_kind) returns int
language sql immutable set search_path = '' as $$
  select substr(p_die::text, 2)::int;
$$;

create function private.gen_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v text := '';
begin
  for i in 1..4 loop
    v := v || substr(alphabet, private.rand_int(length(alphabet)), 1);
  end loop;
  return v;
end $$;

-- Ileso 100% · Herido 51-99% · Malherido 26-50% · Casi muerto 1-25% · Caído/Inconsciente 0
create function private.hp_status(p_kind public.combatant_kind, p_hp int, p_max int)
returns public.hp_status
language sql immutable set search_path = '' as $$
  select (case
    when p_hp <= 0 then case when p_kind = 'enemy' then 'caido' else 'inconsciente' end
    when p_hp >= p_max then 'ileso'
    when p_hp * 2 > p_max then 'herido'
    when p_hp * 4 > p_max then 'malherido'
    else 'casi_muerto'
  end)::public.hp_status;
$$;

create function private.check_amount(p int) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p is null or p < 0 or p > 9999 then
    raise exception 'cantidad_invalida' using errcode = '22023';
  end if;
end $$;

create function private.check_name(p text, p_max int) returns text
language plpgsql immutable set search_path = '' as $$
declare
  v text := btrim(p);
begin
  if v is null or char_length(v) < 1 or char_length(v) > p_max then
    raise exception 'nombre_invalido' using errcode = '22023';
  end if;
  return v;
end $$;

create function private.check_modifier(p int) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p is null or p < -20 or p > 20 then
    raise exception 'modificador_invalido' using errcode = '22023';
  end if;
end $$;

-- Bloquea la sala y exige que el llamante sea su DM
create function private.room_for_dm(p_room uuid) returns public.rooms
language plpgsql set search_path = '' as $$
declare
  r public.rooms;
begin
  select * into r from public.rooms where id = p_room for update;
  if not found then
    raise exception 'sala_no_encontrada' using errcode = 'P0002';
  end if;
  if r.dm_id <> private.uid() then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  return r;
end $$;

-- Permisos de vida: jugador -> solo su dueño; aliado/enemigo -> solo el DM.
-- Bloquea la fila del combatiente y devuelve su tipo.
create function private.lock_hp_target(p_combatant uuid) returns public.combatant_kind
language plpgsql set search_path = '' as $$
declare
  v_uid uuid := private.uid();
  v_kind public.combatant_kind;
  v_owner uuid;
  v_dm uuid;
begin
  select cb.kind, cb.owner_id, r.dm_id into v_kind, v_owner, v_dm
    from public.combatants cb
    join public.rooms r on r.id = cb.room_id
   where cb.id = p_combatant
     for update of cb;
  if not found then
    raise exception 'combatiente_no_encontrado' using errcode = 'P0002';
  end if;
  if (v_kind = 'player' and v_owner = v_uid) or (v_kind <> 'player' and v_dm = v_uid) then
    return v_kind;
  end if;
  raise exception 'sin_permiso' using errcode = '42501';
end $$;

-- Estado visible: jugadores y aliados (trigger BEFORE en combatants)
create function private.combatant_status() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.kind <> 'enemy' then
    new.status := private.hp_status(new.kind, new.hp, new.max_hp);
  end if;
  return new;
end $$;

create trigger combatant_status before insert or update of hp, max_hp on public.combatants
  for each row execute function private.combatant_status();

-- Estado visible: enemigos (se calcula desde enemy_secrets)
create function private.enemy_status() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v public.hp_status := private.hp_status('enemy', new.hp, new.max_hp);
begin
  update public.combatants set status = v
   where id = new.combatant_id and status is distinct from v;
  return null;
end $$;

create trigger enemy_status after insert or update of hp, max_hp on public.enemy_secrets
  for each row execute function private.enemy_status();

-- Orden de iniciativa -------------------------------------------------------
create function private.remove_from_order(p_combatant uuid) returns void
language plpgsql set search_path = '' as $$
declare
  v_room uuid;
  v_old int;
begin
  select room_id, init_order into v_room, v_old from public.combatants where id = p_combatant;
  if v_old is null then
    return;
  end if;
  update public.combatants set init_order = null where id = p_combatant;
  update public.combatants set init_order = init_order - 1
   where room_id = v_room and init_order > v_old;
end $$;

-- Inserta al combatiente justo después del último que le gana
-- (mayor iniciativa, o igual con modificador mayor o igual). Respeta los ajustes manuales.
create function private.insert_in_order(p_combatant uuid) returns void
language plpgsql set search_path = '' as $$
declare
  v_room uuid;
  v_init int;
  v_mod int;
  v_pos int;
begin
  select c.room_id, c.initiative, coalesce(c.modifier, s.modifier)
    into v_room, v_init, v_mod
    from public.combatants c
    left join public.enemy_secrets s on s.combatant_id = c.id
   where c.id = p_combatant;

  select coalesce(max(c.init_order), 0) + 1 into v_pos
    from public.combatants c
    left join public.enemy_secrets s on s.combatant_id = c.id
   where c.room_id = v_room
     and c.id <> p_combatant
     and c.init_order is not null
     and (c.initiative > v_init
          or (c.initiative = v_init and coalesce(c.modifier, s.modifier) >= v_mod));

  update public.combatants set init_order = init_order + 1
   where room_id = v_room and init_order >= v_pos and id <> p_combatant;
  update public.combatants set init_order = v_pos where id = p_combatant;
end $$;

-- ===========================================================================
-- Funciones públicas (RPC)
-- ===========================================================================

create function public.create_room(p_name text) returns public.rooms
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.uid();
  v_name text := private.check_name(p_name, 60);
  r public.rooms;
  tries int := 0;
begin
  loop
    begin
      insert into public.rooms (name, code, dm_id)
      values (v_name, private.gen_code(), v_uid)
      returning * into r;
      return r;
    exception when unique_violation then
      tries := tries + 1;
      if tries >= 20 then
        raise;
      end if;
    end;
  end loop;
  return null;  -- inalcanzable; evita el aviso del linter
end $$;

-- Vista mínima para quien todavía no es miembro (unirse o recuperar personaje)
create function public.get_room_preview(p_code text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := private.uid();
  r public.rooms;
begin
  select * into r from public.rooms where code = upper(btrim(p_code));
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'id', r.id,
    'name', r.name,
    'code', r.code,
    'status', r.status,
    'is_dm', r.dm_id = v_uid,
    'my_combatant_id', (select id from public.combatants
                         where room_id = r.id and kind = 'player' and owner_id = v_uid),
    'players', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name) order by created_at)
                           from public.combatants
                          where room_id = r.id and kind = 'player'), '[]'::jsonb)
  );
end $$;

create function public.join_room(
  p_code text, p_name text, p_hp int, p_max_hp int, p_temp_hp int default 0, p_modifier int default 0
) returns public.combatants
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.uid();
  v_name text := private.check_name(p_name, 40);
  r public.rooms;
  c public.combatants;
begin
  perform private.check_modifier(p_modifier);
  perform private.check_amount(p_temp_hp);
  if p_max_hp is null or p_max_hp < 1 or p_max_hp > 9999
     or p_hp is null or p_hp < 0 or p_hp > p_max_hp then
    raise exception 'vida_invalida' using errcode = '22023';
  end if;

  select * into r from public.rooms where code = upper(btrim(p_code));
  if not found then
    raise exception 'sala_no_encontrada' using errcode = 'P0002';
  end if;
  if r.dm_id = v_uid then
    raise exception 'dm_no_puede_unirse' using errcode = '42501';
  end if;
  if exists (select 1 from public.combatants
              where room_id = r.id and kind = 'player' and owner_id = v_uid) then
    raise exception 'ya_tienes_personaje' using errcode = '23505';
  end if;

  insert into public.combatants (room_id, kind, owner_id, name, modifier, hp, max_hp, temp_hp)
  values (r.id, 'player', v_uid, v_name, p_modifier, p_hp, p_max_hp, p_temp_hp)
  returning * into c;
  return c;
end $$;

-- "Goblin" x4 -> Goblin 1..4 (continúa la numeración si ya existen)
create function public.add_combatants(
  p_room uuid, p_kind public.combatant_kind, p_name text, p_count int,
  p_max_hp int, p_modifier int, p_hidden boolean default false
) returns setof public.combatants
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := private.check_name(p_name, 36);
  v_start int := 0;
  v_full text;
  c public.combatants;
begin
  perform private.room_for_dm(p_room);
  if p_kind is null or p_kind = 'player' then
    raise exception 'tipo_invalido' using errcode = '22023';
  end if;
  if coalesce(p_hidden, false) and p_kind <> 'enemy' then
    raise exception 'solo_enemigos_ocultos' using errcode = '22023';
  end if;
  if p_count is null or p_count < 1 or p_count > 30 then
    raise exception 'cantidad_invalida' using errcode = '22023';
  end if;
  if p_max_hp is null or p_max_hp < 1 or p_max_hp > 9999 then
    raise exception 'vida_invalida' using errcode = '22023';
  end if;
  perform private.check_modifier(p_modifier);

  if p_count > 1 then
    select coalesce(max(substring(name from char_length(v_name) + 2)::int), 0) into v_start
      from public.combatants
     where room_id = p_room
       and left(name, char_length(v_name) + 1) = v_name || ' '
       and substring(name from char_length(v_name) + 2) ~ '^[0-9]{1,3}$';
  end if;

  for i in 1..p_count loop
    v_full := case when p_count = 1 then v_name else v_name || ' ' || (v_start + i) end;
    if p_kind = 'enemy' then
      insert into public.combatants (room_id, kind, name, is_hidden)
      values (p_room, 'enemy', v_full, coalesce(p_hidden, false))
      returning * into c;
      insert into public.enemy_secrets (combatant_id, room_id, hp, max_hp, temp_hp, modifier)
      values (c.id, p_room, p_max_hp, p_max_hp, 0, p_modifier);
    else
      insert into public.combatants (room_id, kind, name, modifier, hp, max_hp, temp_hp)
      values (p_room, 'ally', v_full, p_modifier, p_max_hp, p_max_hp, 0)
      returning * into c;
    end if;
    return next c;
  end loop;
  return;
end $$;

create function public.reveal_combatant(p_combatant uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room uuid;
begin
  select room_id into v_room from public.combatants where id = p_combatant;
  if not found then
    raise exception 'combatiente_no_encontrado' using errcode = 'P0002';
  end if;
  perform private.room_for_dm(v_room);
  update public.combatants set is_hidden = false where id = p_combatant and is_hidden;
end $$;

create function public.start_combat(p_room uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r public.rooms := private.room_for_dm(p_room);
begin
  if r.status <> 'lobby' then
    raise exception 'estado_invalido' using errcode = '55000';
  end if;
  update public.rooms
     set status = 'initiative', round = 0, current_combatant_id = null
   where id = p_room;
end $$;

-- d20 + modificador, o el dado físico (p_manual 1..20).
-- El jugador tira por sí mismo una vez; el DM puede tirar por cualquiera (ausentes) y repetir.
-- Las tiradas de enemigos son secretas (revelarían su modificador).
create function public.roll_initiative(p_combatant uuid, p_manual int default null) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.uid();
  c public.combatants;
  r public.rooms;
  v_is_dm boolean;
  v_mod int;
  v_d20 int;
  v_total int;
begin
  select * into c from public.combatants where id = p_combatant;
  if not found then
    raise exception 'combatiente_no_encontrado' using errcode = 'P0002';
  end if;
  select * into r from public.rooms where id = c.room_id for update;
  select * into c from public.combatants where id = p_combatant for update;
  v_is_dm := r.dm_id = v_uid;

  if not (v_is_dm or (c.kind = 'player' and c.owner_id = v_uid)) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  if r.status not in ('initiative', 'combat') then
    raise exception 'combate_no_iniciado' using errcode = '55000';
  end if;
  if c.initiative is not null and not v_is_dm then
    raise exception 'iniciativa_ya_tirada' using errcode = '55000';
  end if;
  if p_manual is not null and (p_manual < 1 or p_manual > 20) then
    raise exception 'dado_invalido' using errcode = '22023';
  end if;

  if c.kind = 'enemy' then
    select modifier into v_mod from public.enemy_secrets where combatant_id = c.id;
  else
    v_mod := c.modifier;
  end if;
  v_d20 := coalesce(p_manual, private.rand_int(20));
  v_total := v_d20 + v_mod;

  perform private.remove_from_order(c.id);
  update public.combatants set initiative = v_total where id = c.id;
  perform private.insert_in_order(c.id);

  insert into public.rolls (room_id, author_id, combatant_id, die, result, modifier, total,
                            is_initiative, is_manual, is_secret)
  values (c.room_id, v_uid, c.id, 'd20', v_d20, v_mod, v_total,
          true, p_manual is not null, c.kind = 'enemy');
  return v_total;
end $$;

-- Ajuste manual: p_order debe contener exactamente a todos los que tienen iniciativa
create function public.set_initiative_order(p_room uuid, p_order uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r public.rooms := private.room_for_dm(p_room);
begin
  if r.status not in ('initiative', 'combat') then
    raise exception 'estado_invalido' using errcode = '55000';
  end if;
  if p_order is null
     or cardinality(p_order) <> (select count(*) from public.combatants
                                  where room_id = p_room and initiative is not null)
     or (select count(distinct x) from unnest(p_order) x) <> cardinality(p_order)
     or exists (select 1 from unnest(p_order) x
                 where not exists (select 1 from public.combatants
                                    where id = x and room_id = p_room and initiative is not null)) then
    raise exception 'orden_invalido' using errcode = '22023';
  end if;

  update public.combatants c
     set init_order = o.ord
    from unnest(p_order) with ordinality as o (cid, ord)
   where c.id = o.cid and c.init_order is distinct from o.ord::int;
end $$;

create function public.roll_dice(
  p_room uuid, p_die public.die_kind, p_modifier int default 0, p_secret boolean default false
) returns public.rolls
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.uid();
  v_dm uuid;
  v_res int;
  v_roll public.rolls;
begin
  select dm_id into v_dm from public.rooms where id = p_room;
  if not found or not private.is_room_member(p_room) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  if coalesce(p_secret, false) and v_dm <> v_uid then
    raise exception 'solo_dm_secreto' using errcode = '42501';
  end if;
  if p_die is null then
    raise exception 'dado_invalido' using errcode = '22023';
  end if;
  if p_modifier is null or p_modifier < -50 or p_modifier > 50 then
    raise exception 'modificador_invalido' using errcode = '22023';
  end if;

  v_res := private.rand_int(private.die_sides(p_die));
  insert into public.rolls (room_id, author_id, combatant_id, die, result, modifier, total, is_secret)
  values (p_room, v_uid,
          (select id from public.combatants where room_id = p_room and kind = 'player' and owner_id = v_uid),
          p_die, v_res, p_modifier, v_res + p_modifier, coalesce(p_secret, false))
  returning * into v_roll;
  return v_roll;
end $$;

-- Recibe el turno y la ronda que veía el DM; si ya cambiaron, no hace nada (false).
-- Desde 'initiative' arranca el combate en la ronda 1. Salta enemigos Caídos.
create function public.next_turn(p_room uuid, p_expected_combatant uuid, p_expected_round int)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  r public.rooms := private.room_for_dm(p_room);
  v_cur_order int;
  v_next uuid;
  v_round int;
begin
  if r.status not in ('initiative', 'combat') then
    raise exception 'estado_invalido' using errcode = '55000';
  end if;
  if r.round is distinct from p_expected_round
     or r.current_combatant_id is distinct from p_expected_combatant then
    return false;
  end if;

  v_cur_order := coalesce((select init_order from public.combatants
                            where id = r.current_combatant_id), 0);
  v_round := r.round;

  select c.id into v_next
    from public.combatants c
    left join public.enemy_secrets s on s.combatant_id = c.id
   where c.room_id = p_room
     and c.init_order is not null
     and c.init_order > v_cur_order
     and not (c.kind = 'enemy' and s.hp = 0)
   order by c.init_order
   limit 1;

  if v_next is null then
    select c.id into v_next
      from public.combatants c
      left join public.enemy_secrets s on s.combatant_id = c.id
     where c.room_id = p_room
       and c.init_order is not null
       and not (c.kind = 'enemy' and s.hp = 0)
     order by c.init_order
     limit 1;
    if v_next is null then
      raise exception 'sin_combatientes' using errcode = '55000';
    end if;
    if r.status = 'combat' then
      v_round := r.round + 1;
    end if;
  end if;

  if r.status = 'initiative' then
    v_round := 1;
  end if;

  update public.rooms
     set status = 'combat', round = v_round, current_combatant_id = v_next
   where id = p_room;
  return true;
end $$;

-- Daño: primero temporales, el resto baja la vida (mínimo 0). Un solo UPDATE atómico:
-- en el lado derecho, temp_hp y hp son los valores previos a la actualización.
create function public.apply_damage(p_combatant uuid, p_amount int) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_kind public.combatant_kind;
begin
  perform private.check_amount(p_amount);
  v_kind := private.lock_hp_target(p_combatant);
  if v_kind = 'enemy' then
    update public.enemy_secrets
       set temp_hp = greatest(temp_hp - p_amount, 0),
           hp      = greatest(hp - greatest(p_amount - temp_hp, 0), 0)
     where combatant_id = p_combatant;
  else
    update public.combatants
       set temp_hp = greatest(temp_hp - p_amount, 0),
           hp      = greatest(hp - greatest(p_amount - temp_hp, 0), 0)
     where id = p_combatant;
  end if;
end $$;

-- Curación: no supera el máximo ni recupera temporales
create function public.heal(p_combatant uuid, p_amount int) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_kind public.combatant_kind;
begin
  perform private.check_amount(p_amount);
  v_kind := private.lock_hp_target(p_combatant);
  if v_kind = 'enemy' then
    update public.enemy_secrets set hp = least(hp + p_amount, max_hp) where combatant_id = p_combatant;
  else
    update public.combatants set hp = least(hp + p_amount, max_hp) where id = p_combatant;
  end if;
end $$;

-- Temporales no se suman: la interfaz pregunta qué valor conservar y envía el elegido
create function public.set_temp_hp(p_combatant uuid, p_value int) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_kind public.combatant_kind;
begin
  perform private.check_amount(p_value);
  v_kind := private.lock_hp_target(p_combatant);
  if v_kind = 'enemy' then
    update public.enemy_secrets set temp_hp = p_value where combatant_id = p_combatant;
  else
    update public.combatants set temp_hp = p_value where id = p_combatant;
  end if;
end $$;

-- "Ya tengo personaje en esta sala"
create function public.request_claim(p_combatant uuid) returns public.claim_requests
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.uid();
  c public.combatants;
  v_dm uuid;
  cr public.claim_requests;
begin
  select * into c from public.combatants where id = p_combatant and kind = 'player';
  if not found then
    raise exception 'combatiente_no_encontrado' using errcode = 'P0002';
  end if;
  select dm_id into v_dm from public.rooms where id = c.room_id;
  if v_dm = v_uid then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  if c.owner_id = v_uid then
    raise exception 'ya_es_tuyo' using errcode = '22023';
  end if;
  if exists (select 1 from public.combatants
              where room_id = c.room_id and kind = 'player' and owner_id = v_uid) then
    raise exception 'ya_tienes_personaje' using errcode = '23505';
  end if;

  select * into cr from public.claim_requests
   where combatant_id = p_combatant and requester_id = v_uid and status = 'pending';
  if found then
    return cr;
  end if;

  insert into public.claim_requests (room_id, combatant_id, requester_id)
  values (c.room_id, p_combatant, v_uid)
  returning * into cr;
  return cr;
end $$;

create function public.resolve_claim(p_claim uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  cr public.claim_requests;
begin
  select * into cr from public.claim_requests where id = p_claim;
  if not found then
    raise exception 'solicitud_no_encontrada' using errcode = 'P0002';
  end if;
  perform private.room_for_dm(cr.room_id);
  select * into cr from public.claim_requests where id = p_claim for update;
  if cr.status <> 'pending' then
    raise exception 'solicitud_resuelta' using errcode = '55000';
  end if;

  if coalesce(p_approve, false) then
    if exists (select 1 from public.combatants
                where room_id = cr.room_id and kind = 'player' and owner_id = cr.requester_id) then
      raise exception 'ya_tienes_personaje' using errcode = '23505';
    end if;
    update public.combatants set owner_id = cr.requester_id where id = cr.combatant_id;
    update public.claim_requests set status = 'rejected', resolved_at = now()
     where combatant_id = cr.combatant_id and status = 'pending' and id <> cr.id;
    update public.claim_requests set status = 'approved', resolved_at = now() where id = cr.id;
  else
    update public.claim_requests set status = 'rejected', resolved_at = now() where id = cr.id;
  end if;
end $$;

-- Conserva jugadores, aliados y su vida; borra enemigos e iniciativas
create function public.new_combat(p_room uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.room_for_dm(p_room);
  update public.rooms
     set status = 'lobby', round = 0, current_combatant_id = null
   where id = p_room;
  delete from public.combatants where room_id = p_room and kind = 'enemy';
  update public.combatants
     set initiative = null, init_order = null
   where room_id = p_room and (initiative is not null or init_order is not null);
end $$;

-- ===========================================================================
-- Permisos de ejecución
-- ===========================================================================
revoke execute on all functions in schema public  from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_room_dm(uuid), private.is_room_member(uuid) to authenticated;

grant execute on function
  public.create_room(text),
  public.get_room_preview(text),
  public.join_room(text, text, int, int, int, int),
  public.add_combatants(uuid, public.combatant_kind, text, int, int, int, boolean),
  public.reveal_combatant(uuid),
  public.start_combat(uuid),
  public.roll_initiative(uuid, int),
  public.set_initiative_order(uuid, uuid[]),
  public.roll_dice(uuid, public.die_kind, int, boolean),
  public.next_turn(uuid, uuid, int),
  public.apply_damage(uuid, int),
  public.heal(uuid, int),
  public.set_temp_hp(uuid, int),
  public.request_claim(uuid),
  public.resolve_claim(uuid, boolean),
  public.new_combat(uuid)
to authenticated;
