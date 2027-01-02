import { describe, expect, it } from 'vitest';
import seed from '../../../../seed/arnesh-plan.json';
import { validateImportPayload } from '../data/exportImport';
import { computeDaySummary, computeLocalDate, isScheduledOnDate } from './engine';
import { computeCategoryScores } from './progress';
import type { CategoryRow, GoalRow, TrackableRow } from '../data/types';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe('seed/arnesh-plan.json validation', () => {
  it('passes Gamelife v1 import validation with zero events and zero reviews', () => {
    const validated = validateImportPayload(seed);
    expect(validated.app).toBe('gamelife');
    expect(validated.version).toBe(1);
    expect(validated.events).toHaveLength(0);
    expect(validated.reviews).toHaveLength(0);
  });

  it('defines 7 unique categories (colours 0-6) and valid UUID links', () => {
    const categories = seed.categories as CategoryRow[];
    const goals = seed.goals as GoalRow[];
    const trackables = seed.trackables as TrackableRow[];

    expect(categories.length).toBeGreaterThanOrEqual(3);
    expect(categories.length).toBeLessThanOrEqual(8);
    expect(categories.map((c) => c.name)).toEqual([
      'Business',
      'Content',
      'Body',
      'Study',
      'Focus',
      'People',
      'Build',
    ]);
    expect(categories.map((c) => c.color)).toEqual([0, 1, 2, 3, 4, 5, 6]);

    const allIds = [...categories, ...goals, ...trackables].map((r) => r.id);
    expect(new Set(allIds).size).toBe(allIds.length);
    for (const id of allIds) {
      expect(id).toMatch(UUID_RE);
    }

    const catIds = new Set(categories.map((c) => c.id));
    const goalIds = new Set(goals.map((g) => g.id));
    for (const g of goals) {
      expect(catIds.has(g.categoryId)).toBe(true);
    }
    for (const t of trackables) {
      expect(catIds.has(t.categoryId)).toBe(true);
      if (t.goalId !== null) {
        expect(goalIds.has(t.goalId)).toBe(true);
      }
    }
  });

  it('enforces floor <= target <= stretch, value ranges, and valid schedule bitmasks', () => {
    const trackables = seed.trackables as TrackableRow[];
    expect(trackables).toHaveLength(15);

    for (const t of trackables) {
      expect(t.floorValue).toBeGreaterThanOrEqual(0);
      expect(t.floorValue).toBeLessThanOrEqual(t.targetValue);
      if (t.stretchValue !== null) {
        expect(t.stretchValue).toBeGreaterThanOrEqual(t.targetValue);
      }
      expect(t.minValue).toBeLessThanOrEqual(t.maxValue);
      expect(t.minValue).toBeLessThanOrEqual(t.floorValue);
      expect(t.maxValue).toBeGreaterThanOrEqual(t.stretchValue ?? t.targetValue);
      expect(t.schedule).toBeGreaterThanOrEqual(1);
      expect(t.schedule).toBeLessThanOrEqual(127);
      expect(Number.isNaN(Date.parse(t.createdAt))).toBe(false);
    }

    const byName = new Map(trackables.map((t) => [t.name, t]));
    expect(byName.get('Messages sent')?.schedule).toBe(31);
    expect(byName.get('Gym session')?.schedule).toBe(125);
    expect(byName.get('Reel posted')?.schedule).toBe(63);
    expect(byName.get('Waist')?.schedule).toBe(64);
    expect(byName.get('Steps')?.maxValue).toBe(60000);
    expect(byName.get('Protein')?.maxValue).toBe(400);
  });

  it('contains no finance/loan/debt/salary terms and no family terms in categories or goals', () => {
    const allText = JSON.stringify({
      categories: seed.categories.map((c) => c.name),
      goals: seed.goals.map((g) => ({ title: g.title, doneWhen: g.doneWhen })),
      trackables: seed.trackables.map((t) => t.name),
    }).toLowerCase();

    for (const forbidden of ['loan', 'debt', 'salary', 'finance', 'money']) {
      expect(allText).not.toContain(forbidden);
    }

    const categoryAndGoalText = JSON.stringify({
      categories: seed.categories.map((c) => c.name),
      goals: seed.goals.map((g) => ({ title: g.title, doneWhen: g.doneWhen })),
    }).toLowerCase();
    expect(categoryAndGoalText).not.toContain('family');
  });

  it('shows only active weekday items before 11 Jan, preserves streak, and calibrates 7 axes', () => {
    const categories = seed.categories as CategoryRow[];
    const trackables = seed.trackables as TrackableRow[];

    // Check Monday 2027-01-04 (weekday, before 2027-01-11) in Asia/Kolkata
    const monday = '2027-01-04';
    const visibleOnMonday = trackables
      .filter((t) => {
        const createdLocal = computeLocalDate(new Date(t.createdAt), 'Asia/Kolkata');
        return createdLocal <= monday && isScheduledOnDate(t.schedule, monday);
      })
      .map((t) => t.name)
      .sort();

    expect(visibleOnMonday).toEqual([
      'Gym session',
      'Lecture revised',
      'Protein',
      'Steps',
      'Weigh-in',
    ]);

    // Check core count on 2027-01-02 (future-dated Messages sent does NOT count yet)
    const summaryToday = computeDaySummary(trackables, [], '2027-01-02', 'Asia/Kolkata');
    expect(summaryToday.coreScheduled).toBe(1); // Steps only

    // Hexagon shows 7 axes with ghost/calibrating outline (0 events)
    const hex = computeCategoryScores(categories, trackables, [], '2027-01-02', 'Asia/Kolkata', 30);
    expect(hex.axes).toHaveLength(7);
    expect(hex.calibrating).toBe(true);
  });
});
