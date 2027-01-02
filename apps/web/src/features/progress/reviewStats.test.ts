import { describe, expect, it } from 'vitest';
import { computeWeeklyReviewFacts, getReviewPeriodStart } from './reviewStats';
import type { CategoryRow, LogEventRow, TrackableRow } from '../../data/types';

describe('weekly review helpers', () => {
  it('computes Monday week start for Saturday 2027-01-02', () => {
    expect(getReviewPeriodStart('2027-01-02', 1)).toBe('2026-12-28');
    expect(getReviewPeriodStart('2027-01-02', 0)).toBe('2026-12-27');
  });

  it('auto-fills weekly facts (logs count, XP, missed days, hexagon change)', () => {
    const cat: CategoryRow = {
      id: 'c1',
      userId: 'u1',
      name: 'Body',
      color: 0,
      icon: 'dumbbell',
      sortOrder: 0,
      archived: false,
      updatedAt: '2026-12-01T00:00:00Z',
    };
    const tk: TrackableRow = {
      id: 't1',
      userId: 'u1',
      categoryId: 'c1',
      goalId: null,
      name: 'Workout',
      kind: 'tick',
      mode: 'threshold',
      unit: null,
      floorValue: 1,
      targetValue: 1,
      stretchValue: null,
      minValue: 0,
      maxValue: 1,
      effortWeight: 1,
      isCore: true,
      schedule: 127,
      archived: false,
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
    };
    const ev: LogEventRow = {
      id: 'e1',
      userId: 'u1',
      trackableId: 't1',
      value: 1,
      occurredAt: '2027-01-02T08:00:00Z',
      recordedAt: '2027-01-02T08:00:00Z',
      localDate: '2027-01-02',
      scoreMult: 1,
      voidOf: null,
      createdAt: '2027-01-02T08:00:00Z',
    };

    const facts = computeWeeklyReviewFacts([cat], [tk], [ev], '2027-01-02', 'UTC', 1);
    expect(facts.logsCount).toBe(1);
    expect(facts.xpEarned).toBe(20);
    expect(facts.missedDays).toBe(5);
    expect(facts.changes[0]?.name).toBe('Body');
  });
});
