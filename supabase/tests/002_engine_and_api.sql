begin;
select plan(18);

-- Level curve and rank letters (docs/trd.md section 7)
select is(app_private.level_for_xp(0), 1, 'xp 0 is level 1');
select is(app_private.level_for_xp(99), 1, 'xp 99 is level 1');
select is(app_private.level_for_xp(100), 2, 'xp 100 is level 2');
select is(app_private.level_for_xp(299), 2, 'xp 299 is level 2');
select is(app_private.level_for_xp(300), 3, 'xp 300 is level 3');
select is(app_private.level_for_xp(600), 4, 'xp 600 is level 4');
select is(app_private.level_for_xp(1000), 5, 'xp 1000 is level 5');

select is(app_private.rank_letter(9), 'E', 'level 9 is E');
select is(app_private.rank_letter(10), 'D', 'level 10 is D');
select is(app_private.rank_letter(20), 'C', 'level 20 is C');
select is(app_private.rank_letter(35), 'B', 'level 35 is B');
select is(app_private.rank_letter(55), 'A', 'level 55 is A');
select is(app_private.rank_letter(80), 'S', 'level 80 is S');

-- Seed two users and test invite + nickname + friend privacy + scoring + void
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'alice@example.test'),
  ('00000000-0000-0000-0000-000000000002', 'bob@example.test');
insert into public.profiles (user_id, nickname, timezone) values
  ('00000000-0000-0000-0000-000000000001', 'Alice_01', 'UTC'),
  ('00000000-0000-0000-0000-000000000002', 'Bob_02', 'UTC');
insert into public.categories (id, user_id, name, color) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'Body', 0);
insert into public.goals (id, user_id, category_id, title, goal_type) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001',
   '10000000-0000-0000-0000-000000000001', 'TOP_SECRET_GOAL', 'milestone');
insert into public.trackables (id, user_id, category_id, goal_id, name, kind, effort_weight) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001',
   '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
   'TOP_SECRET_TRACKABLE', 'tick', 2);

-- As Alice: log a tick (weight 2 => floor + target = 40 XP) and check future event rejected
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}', true);

insert into public.log_events (id, trackable_id, value, occurred_at, recorded_at)
values ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 1, now() - interval '1 minute', now());

select is((select total_xp from public.user_stats), 40, 'tick with weight 2 earns 40 XP');
select throws_ok(
  $$insert into public.log_events (id, trackable_id, value, occurred_at, recorded_at)
    values (gen_random_uuid(), '30000000-0000-0000-0000-000000000001', 1, now() + interval '1 hour', now())$$,
  'P0001', 'event is in the future', 'future event is rejected'
);

-- Void removes XP
insert into public.log_events (id, trackable_id, value, occurred_at, recorded_at, void_of)
values (gen_random_uuid(), '30000000-0000-0000-0000-000000000001', 0, now(), now(), '40000000-0000-0000-0000-000000000001');
select is((select total_xp from public.user_stats), 0, 'voiding event removes its XP');

-- Nickname availability is case-insensitive
select is(public.nickname_available('alice_01'), false, 'existing nickname unavailable (case-insensitive)');

-- Friend invite + privacy shape check
reset role;
insert into public.friendships (requester, addressee, status, responded_at)
values ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002', 'accepted', now());

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal1"}', true);

select ok(
  public.get_friend_progress('00000000-0000-0000-0000-000000000001')::text not like '%TOP_SECRET%',
  'friend progress JSON never leaks goal or trackable names'
);

select * from finish();
rollback;
