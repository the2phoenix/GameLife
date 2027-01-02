import { describe, expect, it } from 'vitest';
import {
  formatInviteCode,
  normalizeInviteCode,
  redeemMessageForStatus,
  sanitizeFriendProgress,
} from './circleHelpers';

describe('circle helpers', () => {
  it('normalizes and formats 10-char hex invite codes', () => {
    expect(normalizeInviteCode(' a3f09-c27b1 ')).toBe('A3F09C27B1');
    expect(formatInviteCode('a3f09c27b1')).toBe('A3F09-C27B1');
  });

  it('strips unexpected fields from friend progress payload', () => {
    const clean = sanitizeFriendProgress({
      nickname: 'riya',
      level: 10,
      rank: 'D',
      streak: 9,
      best_streak: 21,
      axes: [{ name: 'Body', color: 0, icon: 'dumbbell', score: 82 }],
      achievements: ['first_step', 'week_one'],
      secret_goal: 'NEVER_SHOW',
      notes: 'PRIVATE_NOTE',
    });

    expect(clean).not.toBeNull();
    expect(Object.keys(clean!).sort()).toEqual([
      'achievements',
      'axes',
      'best_streak',
      'level',
      'nickname',
      'rank',
      'streak',
    ]);
    expect(JSON.stringify(clean)).not.toContain('NEVER_SHOW');
    expect(JSON.stringify(clean)).not.toContain('PRIVATE_NOTE');
  });

  it('maps redeem statuses to clear messages', () => {
    expect(redeemMessageForStatus('requested').tone).toBe('success');
    expect(redeemMessageForStatus('self').tone).toBe('warning');
    expect(redeemMessageForStatus('invalid').tone).toBe('danger');
  });
});
