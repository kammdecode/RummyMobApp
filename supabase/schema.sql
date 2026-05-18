-- Run this in Supabase SQL editor once your project is created.

create extension if not exists pgcrypto;

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  avatar_url text,
  created_at timestamptz default now()
);

create table if not exists players (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade,
  name text not null,
  photo_url text,
  created_at timestamptz default now()
);
create index if not exists players_owner_idx on players(owner_id);

create table if not exists games (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete set null,
  code text unique not null,
  nickname text not null,
  status text not null default 'active', -- active | completed
  threshold int not null default 240,
  created_at timestamptz default now(),
  completed_at timestamptz
);
create index if not exists games_owner_idx on games(owner_id);
create index if not exists games_status_idx on games(status);

create table if not exists game_players (
  id uuid primary key default gen_random_uuid(),
  game_id uuid references games(id) on delete cascade,
  player_name text not null,
  player_ref uuid references players(id) on delete set null,
  seat int not null,
  eliminated boolean not null default false
);
create index if not exists gp_game_idx on game_players(game_id);

create table if not exists rounds (
  id uuid primary key default gen_random_uuid(),
  game_id uuid references games(id) on delete cascade,
  round_no int not null,
  created_at timestamptz default now(),
  unique(game_id, round_no)
);

create table if not exists round_scores (
  id uuid primary key default gen_random_uuid(),
  round_id uuid references rounds(id) on delete cascade,
  game_player_id uuid references game_players(id) on delete cascade,
  score int not null,
  is_winner boolean not null default false,
  unique(round_id, game_player_id)
);

-- RLS
alter table profiles enable row level security;
alter table players enable row level security;
alter table games enable row level security;
alter table game_players enable row level security;
alter table rounds enable row level security;
alter table round_scores enable row level security;

create policy "profiles self" on profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

create policy "players owner" on players
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- Anyone (including guests via anon key) can read active games by code lookup.
create policy "games read" on games
  for select using (true);
create policy "games owner write" on games
  for insert with check (auth.uid() = owner_id or owner_id is null);
create policy "games owner update" on games
  for update using (auth.uid() = owner_id or owner_id is null);

create policy "gp read" on game_players for select using (true);
create policy "gp write" on game_players for all using (true) with check (true);

create policy "rounds read" on rounds for select using (true);
create policy "rounds write" on rounds for all using (true) with check (true);

create policy "rs read" on round_scores for select using (true);
create policy "rs write" on round_scores for all using (true) with check (true);
