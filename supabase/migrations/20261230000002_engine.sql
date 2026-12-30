-- Gamelife migration 002: scoring, streaks, and triggers (reference: docs/trd.md section 5.2)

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
