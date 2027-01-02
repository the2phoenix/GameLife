import { describe, expect, it } from 'vitest';
import {
  MAX_IMPORT_EVENTS,
  eventsToCsv,
  validateImportPayload,
} from './exportImport';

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
});
