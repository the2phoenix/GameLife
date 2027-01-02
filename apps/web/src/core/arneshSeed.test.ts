import { describe, expect, it } from 'vitest';
import { validateImportPayload, type GamelifeExport } from '../data/exportImport';
import { computeDaySummary, computeLocalDate, isScheduledOnDate } from './engine';
import { computeCategoryScores } from './progress';
import type { CategoryRow, GoalRow, TrackableRow } from '../data/types';

// seed/ is gitignored; load it optionally so local runs validate the file while CI skips cleanly.
const seedModules = import.meta.glob<GamelifeExport>('../../../../seed/arnesh-plan.json', {
  eager: true,
  import: 'default',
});
const seed = Object.values(seedModules)[0];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe.skipIf(!seed)('seed/arnesh-plan.json validation', () => {
  const getSeed = () => {
    if (!seed) throw new Error('seed/arnesh-plan.json not present');
    return seed;
  };

  it('passes Gamelife v1 import validation with zero events and zero reviews', () => {
    const validated = validateImportPayload(getSeed());
    expect(validated.app).toBe('gamelife');
    expect(validated.version).toBe(1);
    expect(validated.events).toHaveLength(0);
    expect(validated.reviews).toHaveLength(0);
  });

  it('defines 7 unique categories (colours 0-6) and valid UUID links', () => {
    const currentSeed = getSeed();
    const categories = currentSeed.categories as CategoryRow[];
    const goals = currentSeed.goals as GoalRow[];
    const trackables = currentSeed.trackables as TrackableRow[];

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

  it('enforces floor <= target <= stretch, value ranges, weights, core set, schedules, and start dates', () => {
    const currentSeed = getSeed();
    const trackables = currentSeed.trackables as TrackableRow[];
    const goals = currentSeed.goals as GoalRow[];
    expect(trackables).toHaveLength(18);
    expect(goals).toHaveLength(11);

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
      expect(t.effortWeight).toBeGreaterThanOrEqual(1);
      expect(t.effortWeight).toBeLessThanOrEqual(3);
      expect(Number.isNaN(Date.parse(t.createdAt))).toBe(false);
    }

    const byName = new Map(trackables.map((t) => [t.name, t]));
    const goalsByTitle = new Map(goals.map((g) => [g.title, g]));

    // Core set is exactly {Messages sent, Steps}
    const coreNames = trackables.filter((t) => t.isCore).map((t) => t.name).sort();
    expect(coreNames).toEqual(['Messages sent', 'Steps']);
    expect(byName.get('Steps')?.floorValue).toBe(6000);

    // Exact effort weights
    const expectedWeights: Record<string, number> = {
      'Messages sent': 3,
      'Follow-ups sent': 3,
      'Gym session': 2,
      Steps: 2,
      'Reel posted': 2,
      'No feeds before sends': 2,
      'Protein (170 g days)': 2,
      'Protein (146 g days)': 2,
      'Reels recorded and edited': 2,
      'Research and draft prospects': 1,
      'Weigh-in': 1,
      Waist: 1,
      'Lecture revised': 1,
      'Subject summaries written': 1,
      'Attendance checked (75%+)': 1,
      'New conversations this week': 1,
      'Family meal shared': 1,
      'GitHub commit this week': 1,
    };
    for (const [name, weight] of Object.entries(expectedWeights)) {
      expect(byName.get(name)?.effortWeight).toBe(weight);
    }

    // Protein split is disjoint and covers all 7 days
    const p170 = byName.get('Protein (170 g days)');
    const p146 = byName.get('Protein (146 g days)');
    expect(p170?.id).toBe('17c82cb6-4018-4a10-9b22-c6bb27dc3c48');
    expect(p170?.floorValue).toBe(146);
    expect(p170?.targetValue).toBe(170);
    expect(p170?.stretchValue).toBeNull();
    expect(p170?.maxValue).toBe(400);
    expect(p170?.schedule).toBe(117);
    expect(p146?.floorValue).toBe(146);
    expect(p146?.targetValue).toBe(146);
    expect(p146?.stretchValue).toBeNull();
    expect(p146?.maxValue).toBe(400);
    expect(p146?.schedule).toBe(10);
    expect((p170?.schedule ?? 0) | (p146?.schedule ?? 0)).toBe(127);
    expect((p170?.schedule ?? 0) & (p146?.schedule ?? 0)).toBe(0);

    // Other key schedules, ranges, and goal links
    expect(byName.get('Messages sent')?.schedule).toBe(31);
    expect(byName.get('Gym session')?.schedule).toBe(125);
    expect(byName.get('Reel posted')?.schedule).toBe(63);
    expect(byName.get('Reels recorded and edited')?.schedule).toBe(32);
    expect(byName.get('Reels recorded and edited')?.maxValue).toBe(20);
    expect(byName.get('Waist')?.schedule).toBe(64);
    expect(byName.get('Attendance checked (75%+)')?.schedule).toBe(64);
    expect(byName.get('Lecture revised')?.schedule).toBe(31);
    expect(byName.get('Steps')?.maxValue).toBe(60000);
    expect(byName.get('Reel posted')?.goalId).toBe(goalsByTitle.get('Reels posted per week')?.id);

    // New goals
    expect(goalsByTitle.get('Reels posted per week')?.goalType).toBe('weekly_count');
    expect(goalsByTitle.get('Reels posted per week')?.target).toBe(6);
    expect(goalsByTitle.get('Client 2')?.deadline).toBe('2027-07-31');
    expect(goalsByTitle.get('Client 3')?.deadline).toBe('2027-10-31');
    expect(goalsByTitle.get('Post-Holi size phase')?.deadline).toBe('2027-09-30');

    // Exact start dates (local date in Asia/Kolkata)
    const jan11 = new Set([
      'Messages sent',
      'Follow-ups sent',
      'Research and draft prospects',
      'No feeds before sends',
    ]);
    const jan18 = new Set([
      'Reel posted',
      'Reels recorded and edited',
      'Lecture revised',
    ]);
    for (const t of trackables) {
      const startLocal = computeLocalDate(new Date(t.createdAt), 'Asia/Kolkata');
      if (jan11.has(t.name)) {
        expect(startLocal).toBe('2027-01-11');
      } else if (jan18.has(t.name)) {
        expect(startLocal).toBe('2027-01-18');
      } else {
        expect(startLocal).toBe('2027-01-02');
      }
    }
  });

  it('contains no finance/loan/debt/salary terms and no family terms in categories or goals', () => {
    const currentSeed = getSeed();
    const allText = JSON.stringify({
      categories: currentSeed.categories.map((c) => c.name),
      goals: currentSeed.goals.map((g) => ({ title: g.title, doneWhen: g.doneWhen })),
      trackables: currentSeed.trackables.map((t) => t.name),
    }).toLowerCase();

    for (const forbidden of ['loan', 'debt', 'salary', 'finance', 'money']) {
      expect(allText).not.toContain(forbidden);
    }

    const categoryAndGoalText = JSON.stringify({
      categories: currentSeed.categories.map((c) => c.name),
      goals: currentSeed.goals.map((g) => ({ title: g.title, doneWhen: g.doneWhen })),
    }).toLowerCase();
    expect(categoryAndGoalText).not.toContain('family');
  });

  it('shows exact items on Sat 2 Jan and Sun 3 Jan, preserves streak, and calibrates 7 axes', () => {
    const currentSeed = getSeed();
    const categories = currentSeed.categories as CategoryRow[];
    const trackables = currentSeed.trackables as TrackableRow[];

    const visibleOnDate = (dateStr: string) =>
      trackables
        .filter((t) => {
          const createdLocal = computeLocalDate(new Date(t.createdAt), 'Asia/Kolkata');
          return createdLocal <= dateStr && isScheduledOnDate(t.schedule, dateStr);
        })
        .map((t) => t.name)
        .sort();

    // Saturday 2027-01-02
    expect(visibleOnDate('2027-01-02')).toEqual([
      'Gym session',
      'Protein (170 g days)',
      'Steps',
      'Weigh-in',
    ]);

    // Sunday 2027-01-03
    expect(visibleOnDate('2027-01-03')).toEqual([
      'Attendance checked (75%+)',
      'Family meal shared',
      'GitHub commit this week',
      'Gym session',
      'New conversations this week',
      'Protein (170 g days)',
      'Steps',
      'Subject summaries written',
      'Waist',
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
