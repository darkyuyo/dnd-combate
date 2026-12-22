-- Etapa 1 · RLS
-- Funciones auxiliares SECURITY DEFINER: leen sin pasar por RLS y así evitan
-- políticas recursivas (combatants -> combatants).

create function private.is_room_dm(p_room uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.rooms where id = p_room and dm_id = (select auth.uid())
  );
$$;

create function private.is_room_member(p_room uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.rooms where id = p_room and dm_id = (select auth.uid()))
      or exists (select 1 from public.combatants where room_id = p_room and owner_id = (select auth.uid()));
$$;

grant usage on schema private to authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_room_dm(uuid), private.is_room_member(uuid) to authenticated;

alter table public.rooms          enable row level security;
alter table public.combatants     enable row level security;
alter table public.enemy_secrets  enable row level security;
alter table public.rolls          enable row level security;
alter table public.claim_requests enable row level security;

-- Solo lectura desde el cliente: sin políticas de escritura y sin permisos de escritura.
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
grant select on public.rooms, public.combatants, public.enemy_secrets,
                public.rolls, public.claim_requests to authenticated;

alter default privileges in schema public revoke all on tables    from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

create policy rooms_read on public.rooms
  for select to authenticated
  using (private.is_room_member(id));

-- Enemigos ocultos: su fila no llega a los jugadores.
create policy combatants_read on public.combatants
  for select to authenticated
  using (private.is_room_dm(room_id) or (not is_hidden and private.is_room_member(room_id)));

-- Vida, temporales y modificador de enemigos: solo el DM.
create policy enemy_secrets_read on public.enemy_secrets
  for select to authenticated
  using (private.is_room_dm(room_id));

create policy rolls_read on public.rolls
  for select to authenticated
  using (private.is_room_dm(room_id) or (not is_secret and private.is_room_member(room_id)));

create policy claim_requests_read on public.claim_requests
  for select to authenticated
  using (private.is_room_dm(room_id) or requester_id = (select auth.uid()));
