import type {
  CategoryRow,
  ConfigOutboxRow,
  ConfigTableName,
  DayResultRow,
  GoalRow,
  LogEventRow,
  OutboxRow,
  ReviewRow,
  TrackableDayRow,
  TrackableRow,
  UserAchievementRow,
  UserStatsRow,
} from './types';

export const CONFIG_PUSH_ORDER: readonly ConfigTableName[] = [
  'categories',
  'goals',
  'trackables',
  'reviews',
];

export const EVENT_BATCH_SIZE = 50;
export const PULL_PAGE_SIZE = 1000;
export const CURSOR_OVERLAP_MS = 2 * 60 * 1000;
export const DERIVED_WINDOW_DAYS = 14;
export const MAX_BACKOFF_MS = 60_000;

export class RemoteSyncError extends Error {
  readonly status?: number;
  readonly isValidation: boolean;
  readonly isRateLimit: boolean;

  constructor(
    message: string,
    options: { status?: number; isValidation?: boolean; isRateLimit?: boolean } = {},
  ) {
    super(message);
    this.name = 'RemoteSyncError';
    this.status = options.status;
    this.isRateLimit =
      Boolean(options.isRateLimit) ||
      options.status === 429 ||
      message.toLowerCase().includes('rate limit exceeded');
    this.isValidation =
      Boolean(options.isValidation) ||
      (typeof options.status === 'number' &&
        options.status >= 400 &&
        options.status < 500 &&
        options.status !== 401 &&
        options.status !== 403 &&
        options.status !== 429 &&
        !this.isRateLimit);
  }
}

export interface SyncStore {
  getMeta(key: string): Promise<string | undefined>;
  setMeta(key: string, value: string): Promise<void>;

  getConfigOutbox(): Promise<ConfigOutboxRow[]>;
  deleteConfigOutboxSeqs(seqs: number[]): Promise<void>;

  getConfigRow(
    table: ConfigTableName,
    id: string,
  ): Promise<CategoryRow | GoalRow | TrackableRow | ReviewRow | undefined>;
  upsertConfigRows(
    table: ConfigTableName,
    rows: Array<CategoryRow | GoalRow | TrackableRow | ReviewRow>,
  ): Promise<void>;

  getEventOutbox(): Promise<OutboxRow[]>;
  getEventsByIds(ids: string[]): Promise<LogEventRow[]>;
  deleteOutboxIds(ids: string[]): Promise<void>;
  upsertEvents(rows: LogEventRow[]): Promise<void>;
  addRejected(id: string, reason: string): Promise<void>;

  replaceDayResultsWindow(sinceDate: string, rows: DayResultRow[]): Promise<void>;
  replaceTrackableDaysWindow(sinceDate: string, rows: TrackableDayRow[]): Promise<void>;
  putStats(stats: UserStatsRow): Promise<void>;
  replaceAchievements(rows: UserAchievementRow[]): Promise<void>;
}

export interface SyncRemote {
  upsertConfig(
    table: ConfigTableName,
    rows: Array<CategoryRow | GoalRow | TrackableRow | ReviewRow>,
  ): Promise<void>;
  upsertEventsIgnoreDuplicates(rows: LogEventRow[]): Promise<void>;

  pullConfig(
    table: ConfigTableName,
    sinceIso: string | null,
    offset: number,
    limit: number,
  ): Promise<Array<CategoryRow | GoalRow | TrackableRow | ReviewRow>>;
  pullEvents(
    sinceIso: string | null,
    offset: number,
    limit: number,
  ): Promise<LogEventRow[]>;
  pullDayResults(sinceDate: string): Promise<DayResultRow[]>;
  pullTrackableDays(sinceDate: string): Promise<TrackableDayRow[]>;
  pullStats(): Promise<UserStatsRow | null>;
  pullAchievements(): Promise<UserAchievementRow[]>;
  refreshMyStats(): Promise<void>;
}

export interface SyncResult {
  ok: boolean;
  pushedConfig: number;
  pushedEvents: number;
  rejectedEvents: number;
  pulledConfig: number;
  pulledEvents: number;
  backoffMs: number;
  errorMessage?: string;
}

export function subtractOverlapIso(cursorIso: string): string {
  const ms = Date.parse(cursorIso);
  if (Number.isNaN(ms)) {
    return cursorIso;
  }
  return new Date(Math.max(0, ms - CURSOR_OVERLAP_MS)).toISOString();
}

export function computeNextBackoff(currentMs: number, rateLimited: boolean): number {
  if (rateLimited) {
    return MAX_BACKOFF_MS;
  }
  if (currentMs <= 0) {
    return 1000;
  }
  return Math.min(currentMs * 2, MAX_BACKOFF_MS);
}

export function formatIsoDateDaysAgo(daysAgo: number, now: Date = new Date()): string {
  const copy = new Date(now.getTime());
  copy.setUTCDate(copy.getUTCDate() - daysAgo);
  return copy.toISOString().slice(0, 10);
}

function toRemoteSyncError(err: unknown): RemoteSyncError {
  if (err instanceof RemoteSyncError) {
    return err;
  }
  const message = err instanceof Error ? err.message : 'Sync failed';
  return new RemoteSyncError(message);
}

export async function runSyncCycle(
  store: SyncStore,
  remote: SyncRemote,
  options: {
    refreshStats?: boolean;
    previousBackoffMs?: number;
    now?: () => Date;
  } = {},
): Promise<SyncResult> {
  const now = options.now ?? (() => new Date());
  const prevBackoff = options.previousBackoffMs ?? 0;

  let pushedConfig = 0;
  let pushedEvents = 0;
  let rejectedEvents = 0;
  let pulledConfig = 0;
  let pulledEvents = 0;

  try {
    // 1. Push config outbox first, strictly in FK dependency order.
    const configQueue = await store.getConfigOutbox();
    const pendingByTable = new Map<ConfigTableName, Map<string, number[]>>();
    for (const table of CONFIG_PUSH_ORDER) {
      pendingByTable.set(table, new Map());
    }
    for (const item of configQueue) {
      const tableMap = pendingByTable.get(item.table);
      if (!tableMap || item.seq === undefined) continue;
      const existingSeqs = tableMap.get(item.rowId) ?? [];
      existingSeqs.push(item.seq);
      tableMap.set(item.rowId, existingSeqs);
    }

    for (const table of CONFIG_PUSH_ORDER) {
      const tableMap = pendingByTable.get(table)!;
      if (tableMap.size === 0) continue;

      const rowsToPush: Array<CategoryRow | GoalRow | TrackableRow | ReviewRow> = [];
      const seqsToDelete: number[] = [];

      for (const [rowId, seqs] of tableMap.entries()) {
        const localRow = await store.getConfigRow(table, rowId);
        if (localRow) {
          rowsToPush.push(localRow);
        }
        seqsToDelete.push(...seqs);
      }

      if (rowsToPush.length > 0) {
        await remote.upsertConfig(table, rowsToPush);
        pushedConfig += rowsToPush.length;
      }
      if (seqsToDelete.length > 0) {
        await store.deleteConfigOutboxSeqs(seqsToDelete);
      }
    }

    // 2. Push events in batches of at most 50, isolating validation errors one by one.
    const eventOutbox = await store.getEventOutbox();
    for (let i = 0; i < eventOutbox.length; i += EVENT_BATCH_SIZE) {
      const batchRefs = eventOutbox.slice(i, i + EVENT_BATCH_SIZE);
      const batchIds = batchRefs.map((entry) => entry.id);
      const batchEvents = await store.getEventsByIds(batchIds);

      if (batchEvents.length === 0) {
        await store.deleteOutboxIds(batchIds);
        continue;
      }

      try {
        await remote.upsertEventsIgnoreDuplicates(batchEvents);
        await store.deleteOutboxIds(batchIds);
        pushedEvents += batchEvents.length;
      } catch (err) {
        const syncErr = toRemoteSyncError(err);
        if (!syncErr.isValidation) {
          throw syncErr;
        }
        // Retry individually to isolate bad events into rejected while valid ones sync.
        for (const ev of batchEvents) {
          try {
            await remote.upsertEventsIgnoreDuplicates([ev]);
            await store.deleteOutboxIds([ev.id]);
            pushedEvents += 1;
          } catch (singleErr) {
            const singleSyncErr = toRemoteSyncError(singleErr);
            if (!singleSyncErr.isValidation) {
              throw singleSyncErr;
            }
            await store.addRejected(ev.id, singleSyncErr.message);
            await store.deleteOutboxIds([ev.id]);
            rejectedEvents += 1;
          }
        }
      }
    }

    // 3. Optional server stats refresh on app open (ignore rate limit quietly).
    if (options.refreshStats) {
      try {
        await remote.refreshMyStats();
      } catch (err) {
        const syncErr = toRemoteSyncError(err);
        if (!syncErr.isRateLimit) {
          throw syncErr;
        }
      }
    }

    // 4. Pull config tables with 2-minute cursor overlap, protecting any remaining local edits.
    const remainingConfigQueue = await store.getConfigOutbox();
    const dirtyIdsByTable = new Map<ConfigTableName, Set<string>>();
    for (const item of remainingConfigQueue) {
      const set = dirtyIdsByTable.get(item.table) ?? new Set<string>();
      set.add(item.rowId);
      dirtyIdsByTable.set(item.table, set);
    }

    for (const table of CONFIG_PUSH_ORDER) {
      const cursorKey = `cursor:${table}`;
      const prevCursor = await store.getMeta(cursorKey);
      const sinceIso = prevCursor ? subtractOverlapIso(prevCursor) : null;
      let maxUpdatedAt = prevCursor ?? '';
      let offset = 0;

      while (true) {
        const page = await remote.pullConfig(table, sinceIso, offset, PULL_PAGE_SIZE);
        if (page.length === 0) break;

        const dirtySet = dirtyIdsByTable.get(table);
        const safeRows = dirtySet
          ? page.filter((row) => !dirtySet.has(row.id))
          : page;

        if (safeRows.length > 0) {
          await store.upsertConfigRows(table, safeRows);
          pulledConfig += safeRows.length;
        }

        for (const row of page) {
          if (row.updatedAt > maxUpdatedAt) {
            maxUpdatedAt = row.updatedAt;
          }
        }

        if (page.length < PULL_PAGE_SIZE) break;
        offset += PULL_PAGE_SIZE;
      }

      if (maxUpdatedAt) {
        await store.setMeta(cursorKey, maxUpdatedAt);
      }
    }

    // 5. Pull log_events with 2-minute cursor overlap.
    const eventsCursorKey = 'cursor:log_events';
    const prevEventsCursor = await store.getMeta(eventsCursorKey);
    const eventsSinceIso = prevEventsCursor ? subtractOverlapIso(prevEventsCursor) : null;
    let maxEventCreatedAt = prevEventsCursor ?? '';
    let eventOffset = 0;

    while (true) {
      const page = await remote.pullEvents(eventsSinceIso, eventOffset, PULL_PAGE_SIZE);
      if (page.length === 0) break;

      await store.upsertEvents(page);
      pulledEvents += page.length;

      for (const row of page) {
        if (row.createdAt > maxEventCreatedAt) {
          maxEventCreatedAt = row.createdAt;
        }
      }

      if (page.length < PULL_PAGE_SIZE) break;
      eventOffset += PULL_PAGE_SIZE;
    }

    if (maxEventCreatedAt) {
      await store.setMeta(eventsCursorKey, maxEventCreatedAt);
    }

    // 6. Replace 14-day derived window & single user_stats row.
    const windowSince = formatIsoDateDaysAgo(DERIVED_WINDOW_DAYS, now());
    const [dayResults, trackableDays, stats, achievements] = await Promise.all([
      remote.pullDayResults(windowSince),
      remote.pullTrackableDays(windowSince),
      remote.pullStats(),
      remote.pullAchievements(),
    ]);

    await store.replaceDayResultsWindow(windowSince, dayResults);
    await store.replaceTrackableDaysWindow(windowSince, trackableDays);
    if (stats) {
      await store.putStats(stats);
    }
    await store.replaceAchievements(achievements);

    await store.setMeta('lastSyncAt', now().toISOString());

    return {
      ok: true,
      pushedConfig,
      pushedEvents,
      rejectedEvents,
      pulledConfig,
      pulledEvents,
      backoffMs: 0,
    };
  } catch (err) {
    const syncErr = toRemoteSyncError(err);
    return {
      ok: false,
      pushedConfig,
      pushedEvents,
      rejectedEvents,
      pulledConfig,
      pulledEvents,
      backoffMs: computeNextBackoff(prevBackoff, syncErr.isRateLimit),
      errorMessage: syncErr.message,
    };
  }
}
