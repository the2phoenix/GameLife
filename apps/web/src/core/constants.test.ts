import { describe, expect, it } from 'vitest';
import { CATEGORY_COLORS, CFG, RANK_THRESHOLDS, ROW_LIMITS } from './constants';

describe('shared config constants', () => {
  it('matches the TRD default XP and backfill values', () => {
    expect(CFG.xpTier1).toBe(10);
    expect(CFG.xpTier2).toBe(10);
    expect(CFG.xpTier3).toBe(10);
    expect(CFG.dailyXpCap).toBe(500);
    expect(CFG.backfillFullHours).toBe(48);
    expect(CFG.backfillHalfDays).toBe(7);
    expect(CFG.maxEventsPer10Min).toBe(600);
  });

  it('defines expected row limits, ranks, and 8 category colours', () => {
    expect(ROW_LIMITS.categories).toBe(30);
    expect(ROW_LIMITS.goals).toBe(300);
    expect(ROW_LIMITS.trackables).toBe(200);
    expect(ROW_LIMITS.reviews).toBe(700);
    expect(RANK_THRESHOLDS[0]).toEqual({ minLevel: 80, rank: 'S' });
    expect(CATEGORY_COLORS).toHaveLength(8);
  });
});
