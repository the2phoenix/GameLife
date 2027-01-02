import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS_CATALOG, evaluateAchievementKeys } from './achievements';

describe('achievements catalog and rules', () => {
  it('defines all 12 achievements in order', () => {
    expect(ACHIEVEMENTS_CATALOG).toHaveLength(12);
    expect(ACHIEVEMENTS_CATALOG[0]?.key).toBe('first_step');
    expect(ACHIEVEMENTS_CATALOG[11]?.key).toBe('category_master');
  });

  it('unlocks achievements 1 to 6 accurately', () => {
    const empty = evaluateAchievementKeys({
      eventCount: 0,
      bestStreak: 0,
      bestCleanRun: 0,
      comebackEarned: false,
      axesCount: 0,
      daysWithData30: 0,
      minAxisScore: 0,
      consecutiveReviews: 0,
      acceptedFriendsCount: 0,
      completedGoalsCount: 0,
      maxCategoryLevel: 1,
    });
    expect(empty.size).toBe(0);

    const earned = evaluateAchievementKeys({
      eventCount: 100,
      bestStreak: 66,
      bestCleanRun: 28,
      comebackEarned: true,
      axesCount: 3,
      daysWithData30: 14,
      minAxisScore: 60,
      consecutiveReviews: 4,
      acceptedFriendsCount: 1,
      completedGoalsCount: 1,
      maxCategoryLevel: 10,
    });

    for (const def of ACHIEVEMENTS_CATALOG) {
      expect(earned.has(def.key)).toBe(true);
    }
  });

  it('keeps balanced_hexagon locked below thresholds', () => {
    const res = evaluateAchievementKeys({
      eventCount: 20,
      bestStreak: 7,
      bestCleanRun: 7,
      comebackEarned: false,
      axesCount: 3,
      daysWithData30: 14,
      minAxisScore: 59.9,
      consecutiveReviews: 0,
      acceptedFriendsCount: 0,
      completedGoalsCount: 0,
      maxCategoryLevel: 2,
    });
    expect(res.has('first_step')).toBe(true);
    expect(res.has('week_one')).toBe(true);
    expect(res.has('balanced_hexagon')).toBe(false);
  });
});
