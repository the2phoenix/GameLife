-- Gamelife migration 003: RPC API functions (reference: docs/trd.md section 5.3)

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
