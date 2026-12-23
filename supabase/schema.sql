-- Rings database setup.
-- Paste this whole file into Supabase: SQL Editor > New query > Run.
-- Then run seed.sql the same way to load the tournaments.
-- Safe to run once on a new, empty project.

------------------------------------------------------------------
-- Tables
------------------------------------------------------------------

-- One row per player. Created automatically when someone signs up.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 24),
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

-- One row per tournament (NFL playoffs, men's and women's March Madness).
-- "data" holds the teams, rounds and scoring; "results" holds official winners.
create table public.tournaments (
  id text primary key,
  sort int not null default 0,
  data jsonb not null,
  results jsonb not null default '{}'::jsonb,
  locked boolean not null default false,
  updated_at timestamptz not null default now()
);

-- One row per player per tournament: that player's picks.
create table public.brackets (
  user_id uuid not null references auth.users (id) on delete cascade,
  tournament_id text not null references public.tournaments (id) on delete cascade,
  picks jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, tournament_id)
);

create table public.leagues (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  code text not null unique,
  owner uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.league_members (
  league_id uuid not null references public.leagues (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (league_id, user_id)
);

create index league_members_user_idx on public.league_members (user_id);

------------------------------------------------------------------
-- Helper checks used by the security rules
------------------------------------------------------------------

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from profiles where id = auth.uid()), false);
$$;

create or replace function public.in_league(l uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from league_members where league_id = l and user_id = auth.uid());
$$;

create or replace function public.shares_league(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from league_members a
    join league_members b on a.league_id = b.league_id
    where a.user_id = auth.uid() and b.user_id = u
  );
$$;

create or replace function public.is_locked(t text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select locked from tournaments where id = t), true);
$$;

------------------------------------------------------------------
-- New sign-ups get a profile row
------------------------------------------------------------------

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

------------------------------------------------------------------
-- Security rules (row level security)
------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.tournaments enable row level security;
alter table public.brackets enable row level security;
alter table public.leagues enable row level security;
alter table public.league_members enable row level security;

-- Profiles: signed-in players can see names; each player can change only
-- their own name (never the admin flag).
create policy "profiles readable" on public.profiles
  for select to authenticated using (true);
create policy "own profile insert" on public.profiles
  for insert to authenticated with check (id = auth.uid());
create policy "own profile update" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
revoke insert, update on public.profiles from anon, authenticated;
grant insert (id, name) on public.profiles to authenticated;
grant update (name) on public.profiles to authenticated;

-- Tournaments: anyone can read; only admins can change results, locks or teams.
create policy "tournaments readable" on public.tournaments
  for select to anon, authenticated using (true);
create policy "admins edit tournaments" on public.tournaments
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Brackets: you always see your own. You see a leaguemate's picks only after
-- that tournament locks. You can only change your picks while it's open.
create policy "see brackets" on public.brackets
  for select to authenticated
  using (user_id = auth.uid() or (public.is_locked(tournament_id) and public.shares_league(user_id)));
create policy "save own open bracket" on public.brackets
  for insert to authenticated
  with check (user_id = auth.uid() and not public.is_locked(tournament_id));
create policy "update own open bracket" on public.brackets
  for update to authenticated
  using (user_id = auth.uid() and not public.is_locked(tournament_id))
  with check (user_id = auth.uid() and not public.is_locked(tournament_id));
create policy "delete own open bracket" on public.brackets
  for delete to authenticated
  using (user_id = auth.uid() and not public.is_locked(tournament_id));

-- Leagues: members see their leagues. Creating and joining go through the
-- functions below. The owner can delete a league.
create policy "members see league" on public.leagues
  for select to authenticated using (public.in_league(id));
create policy "owner deletes league" on public.leagues
  for delete to authenticated using (owner = auth.uid());

create policy "members see members" on public.league_members
  for select to authenticated using (public.in_league(league_id));
create policy "leave league" on public.league_members
  for delete to authenticated using (user_id = auth.uid());

------------------------------------------------------------------
-- League functions the app calls
------------------------------------------------------------------

create or replace function public.create_league(p_name text) returns public.leagues
language plpgsql security definer set search_path = public as $$
declare
  c text;
  l leagues;
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if char_length(trim(coalesce(p_name, ''))) = 0 then raise exception 'Give your league a name'; end if;
  loop
    c := '';
    for i in 1..6 loop
      c := c || substr(alphabet, 1 + floor(random() * 32)::int, 1);
    end loop;
    exit when not exists (select 1 from leagues where code = c);
  end loop;
  insert into leagues (name, code, owner) values (left(trim(p_name), 40), c, auth.uid()) returning * into l;
  insert into league_members (league_id, user_id) values (l.id, auth.uid());
  return l;
end;
$$;

create or replace function public.join_league(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  lid uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select id into lid from leagues where code = upper(trim(p_code));
  if lid is null then raise exception 'No league with that code'; end if;
  if (select count(*) from league_members where league_id = lid) >= 500 then
    raise exception 'That league is full';
  end if;
  insert into league_members (league_id, user_id) values (lid, auth.uid()) on conflict do nothing;
  return lid;
end;
$$;

revoke execute on function public.create_league(text) from public, anon;
revoke execute on function public.join_league(text) from public, anon;
grant execute on function public.create_league(text) to authenticated;
grant execute on function public.join_league(text) to authenticated;
