begin;
select plan(10);

-- Vector users
insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-000000000001', 'vec1@example.test'),
  ('10000000-0000-0000-0000-000000000002', 'cap@example.test'),
  ('10000000-0000-0000-0000-000000000003', 's1@example.test'),
  ('10000000-0000-0000-0000-000000000004', 's2@example.test'),
  ('10000000-0000-0000-0000-000000000005', 's3@example.test'),
  ('10000000-0000-0000-0000-000000000006', 's4@example.test');

insert into public.profiles (user_id, nickname, timezone) values
  ('10000000-0000-0000-0000-000000000001', 'vec_user', 'UTC'),
  ('10000000-0000-0000-0000-000000000002', 'cap_user', 'UTC'),
  ('10000000-0000-0000-0000-000000000003', 'streak_1', 'UTC'),
  ('10000000-0000-0000-0000-000000000004', 'streak_2', 'UTC'),
  ('10000000-0000-0000-0000-000000000005', 'streak_3', 'UTC'),
  ('10000000-0000-0000-0000-000000000006', 'streak_4', 'UTC');

insert into public.categories (id, user_id, name, color) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Body', 0),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'Cap', 0),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000003', 'S1', 0),
  ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000004', 'S2', 0),
  ('20000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000005', 'S3', 0),
  ('20000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000006', 'S4', 0);

-- Trackables for vector user
insert into public.trackables (id, user_id, category_id, name, kind, floor_value, target_value, stretch_value, min_value, max_value, effort_weight, created_at) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Tick3d', 'tick', 1, 1, null, 0, 1, 1, now() - interval '30 days'),
  ('30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Tick8d', 'tick', 1, 1, null, 0, 1, 1, now() - interval '30 days'),
  ('30000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Counter', 'counter', 1, 2, null, 0, 100, 1, now() - interval '30 days'),
  ('30000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Weight', 'number', 50, 70, 80, 0, 300, 2, now() - interval '30 days');

-- 1. Backfill 3 days late => mult 0.5, weight 1, tick (floor + target) = 10 XP
insert into public.log_events (id, user_id, trackable_id, value, occurred_at, recorded_at)
values ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 1, now() - interval '3 days', now());
select is(
  (select coalesce(sum(xp), 0)::int from public.xp_ledger where trackable_id = '30000000-0000-0000-0000-000000000001'),
  10,
  'backfill 3 days late earns 10 XP (half)'
);

-- 2. Backfill 8 days late => stored with score_mult 0, 0 XP
insert into public.log_events (id, user_id, trackable_id, value, occurred_at, recorded_at)
values ('40000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000002', 1, now() - interval '8 days', now());
select is(
  (select score_mult from public.log_events where id = '40000000-0000-0000-0000-000000000002'),
  0::numeric,
  'backfill 8 days late is stored with multiplier 0'
);

-- 3. Counter day value: +1, +1, +1, -1 => 2
insert into public.log_events (id, user_id, trackable_id, value, occurred_at, recorded_at) values
  (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000003', 1, now() - interval '10 minutes', now()),
  (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000003', 1, now() - interval '9 minutes', now()),
  (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000003', 1, now() - interval '8 minutes', now()),
  (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000003', -1, now() - interval '7 minutes', now());
select is(
  (select value from public.trackable_days where trackable_id = '30000000-0000-0000-0000-000000000003' and local_date = current_date),
  2::numeric,
  'counter day value sums +1,+1,+1,-1 to 2'
);

-- 4. Number day value: 70.0 then 69.5 later => 69.5
insert into public.log_events (id, user_id, trackable_id, value, occurred_at, recorded_at) values
  (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000004', 70.0, now() - interval '5 minutes', now()),
  (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000004', 69.5, now() - interval '2 minutes', now());
select is(
  (select value from public.trackable_days where trackable_id = '30000000-0000-0000-0000-000000000004' and local_date = current_date),
  69.5::numeric,
  'number day value uses latest entry'
);

-- 5. Stretch tier (weight 2) => 60 XP
insert into public.log_events (id, user_id, trackable_id, value, occurred_at, recorded_at)
values (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000004', 85, now() - interval '1 minute', now());
select is(
  (select coalesce(sum(xp), 0)::int from public.xp_ledger where trackable_id = '30000000-0000-0000-0000-000000000004' and local_date = current_date),
  60,
  'stretch tier with weight 2 earns 60 XP'
);

-- 6. Daily cap: 7 trackables x weight 3 x stretch (90 XP each = 630 raw) => 500 capped
insert into public.trackables (id, user_id, category_id, name, kind, floor_value, target_value, stretch_value, effort_weight)
select gen_random_uuid(), '10000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002', 'Cap' || g, 'number', 1, 2, 3, 3
from generate_series(1, 7) g;
insert into public.log_events (id, user_id, trackable_id, value, occurred_at, recorded_at)
select gen_random_uuid(), '10000000-0000-0000-0000-000000000002', t.id, 3, now() - interval '1 minute', now()
from public.trackables t where t.user_id = '10000000-0000-0000-0000-000000000002';
select is(
  (select xp from public.day_results where user_id = '10000000-0000-0000-0000-000000000002' and local_date = current_date),
  500,
  'daily XP is capped at 500'
);

-- 7. Streak C C M C => 3, grace_used = true
insert into public.day_results (user_id, local_date, core_scheduled, core_floor_met, counted, xp) values
  ('10000000-0000-0000-0000-000000000003', current_date - 4, 1, 1, true, 20),
  ('10000000-0000-0000-0000-000000000003', current_date - 3, 1, 1, true, 20),
  ('10000000-0000-0000-0000-000000000003', current_date - 2, 1, 0, false, 0),
  ('10000000-0000-0000-0000-000000000003', current_date - 1, 1, 1, true, 20);
select app_private.refresh_user_stats('10000000-0000-0000-0000-000000000003');
select is((select current_streak from public.user_stats where user_id = '10000000-0000-0000-0000-000000000003'), 3, 'streak CCMC = 3');

-- 8. Streak C C C M M => 0, recovery_open = true
insert into public.day_results (user_id, local_date, core_scheduled, core_floor_met, counted, xp) values
  ('10000000-0000-0000-0000-000000000004', current_date - 5, 1, 1, true, 20),
  ('10000000-0000-0000-0000-000000000004', current_date - 4, 1, 1, true, 20),
  ('10000000-0000-0000-0000-000000000004', current_date - 3, 1, 1, true, 20),
  ('10000000-0000-0000-0000-000000000004', current_date - 2, 1, 0, false, 0),
  ('10000000-0000-0000-0000-000000000004', current_date - 1, 1, 0, false, 0);
select app_private.refresh_user_stats('10000000-0000-0000-0000-000000000004');
select is((select current_streak from public.user_stats where user_id = '10000000-0000-0000-0000-000000000004'), 0, 'streak CCCMM = 0');

-- 9. Streak C C C M M C => 1, comeback unlocked
insert into public.day_results (user_id, local_date, core_scheduled, core_floor_met, counted, xp) values
  ('10000000-0000-0000-0000-000000000005', current_date - 6, 1, 1, true, 20),
  ('10000000-0000-0000-0000-000000000005', current_date - 5, 1, 1, true, 20),
  ('10000000-0000-0000-0000-000000000005', current_date - 4, 1, 1, true, 20),
  ('10000000-0000-0000-0000-000000000005', current_date - 3, 1, 0, false, 0),
  ('10000000-0000-0000-0000-000000000005', current_date - 2, 1, 0, false, 0),
  ('10000000-0000-0000-0000-000000000005', current_date - 1, 1, 1, true, 20);
select app_private.refresh_user_stats('10000000-0000-0000-0000-000000000005');
select ok(
  exists (select 1 from public.user_achievements where user_id = '10000000-0000-0000-0000-000000000005' and achievement_key = 'comeback'),
  'streak CCCMMC unlocks comeback'
);

-- 10. Streak C M R M => 0 (rest day is neutral)
insert into public.day_results (user_id, local_date, core_scheduled, core_floor_met, counted, xp) values
  ('10000000-0000-0000-0000-000000000006', current_date - 4, 1, 1, true, 20),
  ('10000000-0000-0000-0000-000000000006', current_date - 3, 1, 0, false, 0),
  ('10000000-0000-0000-0000-000000000006', current_date - 2, 0, 0, false, 0),
  ('10000000-0000-0000-0000-000000000006', current_date - 1, 1, 0, false, 0);
select app_private.refresh_user_stats('10000000-0000-0000-0000-000000000006');
select is((select current_streak from public.user_stats where user_id = '10000000-0000-0000-0000-000000000006'), 0, 'streak CMRM = 0 (rest day neutral)');

select * from finish();
rollback;
