import { describe, expect, it } from 'vitest';
import { computeCategoryScores, computeNumberLineSeries, computeStreak } from './progress';
import type { CategoryRow, DayResultRow, LogEventRow, TrackableRow } from '../data/types';

function makeTrackable(overrides: Partial<TrackableRow> = {}): TrackableRow {
  return {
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
    maxValue: 100000,
    effortWeight: 1,
    isCore: true,
    schedule: 127,
    archived: false,
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
    ...overrides,
  };
}

function buildDayMap(pattern: Array<'C' | 'M' | 'R'>, endYesterday = '2027-01-01') {
  const map = new Map<string, Pick<DayResultRow, 'coreScheduled' | 'counted'>>();
  const [y, m, d] = endYesterday.split('-').map(Number);
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[pattern.length - 1 - i]!;
    const dt = new Date(Date.UTC(y ?? 2027, (m ?? 1) - 1, (d ?? 1) - i));
    const key = dt.toISOString().slice(0, 10);
    map.set(key, {
      coreScheduled: ch === 'R' ? 0 : 1,
      counted: ch === 'C',
    });
  }
  return map;
}

describe('computeStreak parity vectors', () => {
  it('matches C C M C => 3, grace used', () => {
    const res = computeStreak(buildDayMap(['C', 'C', 'M', 'C']), [], '2027-01-02');
    expect(res.currentStreak).toBe(3);
    expect(res.bestStreak).toBe(3);
    expect(res.recoveryOpen).toBe(false);
  });

  it('matches C C C M M => 0, best 3, recovery open', () => {
    const res = computeStreak(buildDayMap(['C', 'C', 'C', 'M', 'M']), [], '2027-01-02');
    expect(res.currentStreak).toBe(0);
    expect(res.bestStreak).toBe(3);
    expect(res.recoveryOpen).toBe(true);
  });

  it('matches C C C M M C => 1, best 3, comeback unlocked', () => {
    const res = computeStreak(buildDayMap(['C', 'C', 'C', 'M', 'M', 'C']), [], '2027-01-02');
    expect(res.currentStreak).toBe(1);
    expect(res.bestStreak).toBe(3);
    expect(res.comebackEarned).toBe(true);
  });

  it('matches C M R M => 0 (rest day neutral)', () => {
    const res = computeStreak(buildDayMap(['C', 'M', 'R', 'M']), [], '2027-01-02');
    expect(res.currentStreak).toBe(0);
  });
});

describe('computeCategoryScores and line series', () => {
  it('matches 30-day hexagon consistency vector (15 target, 6 floor, 9 missed => 60.0)', () => {
    const cat: CategoryRow = {
      id: 'c1',
      userId: 'u1',
      name: 'Body',
      color: 0,
      icon: 'dumbbell',
      sortOrder: 0,
      archived: false,
      updatedAt: '2026-11-01T00:00:00Z',
    };
    const tk = makeTrackable({
      kind: 'number',
      floorValue: 5,
      targetValue: 10,
      effortWeight: 1,
      createdAt: '2026-11-01T00:00:00Z',
    });

    const events: LogEventRow[] = [];
    for (let i = 0; i < 15; i++) {
      const localDate = new Date(Date.UTC(2027, 0, 2 - i)).toISOString().slice(0, 10);
      events.push({
        id: `t-${i}`,
        userId: 'u1',
        trackableId: 't1',
        value: 10,
        occurredAt: `${localDate}T08:00:00Z`,
        recordedAt: `${localDate}T08:00:00Z`,
        localDate,
        scoreMult: 1,
        voidOf: null,
        createdAt: `${localDate}T08:00:00Z`,
      });
    }
    for (let i = 15; i < 21; i++) {
      const localDate = new Date(Date.UTC(2027, 0, 2 - i)).toISOString().slice(0, 10);
      events.push({
        id: `f-${i}`,
        userId: 'u1',
        trackableId: 't1',
        value: 6,
        occurredAt: `${localDate}T08:00:00Z`,
        recordedAt: `${localDate}T08:00:00Z`,
        localDate,
        scoreMult: 1,
        voidOf: null,
        createdAt: `${localDate}T08:00:00Z`,
      });
    }

    const { axes, calibrating } = computeCategoryScores([cat], [tk], events, '2027-01-02', 'UTC', 30);
    expect(calibrating).toBe(false);
    expect(axes[0]?.score).toBe(60);

    const series = computeNumberLineSeries(tk, events, '2027-01-02', 7, 'UTC');
    expect(series).toHaveLength(7);
    expect(series[6]?.value).toBe(10);
  });
});
