import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  CategoryRow,
  ConfigOutboxRow,
  GoalRow,
  LogEventRow,
  OutboxRow,
  ReviewRow,
  TrackableRow,
} from './types';

const mockDb = vi.hoisted(() => {
  function makeMockTable<T extends { id: string }>() {
    const rows = new Map<string, T>();
    return {
      rows,
      async bulkPut(items: T[]) {
        for (const item of items) {
          rows.set(item.id, item);
        }
      },
      toCollection() {
        return {
          async primaryKeys() {
            return Array.from(rows.keys());
          },
        };
      },
    };
  }

  return {
    categories: makeMockTable<CategoryRow>(),
    goals: makeMockTable<GoalRow>(),
    trackables: makeMockTable<TrackableRow>(),
    reviews: makeMockTable<ReviewRow>(),
    events: makeMockTable<LogEventRow>(),
    outbox: makeMockTable<OutboxRow>(),
    configOutbox: {
      items: [] as ConfigOutboxRow[],
      async bulkAdd(entries: ConfigOutboxRow[]) {
        this.items.push(...entries);
      },
    },
    async transaction(_mode: string, _tables: unknown[], fn: () => Promise<void>) {
      await fn();
    },
  };
});

vi.mock('./db', () => ({ db: mockDb }));

import {
  MAX_IMPORT_EVENTS,
  eventsToCsv,
  importBackupJson,
  validateImportPayload,
} from './exportImport';

beforeEach(() => {
  mockDb.categories.rows.clear();
  mockDb.goals.rows.clear();
  mockDb.trackables.rows.clear();
  mockDb.reviews.rows.clear();
  mockDb.events.rows.clear();
  mockDb.outbox.rows.clear();
  mockDb.configOutbox.items.length = 0;
});

describe('export and import helpers', () => {
  it('escapes CSV fields properly', () => {
    const csv = eventsToCsv([
      {
        id: 'e1',
        userId: 'u1',
        trackableId: 't1',
        value: 2,
        occurredAt: '2027-01-02T08:00:00Z',
        recordedAt: '2027-01-02T08:00:00Z',
        localDate: '2027-01-02',
        scoreMult: 1,
        voidOf: null,
        createdAt: '2027-01-02T08:00:00Z',
      },
    ]);
    const lines = csv.split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain('trackable_id');
    expect(lines[1]).toContain('2027-01-02');
  });

  it('accepts valid Gamelife v1 JSON exports and rejects bad schemas', () => {
    const valid = validateImportPayload({
      app: 'gamelife',
      version: 1,
      exportedAt: '2027-01-02T00:00:00Z',
      categories: [{ id: '10000000-0000-0000-0000-000000000001', name: 'Body' }],
      goals: [],
      trackables: [],
      events: [],
      reviews: [],
    });
    expect(valid.categories).toHaveLength(1);

    expect(() => validateImportPayload({ app: 'other', version: 1 })).toThrow();
    expect(() => validateImportPayload(null)).toThrow();
  });

  it('validates optional createdAt on trackables only', () => {
    const valid = validateImportPayload({
      app: 'gamelife',
      version: 1,
      exportedAt: '2027-01-02T00:00:00Z',
      categories: [{ id: '10000000-0000-0000-0000-000000000001', name: 'Business' }],
      goals: [],
      trackables: [
        {
          id: '20000000-0000-0000-0000-000000000001',
          categoryId: '10000000-0000-0000-0000-000000000001',
          name: 'Messages sent',
          createdAt: '2027-01-11T06:00:00.000Z',
        },
      ],
      events: [],
      reviews: [],
    });
    expect(valid.trackables[0]?.createdAt).toBe('2027-01-11T06:00:00.000Z');

    expect(() =>
      validateImportPayload({
        app: 'gamelife',
        version: 1,
        exportedAt: '2027-01-02T00:00:00Z',
        categories: [{ id: '10000000-0000-0000-0000-000000000001', name: 'Business' }],
        goals: [],
        trackables: [
          {
            id: '20000000-0000-0000-0000-000000000001',
            categoryId: '10000000-0000-0000-0000-000000000001',
            name: 'Bad date',
            createdAt: 'not-a-date',
          },
        ],
        events: [],
        reviews: [],
      }),
    ).toThrow(/createdAt/i);
  });

  it('enforces the 20,000 event import cap', () => {
    const tooMany = Array.from({ length: MAX_IMPORT_EVENTS + 1 }, (_, i) => ({
      id: `00000000-${i}`,
      trackableId: '10000000-0000-0000-0000-000000000001',
      value: 1,
    }));
    expect(() =>
      validateImportPayload({
        app: 'gamelife',
        version: 1,
        exportedAt: '2027-01-02T00:00:00Z',
        categories: [],
        goals: [],
        trackables: [],
        events: tooMany,
        reviews: [],
      }),
    ).toThrow(/20,000/);
  });

  it('replaces placeholder userId, preserves trackable createdAt, and upserts config rows by id', async () => {
    const targetUserId = '99999999-9999-4999-8999-999999999999';
    const placeholder = '00000000-0000-0000-0000-000000000000';
    const catId = '10000000-0000-4000-8000-000000000001';
    const goalId = '20000000-0000-4000-8000-000000000002';
    const tkId = '30000000-0000-4000-8000-000000000003';

    const first = validateImportPayload({
      app: 'gamelife',
      version: 1,
      exportedAt: '2027-01-02T00:00:00.000Z',
      categories: [
        {
          id: catId,
          userId: placeholder,
          name: 'Body',
          color: 2,
          icon: 'dumbbell',
          sortOrder: 0,
          archived: false,
          updatedAt: '2027-01-02T00:00:00.000Z',
        },
      ],
      goals: [
        {
          id: goalId,
          userId: placeholder,
          categoryId: catId,
          title: 'Lean V-taper',
          doneWhen: 'Waist 33',
          goalType: 'numeric',
          baseline: 36,
          target: 33,
          unit: 'in',
          deadline: '2027-03-22',
          status: 'active',
          completedAt: null,
          updatedAt: '2027-01-02T00:00:00.000Z',
        },
      ],
      trackables: [
        {
          id: tkId,
          userId: placeholder,
          categoryId: catId,
          goalId: null,
          name: 'Protein',
          kind: 'number',
          mode: 'threshold',
          unit: 'g',
          floorValue: 146,
          targetValue: 170,
          stretchValue: null,
          minValue: 0,
          maxValue: 400,
          effortWeight: 1,
          isCore: false,
          schedule: 127,
          archived: false,
          createdAt: '2027-01-02T00:00:00.000Z',
          updatedAt: '2027-01-02T00:00:00.000Z',
        },
      ],
      events: [],
      reviews: [],
    });

    await importBackupJson(first, targetUserId);

    expect(mockDb.categories.rows.get(catId)?.userId).toBe(targetUserId);
    expect(mockDb.goals.rows.get(goalId)?.userId).toBe(targetUserId);
    expect(mockDb.trackables.rows.get(tkId)?.userId).toBe(targetUserId);
    expect(mockDb.trackables.rows.get(tkId)?.createdAt).toBe('2027-01-02T00:00:00.000Z');
    expect(mockDb.trackables.rows.size).toBe(1);

    // Second import with updated name, weight, schedule, and createdAt updates in place (no duplicate)
    const second = validateImportPayload({
      ...first,
      trackables: [
        {
          ...first.trackables[0],
          name: 'Protein (170 g days)',
          effortWeight: 2,
          schedule: 117,
          createdAt: '2027-01-18T06:00:00.000Z',
        },
      ],
    });

    await importBackupJson(second, targetUserId);

    expect(mockDb.categories.rows.size).toBe(1);
    expect(mockDb.goals.rows.size).toBe(1);
    expect(mockDb.trackables.rows.size).toBe(1);
    const updated = mockDb.trackables.rows.get(tkId);
    expect(updated?.userId).toBe(targetUserId);
    expect(updated?.name).toBe('Protein (170 g days)');
    expect(updated?.effortWeight).toBe(2);
    expect(updated?.schedule).toBe(117);
    expect(updated?.createdAt).toBe('2027-01-18T06:00:00.000Z');
  });
});
