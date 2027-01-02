import { describe, expect, it } from 'vitest';
import {
  categoryFromRemote,
  categoryToRemote,
  eventFromRemote,
  eventToRemote,
  goalFromRemote,
  goalToRemote,
  reviewFromRemote,
  reviewToRemote,
  statsFromRemote,
  trackableFromRemote,
  trackableToRemote,
} from './mappers';

describe('data mappers', () => {
  it('maps categories camelCase <-> snake_case cleanly', () => {
    const remote = categoryToRemote({
      id: 'c1',
      userId: 'u1',
      name: 'Body',
      color: 2,
      icon: 'dumbbell',
      sortOrder: 3,
      archived: false,
      updatedAt: '2027-01-01T00:00:00Z',
    });
    expect(remote.user_id).toBe('u1');
    expect(remote.sort_order).toBe(3);
    expect(remote.created_at).toBeUndefined();

    const local = categoryFromRemote({ ...remote, updated_at: '2027-01-01T00:00:00Z' });
    expect(local.userId).toBe('u1');
    expect(local.sortOrder).toBe(3);
    expect(local.icon).toBe('dumbbell');
  });

  it('maps trackables, goals, reviews, events, and stats cleanly', () => {
    const tkRemote = trackableToRemote({
      id: 't1',
      userId: 'u1',
      categoryId: 'c1',
      goalId: null,
      name: 'Steps',
      kind: 'number',
      mode: 'threshold',
      unit: 'steps',
      floorValue: 6000,
      targetValue: 10000,
      stretchValue: 14000,
      minValue: 0,
      maxValue: 100000,
      effortWeight: 2,
      isCore: true,
      schedule: 127,
      archived: false,
      createdAt: '2027-01-01T00:00:00Z',
      updatedAt: '2027-01-01T00:00:00Z',
    });
    expect(tkRemote.created_at).toBe('2027-01-01T00:00:00Z');
    const tk = trackableFromRemote({
      ...tkRemote,
      created_at: '2027-01-01T00:00:00Z',
      updated_at: '2027-01-01T00:00:00Z',
    });
    expect(tk.floorValue).toBe(6000);
    expect(tk.stretchValue).toBe(14000);
    expect(tk.effortWeight).toBe(2);

    const goal = goalFromRemote({
      ...goalToRemote({
        id: 'g1',
        userId: 'u1',
        categoryId: 'c1',
        title: 'Reach 72 kg',
        doneWhen: 'Weigh-in <= 72',
        goalType: 'numeric',
        baseline: 76,
        target: 72,
        unit: 'kg',
        deadline: '2027-03-22',
        status: 'active',
        completedAt: null,
        updatedAt: '2027-01-01T00:00:00Z',
      }),
      updated_at: '2027-01-01T00:00:00Z',
    });
    expect(goal.goalType).toBe('numeric');
    expect(goal.target).toBe(72);

    const rev = reviewFromRemote({
      ...reviewToRemote({
        id: 'r1',
        userId: 'u1',
        periodStart: '2026-12-28',
        whatBroke: 'Late sleep',
        oneChange: 'Phone outside bedroom',
        createdAt: '2027-01-01T00:00:00Z',
        updatedAt: '2027-01-01T00:00:00Z',
      }),
      created_at: '2027-01-01T00:00:00Z',
      updated_at: '2027-01-01T00:00:00Z',
    });
    expect(rev.oneChange).toBe('Phone outside bedroom');

    const ev = eventFromRemote({
      ...eventToRemote({
        id: 'e1',
        userId: 'u1',
        trackableId: 't1',
        value: 1,
        occurredAt: '2027-01-01T08:00:00Z',
        recordedAt: '2027-01-01T08:00:05Z',
        localDate: '2027-01-01',
        scoreMult: 1,
        voidOf: null,
        createdAt: '2027-01-01T08:00:06Z',
      }),
      local_date: '2027-01-01',
      score_mult: 0.5,
      created_at: '2027-01-01T08:00:06Z',
    });
    expect(ev.scoreMult).toBe(0.5);
    expect(ev.trackableId).toBe('t1');

    const stats = statsFromRemote({
      total_xp: 600,
      level: 4,
      rank_letter: 'E',
      current_streak: 5,
      best_streak: 12,
      grace_used: true,
      recovery_open: false,
      last_counted_date: '2027-01-01',
      event_count: 14,
      updated_at: '2027-01-01T10:00:00Z',
    });
    expect(stats.totalXp).toBe(600);
    expect(stats.graceUsed).toBe(true);
    expect(stats.bestStreak).toBe(12);
  });
});
