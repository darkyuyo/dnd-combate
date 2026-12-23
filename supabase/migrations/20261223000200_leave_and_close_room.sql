-- Salir de la sala (jugador) y cerrar la sala (DM).
-- Cerrar no borra: marca la sala como 'closed', así el cambio llega por Realtime a todos
-- (un DELETE no les llegaría: dejan de ser miembros) y quien abra el enlace ve que se cerró.

-- ---------------------------------------------------------------------------
-- El jugador quita su personaje de la mesa. Si era su turno, el turno pasa al siguiente
-- (en orden; si era el último, vuelve al primero y empieza otra ronda).
create function public.leave_room(p_room uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.uid();
  r public.rooms;
  c public.combatants;
  v_next uuid;
  v_round int;
begin
  select * into r from public.rooms where id = p_room for update;
  if not found then
    raise exception 'sala_no_encontrada' using errcode = 'P0002';
  end if;
  select * into c from public.combatants
   where room_id = p_room and kind = 'player' and owner_id = v_uid
     for update;
  if not found then
    raise exception 'sin_personaje' using errcode = 'P0002';
  end if;

  if r.current_combatant_id = c.id then
    v_round := r.round;
    select x.id into v_next
      from public.combatants x
      left join public.enemy_secrets s on s.combatant_id = x.id
     where x.room_id = p_room and x.id <> c.id
       and x.init_order is not null and x.init_order > c.init_order
       and not (x.kind = 'enemy' and s.hp = 0)
     order by x.init_order
     limit 1;
    if v_next is null then
      select x.id into v_next
        from public.combatants x
        left join public.enemy_secrets s on s.combatant_id = x.id
       where x.room_id = p_room and x.id <> c.id
         and x.init_order is not null
         and not (x.kind = 'enemy' and s.hp = 0)
       order by x.init_order
       limit 1;
      if v_next is not null then
        v_round := r.round + 1;
      end if;
    end if;
    update public.rooms set current_combatant_id = v_next, round = v_round where id = p_room;
  end if;

  perform private.remove_from_order(c.id);
  delete from public.combatants where id = c.id;
end $$;

-- ---------------------------------------------------------------------------
-- El DM cierra la sala: nadie más puede unirse ni seguir el combate.
create function public.close_room(p_room uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.room_for_dm(p_room);
  update public.rooms set status = 'closed', current_combatant_id = null where id = p_room;
end $$;

-- ---------------------------------------------------------------------------
-- join_room: igual que antes, pero no se puede entrar a una sala cerrada.
create or replace function public.join_room(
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
  if r.status = 'closed' then
    raise exception 'sala_cerrada' using errcode = '55000';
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

-- ---------------------------------------------------------------------------
revoke execute on function public.leave_room(uuid), public.close_room(uuid) from public, anon;
grant execute on function public.leave_room(uuid), public.close_room(uuid) to authenticated;
