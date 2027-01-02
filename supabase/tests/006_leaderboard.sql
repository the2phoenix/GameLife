begin;
select plan(6);

insert into auth.users (id, email) values
  ('70000000-0000-0000-0000-000000000001', 'lb1@example.test'),
  ('70000000-0000-0000-0000-000000000002', 'lb2@example.test'),
  ('70000000-0000-0000-0000-000000000003', 'lb3@example.test');
insert into public.profiles (user_id, nickname, timezone, show_on_global) values
  ('70000000-0000-0000-0000-000000000001', 'zeta', 'UTC', true),
  ('70000000-0000-0000-0000-000000000002', 'alpha', 'UTC', true),
  ('70000000-0000-0000-0000-000000000003', 'hidden_one', 'UTC', false);

insert into public.day_results (user_id, local_date, core_scheduled, core_floor_met, counted, xp) values
  ('70000000-0000-0000-0000-000000000001', current_date, 1, 1, true, 100),
  ('70000000-0000-0000-0000-000000000002', current_date, 1, 1, true, 100),
  ('70000000-0000-0000-0000-000000000003', current_date, 1, 1, true, 500);

select app_private.refresh_user_stats('70000000-0000-0000-0000-000000000001');
select app_private.refresh_user_stats('70000000-0000-0000-0000-000000000002');
select app_private.refresh_user_stats('70000000-0000-0000-0000-000000000003');

-- Make zeta and alpha friends
insert into public.friendships (requester, addressee, status, responded_at)
values ('70000000-0000-0000-0000-000000000001', '70000000-0000-0000-0000-000000000002', 'accepted', now());

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"70000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}', true);

-- Tie-break by nickname: alpha before zeta
select is(
  (select nickname from public.get_leaderboard('global', 'all', 100) limit 1),
  'alpha',
  'tie breaks alphabetically by nickname'
);
select is(
  (select count(*)::int from public.get_leaderboard('global', 'all', 100) where nickname = 'hidden_one'),
  0,
  'hidden user excluded from others global board'
);
select is(
  (select count(*)::int from public.get_leaderboard('friends', 'all', 100)),
  2,
  'friends board shows caller plus accepted friends'
);

-- Period filter rejects invalid input
select throws_ok(
  $$select * from public.get_leaderboard('global', 'decade', 100)$$,
  'P0001', 'bad period', 'invalid period rejected'
);

-- Hidden user still sees own row on global board
select set_config('request.jwt.claims',
  '{"sub":"70000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal1"}', true);
select is(
  (select count(*)::int from public.get_leaderboard('global', 'all', 100) where nickname = 'hidden_one'),
  1,
  'hidden user still sees own row'
);
select is(
  (select count(*)::int from public.get_leaderboard('global', 'week', 100) where nickname = 'hidden_one' and xp = 500),
  1,
  'week period returns current week XP'
);

select * from finish();
rollback;
