begin;
select plan(21);

-- 1. Every public table must have RLS enabled (cybersecurity.md gate G1).
select is_empty(
  $$select schemaname, tablename from pg_tables where schemaname = 'public' and not rowsecurity$$,
  'every public table has RLS enabled'
);

-- Seed two users, A and B, as superuser.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.test');
insert into public.profiles (user_id, nickname, timezone) values
  ('00000000-0000-0000-0000-00000000000a', 'user_a', 'UTC'),
  ('00000000-0000-0000-0000-00000000000b', 'user_b', 'UTC');
insert into public.categories (id, user_id, name, color) values
  ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'Body', 0);
insert into public.goals (id, user_id, category_id, title, goal_type) values
  ('20000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a',
   '10000000-0000-0000-0000-00000000000a', 'Secret goal text', 'milestone');
insert into public.trackables (id, user_id, category_id, goal_id, name, kind) values
  ('30000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a',
   '10000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-00000000000a',
   'Secret trackable', 'tick');
insert into public.log_events (id, user_id, trackable_id, value, occurred_at, recorded_at) values
  ('40000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a',
   '30000000-0000-0000-0000-00000000000a', 1, now() - interval '1 minute', now());
insert into public.reviews (id, user_id, period_start, what_broke, one_change) values
  ('50000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a',
   current_date, 'Private reflection', 'One change');

-- 2. Anon role cannot read tables or call protected RPCs, only ping().
set local role anon;
select throws_ok($$select * from public.profiles$$, '42501', null, 'anon cannot read profiles');
select throws_ok($$select * from public.get_leaderboard()$$, '42501', null, 'anon cannot call get_leaderboard');
select lives_ok($$select public.ping()$$, 'anon can call ping()');

-- 3. Authenticated user B cannot read or tamper with user A rows (cybersecurity.md G2, G4, G5).
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated","aal":"aal1"}', true);

select is_empty($$select * from public.profiles where user_id = '00000000-0000-0000-0000-00000000000a'$$,
  'B cannot read A profile');
select is_empty($$select * from public.categories$$, 'B cannot read A categories');
select is_empty($$select * from public.goals$$, 'B cannot read A goals');
select is_empty($$select * from public.trackables$$, 'B cannot read A trackables');
select is_empty($$select * from public.log_events$$, 'B cannot read A events');
select is_empty($$select * from public.reviews$$, 'B cannot read A reviews');

select throws_ok(
  $$insert into public.categories (id, user_id, name, color)
    values (gen_random_uuid(), '00000000-0000-0000-0000-00000000000a', 'Hack', 1)$$,
  '42501', null, 'B cannot insert category owned by A');

select throws_ok(
  $$insert into public.trackables (id, user_id, category_id, name, kind)
    values (gen_random_uuid(), '00000000-0000-0000-0000-00000000000b',
            '10000000-0000-0000-0000-00000000000a', 'Attached', 'tick')$$,
  '23503', null, 'B cannot attach trackable to A category');

select throws_ok(
  $$insert into public.log_events (id, user_id, trackable_id, value, occurred_at, recorded_at)
    values (gen_random_uuid(), '00000000-0000-0000-0000-00000000000b',
            '30000000-0000-0000-0000-00000000000a', 1, now(), now())$$,
  'P0001', 'unknown trackable', 'B cannot log event for A trackable');

select throws_ok(
  $$insert into public.log_events (id, user_id, trackable_id, value, occurred_at, recorded_at, void_of)
    values (gen_random_uuid(), '00000000-0000-0000-0000-00000000000b',
            '30000000-0000-0000-0000-00000000000a', 0, now(), now(),
            '40000000-0000-0000-0000-00000000000a')$$,
  'P0001', 'invalid void target', 'B cannot void A event');

select throws_ok($$delete from public.log_events$$, '42501', null, 'nobody can delete events');
select throws_ok($$update public.log_events set value = 99$$, '42501', null, 'nobody can update events');

select throws_ok(
  $$insert into public.user_stats (user_id, total_xp)
    values ('00000000-0000-0000-0000-00000000000b', 999999)$$,
  '42501', null, 'client cannot write user_stats directly');
select throws_ok(
  $$insert into public.day_results (user_id, local_date, xp)
    values ('00000000-0000-0000-0000-00000000000b', current_date, 999999)$$,
  '42501', null, 'client cannot write day_results directly');

select throws_ok(
  $$select public.get_friend_progress('00000000-0000-0000-0000-00000000000a')$$,
  'P0001', 'not allowed', 'B cannot view non-friend progress');

-- 4. MFA enforcement: once user A verifies TOTP, an aal1 session cannot read data (cybersecurity.md G9).
reset role;
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
values ('90000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a',
        'Test TOTP', 'totp', 'verified', now(), now(), 'JBSWY3DPEHPK3PXP');

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","aal":"aal1"}', true);
select is_empty($$select * from public.categories$$, 'MFA user at aal1 cannot read categories');

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","aal":"aal2"}', true);
select results_eq(
  $$select name from public.categories$$,
  $$values ('Body')$$,
  'MFA user at aal2 can read own categories'
);

select * from finish();
rollback;
