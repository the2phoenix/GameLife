import { computeDaySummary, computeLocalDate, isScheduledOnDate, shiftLocalDate, tierScore } from './engine';
import type { GoalRow, LogEventRow, TrackableRow } from '../data/types';

export interface GoalProgressResult {
  percent: number; // 0..100
  label: string;
  linkedCount: number;
}

export function daysUntilDeadline(deadline: string | null, todayLocal: string): number | null {
  if (!deadline) return null;
  const [y1, m1, d1] = todayLocal.split('-').map(Number);
  const [y2, m2, d2] = deadline.split('-').map(Number);
  const start = Date.UTC(y1 ?? 1970, (m1 ?? 1) - 1, d1 ?? 1);
  const end = Date.UTC(y2 ?? 1970, (m2 ?? 1) - 1, d2 ?? 1);
  return Math.round((end - start) / (1000 * 60 * 60 * 24));
}

function getCurrentWeekStart(todayLocal: string, weekStart: number): string {
  const [y, m, d] = todayLocal.split('-').map(Number);
  const dt = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
  const jsDay = dt.getUTCDay(); // 0 = Sun, 1 = Mon ...
  const diff = weekStart === 0 ? jsDay : jsDay === 0 ? 6 : jsDay - 1;
  return shiftLocalDate(todayLocal, -diff);
}

/**
 * Computes goal progress per GL-05 in docs/features.md:
 * - numeric: baseline -> target from latest value of a linked number trackable
 * - milestone: 0 or 100
 * - weekly_count: current week counted days/events vs target
 * - daily_threshold: 30-day consistency across linked trackables
 */
export function computeGoalProgress(
  goal: GoalRow,
  trackables: TrackableRow[],
  events: LogEventRow[],
  todayLocal: string,
  timeZone = 'UTC',
  weekStart = 1,
): GoalProgressResult {
  const linked = trackables.filter((t) => !t.archived && t.goalId === goal.id);

  if (goal.status === 'done') {
    return { percent: 100, label: 'Done', linkedCount: linked.length };
  }

  if (goal.goalType === 'milestone') {
    return { percent: 0, label: 'In progress', linkedCount: linked.length };
  }

  if (goal.goalType === 'numeric') {
    const numberTrackable = linked.find((t) => t.kind === 'number');
    if (!numberTrackable || goal.baseline == null || goal.target == null) {
      return { percent: 0, label: 'Link a number trackable', linkedCount: linked.length };
    }
    const latestEvent = events
      .filter((e) => e.voidOf === null && e.trackableId === numberTrackable.id)
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))[0];

    if (!latestEvent) {
      return {
        percent: 0,
        label: `${goal.baseline} → ${goal.target}${goal.unit ? ` ${goal.unit}` : ''}`,
        linkedCount: linked.length,
      };
    }

    const totalDelta = goal.target - goal.baseline;
    if (totalDelta === 0) {
      return { percent: 100, label: `${latestEvent.value}`, linkedCount: linked.length };
    }
    const doneDelta = latestEvent.value - goal.baseline;
    const rawPct = Math.round((doneDelta / totalDelta) * 100);
    const percent = Math.min(100, Math.max(0, rawPct));
    return {
      percent,
      label: `${latestEvent.value} → ${goal.target}${goal.unit ? ` ${goal.unit}` : ''}`,
      linkedCount: linked.length,
    };
  }

  if (goal.goalType === 'weekly_count') {
    const targetCount = Math.max(1, goal.target ?? 1);
    const startOfWeek = getCurrentWeekStart(todayLocal, weekStart);
    let total = 0;

    if (linked.length === 0) {
      return { percent: 0, label: `0 / ${targetCount} this week`, linkedCount: 0 };
    }

    for (let i = 0; i < 7; i++) {
      const localDate = shiftLocalDate(startOfWeek, i);
      if (localDate > todayLocal) break;
      const summary = computeDaySummary(linked, events, localDate, timeZone);
      for (const tk of linked) {
        if ((summary.byTrackable.get(tk.id)?.tier ?? 0) >= 1) {
          total += 1;
        }
      }
    }

    const percent = Math.min(100, Math.round((total / targetCount) * 100));
    return {
      percent,
      label: `${total} / ${targetCount} this week`,
      linkedCount: linked.length,
    };
  }

  // daily_threshold: 30-day consistency across linked trackables
  if (linked.length === 0) {
    return { percent: 0, label: 'Link a trackable', linkedCount: 0 };
  }

  let weightedSum = 0;
  let weightTotal = 0;
  for (let offset = 0; offset < 30; offset++) {
    const localDate = shiftLocalDate(todayLocal, -offset);
    const summary = computeDaySummary(linked, events, localDate, timeZone);
    for (const tk of linked) {
      const createdLocal = computeLocalDate(new Date(tk.createdAt), timeZone);
      if (localDate < createdLocal || !isScheduledOnDate(tk.schedule, localDate)) continue;
      const tier = summary.byTrackable.get(tk.id)?.tier ?? 0;
      weightedSum += tk.effortWeight * tierScore(tier);
      weightTotal += tk.effortWeight;
    }
  }

  const percent = weightTotal > 0 ? Math.round((weightedSum / weightTotal) * 100) : 0;
  return {
    percent,
    label: `${percent}% (30-day consistency)`,
    linkedCount: linked.length,
  };
}
