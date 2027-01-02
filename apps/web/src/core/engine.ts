import { CFG, RANK_THRESHOLDS, type RankLetter } from './constants';
import type { LogEventRow, TrackableRow } from '../data/types';

// Pure functions mirroring supabase/migrations/20261230000002_engine.sql.
// Shared test vectors live in tests/vectors.json.

export function levelForXp(xp: number): number {
  const safeXp = Math.max(0, xp);
  let l = Math.floor((1 + Math.sqrt(1 + (4 * safeXp) / 50)) / 2);
  while (50 * (l + 1) * l <= safeXp) l++;
  while (l > 1 && 50 * l * (l - 1) > safeXp) l--;
  return Math.max(1, l);
}

export function xpForLevelStart(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return 50 * safeLevel * (safeLevel - 1);
}

export function xpBoundsForLevel(xp: number): {
  level: number;
  rank: RankLetter;
  current: number;
  needed: number;
  remaining: number;
  progress: number;
} {
  const safeXp = Math.max(0, xp);
  const level = levelForXp(safeXp);
  const start = xpForLevelStart(level);
  const next = xpForLevelStart(level + 1);
  const current = safeXp - start;
  const needed = next - start;
  return {
    level,
    rank: rankLetter(level),
    current,
    needed,
    remaining: Math.max(0, needed - current),
    progress: needed > 0 ? Math.min(1, current / needed) : 0,
  };
}

export function rankLetter(level: number): RankLetter {
  for (const entry of RANK_THRESHOLDS) {
    if (level >= entry.minLevel) {
      return entry.rank;
    }
  }
  return 'E';
}

export function backfillMult(delayHours: number): 1 | 0.5 | 0 {
  if (delayHours <= CFG.backfillFullHours) return 1;
  if (delayHours <= CFG.backfillHalfDays * 24) return 0.5;
  return 0;
}

export function backfillMultForDates(occurredAt: Date, recordedAt: Date): 1 | 0.5 | 0 {
  const delayHours = Math.max(0, (recordedAt.getTime() - occurredAt.getTime()) / (1000 * 60 * 60));
  return backfillMult(delayHours);
}

export function tierFor(
  trackable: Pick<TrackableRow, 'kind' | 'mode' | 'floorValue' | 'targetValue' | 'stretchValue'>,
  dayValue: number | null,
): 0 | 1 | 2 | 3 {
  if (dayValue === null) return 0;
  if (trackable.kind === 'number' && trackable.mode === 'log_only') return 2;
  const tier =
    Number(dayValue >= trackable.floorValue) +
    Number(dayValue >= trackable.targetValue) +
    Number(trackable.stretchValue !== null && dayValue >= trackable.stretchValue);
  return Math.min(3, Math.max(0, tier)) as 0 | 1 | 2 | 3;
}

export function xpForDay(tier: number, weight: number, mult: number): number {
  const baseTiers = [CFG.xpTier1, CFG.xpTier2, CFG.xpTier3];
  let total = 0;
  for (let i = 0; i < Math.min(3, Math.max(0, tier)); i++) {
    total += Math.round((baseTiers[i] ?? 0) * weight * mult);
  }
  return total;
}

export function capDailyXp(rawXp: number): number {
  return Math.min(Math.max(0, rawXp), CFG.dailyXpCap);
}

export function tierScore(tier: number): 0 | 0.5 | 1 {
  if (tier <= 0) return 0;
  if (tier === 1) return 0.5;
  return 1;
}

export function computeLocalDate(date: Date, timeZone: string): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = formatter.formatToParts(date);
    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;
    if (year && month && day) {
      return `${year}-${month}-${day}`;
    }
  } catch {
    // Fall back to UTC if timeZone is invalid
  }
  return date.toISOString().slice(0, 10);
}

/**
 * Converts a YYYY-MM-DD local calendar date to an ISO timestamp guaranteed to map back
 * to that exact local date in the given IANA timezone.
 */
export function localDateToStartIso(localDate: string, timeZone: string): string {
  let ms = Date.parse(`${localDate}T12:00:00.000Z`);
  if (Number.isNaN(ms)) {
    return new Date().toISOString();
  }
  const actual = computeLocalDate(new Date(ms), timeZone);
  if (actual < localDate) {
    ms += 12 * 60 * 60 * 1000;
  } else if (actual > localDate) {
    ms -= 12 * 60 * 60 * 1000;
  }
  return new Date(ms).toISOString();
}

export function shiftLocalDate(localDate: string, deltaDays: number): string {
  const [y, m, d] = localDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function isScheduledOnDate(schedule: number, localDate: string): boolean {
  const [y, m, d] = localDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
  const jsDay = dt.getUTCDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const isoBit = jsDay === 0 ? 6 : jsDay - 1; // 0 = Mon ... 6 = Sun
  return (schedule & (1 << isoBit)) !== 0;
}

export function liveEventsFor(events: LogEventRow[]): LogEventRow[] {
  const voidedIds = new Set<string>();
  for (const ev of events) {
    if (ev.voidOf) {
      voidedIds.add(ev.voidOf);
    }
  }
  return events.filter((ev) => ev.voidOf === null && !voidedIds.has(ev.id));
}

export interface TrackableDayPreview {
  trackableId: string;
  value: number | null;
  tier: 0 | 1 | 2 | 3;
  mult: number;
  xp: number;
  scheduled: boolean;
  hasScoringEvents: boolean;
  hasAnyEvents: boolean;
}

export interface DaySummaryPreview {
  localDate: string;
  byTrackable: Map<string, TrackableDayPreview>;
  coreScheduled: number;
  coreFloorMet: number;
  counted: boolean;
  rawXp: number;
  cappedXp: number;
}

export function computeDayValue(
  kind: TrackableRow['kind'],
  scoringEvents: LogEventRow[],
): number | null {
  if (scoringEvents.length === 0) return null;
  if (kind === 'counter') {
    return scoringEvents.reduce((sum, ev) => sum + ev.value, 0);
  }
  if (kind === 'tick') {
    return Math.max(...scoringEvents.map((ev) => ev.value));
  }
  const latest = [...scoringEvents].sort((a, b) => {
    const byOccurred = b.occurredAt.localeCompare(a.occurredAt);
    if (byOccurred !== 0) return byOccurred;
    return b.createdAt.localeCompare(a.createdAt);
  })[0];
  return latest ? latest.value : null;
}

export function computeDaySummary(
  trackables: TrackableRow[],
  events: LogEventRow[],
  localDate: string,
  timeZone = 'UTC',
): DaySummaryPreview {
  const live = liveEventsFor(events).filter((ev) => ev.localDate === localDate);
  const eventsByTrackable = new Map<string, LogEventRow[]>();
  for (const ev of live) {
    const list = eventsByTrackable.get(ev.trackableId) ?? [];
    list.push(ev);
    eventsByTrackable.set(ev.trackableId, list);
  }

  const byTrackable = new Map<string, TrackableDayPreview>();
  let coreScheduled = 0;
  let coreFloorMet = 0;
  let rawXp = 0;

  for (const t of trackables) {
    const allForDay = eventsByTrackable.get(t.id) ?? [];
    const scoringEvents = allForDay.filter((ev) => ev.scoreMult > 0);
    const dayValue = computeDayValue(t.kind, scoringEvents);
    const mult =
      scoringEvents.length > 0
        ? Math.min(...scoringEvents.map((ev) => ev.scoreMult))
        : 1;
    const tier = scoringEvents.length > 0 ? tierFor(t, dayValue) : 0;
    const xp = tier > 0 ? xpForDay(tier, t.effortWeight, mult) : 0;
    const scheduled = isScheduledOnDate(t.schedule, localDate);
    const createdLocal = computeLocalDate(new Date(t.createdAt), timeZone);

    byTrackable.set(t.id, {
      trackableId: t.id,
      value: dayValue,
      tier,
      mult,
      xp,
      scheduled,
      hasScoringEvents: scoringEvents.length > 0,
      hasAnyEvents: allForDay.length > 0,
    });

    rawXp += xp;

    if (t.isCore && !t.archived && scheduled && createdLocal <= localDate) {
      coreScheduled += 1;
      if (tier >= 1) {
        coreFloorMet += 1;
      }
    }
  }

  return {
    localDate,
    byTrackable,
    coreScheduled,
    coreFloorMet,
    counted: coreScheduled > 0 && coreFloorMet === coreScheduled,
    rawXp,
    cappedXp: capDailyXp(rawXp),
  };
}

export function validateEventValue(
  trackable: Pick<TrackableRow, 'kind' | 'minValue' | 'maxValue'>,
  value: number,
): string | null {
  if (!Number.isFinite(value)) {
    return 'Enter a valid number.';
  }
  if (trackable.kind === 'tick') {
    return value === 1 ? null : 'Tick value must be 1.';
  }
  if (trackable.kind === 'counter') {
    if (value === 0 || Math.abs(value) > trackable.maxValue) {
      return `Counter step must be between -${trackable.maxValue} and ${trackable.maxValue} (not 0).`;
    }
    return null;
  }
  if (value < trackable.minValue || value > trackable.maxValue) {
    return `Enter a value between ${trackable.minValue} and ${trackable.maxValue}.`;
  }
  return null;
}

export function tierLabel(tier: 0 | 1 | 2 | 3): string {
  switch (tier) {
    case 3:
      return 'Stretch';
    case 2:
      return 'Target';
    case 1:
      return 'Floor';
    default:
      return 'Not met';
  }
}
