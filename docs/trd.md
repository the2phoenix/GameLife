# Gamelife: Technical Requirements (TRD)

Implementation reference for the coding agent and for review. Read with architecture.md (why), features.md (what) and cybersecurity.md (gates that must pass). The SQL here is the **reference implementation**: run it as migrations in order, then fix by new migrations, never by editing the live database by hand.

---

## 1. Stack

| Layer | Choice |
|---|---|
| Frontend | React, Vite, TypeScript (strict), Tailwind, React Router |
| Local data | Dexie (IndexedDB) |
| Charts | Chart.js (radar and line), lazy-loaded |
| PWA | vite-plugin-pwa (Workbox), `registerType: 'prompt'` |
| Backend | Supabase free plan: Postgres, Auth, RLS, RPC. No Edge Functions, no Realtime in v1 |
| Client library | `@supabase/supabase-js` |
| Tests | Vitest (unit and parity), pgTAP via `supabase test db`, Playwright (e2e), Lighthouse CI |
| CI | GitHub Actions |
| Hosting | Cloudflare Pages (static, with `_headers`) |

Environment variables (build time, all public by nature):

| Name | Meaning |
|---|---|
| `VITE_SUPABASE_URL` | Project URL |
| `VITE_SUPABASE_ANON_KEY` | The anon/publishable key. Public by design. Safe only because every table has RLS. |
| `VITE_TURNSTILE_SITE_KEY` | Cloudflare Turnstile site key |

The `service_role` key and database password never appear in the client, the repository or any prompt to a coding agent.

## 2. Config values

All gameplay constants live in `app_private.app_config` and in one TypeScript constants file that is checked against the SQL by a test. Changing a value means a migration and a client release.

| Key | Value | Meaning |
|---|---|---|
| xp_tier1 / xp_tier2 / xp_tier3 | 10 / 10 / 10 | Base XP for floor, target, stretch |
| daily_xp_cap | 500 | Max XP per local day |
| backfill_full_hours | 48 | Full XP if recorded within this many hours of the event time |
| backfill_half_days | 7 | Half XP if recorded within this many days. Older is stored, not scored. |
| max_events_per_10min | 600 | Per-user insert rate limit (high enough for an offline backlog flush) |

Other fixed rules: level for XP uses cumulative XP `50 × L × (L − 1)`. Rank letters E 1–9, D 10–19, C 20–34, B 35–54, A 55–79, S 80 and up. Row limits per user: 30 categories, 300 goals, 200 trackables, 700 reviews.

## 3. Local data model (Dexie)

```ts
db.version(1).stores({
  meta:          'key',                                  // cursors, user id, last sync
  categories:    'id, sortOrder, archived',
  goals:         'id, categoryId, status',
  trackables:    'id, categoryId, goalId, archived',
  events:        'id, trackableId, localDate, [trackableId+localDate], createdAt',
  outbox:        'id, queuedAt',                         // events not yet accepted by the server
  configOutbox:  '++seq, table, rowId',                  // pending upserts of config rows
  rejected:      'id, reason',                           // events the server refused
  dayResults:    'localDate',
  trackableDays: '[trackableId+localDate], localDate',
  stats:         'key',                                  // single row: level, xp, streak, ...
  achievements:  'key',
  reviews:       'id, periodStart',
});
```

All IDs are UUID v4 created on the device (`crypto.randomUUID()`).

## 4. Sync protocol

**Principles:** idempotent writes, config before events, server numbers win, no Realtime.

### 4.1 Push
1. Order: first drain `configOutbox` (categories, goals, trackables, reviews), then `outbox` (events). Events reference trackables, so the trackable must exist on the server first.
2. Config rows: `upsert(rows, { onConflict: 'id' })`. The server sets `updated_at` itself (last write received wins).
3. Events: batches of at most 50 with `upsert(rows, { onConflict: 'id', ignoreDuplicates: true })`, which sends `Prefer: resolution=ignore-duplicates`. A retry after a lost response can never double-count.
4. Success: delete the batch from `outbox`.
5. Validation error (HTTP 4xx from a trigger): resend the batch one event at a time to find the bad ones, move them to `rejected` with the error text, and show "Needs attention".
6. Network error or 5xx: keep everything and back off 1 s, 2 s, 4 s, up to 60 s. On "rate limit exceeded", wait 60 s.
7. Send `recorded_at` as the device time when the event was recorded. The server clamps it (see the trigger).

### 4.2 Pull
- Config tables: `updated_at >= cursor - 2 minutes`, ordered, paged by 1000, upsert locally by `id`.
- `log_events`: `created_at >= cursor - 2 minutes`, ordered by `(created_at, id)`, deduplicate by `id`. The 2-minute overlap covers transactions that commit late with an earlier timestamp.
- Derived data (`day_results`, `trackable_days`, `user_achievements`): replace the local window from 14 days ago to today by `local_date`, because the server can remove rows when an event is voided. `user_stats`: single row.
- First login on a device: full paged pull, then set the cursors.
- Call `refresh_my_stats()` on app open (rate-limited by the server) so streaks roll over at midnight even if nothing was logged.

### 4.3 Triggers for a sync run
App open, `visibilitychange` to visible, `online` event, every 60 s while visible, and right after a local write when online. Only one run at a time (a lock in memory plus a `navigator.locks` guard across tabs).

### 4.4 Conflict rules
| Data | Rule |
|---|---|
| Events | Union by ID. Never edited. Corrections are void events. |
| Config rows | Last write received by the server wins. |
| Derived data and stats | Server only. The client previews, then replaces. |

## 5. Reference SQL

Run the four blocks as four migrations, in order: `001_schema`, `002_engine`, `003_api`, `004_security`. Names of tables and columns are final. Constants come from the config table.

### 5.1 `001_schema.sql`: tables

```sql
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
```

### 5.2 `002_engine.sql`: scoring, streaks, triggers

```sql
-- ---------- small helpers ----------
create or replace function app_private.level_for_xp(p_xp int)
returns int language sql immutable set search_path = ''
as $$
  -- cumulative XP needed for level L is 50 * L * (L - 1); the case corrects any rounding at exact boundaries
  select greatest(1, case
           when 50 * (g.l + 1) * g.l <= p_xp then g.l + 1
           when 50 * g.l * (g.l - 1) > p_xp then g.l - 1
           else g.l end)
  from (select floor((1 + sqrt(1 + 4.0 * greatest(p_xp, 0) / 50.0)) / 2)::int as l) g
$$;

create or replace function app_private.rank_letter(p_level int)
returns text language sql immutable set search_path = ''
as $$
  select case
    when p_level >= 80 then 'S'
    when p_level >= 55 then 'A'
    when p_level >= 35 then 'B'
    when p_level >= 20 then 'C'
    when p_level >= 10 then 'D'
    else 'E' end
$$;

create or replace function app_private.touch_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end
$$;

create or replace function app_private.forbid_change()
returns trigger language plpgsql set search_path = ''
as $$
begin
  raise exception '% is append-only', tg_table_name;
end
$$;

create or replace function app_private.enforce_row_limit()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_max int := tg_argv[0]::int;
  v_n bigint;
begin
  execute format('select count(*) from %I.%I where user_id = $1', tg_table_schema, tg_table_name)
    into v_n using new.user_id;
  if v_n >= v_max then
    raise exception 'limit reached for %', tg_table_name;
  end if;
  return new;
end
$$;

create or replace function app_private.rate_limit(p_user uuid, p_action text, p_max int, p_window interval)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if random() < 0.02 then
    delete from app_private.rpc_calls c where c.at < now() - interval '2 days';
  end if;
  if (select count(*) from app_private.rpc_calls c
       where c.user_id = p_user and c.action = p_action and c.at > now() - p_window) >= p_max then
    raise exception 'rate limit exceeded';
  end if;
  insert into app_private.rpc_calls (user_id, action) values (p_user, p_action);
end
$$;

-- True if the user has no verified MFA factor, or the session is already aal2.
create or replace function app_private.mfa_ok()
returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f
                     where f.user_id = (select auth.uid()) and f.status = 'verified')
$$;

create or replace function app_private.current_user_checked()
returns uuid language plpgsql stable security definer set search_path = ''
as $$
declare
  v uuid := auth.uid();
begin
  if v is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if not app_private.mfa_ok() then
    raise exception 'mfa required' using errcode = '28000';
  end if;
  return v;
end
$$;

create or replace function app_private.is_friend(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester = a and f.addressee = b) or (f.requester = b and f.addressee = a)))
$$;

-- ---------- profile ----------
create or replace function app_private.profiles_validate()
returns trigger language plpgsql set search_path = ''
as $$
begin
  perform now() at time zone new.timezone;   -- raises for an unknown time zone
  return new;
end
$$;

create or replace function app_private.profiles_after_insert()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.user_stats (user_id) values (new.user_id) on conflict do nothing;
  return null;
end
$$;

-- ---------- event validation and timing ----------
create or replace function app_private.log_events_before_insert()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  t public.trackables%rowtype;
  tgt public.log_events%rowtype;
  v_tz text;
  v_max int := (select c.value::int from app_private.app_config c where c.key = 'max_events_per_10min');
  v_full int := (select c.value::int from app_private.app_config c where c.key = 'backfill_full_hours');
  v_half int := (select c.value::int from app_private.app_config c where c.key = 'backfill_half_days');
  v_clamped boolean := false;
  v_delay interval;
begin
  if new.user_id is null then
    raise exception 'not authenticated';
  end if;
  select p.timezone into v_tz from public.profiles p where p.user_id = new.user_id;
  if v_tz is null then
    raise exception 'profile required';
  end if;

  if (select count(*) from public.log_events e
       where e.user_id = new.user_id and e.created_at > now() - interval '10 minutes') >= v_max then
    raise exception 'rate limit exceeded';
  end if;

  if new.occurred_at > now() + interval '5 minutes' then
    raise exception 'event is in the future';
  end if;
  if new.occurred_at < now() - interval '5 years' then
    raise exception 'event is too old';
  end if;

  -- recorded_at is the device time when the user logged it. Clamp it so a device clock cannot buy XP.
  if new.recorded_at < now() - interval '7 days' then
    v_clamped := true;
    new.recorded_at := now() - interval '7 days';
  end if;
  if new.recorded_at > now() then
    new.recorded_at := now();
  end if;
  if new.recorded_at < new.occurred_at then
    new.recorded_at := new.occurred_at;
  end if;

  if new.void_of is not null then
    select * into tgt from public.log_events e where e.id = new.void_of and e.user_id = new.user_id;
    if not found or tgt.void_of is not null then
      raise exception 'invalid void target';
    end if;
    new.trackable_id := tgt.trackable_id;
    new.value := 0;
    new.local_date := tgt.local_date;
    new.score_mult := 0;
    return new;
  end if;

  select * into t from public.trackables x where x.id = new.trackable_id and x.user_id = new.user_id;
  if not found then
    raise exception 'unknown trackable';
  end if;
  if t.kind = 'tick' and new.value <> 1 then
    raise exception 'invalid value for a tick';
  elsif t.kind = 'counter' and (new.value = 0 or abs(new.value) > t.max_value) then
    raise exception 'value out of range';
  elsif t.kind = 'number' and (new.value < t.min_value or new.value > t.max_value) then
    raise exception 'value out of range';
  end if;

  new.local_date := (new.occurred_at at time zone v_tz)::date;
  v_delay := new.recorded_at - new.occurred_at;
  new.score_mult := case
    when v_clamped then 0
    when v_delay <= make_interval(hours => v_full) then 1
    when v_delay <= make_interval(days => v_half) then 0.5
    else 0 end;
  return new;
end
$$;

-- ---------- scoring of one day ----------
create or replace function app_private.recompute_day(p_user uuid, p_date date)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_tz text := coalesce((select p.timezone from public.profiles p where p.user_id = p_user), 'UTC');
  v_cap int := (select c.value::int from app_private.app_config c where c.key = 'daily_xp_cap');
  v_tier_xp numeric[] := array[
    (select c.value from app_private.app_config c where c.key = 'xp_tier1'),
    (select c.value from app_private.app_config c where c.key = 'xp_tier2'),
    (select c.value from app_private.app_config c where c.key = 'xp_tier3')];
  v_bit int := 1 << (extract(isodow from p_date)::int - 1);
  r record;
  v_value numeric;
  v_mult numeric;
  v_n bigint;
  v_tier int;
  v_sched int := 0;
  v_met int := 0;
  v_total bigint;
begin
  delete from public.xp_ledger l where l.user_id = p_user and l.local_date = p_date;
  delete from public.trackable_days d where d.user_id = p_user and d.local_date = p_date;

  for r in
    select t.id, t.category_id, t.kind, t.mode, t.floor_value, t.target_value, t.stretch_value,
           t.effort_weight, t.is_core, t.archived,
           (t.schedule & v_bit) <> 0 as scheduled,
           (t.created_at at time zone v_tz)::date as created_local
    from public.trackables t
    where t.user_id = p_user
  loop
    -- Day value: tick = max, counter = sum, number = latest. Only scoring (multiplier > 0), unvoided events.
    -- A mixed day uses the lowest multiplier among its events.
    select
      case r.kind
        when 'counter' then coalesce(sum(e.value), 0)
        when 'tick' then coalesce(max(e.value), 0)
        else coalesce((array_agg(e.value order by e.occurred_at desc, e.created_at desc))[1], 0)
      end,
      coalesce(min(e.score_mult), 1),
      count(*)
    into v_value, v_mult, v_n
    from public.live_events e
    where e.user_id = p_user and e.trackable_id = r.id
      and e.local_date = p_date and e.score_mult > 0;

    v_tier := 0;
    if v_n > 0 then
      if r.kind = 'number' and r.mode = 'log_only' then
        v_tier := 2;   -- any entry counts: floor and target
      else
        v_tier := (v_value >= r.floor_value)::int
                + (v_value >= r.target_value)::int
                + (r.stretch_value is not null and v_value >= r.stretch_value)::int;
      end if;

      insert into public.trackable_days (user_id, trackable_id, local_date, value, tier, mult)
      values (p_user, r.id, p_date, v_value, v_tier, v_mult);

      for i in 1 .. v_tier loop
        insert into public.xp_ledger (user_id, trackable_id, local_date, tier, category_id, xp)
        values (p_user, r.id, p_date, i, r.category_id,
                round(v_tier_xp[i] * r.effort_weight * v_mult)::int);
      end loop;
    end if;

    if r.is_core and not r.archived and r.scheduled and r.created_local <= p_date then
      v_sched := v_sched + 1;
      if v_tier >= 1 then
        v_met := v_met + 1;
      end if;
    end if;
  end loop;

  select coalesce(sum(l.xp), 0) into v_total
  from public.xp_ledger l where l.user_id = p_user and l.local_date = p_date;

  insert into public.day_results as d (user_id, local_date, core_scheduled, core_floor_met, counted, xp)
  values (p_user, p_date, v_sched, v_met, v_sched > 0 and v_met = v_sched, least(v_total, v_cap)::int)
  on conflict (user_id, local_date) do update
    set core_scheduled = excluded.core_scheduled,
        core_floor_met = excluded.core_floor_met,
        counted = excluded.counted,
        xp = excluded.xp;
end
$$;

-- ---------- hexagon: consistency per category over the last p_days days ----------
create or replace function app_private.category_scores(p_user uuid, p_days int default 30)
returns table (category_id uuid, name text, color smallint, icon text, score numeric, xp bigint, level int)
language sql stable security definer set search_path = ''
as $$
  with tz as (
    select coalesce((select p.timezone from public.profiles p where p.user_id = p_user), 'UTC') as z
  ),
  today as (
    select (now() at time zone tz.z)::date as d from tz
  ),
  days as (
    select (today.d - g.n) as d from today, generate_series(0, p_days - 1) as g(n)
  ),
  cells as (
    select t.id as trackable_id, t.category_id, t.effort_weight, dd.d
    from public.trackables t
    cross join days dd
    where t.user_id = p_user
      and not t.archived
      and (t.schedule & (1 << (extract(isodow from dd.d)::int - 1))) <> 0
      and dd.d >= (t.created_at at time zone (select z from tz))::date
  ),
  scored as (
    select c.category_id, c.effort_weight,
           case coalesce(td.tier, 0) when 0 then 0.0 when 1 then 0.5 else 1.0 end as s
    from cells c
    left join public.trackable_days td
      on td.user_id = p_user and td.trackable_id = c.trackable_id and td.local_date = c.d
  ),
  agg as (
    select s.category_id, sum(s.effort_weight * s.s) / nullif(sum(s.effort_weight), 0) as score
    from scored s group by s.category_id
  ),
  cat_xp as (
    select l.category_id, sum(l.xp)::bigint as xp
    from public.xp_ledger l where l.user_id = p_user group by l.category_id
  )
  select cat.id, cat.name, cat.color, cat.icon,
         round(coalesce(agg.score, 0) * 100, 1),
         coalesce(cx.xp, 0),
         app_private.level_for_xp(coalesce(cx.xp, 0)::int)
  from public.categories cat
  left join agg on agg.category_id = cat.id
  left join cat_xp cx on cx.category_id = cat.id
  where cat.user_id = p_user and not cat.archived
  order by cat.sort_order, cat.name
$$;

-- ---------- achievements ----------
create or replace function app_private.award_achievements(p_user uuid, p_comeback boolean, p_best_clean int)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  s public.user_stats%rowtype;
  v_tz text := coalesce((select p.timezone from public.profiles p where p.user_id = p_user), 'UTC');
  v_today date := (now() at time zone v_tz)::date;
  v_axes bigint;
  v_min numeric;
  v_maxlvl int;
  v_days bigint;
begin
  select * into s from public.user_stats u where u.user_id = p_user;
  if not found then
    return;
  end if;

  insert into public.user_achievements (user_id, achievement_key)
  select p_user, k.key
  from (values
    ('first_step', s.event_count >= 1),
    ('week_one', s.best_streak >= 7),
    ('iron_month', s.best_streak >= 30),
    ('automatic', s.best_streak >= 66),
    ('flawless_month', p_best_clean >= 28),
    ('comeback', p_comeback),
    ('century', s.event_count >= 100)
  ) as k(key, earned)
  where k.earned
  on conflict do nothing;

  select count(*), min(c.score), coalesce(max(c.level), 0)
    into v_axes, v_min, v_maxlvl
  from app_private.category_scores(p_user, 30) c;

  select count(*) into v_days
  from public.day_results d
  where d.user_id = p_user and d.local_date between v_today - 29 and v_today;

  if v_axes >= 3 and v_days >= 14 and v_min >= 60 then
    insert into public.user_achievements (user_id, achievement_key)
    values (p_user, 'balanced_hexagon') on conflict do nothing;
  end if;
  if v_maxlvl >= 10 then
    insert into public.user_achievements (user_id, achievement_key)
    values (p_user, 'category_master') on conflict do nothing;
  end if;
end
$$;

-- ---------- streaks, level, stats ----------
-- A day counts when every scheduled core trackable reached its floor.
-- One scheduled miss is free (grace). A second scheduled miss in a row resets the streak to 0.
-- Rest days are neutral. The open (current) day is pending until it counts.
create or replace function app_private.refresh_user_stats(p_user uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_tz text := coalesce((select p.timezone from public.profiles p where p.user_id = p_user), 'UTC');
  v_today date := (now() at time zone v_tz)::date;
  v_first date;
  v_day date;
  v_sched int;
  v_counted boolean;
  v_streak int := 0;
  v_best int := 0;
  v_miss int := 0;
  v_clean int := 0;
  v_best_clean int := 0;
  v_recovery boolean := false;
  v_comeback boolean := false;
  v_last date;
  v_xp bigint;
  v_events bigint;
  v_level int;
begin
  select min(d.local_date) into v_first from public.day_results d where d.user_id = p_user;

  if v_first is not null then
    for i in 0 .. (v_today - v_first) loop
      v_day := v_first + i;

      select d.core_scheduled, d.counted into v_sched, v_counted
      from public.day_results d where d.user_id = p_user and d.local_date = v_day;
      if not found then
        select count(*) into v_sched
        from public.trackables t
        where t.user_id = p_user and t.is_core and not t.archived
          and (t.schedule & (1 << (extract(isodow from v_day)::int - 1))) <> 0
          and (t.created_at at time zone v_tz)::date <= v_day;
        v_counted := false;
      end if;

      if v_sched = 0 then
        continue;                         -- rest day: neutral
      elsif v_counted then
        v_streak := v_streak + 1;
        v_miss := 0;
        v_clean := v_clean + 1;
        v_best := greatest(v_best, v_streak);
        v_best_clean := greatest(v_best_clean, v_clean);
        v_last := v_day;
        if v_recovery then
          v_comeback := true;
          v_recovery := false;
        end if;
      elsif v_day = v_today then
        continue;                         -- open day: pending
      else
        v_miss := v_miss + 1;
        v_clean := 0;
        if v_miss >= 2 then
          if v_miss = 2 and v_streak > 0 then
            v_recovery := true;
          end if;
          v_streak := 0;
        end if;
      end if;
    end loop;
  end if;

  select coalesce(sum(d.xp), 0) into v_xp from public.day_results d where d.user_id = p_user;
  select count(*) into v_events from public.live_events e where e.user_id = p_user;
  v_level := app_private.level_for_xp(v_xp::int);

  insert into public.user_stats as s
    (user_id, total_xp, level, rank_letter, current_streak, best_streak,
     grace_used, recovery_open, last_counted_date, event_count, updated_at)
  values
    (p_user, v_xp, v_level, app_private.rank_letter(v_level), v_streak, v_best,
     v_miss = 1, v_recovery, v_last, v_events, now())
  on conflict (user_id) do update
    set total_xp = excluded.total_xp,
        level = excluded.level,
        rank_letter = excluded.rank_letter,
        current_streak = excluded.current_streak,
        best_streak = excluded.best_streak,
        grace_used = excluded.grace_used,
        recovery_open = excluded.recovery_open,
        last_counted_date = excluded.last_counted_date,
        event_count = excluded.event_count,
        updated_at = excluded.updated_at;

  perform app_private.award_achievements(p_user, v_comeback, v_best_clean);
end
$$;

create or replace function app_private.refresh_stale_stats()
returns void language plpgsql security definer set search_path = ''
as $$
declare
  u uuid;
begin
  for u in select s.user_id from public.user_stats s where s.updated_at < now() - interval '20 hours' loop
    perform app_private.refresh_user_stats(u);
  end loop;
end
$$;

-- One statement-level trigger per insert batch: rescore each touched day once, refresh each user once.
create or replace function app_private.log_events_after_insert()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  r record;
begin
  for r in select distinct n.user_id, n.local_date from new_events n
           where n.void_of is not null or n.score_mult > 0 loop
    perform app_private.recompute_day(r.user_id, r.local_date);
  end loop;
  for r in select distinct n.user_id from new_events n loop
    perform app_private.refresh_user_stats(r.user_id);
  end loop;
  return null;
end
$$;

-- ---------- other triggers ----------
create or replace function app_private.goals_before_update()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.status = 'done' and old.status is distinct from 'done' then
    new.completed_at := now();
    insert into public.user_achievements (user_id, achievement_key)
    values (new.user_id, 'goal_getter') on conflict do nothing;
  end if;
  return new;
end
$$;

create or replace function app_private.reviews_after_insert()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_run bigint;
begin
  select count(*) into v_run
  from (
    select r.period_start, row_number() over (order by r.period_start desc) as rn
    from public.reviews r where r.user_id = new.user_id
  ) x
  where x.rn <= 4
    and x.period_start = (select max(r2.period_start) from public.reviews r2 where r2.user_id = new.user_id)
                         - ((x.rn - 1) * 7)::int;
  if v_run = 4 then
    insert into public.user_achievements (user_id, achievement_key)
    values (new.user_id, 'reviewer') on conflict do nothing;
  end if;
  return null;
end
$$;

create trigger profiles_validate before insert or update on public.profiles
  for each row execute function app_private.profiles_validate();
create trigger profiles_after_insert after insert on public.profiles
  for each row execute function app_private.profiles_after_insert();

create trigger categories_touch before insert or update on public.categories
  for each row execute function app_private.touch_updated_at();
create trigger goals_touch before insert or update on public.goals
  for each row execute function app_private.touch_updated_at();
create trigger trackables_touch before insert or update on public.trackables
  for each row execute function app_private.touch_updated_at();
create trigger reviews_touch before insert or update on public.reviews
  for each row execute function app_private.touch_updated_at();

create trigger categories_limit before insert on public.categories
  for each row execute function app_private.enforce_row_limit(30);
create trigger goals_limit before insert on public.goals
  for each row execute function app_private.enforce_row_limit(300);
create trigger trackables_limit before insert on public.trackables
  for each row execute function app_private.enforce_row_limit(200);
create trigger reviews_limit before insert on public.reviews
  for each row execute function app_private.enforce_row_limit(700);

create trigger goals_done before update on public.goals
  for each row execute function app_private.goals_before_update();
create trigger reviews_after_insert after insert on public.reviews
  for each row execute function app_private.reviews_after_insert();

create trigger log_events_before_insert before insert on public.log_events
  for each row execute function app_private.log_events_before_insert();
create trigger log_events_immutable before update on public.log_events
  for each row execute function app_private.forbid_change();
create trigger log_events_after_insert after insert on public.log_events
  referencing new table as new_events
  for each statement execute function app_private.log_events_after_insert();
```

### 5.3 `003_api.sql`: functions the client calls

Every function below is `security definer` with an empty `search_path`, starts with `app_private.current_user_checked()` (authenticated, and MFA-complete if the user enrolled MFA), and returns a fixed, minimal shape.

```sql
-- Leaderboard: ranked by XP, ties by streak then nickname. Top 100 plus the caller's own row.
create or replace function public.get_leaderboard(
  p_scope text default 'global',
  p_period text default 'all',
  p_limit int default 100)
returns table (rank bigint, user_id uuid, nickname text, level int, rank_letter text,
               xp bigint, streak int, is_me boolean, is_friend boolean)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
declare
  v_me uuid := app_private.current_user_checked();
  v_since date;
  v_limit int := least(greatest(coalesce(p_limit, 100), 1), 100);
begin
  if p_scope not in ('global', 'friends') then
    raise exception 'bad scope';
  end if;
  if p_period = 'all' then
    v_since := null;
  elsif p_period = 'month' then
    v_since := date_trunc('month', now() at time zone 'UTC')::date;
  elsif p_period = 'week' then
    v_since := date_trunc('week', now() at time zone 'UTC')::date;   -- weeks start on Monday
  else
    raise exception 'bad period';
  end if;

  return query
  with scored as (
    select p.user_id, p.nickname,
           coalesce(s.level, 1) as lvl,
           coalesce(s.rank_letter, 'E') as rl,
           coalesce(s.current_streak, 0) as stk,
           coalesce((select sum(d.xp) from public.day_results d
                      where d.user_id = p.user_id and (v_since is null or d.local_date >= v_since)), 0)::bigint as pxp
    from public.profiles p
    left join public.user_stats s on s.user_id = p.user_id
    where p.user_id = v_me
       or (p_scope = 'global' and p.show_on_global)
       or (p_scope = 'friends' and app_private.is_friend(v_me, p.user_id))
  ),
  ranked as (
    select row_number() over (order by sc.pxp desc, sc.stk desc, lower(sc.nickname) asc) as rnk, sc.*
    from scored sc
  )
  select r.rnk, r.user_id, r.nickname, r.lvl, r.rl, r.pxp, r.stk,
         r.user_id = v_me, app_private.is_friend(v_me, r.user_id)
  from ranked r
  where r.rnk <= v_limit or r.user_id = v_me
  order by r.rnk;
end
$$;

-- Friend view: aggregates only. No goals, trackable names, values or notes.
create or replace function public.get_friend_progress(p_friend uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  v_me uuid := app_private.current_user_checked();
  v_out jsonb;
begin
  if not app_private.is_friend(v_me, p_friend) then
    raise exception 'not allowed';
  end if;

  select jsonb_build_object(
      'nickname', p.nickname,
      'level', coalesce(s.level, 1),
      'rank', coalesce(s.rank_letter, 'E'),
      'streak', coalesce(s.current_streak, 0),
      'best_streak', coalesce(s.best_streak, 0),
      'axes', coalesce((select jsonb_agg(jsonb_build_object(
                          'name', c.name, 'color', c.color, 'icon', c.icon, 'score', c.score) order by c.name)
                        from app_private.category_scores(p_friend, 30) c), '[]'::jsonb),
      'achievements', coalesce((select jsonb_agg(a.achievement_key order by a.unlocked_at)
                                from public.user_achievements a where a.user_id = p_friend), '[]'::jsonb))
    into v_out
  from public.profiles p
  left join public.user_stats s on s.user_id = p.user_id
  where p.user_id = p_friend;

  return v_out;
end
$$;

-- Friends and pending requests involving the caller.
create or replace function public.my_circle()
returns table (friendship_id uuid, other_id uuid, nickname text, status text, incoming boolean,
               level int, rank_letter text, streak int)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
declare
  v_me uuid := app_private.current_user_checked();
begin
  return query
  select f.id, o.user_id, o.nickname, f.status, (f.addressee = v_me),
         case when f.status = 'accepted' then s.level end,
         case when f.status = 'accepted' then s.rank_letter end,
         case when f.status = 'accepted' then s.current_streak end
  from public.friendships f
  join public.profiles o on o.user_id = case when f.requester = v_me then f.addressee else f.requester end
  left join public.user_stats s on s.user_id = o.user_id
  where (f.requester = v_me or f.addressee = v_me)
    and f.status in ('pending', 'accepted');
end
$$;

create or replace function public.create_invite()
returns text language plpgsql security definer set search_path = ''
as $$
declare
  v_me uuid := app_private.current_user_checked();
  v_code text;
begin
  perform app_private.rate_limit(v_me, 'create_invite', 10, interval '1 day');
  v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  insert into public.invite_codes (code, owner, expires_at)
  values (v_code, v_me, now() + interval '24 hours');
  return v_code;
end
$$;

-- Returns a status instead of raising, so failed attempts still count towards the rate limit.
create or replace function public.redeem_invite(p_code text)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  v_me uuid := app_private.current_user_checked();
  v_inv public.invite_codes%rowtype;
begin
  perform app_private.rate_limit(v_me, 'redeem', 20, interval '1 hour');
  select * into v_inv from public.invite_codes c where c.code = upper(btrim(p_code)) for update;
  if not found or v_inv.used_by is not null or v_inv.expires_at < now() then
    return 'invalid';
  end if;
  if v_inv.owner = v_me then
    return 'self';
  end if;
  update public.invite_codes set used_by = v_me, used_at = now() where code = v_inv.code;
  if not exists (
    select 1 from public.friendships f
    where least(f.requester, f.addressee) = least(v_me, v_inv.owner)
      and greatest(f.requester, f.addressee) = greatest(v_me, v_inv.owner)) then
    insert into public.friendships (requester, addressee) values (v_me, v_inv.owner);
  end if;
  return 'requested';
end
$$;

-- Friend request by nickname (from a leaderboard card). Existing relations and blocks answer the same way.
create or replace function public.request_friend(p_nickname text)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  v_me uuid := app_private.current_user_checked();
  v_other uuid;
begin
  perform app_private.rate_limit(v_me, 'friend_request', 10, interval '1 day');
  select p.user_id into v_other from public.profiles p where lower(p.nickname) = lower(btrim(p_nickname));
  if v_other is null then
    return 'not_found';
  end if;
  if v_other = v_me then
    return 'self';
  end if;
  if not exists (
    select 1 from public.friendships f
    where least(f.requester, f.addressee) = least(v_me, v_other)
      and greatest(f.requester, f.addressee) = greatest(v_me, v_other)) then
    insert into public.friendships (requester, addressee) values (v_me, v_other);
  end if;
  return 'requested';
end
$$;

create or replace function public.respond_friend_request(p_request uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_me uuid := app_private.current_user_checked();
  v_f public.friendships%rowtype;
begin
  select * into v_f from public.friendships f
  where f.id = p_request and f.addressee = v_me and f.status = 'pending' for update;
  if not found then
    raise exception 'request not found';
  end if;
  if p_accept then
    update public.friendships set status = 'accepted', responded_at = now() where id = p_request;
    insert into public.user_achievements (user_id, achievement_key)
    values (v_f.requester, 'squad_up'), (v_me, 'squad_up')
    on conflict do nothing;
  else
    delete from public.friendships where id = p_request;
  end if;
end
$$;

create or replace function public.remove_friend(p_other uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_me uuid := app_private.current_user_checked();
begin
  delete from public.friendships f
  where f.status = 'accepted'
    and ((f.requester = v_me and f.addressee = p_other) or (f.requester = p_other and f.addressee = v_me));
end
$$;

create or replace function public.block_user(p_other uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_me uuid := app_private.current_user_checked();
begin
  if p_other = v_me then
    raise exception 'invalid';
  end if;
  delete from public.friendships f
  where (f.requester = v_me and f.addressee = p_other) or (f.requester = p_other and f.addressee = v_me);
  insert into public.friendships (requester, addressee, status) values (v_me, p_other, 'blocked');
end
$$;

create or replace function public.nickname_available(p_nickname text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  v_me uuid := app_private.current_user_checked();
begin
  perform app_private.rate_limit(v_me, 'nickname_check', 60, interval '1 hour');
  return not exists (select 1 from public.profiles p where lower(p.nickname) = lower(btrim(p_nickname)));
end
$$;

create or replace function public.refresh_my_stats()
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_me uuid := app_private.current_user_checked();
begin
  perform app_private.rate_limit(v_me, 'refresh_stats', 30, interval '1 hour');
  perform app_private.refresh_user_stats(v_me);
end
$$;

create or replace function public.mark_achievements_seen()
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_me uuid := app_private.current_user_checked();
begin
  update public.user_achievements set seen = true where user_id = v_me and not seen;
end
$$;

create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_me uuid := app_private.current_user_checked();
begin
  delete from auth.users where id = v_me;   -- cascades to every table above
end
$$;

-- Keep-alive endpoint: the only function callable without signing in. Returns the time and nothing else.
create or replace function public.ping()
returns timestamptz language sql stable set search_path = ''
as $$ select now() $$;
```

### 5.4 `004_security.sql`: RLS, policies, grants

```sql
-- Default-deny: nothing is exposed unless granted below.
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from public, anon;
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon;

-- The private schema holds config and helpers. Only mfa_ok and current_user_checked are callable (RLS and RPCs use them).
revoke all on schema app_private from public, anon;
grant usage on schema app_private to authenticated;
revoke all on all tables in schema app_private from public, anon, authenticated;
revoke execute on all functions in schema app_private from public, anon, authenticated;
grant execute on function app_private.mfa_ok() to authenticated;

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.goals enable row level security;
alter table public.trackables enable row level security;
alter table public.log_events enable row level security;
alter table public.trackable_days enable row level security;
alter table public.xp_ledger enable row level security;
alter table public.day_results enable row level security;
alter table public.user_stats enable row level security;
alter table public.achievements_catalog enable row level security;
alter table public.user_achievements enable row level security;
alter table public.reviews enable row level security;
alter table public.friendships enable row level security;
alter table public.invite_codes enable row level security;

-- Own-row access. The anon role has no policy anywhere, so it sees nothing.
create policy profiles_select on public.profiles for select to authenticated
  using (user_id = (select auth.uid()));
create policy profiles_insert on public.profiles for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy profiles_update on public.profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy categories_owner on public.categories for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy goals_owner on public.goals for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy trackables_owner on public.trackables for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy reviews_owner on public.reviews for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Events: read own, insert own. There is no update or delete policy and no privilege for either.
create policy log_events_select on public.log_events for select to authenticated
  using (user_id = (select auth.uid()));
create policy log_events_insert on public.log_events for insert to authenticated
  with check (user_id = (select auth.uid()));

-- Derived data: read own only. Written by trigger functions, never by the client.
create policy trackable_days_select on public.trackable_days for select to authenticated
  using (user_id = (select auth.uid()));
create policy xp_ledger_select on public.xp_ledger for select to authenticated
  using (user_id = (select auth.uid()));
create policy day_results_select on public.day_results for select to authenticated
  using (user_id = (select auth.uid()));
create policy user_stats_select on public.user_stats for select to authenticated
  using (user_id = (select auth.uid()));
create policy user_achievements_select on public.user_achievements for select to authenticated
  using (user_id = (select auth.uid()));
create policy achievements_catalog_select on public.achievements_catalog for select to authenticated
  using (true);
create policy friendships_select on public.friendships for select to authenticated
  using (requester = (select auth.uid()) or addressee = (select auth.uid()));
create policy invite_codes_select on public.invite_codes for select to authenticated
  using (owner = (select auth.uid()));

-- Privileges (RLS filters rows, grants limit the verbs).
grant select, insert, update on public.profiles, public.categories, public.goals,
  public.trackables, public.reviews to authenticated;
grant select, insert on public.log_events to authenticated;
grant select on public.live_events, public.trackable_days, public.xp_ledger, public.day_results,
  public.user_stats, public.achievements_catalog, public.user_achievements,
  public.friendships, public.invite_codes to authenticated;

-- RPC access: signed-in users only. ping() is the one public function.
grant execute on function public.get_leaderboard(text, text, int) to authenticated;
grant execute on function public.get_friend_progress(uuid) to authenticated;
grant execute on function public.my_circle() to authenticated;
grant execute on function public.create_invite() to authenticated;
grant execute on function public.redeem_invite(text) to authenticated;
grant execute on function public.request_friend(text) to authenticated;
grant execute on function public.respond_friend_request(uuid, boolean) to authenticated;
grant execute on function public.remove_friend(uuid) to authenticated;
grant execute on function public.block_user(uuid) to authenticated;
grant execute on function public.nickname_available(text) to authenticated;
grant execute on function public.refresh_my_stats() to authenticated;
grant execute on function public.mark_achievements_seen() to authenticated;
grant execute on function public.delete_my_account() to authenticated;
grant execute on function public.ping() to anon, authenticated;

-- If a user enrolled MFA, a password-only (aal1) session reads nothing on any user table.
do $$
declare
  t text;
begin
  foreach t in array array['profiles', 'categories', 'goals', 'trackables', 'log_events', 'reviews',
                           'trackable_days', 'xp_ledger', 'day_results', 'user_stats',
                           'user_achievements', 'friendships', 'invite_codes'] loop
    execute format(
      'create policy %I on public.%I as restrictive to authenticated using (app_private.mfa_ok())',
      t || '_mfa', t);
  end loop;
end
$$;

-- Optional, if pg_cron is available on the free plan. Otherwise call it from a GitHub Actions cron.
-- select cron.schedule('refresh-stale-stats', '7 * * * *', 'select app_private.refresh_stale_stats()');
```

## 6. Client algorithms

These mirror the SQL exactly. They give instant feedback offline. After a sync the server's values replace them.

```ts
export const CFG = { tierXp: [10, 10, 10], dailyCap: 500, fullHours: 48, halfDays: 7 } as const;

// Cumulative XP needed for level L is 50 * L * (L - 1).
export function levelForXp(xp: number): number {
  let l = Math.floor((1 + Math.sqrt(1 + (4 * Math.max(xp, 0)) / 50)) / 2);
  while (50 * (l + 1) * l <= xp) l++;
  while (50 * l * (l - 1) > xp) l--;
  return Math.max(1, l);
}

export function rankLetter(level: number): 'E' | 'D' | 'C' | 'B' | 'A' | 'S' {
  return level >= 80 ? 'S' : level >= 55 ? 'A' : level >= 35 ? 'B' : level >= 20 ? 'C' : level >= 10 ? 'D' : 'E';
}

// Multiplier from the delay between the event time and the time it was recorded.
export function backfillMult(delayHours: number): 1 | 0.5 | 0 {
  return delayHours <= CFG.fullHours ? 1 : delayHours <= CFG.halfDays * 24 ? 0.5 : 0;
}

// Tier reached for one trackable on one day (0 to 3).
export function tierFor(t: Trackable, dayValue: number | null): number {
  if (dayValue === null) return 0;
  if (t.kind === 'number' && t.mode === 'log_only') return 2;
  return Number(dayValue >= t.floor) + Number(dayValue >= t.target) + Number(t.stretch != null && dayValue >= t.stretch);
}

// XP for one trackable-day: the sum of the tiers reached, times effort weight and the day's multiplier.
export const xpForDay = (tier: number, weight: number, mult: number) =>
  Array.from({ length: tier }, (_, i) => Math.round(CFG.tierXp[i] * weight * mult)).reduce((a, b) => a + b, 0);

// Hexagon axis: weighted 30-day consistency. Target or stretch = 1.0, floor only = 0.5, nothing = 0.
// Unscheduled days are excluded. Days before the trackable existed are excluded.
export const tierScore = (tier: number) => (tier === 0 ? 0 : tier === 1 ? 0.5 : 1);
```

The streak function walks the days from the first day with data to today, in the same way as `refresh_user_stats` (rest days skipped, open day pending, one miss free, second consecutive miss resets, recovery quest opens only if a streak was broken).

## 7. Golden test vectors

The same file `tests/vectors.json` is read by Vitest (client) and by a pgTAP test (server). If either side disagrees, the build fails.

| Case | Input | Expected |
|---|---|---|
| level_for_xp | 0 / 99 / 100 / 299 / 300 / 600 / 1000 | 1 / 1 / 2 / 2 / 3 / 4 / 5 |
| rank_letter | levels 9, 10, 19, 20, 34, 35, 54, 55, 79, 80 | E, D, D, C, C, B, B, A, A, S |
| Tick, weight 2, target day | floor + target reached | 40 XP |
| Same, with stretch | floor + target + stretch | 60 XP |
| Weight 1, backfilled 3 days late | multiplier 0.5, floor + target | 10 XP (5 + 5) |
| Weight 1, logged 8 days late | multiplier 0 | stored, 0 XP, no tier |
| Daily cap | raw 600 XP in a day | 500 XP |
| Counter day value | +1, +1, +1, −1 | 2 |
| Number day value | 70.0 then 69.5 later | 69.5 (latest) |
| Hexagon axis | 30 days, 1 daily trackable weight 1: 15 target days, 6 floor-only, 9 none | 60.0 |
| Streak `C C M C` | C counted, M missed | 3 (grace used once) |
| Streak `C C C M M` | | 0, best 3, recovery open |
| Streak `C C C M M C` | | 1, best 3, Comeback unlocked |
| Streak `C M R M` | R rest | 0 (the rest day is neutral, so these are two consecutive scheduled misses) |
| Void | log a tick, then void it | day value 0, XP removed |

## 8. PWA configuration

Manifest (generated by vite-plugin-pwa):

```json
{
  "name": "Gamelife",
  "short_name": "Gamelife",
  "start_url": "/?source=pwa",
  "scope": "/",
  "display": "standalone",
  "orientation": "portrait",
  "background_color": "#05070D",
  "theme_color": "#05070D",
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "/icons/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

Service worker rules:
- Precache the built app shell (HTML, JS, CSS, fonts, icons). Navigation requests fall back to `index.html`.
- **Never cache** requests to the Supabase domain (network only). This avoids stale or leaked authenticated responses.
- `registerType: 'prompt'`: show the update banner (PW-03) and apply on user confirmation. Do not auto-reload while a sync or a sheet is open.
- iOS `<head>`: `apple-touch-icon` (180 px), `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style` = `black-translucent`, `viewport-fit=cover`.

## 9. CI (GitHub Actions)

`ci.yml` on every push and pull request:
1. `npm ci`, lint, typecheck, Vitest (including parity vectors).
2. Start the local Supabase stack, apply migrations from scratch (`supabase db reset`).
3. `supabase test db` (pgTAP: RLS, XP, streaks, leaderboard, friend privacy).
4. **RLS lint:** this query must return zero rows, or the build fails:
   ```sql
   select schemaname, tablename from pg_tables where schemaname = 'public' and not rowsecurity;
   ```
5. Secret scan (gitleaks) and `npm audit --audit-level=high`.
6. Build, then Lighthouse CI against the built site (performance 90 or more, accessibility 95 or more, PWA pass).
7. Playwright e2e: sign in, log offline, reconnect, check XP and the leaderboard.

`keepalive.yml`: cron every 3 days. Calls `POST /rest/v1/rpc/ping` with the anon key (stored as a repository secret) so the free project does not pause.

`backup.yml`: weekly. Dumps the database, encrypts the file (age) and stores it in a private repository or as a private artifact. The backup key is kept outside GitHub. Test a restore once before relying on it. The exact connection method for dumping from the free plan must be checked at build time.

## 10. Testing

| Level | What |
|---|---|
| Unit (Vitest) | Pure functions in `core/` against `vectors.json`. Sync loop with a fake server (duplicates, partial failure, rejection). |
| Database (pgTAP) | RLS (cross-user reads and writes fail), constraints, triggers (range checks, rate limit, void rules), scoring and streak vectors, leaderboard order and tie-breaks, friend-view shape. |
| E2E (Playwright) | Onboarding, logging online and offline, sync after reconnect, friend flow with two browser contexts, export then import. |
| Manual (iPhone) | Install to the home screen, sign in, log offline in airplane mode, reconnect, check safe areas and keyboard, check the install screen. Run before the freeze. |

Example pgTAP test (cross-user isolation):

```sql
begin;
select plan(4);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.test');
insert into public.profiles (user_id, nickname) values
  ('00000000-0000-0000-0000-00000000000a', 'user_a'),
  ('00000000-0000-0000-0000-00000000000b', 'user_b');
insert into public.categories (id, user_id, name, color) values
  ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'Body', 0);

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated","aal":"aal1"}', true);

select is_empty($$select * from public.categories$$, 'B cannot read A categories');
select throws_ok(
  $$insert into public.categories (id, user_id, name, color)
    values (gen_random_uuid(), '00000000-0000-0000-0000-00000000000a', 'Hack', 1)$$,
  '42501', null, 'B cannot insert a row owned by A');
select throws_ok($$delete from public.log_events$$, '42501', null, 'nobody can delete events');
select throws_ok($$select * from public.get_friend_progress('00000000-0000-0000-0000-00000000000a')$$,
  'P0001', 'not allowed', 'B cannot read the friend view of a non-friend');

select * from finish();
rollback;
```

## 11. Known limitations (accepted for v1)

| Limitation | Effect |
|---|---|
| Inactive users' streak on the leaderboard changes only when they open the app or the hourly job runs | Display lag for people who are not using the app anyway |
| A day with mixed backfill multipliers uses the lowest | Slightly conservative XP |
| Changing a trackable's thresholds affects past days only if one of their events is changed later (that day is rescored with the new thresholds) | Rare, and only on days being edited |
| Category XP and level use the uncapped ledger, total XP uses the daily-capped total | Category totals can exceed overall XP on very heavy days |
| Leaderboard week and month use each user's local date compared with UTC calendar boundaries | Up to one day of edge difference near midnight |
| Imported events outside the scoring window are stored and charted but not scored | Import restores data, not XP |
| Streak refresh walks the whole history for a user | Fine at this scale. Add a checkpoint column if it ever gets slow. |
| Events older than 18 months are archived by hand (job not in v1) | Needed only after about a year of use |
| Only one device clock decides `recorded_at` | Honour-based inside the 7-day window. See cybersecurity.md. |

## 12. Definition of done for the technical build

- All four migrations apply cleanly from empty, and `supabase test db` passes.
- The RLS lint query returns zero rows.
- Client and server agree on every vector in section 7.
- The two-user, one-week test from prd.md section 8 passes on real phones.
- All gates in cybersecurity.md section 12 pass.