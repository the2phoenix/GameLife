import { describe, expect, it } from 'vitest';
import { computeGoalProgress, daysUntilDeadline } from './goals';
import type { GoalRow, LogEventRow, TrackableRow } from '../data/types';

function makeGoal(overrides: Partial<GoalRow>): GoalRow {
  return {
    id: 'g1',
    userId: 'u1',
    categoryId: 'c1',
    title: 'Goal',
    doneWhen: null,
    goalType: 'numeric',
    baseline: 76,
    target: 72,
    unit: 'kg',
    deadline: null,
    status: 'active',
    completedAt: null,
    updatedAt: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

function makeTrackable(overrides: Partial<TrackableRow>): TrackableRow {
  return {
    id: 't1',
    userId: 'u1',
    categoryId: 'c1',
    goalId: 'g1',
    name: 'Trackable',
    kind: 'number',
    mode: 'log_only',
    unit: 'kg',
    floorValue: 0,
    targetValue: 0,
    stretchValue: null,
    minValue: 0,
    maxValue: 300,
    effortWeight: 1,
    isCore: true,
    schedule: 127,
    archived: false,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

describe('goal progress calculations', () => {
  it('computes decreasing numeric goal progress (76 -> 72, latest 74 => 50%)', () => {
    const goal = makeGoal({ goalType: 'numeric', baseline: 76, target: 72, unit: 'kg' });
    const tk = makeTrackable({});
    const ev: LogEventRow = {
      id: 'e1',
      userId: 'u1',
      trackableId: 't1',
      value: 74,
      occurredAt: '2027-01-02T07:00:00Z',
      recordedAt: '2027-01-02T07:00:00Z',
      localDate: '2027-01-02',
      scoreMult: 1,
      voidOf: null,
      createdAt: '2027-01-02T07:00:00Z',
    };
    const res = computeGoalProgress(goal, [tk], [ev], '2027-01-02', 'UTC');
    expect(res.percent).toBe(50);
  });

  it('computes milestone 0% active / 100% done and deadline countdown', () => {
    expect(computeGoalProgress(makeGoal({ goalType: 'milestone', status: 'active' }), [], [], '2027-01-02').percent).toBe(0);
    expect(computeGoalProgress(makeGoal({ goalType: 'milestone', status: 'done' }), [], [], '2027-01-02').percent).toBe(100);
    expect(daysUntilDeadline('2027-01-20', '2027-01-02')).toBe(18);
  });

  it('computes weekly count progress inside the current week', () => {
    const goal = makeGoal({ goalType: 'weekly_count', target: 4 });
    const tk = makeTrackable({ kind: 'tick', mode: 'threshold', floorValue: 1, targetValue: 1 });
    const events: LogEventRow[] = ['2026-12-28', '2026-12-30'].map((d, i) => ({
      id: `e-${i}`,
      userId: 'u1',
      trackableId: 't1',
      value: 1,
      occurredAt: `${d}T09:00:00Z`,
      recordedAt: `${d}T09:00:00Z`,
      localDate: d,
      scoreMult: 1,
      voidOf: null,
      createdAt: `${d}T09:00:00Z`,
    }));
    // 2027-01-02 is Saturday; Monday of that week is 2026-12-28.
    const res = computeGoalProgress(goal, [tk], events, '2027-01-02', 'UTC', 1);
    expect(res.percent).toBe(50);
  });
});
