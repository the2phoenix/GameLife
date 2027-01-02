import Dexie, { type Table } from 'dexie';
import type {
  CategoryRow,
  ConfigOutboxRow,
  DayResultRow,
  GoalRow,
  LogEventRow,
  MetaRow,
  OutboxRow,
  RejectedRow,
  ReviewRow,
  TrackableDayRow,
  TrackableRow,
  UserAchievementRow,
  UserStatsRow,
} from './types';

export class GamelifeDB extends Dexie {
  meta!: Table<MetaRow, string>;
  categories!: Table<CategoryRow, string>;
  goals!: Table<GoalRow, string>;
  trackables!: Table<TrackableRow, string>;
  events!: Table<LogEventRow, string>;
  outbox!: Table<OutboxRow, string>;
  configOutbox!: Table<ConfigOutboxRow, number>;
  rejected!: Table<RejectedRow, string>;
  dayResults!: Table<DayResultRow, string>;
  trackableDays!: Table<TrackableDayRow, [string, string]>;
  stats!: Table<UserStatsRow, string>;
  achievements!: Table<UserAchievementRow, string>;
  reviews!: Table<ReviewRow, string>;

  constructor() {
    super('gamelife');

    // Exact schema from docs/trd.md section 3.
    this.version(1).stores({
      meta: 'key',
      categories: 'id, sortOrder, archived',
      goals: 'id, categoryId, status',
      trackables: 'id, categoryId, goalId, archived',
      events: 'id, trackableId, localDate, [trackableId+localDate], createdAt',
      outbox: 'id, queuedAt',
      configOutbox: '++seq, table, rowId',
      rejected: 'id, reason',
      dayResults: 'localDate',
      trackableDays: '[trackableId+localDate], localDate',
      stats: 'key',
      achievements: 'key',
      reviews: 'id, periodStart',
    });
  }
}

export const db = new GamelifeDB();

export async function clearLocalData(): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.meta,
      db.categories,
      db.goals,
      db.trackables,
      db.events,
      db.outbox,
      db.configOutbox,
      db.rejected,
      db.dayResults,
      db.trackableDays,
      db.stats,
      db.achievements,
      db.reviews,
    ],
    async () => {
      await Promise.all([
        db.meta.clear(),
        db.categories.clear(),
        db.goals.clear(),
        db.trackables.clear(),
        db.events.clear(),
        db.outbox.clear(),
        db.configOutbox.clear(),
        db.rejected.clear(),
        db.dayResults.clear(),
        db.trackableDays.clear(),
        db.stats.clear(),
        db.achievements.clear(),
        db.reviews.clear(),
      ]);
    },
  );
}
