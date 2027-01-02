import { db } from './db';
import type { CategoryRow, GoalRow, LogEventRow, ReviewRow, TrackableRow } from './types';

export const MAX_IMPORT_EVENTS = 20_000;

export interface GamelifeExport {
  app: 'gamelife';
  version: 1;
  exportedAt: string;
  categories: CategoryRow[];
  goals: GoalRow[];
  trackables: TrackableRow[];
  events: LogEventRow[];
  reviews: ReviewRow[];
}

export async function buildJsonExport(): Promise<GamelifeExport> {
  const [categories, goals, trackables, events, reviews] = await Promise.all([
    db.categories.toArray(),
    db.goals.toArray(),
    db.trackables.toArray(),
    db.events.toArray(),
    db.reviews.toArray(),
  ]);

  return {
    app: 'gamelife',
    version: 1,
    exportedAt: new Date().toISOString(),
    categories,
    goals,
    trackables,
    events,
    reviews,
  };
}

function csvCell(value: unknown): string {
  const str = value == null ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function eventsToCsv(events: LogEventRow[]): string {
  const header = [
    'id',
    'trackable_id',
    'value',
    'occurred_at',
    'recorded_at',
    'local_date',
    'score_mult',
    'void_of',
    'created_at',
  ].join(',');

  const lines = events.map((ev) =>
    [
      csvCell(ev.id),
      csvCell(ev.trackableId),
      csvCell(ev.value),
      csvCell(ev.occurredAt),
      csvCell(ev.recordedAt),
      csvCell(ev.localDate),
      csvCell(ev.scoreMult),
      csvCell(ev.voidOf),
      csvCell(ev.createdAt),
    ].join(','),
  );

  return [header, ...lines].join('\n');
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function isUuidLike(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 8 && value.length <= 64;
}

export function validateImportPayload(raw: unknown): GamelifeExport {
  if (!isObject(raw)) {
    throw new Error('Invalid export file: expected a JSON object.');
  }
  if (raw.app !== 'gamelife' || raw.version !== 1) {
    throw new Error('Unsupported export format. Choose a Gamelife v1 JSON export.');
  }

  const categories = Array.isArray(raw.categories) ? raw.categories : null;
  const goals = Array.isArray(raw.goals) ? raw.goals : null;
  const trackables = Array.isArray(raw.trackables) ? raw.trackables : null;
  const events = Array.isArray(raw.events) ? raw.events : null;
  const reviews = Array.isArray(raw.reviews) ? raw.reviews : null;

  if (!categories || !goals || !trackables || !events || !reviews) {
    throw new Error('Export file is missing required data lists.');
  }
  if (events.length > MAX_IMPORT_EVENTS) {
    throw new Error(`Import is capped at ${MAX_IMPORT_EVENTS.toLocaleString()} events.`);
  }

  for (const item of categories) {
    if (!isObject(item) || !isUuidLike(item.id) || typeof item.name !== 'string') {
      throw new Error('Export contains an invalid category row.');
    }
  }
  for (const item of goals) {
    if (!isObject(item) || !isUuidLike(item.id) || !isUuidLike(item.categoryId) || typeof item.title !== 'string') {
      throw new Error('Export contains an invalid goal row.');
    }
  }
  for (const item of trackables) {
    if (!isObject(item) || !isUuidLike(item.id) || !isUuidLike(item.categoryId) || typeof item.name !== 'string') {
      throw new Error('Export contains an invalid trackable row.');
    }
    if (
      item.createdAt !== undefined &&
      item.createdAt !== null &&
      (typeof item.createdAt !== 'string' || Number.isNaN(Date.parse(item.createdAt)))
    ) {
      throw new Error('Export contains an invalid trackable createdAt date.');
    }
  }
  for (const item of events) {
    if (!isObject(item) || !isUuidLike(item.id) || !isUuidLike(item.trackableId) || typeof item.value !== 'number') {
      throw new Error('Export contains an invalid event row.');
    }
  }
  for (const item of reviews) {
    if (!isObject(item) || !isUuidLike(item.id) || typeof item.periodStart !== 'string') {
      throw new Error('Export contains an invalid review row.');
    }
  }

  return raw as unknown as GamelifeExport;
}

export interface ImportSummary {
  categories: number;
  goals: number;
  trackables: number;
  events: number;
  reviews: number;
}

/**
 * Imports a validated Gamelife JSON export idempotently by ID, re-owning rows to targetUserId
 * and queueing them for sync through normal server validation triggers.
 */
export async function importBackupJson(
  payload: GamelifeExport,
  targetUserId: string,
): Promise<ImportSummary> {
  const now = new Date().toISOString();

  const categories = payload.categories.map((c) => ({ ...c, userId: targetUserId, updatedAt: now }));
  const goals = payload.goals.map((g) => ({ ...g, userId: targetUserId, updatedAt: now }));
  const trackables = payload.trackables.map((t) => ({
    ...t,
    userId: targetUserId,
    createdAt: typeof t.createdAt === 'string' && !Number.isNaN(Date.parse(t.createdAt)) ? t.createdAt : now,
    updatedAt: now,
  }));
  const reviews = payload.reviews.map((r) => ({ ...r, userId: targetUserId, updatedAt: now }));

  const existingEventIds = new Set(await db.events.toCollection().primaryKeys());
  const newEvents = payload.events
    .filter((ev) => !existingEventIds.has(ev.id))
    .map((ev) => ({ ...ev, userId: targetUserId }));

  await db.transaction(
    'rw',
    [db.categories, db.goals, db.trackables, db.reviews, db.events, db.configOutbox, db.outbox],
    async () => {
      if (categories.length > 0) {
        await db.categories.bulkPut(categories);
        await db.configOutbox.bulkAdd(
          categories.map((c) => ({ table: 'categories' as const, rowId: c.id, queuedAt: now })),
        );
      }
      if (goals.length > 0) {
        await db.goals.bulkPut(goals);
        await db.configOutbox.bulkAdd(
          goals.map((g) => ({ table: 'goals' as const, rowId: g.id, queuedAt: now })),
        );
      }
      if (trackables.length > 0) {
        await db.trackables.bulkPut(trackables);
        await db.configOutbox.bulkAdd(
          trackables.map((t) => ({ table: 'trackables' as const, rowId: t.id, queuedAt: now })),
        );
      }
      if (reviews.length > 0) {
        await db.reviews.bulkPut(reviews);
        await db.configOutbox.bulkAdd(
          reviews.map((r) => ({ table: 'reviews' as const, rowId: r.id, queuedAt: now })),
        );
      }
      if (newEvents.length > 0) {
        await db.events.bulkPut(newEvents);
        await db.outbox.bulkPut(newEvents.map((ev) => ({ id: ev.id, queuedAt: now })));
      }
    },
  );

  return {
    categories: categories.length,
    goals: goals.length,
    trackables: trackables.length,
    events: newEvents.length,
    reviews: reviews.length,
  };
}
