import {
  backfillMultForDates,
  computeLocalDate,
  shiftLocalDate,
  validateEventValue,
} from '../core/engine';
import { db } from './db';
import type { LogEventRow, TrackableRow } from './types';

export function buildOccurredAtForLocalDate(
  targetLocalDate: string,
  timeZone: string,
  now: Date = new Date(),
): Date {
  const todayLocal = computeLocalDate(now, timeZone);
  if (targetLocalDate === todayLocal) {
    return now;
  }
  // Use noon UTC for past local dates so the timezone date matches cleanly across standard offsets.
  // If that happens to be slightly in the future for some zone, clamp to now.
  const [y, m, d] = targetLocalDate.split('-').map(Number);
  const candidate = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12, 0, 0));
  return candidate.getTime() > now.getTime() ? now : candidate;
}

export function validateBackdate(
  targetLocalDate: string,
  timeZone: string,
  now: Date = new Date(),
): string | null {
  const todayLocal = computeLocalDate(now, timeZone);
  const earliest = shiftLocalDate(todayLocal, -7);
  if (targetLocalDate > todayLocal) {
    return 'You cannot log future dates.';
  }
  if (targetLocalDate < earliest) {
    return 'You can only backdate up to 7 days.';
  }
  return null;
}

export interface LogInput {
  userId: string;
  trackable: TrackableRow;
  value: number;
  localDate?: string;
  timeZone: string;
}

export async function recordEvent(input: LogInput): Promise<LogEventRow> {
  const rangeError = validateEventValue(input.trackable, input.value);
  if (rangeError) {
    throw new Error(rangeError);
  }

  const now = new Date();
  const todayLocal = computeLocalDate(now, input.timeZone);
  const targetDate = input.localDate ?? todayLocal;
  const dateError = validateBackdate(targetDate, input.timeZone, now);
  if (dateError) {
    throw new Error(dateError);
  }

  const occurredAt = buildOccurredAtForLocalDate(targetDate, input.timeZone, now);
  const mult = backfillMultForDates(occurredAt, now);

  const event: LogEventRow = {
    id: crypto.randomUUID(),
    userId: input.userId,
    trackableId: input.trackable.id,
    value: input.value,
    occurredAt: occurredAt.toISOString(),
    recordedAt: now.toISOString(),
    localDate: targetDate,
    scoreMult: mult,
    voidOf: null,
    createdAt: now.toISOString(),
  };

  await db.transaction('rw', db.events, db.outbox, async () => {
    await db.events.put(event);
    await db.outbox.put({ id: event.id, queuedAt: now.toISOString() });
  });

  return event;
}

export async function voidEvent(userId: string, target: LogEventRow): Promise<LogEventRow | null> {
  if (target.voidOf !== null) {
    return null;
  }
  const existingVoid = await db.events.filter((e) => e.voidOf === target.id).first();
  if (existingVoid) {
    return null;
  }

  const now = new Date();
  const voidRow: LogEventRow = {
    id: crypto.randomUUID(),
    userId,
    trackableId: target.trackableId,
    value: 0,
    occurredAt: now.toISOString(),
    recordedAt: now.toISOString(),
    localDate: target.localDate,
    scoreMult: 0,
    voidOf: target.id,
    createdAt: now.toISOString(),
  };

  await db.transaction('rw', db.events, db.outbox, async () => {
    await db.events.put(voidRow);
    await db.outbox.put({ id: voidRow.id, queuedAt: now.toISOString() });
  });

  return voidRow;
}
