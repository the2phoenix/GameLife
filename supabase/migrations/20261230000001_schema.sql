-- Gamelife migration 001: core schema (reference: docs/trd.md section 5.1)

create schema if not exists app_private;

create table app_private.app_config (
  key text primary key,
  value numeric not null
);

insert into app_private.app_config (key, value) values
  ('xp_tier1', 10), ('xp_tier2', 10), ('xp_tier3', 10),
  ('daily_xp_cap', 500),
  ('backfill_full_hours', 48),
  ('backfill_half_days', 7),
  ('max_events_per_10min', 600);

create table app_private.rpc_calls (
  user_id uuid not null references auth.users (id) on delete cascade,
  action text not null,
  at timestamptz not null default now()
);
create index rpc_calls_lookup on app_private.rpc_calls (user_id, action, at);

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null,
  timezone text not null default 'UTC',
  week_start smallint not null default 1 check (week_start in (0, 1)),
  review_weekday smallint not null default 0 check (review_weekday between 0 and 6),
  show_on_global boolean not null default true,
  created_at timestamptz not null default now(),
  constraint nickname_format check (nickname ~ '^[A-Za-z0-9_]{3,20}$')
);
create unique index profiles_nickname_ci on public.profiles (lower(nickname));

create table public.categories (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  color smallint not null check (color between 0 and 7),
  icon text not null default 'star' check (char_length(icon) <= 24),
  sort_order int not null default 0,
  archived boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.goals (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  category_id uuid not null,
  title text not null check (char_length(title) between 1 and 80),
  done_when text check (char_length(done_when) <= 140),
  goal_type text not null check (goal_type in ('numeric', 'milestone', 'weekly_count', 'daily_threshold')),
  baseline numeric,
  target numeric,
  unit text check (char_length(unit) <= 16),
  deadline date,
  status text not null default 'active' check (status in ('active', 'done', 'dropped')),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (category_id, user_id) references public.categories (id, user_id)
);

create table public.trackables (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  category_id uuid not null,
  goal_id uuid,
  name text not null check (char_length(name) between 1 and 40),
  kind text not null check (kind in ('tick', 'counter', 'number')),
  mode text not null default 'threshold' check (mode in ('threshold', 'log_only')),
  unit text check (char_length(unit) <= 16),
  floor_value numeric not null default 1 check (floor_value >= 0),
  target_value numeric not null default 1,
  stretch_value numeric,
  min_value numeric not null default 0,
  max_value numeric not null default 100000,
  effort_weight smallint not null default 1 check (effort_weight between 1 and 3),
  is_core boolean not null default true,
  schedule smallint not null default 127 check (schedule between 0 and 127), -- bit 0 = Monday ... bit 6 = Sunday
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (category_id, user_id) references public.categories (id, user_id),
  foreign key (goal_id, user_id) references public.goals (id, user_id) on delete set null (goal_id),
  check (floor_value <= target_value and (stretch_value is null or stretch_value >= target_value))
);

-- Append-only event log. Corrections are void events (void_of points at the voided event).
create table public.log_events (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  trackable_id uuid not null,
  value numeric not null,
  occurred_at timestamptz not null,
  recorded_at timestamptz not null default now(),
  local_date date not null default current_date,   -- overwritten by the trigger
  score_mult numeric not null default 1,           -- overwritten by the trigger
  void_of uuid references public.log_events (id),
  created_at timestamptz not null default now(),
  foreign key (trackable_id, user_id) references public.trackables (id, user_id) on delete cascade
);
create index log_events_user_created on public.log_events (user_id, created_at, id);
create index log_events_user_date on public.log_events (user_id, local_date);
create index log_events_trackable_day on public.log_events (trackable_id, local_date);
create unique index log_events_one_void on public.log_events (void_of) where void_of is not null;

create view public.live_events with (security_invoker = true) as
  select e.*
  from public.log_events e
  where e.void_of is null
    and not exists (select 1 from public.log_events v where v.void_of = e.id);

-- Derived tables: written only by server functions.
create table public.trackable_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  trackable_id uuid not null,
  local_date date not null,
  value numeric not null,
  tier smallint not null check (tier between 0 and 3),
  mult numeric not null,
  primary key (user_id, trackable_id, local_date),
  foreign key (trackable_id, user_id) references public.trackables (id, user_id) on delete cascade
);

create table public.xp_ledger (
  user_id uuid not null references auth.users (id) on delete cascade,
  trackable_id uuid not null,
  local_date date not null,
  tier smallint not null check (tier between 1 and 3),
  category_id uuid not null,       -- denormalised so history survives a category change
  xp int not null,
  primary key (user_id, trackable_id, local_date, tier),
  foreign key (trackable_id, user_id) references public.trackables (id, user_id) on delete cascade
);
create index xp_ledger_category on public.xp_ledger (user_id, category_id);

create table public.day_results (
  user_id uuid not null references auth.users (id) on delete cascade,
  local_date date not null,
  core_scheduled int not null default 0,
  core_floor_met int not null default 0,
  counted boolean not null default false,
  xp int not null default 0,       -- already capped
  primary key (user_id, local_date)
);

create table public.user_stats (
  user_id uuid primary key references auth.users (id) on delete cascade,
  total_xp int not null default 0,
  level int not null default 1,
  rank_letter text not null default 'E',
  current_streak int not null default 0,
  best_streak int not null default 0,
  grace_used boolean not null default false,
  recovery_open boolean not null default false,
  last_counted_date date,
  event_count int not null default 0,
  updated_at timestamptz not null default now()
);

create table public.achievements_catalog (
  key text primary key,
  name text not null,
  rule text not null,
  sort_order int not null
);
insert into public.achievements_catalog (key, name, rule, sort_order) values
  ('first_step', 'First Step', 'Log anything once', 1),
  ('week_one', 'Week One', 'Reach a 7-day streak', 2),
  ('iron_month', 'Iron Month', 'Reach a 30-day streak', 3),
  ('automatic', 'Automatic', 'Reach a 66-day streak', 4),
  ('flawless_month', 'Flawless Month', '28 scheduled days in a row, all counted, no grace day', 5),
  ('comeback', 'Comeback', 'Complete a recovery quest', 6),
  ('balanced_hexagon', 'Balanced Hexagon', 'Every axis at 60% or more over 30 days (3 or more axes, 14 or more days of data)', 7),
  ('reviewer', 'Reviewer', 'Four weekly reviews in a row', 8),
  ('squad_up', 'Squad Up', 'Make your first friend', 9),
  ('goal_getter', 'Goal Getter', 'Finish a goal', 10),
  ('century', 'Century', 'Log 100 events', 11),
  ('category_master', 'Category Master', 'Reach level 10 in any category', 12);

create table public.user_achievements (
  user_id uuid not null references auth.users (id) on delete cascade,
  achievement_key text not null references public.achievements_catalog (key),
  unlocked_at timestamptz not null default now(),
  seen boolean not null default false,
  primary key (user_id, achievement_key)
);

create table public.reviews (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  period_start date not null,
  what_broke text check (char_length(what_broke) <= 500),
  one_change text check (char_length(one_change) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, period_start)
);

create table public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester uuid not null references auth.users (id) on delete cascade,
  addressee uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'blocked')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (requester <> addressee)
);
create unique index friendships_pair on public.friendships (least(requester, addressee), greatest(requester, addressee));

create table public.invite_codes (
  code text primary key,
  owner uuid not null references auth.users (id) on delete cascade,
  expires_at timestamptz not null,
  used_by uuid references auth.users (id) on delete set null,
  used_at timestamptz
);
