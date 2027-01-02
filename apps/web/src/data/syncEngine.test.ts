import { describe, expect, it } from 'vitest';
import {
  EVENT_BATCH_SIZE,
  MAX_BACKOFF_MS,
  RemoteSyncError,
  computeNextBackoff,
  runSyncCycle,
  subtractOverlapIso,
  type SyncRemote,
  type SyncStore,
} from './syncEngine';
import type {
  CategoryRow,
  ConfigOutboxRow,
  ConfigTableName,
  GoalRow,
  LogEventRow,
  OutboxRow,
  ReviewRow,
  TrackableRow,
} from './types';

function createMemoryStore(): SyncStore & {
  meta: Map<string, string>;
  configOutbox: ConfigOutboxRow[];
  categories: Map<string, CategoryRow>;
  goals: Map<string, GoalRow>;
  trackables: Map<string, TrackableRow>;
  reviews: Map<string, ReviewRow>;
  outbox: OutboxRow[];
  events: Map<string, LogEventRow>;
  rejected: Map<string, string>;
} {
  const meta = new Map<string, string>();
  const configOutbox: ConfigOutboxRow[] = [];
  const categories = new Map<string, CategoryRow>();
  const goals = new Map<string, GoalRow>();
  const trackables = new Map<string, TrackableRow>();
  const reviews = new Map<string, ReviewRow>();
  const outbox: OutboxRow[] = [];
  const events = new Map<string, LogEventRow>();
  const rejected = new Map<string, string>();

  const tableMap = (table: ConfigTableName) => {
    switch (table) {
      case 'categories':
        return categories as Map<string, CategoryRow | GoalRow | TrackableRow | ReviewRow>;
      case 'goals':
        return goals as Map<string, CategoryRow | GoalRow | TrackableRow | ReviewRow>;
      case 'trackables':
        return trackables as Map<string, CategoryRow | GoalRow | TrackableRow | ReviewRow>;
      case 'reviews':
        return reviews as Map<string, CategoryRow | GoalRow | TrackableRow | ReviewRow>;
    }
  };

  return {
    meta,
    configOutbox,
    categories,
    goals,
    trackables,
    reviews,
    outbox,
    events,
    rejected,
    async getMeta(key) {
      return meta.get(key);
    },
    async setMeta(key, value) {
      meta.set(key, value);
    },
    async getConfigOutbox() {
      return [...configOutbox];
    },
    async deleteConfigOutboxSeqs(seqs) {
      const set = new Set(seqs);
      for (let i = configOutbox.length - 1; i >= 0; i--) {
        const seq = configOutbox[i]?.seq;
        if (seq !== undefined && set.has(seq)) {
          configOutbox.splice(i, 1);
        }
      }
    },
    async getConfigRow(table, id) {
      return tableMap(table).get(id);
    },
    async upsertConfigRows(table, rows) {
      const map = tableMap(table);
      for (const row of rows) {
        map.set(row.id, row);
      }
    },
    async getEventOutbox() {
      return [...outbox];
    },
    async getEventsByIds(ids) {
      return ids.map((id) => events.get(id)).filter((e): e is LogEventRow => Boolean(e));
    },
    async deleteOutboxIds(ids) {
      const set = new Set(ids);
      for (let i = outbox.length - 1; i >= 0; i--) {
        if (set.has(outbox[i]!.id)) {
          outbox.splice(i, 1);
        }
      }
    },
    async upsertEvents(rows) {
      for (const row of rows) {
        events.set(row.id, row);
      }
    },
    async addRejected(id, reason) {
      rejected.set(id, reason);
    },
    async replaceDayResultsWindow() {},
    async replaceTrackableDaysWindow() {},
    async putStats() {},
    async replaceAchievements() {},
  };
}

function createFakeRemote(overrides: Partial<SyncRemote> = {}): SyncRemote {
  return {
    async upsertConfig() {},
    async upsertEventsIgnoreDuplicates() {},
    async pullConfig() {
      return [];
    },
    async pullEvents() {
      return [];
    },
    async pullDayResults() {
      return [];
    },
    async pullTrackableDays() {
      return [];
    },
    async pullStats() {
      return null;
    },
    async pullAchievements() {
      return [];
    },
    async refreshMyStats() {},
    ...overrides,
  };
}

function makeCategory(id: string, name: string, updatedAt = '2027-01-02T00:00:00Z'): CategoryRow {
  return { id, userId: 'u1', name, color: 0, icon: 'star', sortOrder: 0, archived: false, updatedAt };
}

function makeTrackable(id: string, categoryId: string): TrackableRow {
  return {
    id,
    userId: 'u1',
    categoryId,
    goalId: null,
    name: 'Workout',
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
    createdAt: '2027-01-02T00:00:00Z',
    updatedAt: '2027-01-02T00:00:00Z',
  };
}

function makeEvent(id: string, trackableId: string, createdAt = '2027-01-02T00:00:00Z'): LogEventRow {
  return {
    id,
    userId: 'u1',
    trackableId,
    value: 1,
    occurredAt: createdAt,
    recordedAt: createdAt,
    localDate: '2027-01-02',
    scoreMult: 1,
    voidOf: null,
    createdAt,
  };
}

describe('syncEngine', () => {
  it('pushes categories before trackables and config before events, coalescing duplicates', async () => {
    const store = createMemoryStore();
    const order: string[] = [];

    store.categories.set('c1', makeCategory('c1', 'Body Updated'));
    store.trackables.set('t1', makeTrackable('t1', 'c1'));
    store.events.set('e1', makeEvent('e1', 't1'));

    store.configOutbox.push(
      { seq: 1, table: 'trackables', rowId: 't1', queuedAt: '2027-01-02T00:00:00Z' },
      { seq: 2, table: 'categories', rowId: 'c1', queuedAt: '2027-01-02T00:00:01Z' },
      { seq: 3, table: 'categories', rowId: 'c1', queuedAt: '2027-01-02T00:00:02Z' },
    );
    store.outbox.push({ id: 'e1', queuedAt: '2027-01-02T00:00:03Z' });

    const remote = createFakeRemote({
      async upsertConfig(table, rows) {
        order.push(`${table}:${rows.length}`);
      },
      async upsertEventsIgnoreDuplicates(rows) {
        order.push(`events:${rows.length}`);
      },
    });

    const result = await runSyncCycle(store, remote);
    expect(result.ok).toBe(true);
    expect(order).toEqual(['categories:1', 'trackables:1', 'events:1']);
    expect(store.configOutbox).toHaveLength(0);
    expect(store.outbox).toHaveLength(0);
  });

  it('batches events at max 50 per push call', async () => {
    const store = createMemoryStore();
    const batchSizes: number[] = [];

    for (let i = 0; i < EVENT_BATCH_SIZE + 5; i++) {
      const id = `e${i}`;
      store.events.set(id, makeEvent(id, 't1'));
      store.outbox.push({ id, queuedAt: `2027-01-02T00:00:${String(i).padStart(2, '0')}Z` });
    }

    const remote = createFakeRemote({
      async upsertEventsIgnoreDuplicates(rows) {
        batchSizes.push(rows.length);
      },
    });

    const result = await runSyncCycle(store, remote);
    expect(result.ok).toBe(true);
    expect(batchSizes).toEqual([50, 5]);
    expect(store.outbox).toHaveLength(0);
  });

  it('isolates a single bad event into rejected while letting valid siblings sync', async () => {
    const store = createMemoryStore();
    store.events.set('good-1', makeEvent('good-1', 't1'));
    store.events.set('bad-1', makeEvent('bad-1', 't1'));
    store.events.set('good-2', makeEvent('good-2', 't1'));
    store.outbox.push(
      { id: 'good-1', queuedAt: '2027-01-02T00:00:01Z' },
      { id: 'bad-1', queuedAt: '2027-01-02T00:00:02Z' },
      { id: 'good-2', queuedAt: '2027-01-02T00:00:03Z' },
    );

    const remote = createFakeRemote({
      async upsertEventsIgnoreDuplicates(rows) {
        if (rows.some((r) => r.id === 'bad-1')) {
          throw new RemoteSyncError('value out of range', { status: 400 });
        }
      },
    });

    const result = await runSyncCycle(store, remote);
    expect(result.ok).toBe(true);
    expect(result.pushedEvents).toBe(2);
    expect(result.rejectedEvents).toBe(1);
    expect(store.outbox).toHaveLength(0);
    expect(store.rejected.get('bad-1')).toBe('value out of range');
  });

  it('keeps outbox intact and applies backoff on network error and rate limit', async () => {
    const store = createMemoryStore();
    store.events.set('e1', makeEvent('e1', 't1'));
    store.outbox.push({ id: 'e1', queuedAt: '2027-01-02T00:00:01Z' });

    const networkRemote = createFakeRemote({
      async upsertEventsIgnoreDuplicates() {
        throw new RemoteSyncError('Failed to fetch', { status: 503 });
      },
    });

    const res1 = await runSyncCycle(store, networkRemote, { previousBackoffMs: 0 });
    expect(res1.ok).toBe(false);
    expect(res1.backoffMs).toBe(1000);
    expect(store.outbox).toHaveLength(1);

    expect(computeNextBackoff(32_000, false)).toBe(MAX_BACKOFF_MS);
    expect(computeNextBackoff(1_000, true)).toBe(MAX_BACKOFF_MS);
  });

  it('subtracts 2-minute overlap from cursor when pulling', () => {
    expect(subtractOverlapIso('2027-01-02T10:05:00.000Z')).toBe('2027-01-02T10:03:00.000Z');
  });

  it('skips overwriting local config rows that still have pending edits', async () => {
    const store = createMemoryStore();
    store.categories.set('c1', makeCategory('c1', 'Local New Name'));
    store.configOutbox.push({ seq: 1, table: 'categories', rowId: 'c1', queuedAt: '2027-01-02T00:00:00Z' });

    // Force push failure? Instead simulate remaining dirty row during pull via custom store.
    const dirtyStore = {
      ...store,
      async deleteConfigOutboxSeqs() {
        // leave dirty row in place
      },
    };

    const remote = createFakeRemote({
      async pullConfig(table) {
        if (table === 'categories') {
          return [makeCategory('c1', 'Stale Server Name', '2027-01-02T01:00:00Z')];
        }
        return [];
      },
    });

    await runSyncCycle(dirtyStore, remote);
    expect(store.categories.get('c1')?.name).toBe('Local New Name');
  });
});
