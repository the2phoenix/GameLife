import { db } from './db';
import type { SyncStore } from './syncEngine';
import type {
  CategoryRow,
  ConfigTableName,
  DayResultRow,
  GoalRow,
  LogEventRow,
  ReviewRow,
  TrackableDayRow,
  TrackableRow,
  UserAchievementRow,
  UserStatsRow,
} from './types';

export const dexieSyncStore: SyncStore = {
  async getMeta(key: string) {
    const row = await db.meta.get(key);
    return row?.value;
  },

  async setMeta(key: string, value: string) {
    await db.meta.put({ key, value });
  },

  async getConfigOutbox() {
    return db.configOutbox.orderBy('seq').toArray();
  },

  async deleteConfigOutboxSeqs(seqs: number[]) {
    if (seqs.length === 0) return;
    await db.configOutbox.bulkDelete(seqs);
  },

  async getConfigRow(table: ConfigTableName, id: string) {
    switch (table) {
      case 'categories':
        return db.categories.get(id);
      case 'goals':
        return db.goals.get(id);
      case 'trackables':
        return db.trackables.get(id);
      case 'reviews':
        return db.reviews.get(id);
    }
  },

  async upsertConfigRows(table: ConfigTableName, rows) {
    if (rows.length === 0) return;
    switch (table) {
      case 'categories':
        await db.categories.bulkPut(rows as CategoryRow[]);
        break;
      case 'goals':
        await db.goals.bulkPut(rows as GoalRow[]);
        break;
      case 'trackables':
        await db.trackables.bulkPut(rows as TrackableRow[]);
        break;
      case 'reviews':
        await db.reviews.bulkPut(rows as ReviewRow[]);
        break;
    }
  },

  async getEventOutbox() {
    return db.outbox.orderBy('queuedAt').toArray();
  },

  async getEventsByIds(ids: string[]) {
    const rows = await db.events.bulkGet(ids);
    return rows.filter((row): row is LogEventRow => Boolean(row));
  },

  async deleteOutboxIds(ids: string[]) {
    if (ids.length === 0) return;
    await db.outbox.bulkDelete(ids);
  },

  async upsertEvents(rows: LogEventRow[]) {
    if (rows.length === 0) return;
    await db.events.bulkPut(rows);
  },

  async addRejected(id: string, reason: string) {
    await db.rejected.put({ id, reason, rejectedAt: new Date().toISOString() });
  },

  async replaceDayResultsWindow(sinceDate: string, rows: DayResultRow[]) {
    await db.transaction('rw', db.dayResults, async () => {
      await db.dayResults.where('localDate').aboveOrEqual(sinceDate).delete();
      if (rows.length > 0) {
        await db.dayResults.bulkPut(rows);
      }
    });
  },

  async replaceTrackableDaysWindow(sinceDate: string, rows: TrackableDayRow[]) {
    await db.transaction('rw', db.trackableDays, async () => {
      await db.trackableDays.where('localDate').aboveOrEqual(sinceDate).delete();
      if (rows.length > 0) {
        await db.trackableDays.bulkPut(rows);
      }
    });
  },

  async putStats(stats: UserStatsRow) {
    await db.stats.put(stats);
  },

  async replaceAchievements(rows: UserAchievementRow[]) {
    await db.transaction('rw', db.achievements, async () => {
      await db.achievements.clear();
      if (rows.length > 0) {
        await db.achievements.bulkPut(rows);
      }
    });
  },
};
