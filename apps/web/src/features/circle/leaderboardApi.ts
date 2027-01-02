import { supabase } from '../../data/supabase';

export type LeaderboardScope = 'global' | 'friends';
export type LeaderboardPeriod = 'all' | 'month' | 'week';

export interface LeaderboardRow {
  rank: number;
  user_id: string;
  nickname: string;
  level: number;
  rank_letter: string;
  xp: number;
  streak: number;
  is_me: boolean;
  is_friend: boolean;
}

export function sanitizeLeaderboardRow(raw: unknown): LeaderboardRow | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  return {
    rank: Number(r.rank ?? 0),
    user_id: String(r.user_id ?? ''),
    nickname: String(r.nickname ?? ''),
    level: Number(r.level ?? 1),
    rank_letter: String(r.rank_letter ?? 'E'),
    xp: Number(r.xp ?? 0),
    streak: Number(r.streak ?? 0),
    is_me: Boolean(r.is_me),
    is_friend: Boolean(r.is_friend),
  };
}

export function buildPodiumOrder(rows: LeaderboardRow[]): {
  first: LeaderboardRow | null;
  second: LeaderboardRow | null;
  third: LeaderboardRow | null;
} {
  return {
    first: rows[0] ?? null,
    second: rows[1] ?? null,
    third: rows[2] ?? null,
  };
}

export async function fetchLeaderboard(
  scope: LeaderboardScope,
  period: LeaderboardPeriod,
  limit = 100,
): Promise<LeaderboardRow[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('get_leaderboard', {
    p_scope: scope,
    p_period: period,
    p_limit: limit,
  });
  if (error) {
    throw new Error('Could not load leaderboard right now.');
  }
  return (Array.isArray(data) ? data : [])
    .map(sanitizeLeaderboardRow)
    .filter((row): row is LeaderboardRow => row !== null);
}

export async function requestFriendByNickname(nickname: string): Promise<string> {
  if (!supabase) {
    throw new Error('Sign in to send friend requests.');
  }
  const { data, error } = await supabase.rpc('request_friend', { p_nickname: nickname });
  if (error) {
    throw new Error(
      error.message.toLowerCase().includes('rate limit')
        ? 'Daily friend request limit reached (10 per day).'
        : 'Could not send friend request.',
    );
  }
  return typeof data === 'string' ? data : 'requested';
}

export async function updateGlobalVisibility(
  userId: string,
  showOnGlobal: boolean,
): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('profiles')
    .update({ show_on_global: showOnGlobal })
    .eq('user_id', userId);
  if (error) {
    throw new Error('Could not update leaderboard visibility.');
  }
}
