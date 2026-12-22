-- Etapa 1 · Esquema base
-- El cliente solo lee estas tablas; toda escritura pasa por funciones (ver 0300).

create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;  -- no expuesto por la API

create type public.room_status    as enum ('lobby', 'initiative', 'combat');
create type public.combatant_kind as enum ('player', 'ally', 'enemy');
create type public.hp_status      as enum ('ileso', 'herido', 'malherido', 'casi_muerto', 'caido', 'inconsciente');
create type public.die_kind       as enum ('d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100');
create type public.claim_status   as enum ('pending', 'approved', 'rejected');

-- ---------------------------------------------------------------------------
create table public.rooms (
  id                   uuid primary key default gen_random_uuid(),
  name                 text not null check (char_length(name) between 1 and 60),
  -- 4 caracteres sin ambiguos (sin I, L, O, 0, 1)
  code                 text not null unique check (code ~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}$'),
  dm_id                uuid not null references auth.users (id) on delete cascade,
  status               public.room_status not null default 'lobby',
  round                int not null default 0 check (round >= 0),
  current_combatant_id uuid,
  version              bigint not null default 0,
  created_at           timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
create table public.combatants (
  id         uuid primary key default gen_random_uuid(),
  room_id    uuid not null references public.rooms (id) on delete cascade,
  kind       public.combatant_kind not null,
  owner_id   uuid references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 40),
  initiative int,
  init_order int,                    -- posición en el orden (desempates y ajuste manual del DM)
  modifier   int,
  hp         int check (hp >= 0),
  max_hp     int check (max_hp > 0),
  temp_hp    int check (temp_hp >= 0),
  status     public.hp_status not null default 'ileso',
  is_hidden  boolean not null default false,
  created_at timestamptz not null default now(),
  -- En enemigos estos valores viven en enemy_secrets
  constraint enemy_values_null check (
    kind <> 'enemy' or (hp is null and max_hp is null and temp_hp is null and modifier is null)),
  constraint non_enemy_values check (
    kind = 'enemy' or (hp is not null and max_hp is not null and temp_hp is not null
                       and modifier is not null and hp <= max_hp)),
  constraint only_enemies_hidden check (kind = 'enemy' or not is_hidden),
  constraint player_has_owner check (kind <> 'player' or owner_id is not null),
  constraint only_players_owned check (kind = 'player' or owner_id is null)
);
create unique index one_player_per_user on public.combatants (room_id, owner_id) where kind = 'player';
create index combatants_room_idx on public.combatants (room_id);
create index combatants_owner_idx on public.combatants (owner_id);

alter table public.rooms add constraint rooms_current_fk
  foreign key (current_combatant_id) references public.combatants (id) on delete set null;

-- ---------------------------------------------------------------------------
create table public.enemy_secrets (
  combatant_id uuid primary key references public.combatants (id) on delete cascade,
  room_id      uuid not null references public.rooms (id) on delete cascade,  -- para RLS sin joins
  hp           int not null check (hp >= 0),
  max_hp       int not null check (max_hp > 0),
  temp_hp      int not null default 0 check (temp_hp >= 0),
  modifier     int not null,
  check (hp <= max_hp)
);
create index enemy_secrets_room_idx on public.enemy_secrets (room_id);

-- ---------------------------------------------------------------------------
create table public.rolls (
  id            bigint generated always as identity primary key,
  room_id       uuid not null references public.rooms (id) on delete cascade,
  author_id     uuid not null references auth.users (id) on delete cascade,
  combatant_id  uuid references public.combatants (id) on delete set null,
  die           public.die_kind not null,
  result        int not null,
  modifier      int not null default 0,
  total         int not null,
  is_initiative boolean not null default false,
  is_manual     boolean not null default false,  -- dado físico ingresado a mano
  is_secret     boolean not null default false,
  created_at    timestamptz not null default now()
);
create index rolls_room_idx on public.rolls (room_id, created_at desc);

-- ---------------------------------------------------------------------------
create table public.claim_requests (
  id           uuid primary key default gen_random_uuid(),
  room_id      uuid not null references public.rooms (id) on delete cascade,
  combatant_id uuid not null references public.combatants (id) on delete cascade,
  requester_id uuid not null references auth.users (id) on delete cascade,
  status       public.claim_status not null default 'pending',
  created_at   timestamptz not null default now(),
  resolved_at  timestamptz
);
create unique index one_pending_claim on public.claim_requests (combatant_id, requester_id)
  where status = 'pending';
create index claim_requests_room_idx on public.claim_requests (room_id);

-- ---------------------------------------------------------------------------
-- Versión: cualquier cambio en la sala o en sus tablas hijas incrementa rooms.version.
-- Los clientes se suscriben a rooms y recargan la sala cuando cambia.
create function private.rooms_bump_version() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.version = old.version then
    new.version := old.version + 1;
  end if;
  return new;
end $$;

create trigger rooms_version before update on public.rooms
  for each row execute function private.rooms_bump_version();

create function private.child_bump_room() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    update public.rooms set version = version + 1 where id = old.room_id;
  else
    update public.rooms set version = version + 1 where id = new.room_id;
  end if;
  return null;
end $$;

create trigger bump_room after insert or update or delete on public.combatants
  for each row execute function private.child_bump_room();
create trigger bump_room after insert or update or delete on public.enemy_secrets
  for each row execute function private.child_bump_room();
create trigger bump_room after insert or update or delete on public.rolls
  for each row execute function private.child_bump_room();
create trigger bump_room after insert or update or delete on public.claim_requests
  for each row execute function private.child_bump_room();

-- Solo rooms va por Realtime; el resto se lee tras el aviso, filtrado por RLS.
alter publication supabase_realtime add table public.rooms;
