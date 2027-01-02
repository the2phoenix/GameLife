begin;
select plan(8);

-- Test achievements 1 to 6, goal_getter, and mark_achievements_seen
insert into auth.users (id, email) values
  ('50000000-0000-0000-0000-000000000001', 'ach@example.test');
insert into public.profiles (user_id, nickname, timezone) values
  ('50000000-0000-0000-0000-000000000001', 'ach_hunter', 'UTC');
insert into public.categories (id, user_id, name, color) values
  ('51000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 'Body', 0);
insert into public.trackables (id, user_id, category_id, name, kind, created_at) values
  ('52000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001',
   '51000000-0000-0000-0000-000000000001', 'Train', 'tick', now() - interval '90 days');

-- Seed 1 live event so event_count >= 1 (first_step)
insert into public.log_events (id, user_id, trackable_id, value, occurred_at, recorded_at)
values (gen_random_uuid(), '50000000-0000-0000-0000-000000000001',
        '52000000-0000-0000-0000-000000000001', 1, now() - interval '1 minute', now());

-- Seed 66 clean counted days followed by 2 misses + 1 recovery day
insert into public.day_results (user_id, local_date, core_scheduled, core_floor_met, counted, xp)
select '50000000-0000-0000-0000-000000000001', current_date - g, 1, 1, true, 20
from generate_series(4, 69) g;
insert into public.day_results (user_id, local_date, core_scheduled, core_floor_met, counted, xp) values
  ('50000000-0000-0000-0000-000000000001', current_date - 3, 1, 0, false, 0),
  ('50000000-0000-0000-0000-000000000001', current_date - 2, 1, 0, false, 0),
  ('50000000-0000-0000-0000-000000000001', current_date - 1, 1, 1, true, 20);

select app_private.refresh_user_stats('50000000-0000-0000-0000-000000000001');

select ok(exists (select 1 from public.user_achievements where user_id = '50000000-0000-0000-0000-000000000001' and achievement_key = 'first_step'), 'first_step unlocked');
select ok(exists (select 1 from public.user_achievements where user_id = '50000000-0000-0000-0000-000000000001' and achievement_key = 'week_one'), 'week_one unlocked');
select ok(exists (select 1 from public.user_achievements where user_id = '50000000-0000-0000-0000-000000000001' and achievement_key = 'iron_month'), 'iron_month unlocked');
select ok(exists (select 1 from public.user_achievements where user_id = '50000000-0000-0000-0000-000000000001' and achievement_key = 'automatic'), 'automatic unlocked');
select ok(exists (select 1 from public.user_achievements where user_id = '50000000-0000-0000-0000-000000000001' and achievement_key = 'flawless_month'), 'flawless_month unlocked');
select ok(exists (select 1 from public.user_achievements where user_id = '50000000-0000-0000-0000-000000000001' and achievement_key = 'comeback'), 'comeback unlocked');

-- Goal completion unlocks goal_getter
insert into public.goals (id, user_id, category_id, title, goal_type, status)
values ('53000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001',
        '51000000-0000-0000-0000-000000000001', 'Finish me', 'milestone', 'active');
update public.goals set status = 'done' where id = '53000000-0000-0000-0000-000000000001';
select ok(exists (select 1 from public.user_achievements where user_id = '50000000-0000-0000-0000-000000000001' and achievement_key = 'goal_getter'), 'goal_getter unlocked');

-- mark_achievements_seen clears unseen flags for caller
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"50000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}', true);
select public.mark_achievements_seen();
select is(
  (select count(*)::int from public.user_achievements where not seen),
  0,
  'mark_achievements_seen marks all achievements seen'
);

select * from finish();
rollback;
