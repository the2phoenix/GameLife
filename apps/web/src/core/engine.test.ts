import { describe, expect, it } from 'vitest';
import vectors from '../../../../tests/vectors.json';
import {
  backfillMult,
  capDailyXp,
  computeDaySummary,
  computeDayValue,
  computeLocalDate,
  isScheduledOnDate,
  levelForXp,
  liveEventsFor,
  localDateToStartIso,
  rankLetter,
  tierFor,
  tierScore,
  validateEventValue,
  xpBoundsForLevel,
  xpForDay,
} from './engine';
import type { LogEventRow, TrackableRow } from '../data/types';

function makeTrackable(overrides: Partial<TrackableRow> = {}): TrackableRow {
  return {
    id: 't1',
    userId: 'u1',
    categoryId: 'c1',
    goalId: null,
    name: 'Test',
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
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

function makeEvent(overrides: Partial<LogEventRow> = {}): LogEventRow {
  return {
    id: crypto.randomUUID(),
    userId: 'u1',
    trackableId: 't1',
    value: 1,
    occurredAt: '2027-01-01T08:00:00Z',
    recordedAt: '2027-01-01T08:00:00Z',
    localDate: '2027-01-01',
    scoreMult: 1,
    voidOf: null,
    createdAt: '2027-01-01T08:00:00Z',
    ...overrides,
  };
}

describe('core engine parity with tests/vectors.json', () => {
  it('matches levelForXp vectors', () => {
    for (const c of vectors.levelForXp) {
      expect(levelForXp(c.xp)).toBe(c.level);
    }
  });

  it('matches xpBoundsForLevel for level 7 + 140 XP (wireframe example)', () => {
    // Level 7 starts at 50*7*6 = 2100, level 8 at 50*8*7 = 2800 (gap = 700)
    const bounds = xpBoundsForLevel(2240);
    expect(bounds.level).toBe(7);
    expect(bounds.current).toBe(140);
    expect(bounds.needed).toBe(700);
    expect(bounds.remaining).toBe(560);
  });

  it('matches rankLetter vectors', () => {
    for (const c of vectors.rankLetter) {
      expect(rankLetter(c.level)).toBe(c.rank);
    }
  });

  it('matches XP tier, weight, backfill, and daily cap vectors', () => {
    for (const c of vectors.xpCases) {
      expect(xpForDay(c.tier, c.weight, c.mult)).toBe(c.expectedXp);
    }
    expect(capDailyXp(vectors.dailyCap.rawXp)).toBe(vectors.dailyCap.expectedXp);
    for (const b of vectors.backfill) {
      expect(backfillMult(b.delayHours)).toBe(b.mult);
    }
  });

  it('matches counter and number day value vectors', () => {
    const counterEvents = vectors.dayValues.counter.events.map((value) => makeEvent({ value }));
    expect(computeDayValue('counter', counterEvents)).toBe(vectors.dayValues.counter.expected);

    const numberEvents = vectors.dayValues.number.events.map((ev) =>
      makeEvent({ value: ev.value, occurredAt: ev.occurredAt, createdAt: ev.occurredAt }),
    );
    expect(computeDayValue('number', numberEvents)).toBe(vectors.dayValues.number.expected);
  });

  it('matches hexagon axis consistency vector', () => {
    const { targetDays, floorDays, missedDays, expected } = vectors.hexagonAxis;
    const totalScore = targetDays * tierScore(2) + floorDays * tierScore(1) + missedDays * tierScore(0);
    const pct = Math.round((totalScore / (targetDays + floorDays + missedDays)) * 1000) / 10;
    expect(pct).toBe(expected);
  });

  it('handles voids, log-only numbers, schedules, and validation guards', () => {
    const tk = makeTrackable({ effortWeight: 2 });
    const e1 = makeEvent({ id: 'ev-1', value: 1 });
    const v1 = makeEvent({ id: 'ev-void', voidOf: 'ev-1', value: 0, scoreMult: 0 });
    expect(liveEventsFor([e1, v1])).toHaveLength(0);

    const summaryAfterVoid = computeDaySummary([tk], [e1, v1], '2027-01-01', 'UTC');
    expect(summaryAfterVoid.cappedXp).toBe(0);
    expect(summaryAfterVoid.counted).toBe(false);

    const logOnly = makeTrackable({ kind: 'number', mode: 'log_only', floorValue: 0, targetValue: 0 });
    expect(tierFor(logOnly, 72.5)).toBe(2);

    // 2027-01-04 is a Monday (bit 0 = 1)
    expect(isScheduledOnDate(1, '2027-01-04')).toBe(true);
    expect(isScheduledOnDate(1, '2027-01-05')).toBe(false);

    expect(validateEventValue(makeTrackable({ kind: 'tick' }), 2)).not.toBeNull();
    expect(validateEventValue(makeTrackable({ kind: 'counter', maxValue: 50 }), 0)).not.toBeNull();
    expect(validateEventValue(makeTrackable({ kind: 'number', minValue: 0, maxValue: 200 }), 250)).not.toBeNull();
  });

  it('converts local start dates into timezone-safe ISO timestamps', () => {
    for (const tz of ['UTC', 'Asia/Kolkata', 'America/Los_Angeles', 'Pacific/Kiritimati', 'Etc/GMT+12']) {
      const iso = localDateToStartIso('2027-01-11', tz);
      expect(computeLocalDate(new Date(iso), tz)).toBe('2027-01-11');
    }
  });
});
