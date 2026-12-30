-- Gamelife migration 004: RLS, policies, grants (reference: docs/trd.md section 5.4)

-- Default-deny: nothing is exposed unless granted below.
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from public, anon;
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon;

-- The private schema holds config and helpers. Only mfa_ok is callable directly (used by RLS policies).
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
