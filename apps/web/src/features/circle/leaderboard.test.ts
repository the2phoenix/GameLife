import { describe, expect, it } from 'vitest';
import { buildPodiumOrder, sanitizeLeaderboardRow } from './leaderboardApi';

describe('leaderboard helpers', () => {
  it('orders podium top 3 cleanly with fallbacks', () => {
    const r1 = sanitizeLeaderboardRow({ rank: 1, user_id: 'u1', nickname: 'riya', level: 10, rank_letter: 'D', xp: 5030, streak: 9, is_me: false, is_friend: true })!;
    const r2 = sanitizeLeaderboardRow({ rank: 2, user_id: 'u2', nickname: 'kabir', level: 9, rank_letter: 'E', xp: 4210, streak: 4, is_me: false, is_friend: false })!;
    const podium = buildPodiumOrder([r1, r2]);
    expect(podium.first?.nickname).toBe('riya');
    expect(podium.second?.nickname).toBe('kabir');
    expect(podium.third).toBeNull();
  });

  it('keeps only allowed leaderboard fields', () => {
    const row = sanitizeLeaderboardRow({
      rank: 1,
      user_id: 'u1',
      nickname: 'arnesh',
      level: 7,
      rank_letter: 'E',
      xp: 2240,
      streak: 12,
      is_me: true,
      is_friend: false,
      email: 'PRIVATE@EMAIL.COM',
    });
    expect(JSON.stringify(row)).not.toContain('PRIVATE@EMAIL.COM');
    expect(row?.xp).toBe(2240);
  });
});
