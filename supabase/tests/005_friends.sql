begin;
select plan(9);

insert into auth.users (id, email) values
  ('60000000-0000-0000-0000-000000000001', 'f1@example.test'),
  ('60000000-0000-0000-0000-000000000002', 'f2@example.test');
insert into public.profiles (user_id, nickname, timezone) values
  ('60000000-0000-0000-0000-000000000001', 'friend_one', 'UTC'),
  ('60000000-0000-0000-0000-000000000002', 'friend_two', 'UTC');
insert into public.categories (id, user_id, name, color) values
  ('61000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', 'Body', 0);
insert into public.goals (id, user_id, category_id, title, goal_type) values
  ('62000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001',
   '61000000-0000-0000-0000-000000000001', 'PRIVATE_GOAL_XYZ', 'milestone');

-- 1. User 1 creates a 10-char invite code and cannot redeem own code.
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"60000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}', true);
select is(length(public.create_invite()), 10, 'create_invite returns 10-character code');

select is(
  public.redeem_invite((select code from public.invite_codes where owner = '60000000-0000-0000-0000-000000000001' limit 1)),
  'self',
  'cannot redeem own invite code'
);

-- 2. User 2 redeems the code, cannot redeem again, and sees pending request.
select set_config('request.jwt.claims',
  '{"sub":"60000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal1"}', true);
reset role;
select set_config('request.jwt.claims',
  '{"sub":"60000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal1"}', true);
set local role authenticated;
-- Retrieve code via temp check as superuser? Test via SQL helper:
reset role;
create temp table tmp_code on commit drop as
  select code from public.invite_codes where owner = '60000000-0000-0000-0000-000000000001' limit 1;
grant select on tmp_code to authenticated;
set local role authenticated;

select is(public.redeem_invite((select code from tmp_code)), 'requested', 'redeem_invite sends request');
select is(public.redeem_invite((select code from tmp_code)), 'invalid', 'invite code is single-use');

-- 3. User 1 accepts request -> both unlock squad_up.
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"60000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}', true);
select public.respond_friend_request(
  (select friendship_id from public.my_circle() where status = 'pending' limit 1),
  true
);
select ok(
  exists (select 1 from public.user_achievements where achievement_key = 'squad_up'),
  'accepting friend unlocks squad_up'
);

-- 4. User 2 reads friend progress: exact aggregate keys, zero private goal leakage.
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"60000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal1"}', true);
select ok(
  public.get_friend_progress('60000000-0000-0000-0000-000000000001')::text not like '%PRIVATE_GOAL_XYZ%',
  'friend progress never leaks goal text'
);
select is(
  (select jsonb_array_length((public.get_friend_progress('60000000-0000-0000-0000-000000000001')->'axes'))),
  1,
  'friend progress exposes category axis'
);

-- 5. Remove friend blocks friend progress again.
select public.remove_friend('60000000-0000-0000-0000-000000000001');
select throws_ok(
  $$select public.get_friend_progress('60000000-0000-0000-0000-000000000001')$$,
  'P0001', 'not allowed', 'removed friend can no longer view progress'
);

-- 6. Block user prevents new friend requests silently.
select public.block_user('60000000-0000-0000-0000-000000000001');
select set_config('request.jwt.claims',
  '{"sub":"60000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}', true);
select is(public.request_friend('friend_two'), 'requested', 'blocked request answers identically');

select * from finish();
rollback;
