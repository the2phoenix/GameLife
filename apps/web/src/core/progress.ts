import {
  computeDaySummary,
  computeLocalDate,
  isScheduledOnDate,
  levelForXp,
  shiftLocalDate,
  tierScore,
  xpForDay,
  type DaySummaryPreview,
} from './engine';
import type { CategoryRow, DayResultRow, LogEventRow, TrackableRow } from '../data/types';

export interface StreakResult {
  currentStreak: number;
  bestStreak: number;
  graceUsed: boolean;
  recoveryOpen: boolean;
  comebackEarned: boolean;
  bestCleanRun: number;
  lastCountedDate: string | null;
}

/**
 * Mirrors app_private.refresh_user_stats in supabase/migrations/20261230000002_engine.sql.
 * Walks from the earliest day result to todayLocal:
 * - rest days (coreScheduled === 0) are neutral
 * - open today (not yet counted) is pending
 * - one missed scheduled day is free (grace)
 * - second consecutive missed scheduled day resets streak to 0 and opens recovery quest if streak > 0
 */
export function computeStreak(
  dayMap: Map<string, Pick<DayResultRow, 'coreScheduled' | 'counted'>>,
  trackables: TrackableRow[],
  todayLocal: string,
  timeZone = 'UTC',
): StreakResult {
  const dates = Array.from(dayMap.keys()).sort();
  const firstDate = dates[0];

  if (!firstDate || firstDate > todayLocal) {
    return {
      currentStreak: 0,
      bestStreak: 0,
      graceUsed: false,
      recoveryOpen: false,
      comebackEarned: false,
      bestCleanRun: 0,
      lastCountedDate: null,
    };
  }

  let streak = 0;
  let best = 0;
  let miss = 0;
  let clean = 0;
  let bestClean = 0;
  let recovery = false;
  let comeback = false;
  let lastCountedDate: string | null = null;

  let cursor = firstDate;
  while (cursor <= todayLocal) {
    const existing = dayMap.get(cursor);
    let coreScheduled: number;
    let counted: boolean;

    if (existing) {
      coreScheduled = existing.coreScheduled;
      counted = existing.counted;
    } else {
      coreScheduled = trackables.filter((t) => {
        if (!t.isCore || t.archived) return false;
        if (!isScheduledOnDate(t.schedule, cursor)) return false;
        const createdLocal = computeLocalDate(new Date(t.createdAt), timeZone);
        return createdLocal <= cursor;
      }).length;
      counted = false;
    }

    if (coreScheduled === 0) {
      cursor = shiftLocalDate(cursor, 1);
      continue;
    }

    if (counted) {
      streak += 1;
      miss = 0;
      clean += 1;
      best = Math.max(best, streak);
      bestClean = Math.max(bestClean, clean);
      lastCountedDate = cursor;
      if (recovery) {
        comeback = true;
        recovery = false;
      }
    } else if (cursor === todayLocal) {
      cursor = shiftLocalDate(cursor, 1);
      continue;
    } else {
      miss += 1;
      clean = 0;
      if (miss >= 2) {
        if (miss === 2 && streak > 0) {
          recovery = true;
        }
        streak = 0;
      }
    }

    cursor = shiftLocalDate(cursor, 1);
  }

  return {
    currentStreak: streak,
    bestStreak: best,
    graceUsed: miss === 1,
    recoveryOpen: recovery,
    comebackEarned: comeback,
    bestCleanRun: bestClean,
    lastCountedDate,
  };
}

export interface TrackableScoreBreakdown {
  trackableId: string;
  name: string;
  score: number; // 0..100
  scheduledDays: number;
  xp: number;
}

export interface CategoryScore {
  categoryId: string;
  name: string;
  color: number;
  icon: string;
  score: number; // 0..100, 1 decimal
  xp: number;
  level: number;
  trackables: TrackableScoreBreakdown[];
}

/**
 * Mirrors app_private.category_scores(p_user, p_days) in 002_engine.sql.
 * Target or stretch = 1.0, floor only = 0.5, none = 0.0, weighted by effortWeight.
 */
export function computeCategoryScores(
  categories: CategoryRow[],
  trackables: TrackableRow[],
  events: LogEventRow[],
  todayLocal: string,
  timeZone = 'UTC',
  daysCount = 30,
): { axes: CategoryScore[]; activeDaysWithData: number; calibrating: boolean } {
  const activeCategories = [...categories]
    .filter((cat) => !cat.archived)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));

  const activeTrackables = trackables.filter((t) => !t.archived);

  // Precompute day summaries for the trailing window.
  const summaries: DaySummaryPreview[] = [];
  const daysWithEvents = new Set<string>();
  for (let offset = 0; offset < daysCount; offset++) {
    const localDate = shiftLocalDate(todayLocal, -offset);
    const summary = computeDaySummary(activeTrackables, events, localDate, timeZone);
    summaries.push(summary);
    for (const entry of summary.byTrackable.values()) {
      if (entry.hasAnyEvents) {
        daysWithEvents.add(localDate);
      }
    }
  }

  // Also count total distinct days with any recorded event for the 3-day calibrating state (PG-03).
  const allDataDates = new Set<string>();
  for (const ev of events) {
    if (ev.voidOf === null) {
      allDataDates.add(ev.localDate);
    }
  }

  // Build category XP from all scoring live events (uncapped per-category ledger, mirroring SQL).
  const catXpMap = new Map<string, number>();
  const tkXpMap = new Map<string, number>();
  const allDates = new Set<string>();
  for (const ev of events) {
    if (ev.voidOf === null && ev.scoreMult > 0) {
      allDates.add(ev.localDate);
    }
  }
  for (const localDate of allDates) {
    const summary = computeDaySummary(activeTrackables, events, localDate, timeZone);
    for (const tk of activeTrackables) {
      const entry = summary.byTrackable.get(tk.id);
      if (entry && entry.tier > 0) {
        const xp = xpForDay(entry.tier, tk.effortWeight, entry.mult);
        catXpMap.set(tk.categoryId, (catXpMap.get(tk.categoryId) ?? 0) + xp);
        tkXpMap.set(tk.id, (tkXpMap.get(tk.id) ?? 0) + xp);
      }
    }
  }

  const axes: CategoryScore[] = activeCategories.map((cat) => {
    const catTrackables = activeTrackables.filter((t) => t.categoryId === cat.id);
    let catWeightedSum = 0;
    let catWeightTotal = 0;

    const breakdown: TrackableScoreBreakdown[] = catTrackables.map((tk) => {
      const createdLocal = computeLocalDate(new Date(tk.createdAt), timeZone);
      let tkWeightedSum = 0;
      let tkWeightTotal = 0;
      let scheduledDays = 0;

      for (const summary of summaries) {
        if (summary.localDate < createdLocal) continue;
        if (!isScheduledOnDate(tk.schedule, summary.localDate)) continue;
        const entry = summary.byTrackable.get(tk.id);
        const s = tierScore(entry?.tier ?? 0);
        tkWeightedSum += tk.effortWeight * s;
        tkWeightTotal += tk.effortWeight;
        catWeightedSum += tk.effortWeight * s;
        catWeightTotal += tk.effortWeight;
        scheduledDays += 1;
      }

      const tkScore =
        tkWeightTotal > 0 ? Math.round((tkWeightedSum / tkWeightTotal) * 1000) / 10 : 0;

      return {
        trackableId: tk.id,
        name: tk.name,
        score: tkScore,
        scheduledDays,
        xp: tkXpMap.get(tk.id) ?? 0,
      };
    });

    const catScore =
      catWeightTotal > 0 ? Math.round((catWeightedSum / catWeightTotal) * 1000) / 10 : 0;
    const catXp = catXpMap.get(cat.id) ?? 0;

    return {
      categoryId: cat.id,
      name: cat.name,
      color: cat.color,
      icon: cat.icon,
      score: catScore,
      xp: catXp,
      level: levelForXp(catXp),
      trackables: breakdown,
    };
  });

  const activeDaysWithData = Math.max(daysWithEvents.size, allDataDates.size);
  return {
    axes,
    activeDaysWithData,
    calibrating: activeDaysWithData < 3,
  };
}

export interface LinePoint {
  date: string;
  value: number | null;
}

export function computeNumberLineSeries(
  trackable: TrackableRow,
  events: LogEventRow[],
  todayLocal: string,
  rangeDays: 7 | 30 | 90,
  timeZone = 'UTC',
): LinePoint[] {
  const points: LinePoint[] = [];
  for (let offset = rangeDays - 1; offset >= 0; offset--) {
    const localDate = shiftLocalDate(todayLocal, -offset);
    const summary = computeDaySummary([trackable], events, localDate, timeZone);
    const entry = summary.byTrackable.get(trackable.id);
    points.push({
      date: localDate,
      value: entry?.hasScoringEvents ? entry.value : null,
    });
  }
  return points;
}
