import { computeDaySummary, liveEventsFor, shiftLocalDate } from '../../core/engine';
import { computeCategoryScores } from '../../core/progress';
import type { CategoryRow, LogEventRow, TrackableRow } from '../../data/types';

export interface CategoryWeeklyChange {
  categoryId: string;
  name: string;
  currentScore: number;
  delta: number;
}

export interface WeeklyReviewFacts {
  periodStart: string;
  periodEnd: string;
  logsCount: number;
  xpEarned: number;
  missedDays: number;
  changes: CategoryWeeklyChange[];
}

export function getReviewPeriodStart(todayLocal: string, weekStart = 1): string {
  const [y, m, d] = todayLocal.split('-').map(Number);
  const dt = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
  const jsDay = dt.getUTCDay(); // 0 = Sun, 1 = Mon ...
  const diff = weekStart === 0 ? jsDay : jsDay === 0 ? 6 : jsDay - 1;
  return shiftLocalDate(todayLocal, -diff);
}

export function computeWeeklyReviewFacts(
  categories: CategoryRow[],
  trackables: TrackableRow[],
  events: LogEventRow[],
  todayLocal: string,
  timeZone = 'UTC',
  weekStart = 1,
): WeeklyReviewFacts {
  const periodStart = getReviewPeriodStart(todayLocal, weekStart);
  const periodEnd = shiftLocalDate(periodStart, 6);
  const live = liveEventsFor(events);

  let logsCount = 0;
  let xpEarned = 0;
  let missedDays = 0;

  for (let i = 0; i < 7; i++) {
    const day = shiftLocalDate(periodStart, i);
    if (day > todayLocal) break;
    logsCount += live.filter((ev) => ev.localDate === day).length;
    const summary = computeDaySummary(trackables, events, day, timeZone);
    xpEarned += summary.cappedXp;
    if (day < todayLocal && summary.coreScheduled > 0 && !summary.counted) {
      missedDays += 1;
    }
  }

  const currentHex = computeCategoryScores(categories, trackables, events, todayLocal, timeZone, 7).axes;
  const prevEnd = shiftLocalDate(todayLocal, -7);
  const prevHex = computeCategoryScores(categories, trackables, events, prevEnd, timeZone, 7).axes;
  const prevByCat = new Map(prevHex.map((a) => [a.categoryId, a.score]));

  const changes: CategoryWeeklyChange[] = currentHex.map((axis) => {
    const prevScore = prevByCat.get(axis.categoryId) ?? 0;
    return {
      categoryId: axis.categoryId,
      name: axis.name,
      currentScore: axis.score,
      delta: Math.round((axis.score - prevScore) * 10) / 10,
    };
  });

  return {
    periodStart,
    periodEnd,
    logsCount,
    xpEarned,
    missedDays,
    changes,
  };
}
