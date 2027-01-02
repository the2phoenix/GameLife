import { computeLocalDate, shiftLocalDate } from '../../core/engine';
import { clearLocalData, db } from '../../data/db';
import type { CategoryRow, GoalRow, LogEventRow, TrackableRow } from '../../data/types';

export const DEMO_USER_ID = '00000000-0000-0000-0000-00000000d300';

export async function seedDemoData(timeZone = 'UTC'): Promise<void> {
  await clearLocalData();

  const now = new Date();
  const todayLocal = computeLocalDate(now, timeZone);
  const createdAt = `${shiftLocalDate(todayLocal, -16)}T06:00:00.000Z`;
  const updatedAt = now.toISOString();

  const categories: CategoryRow[] = [
    { id: 'd-cat-body', userId: DEMO_USER_ID, name: 'Body', color: 0, icon: 'dumbbell', sortOrder: 0, archived: false, updatedAt },
    { id: 'd-cat-craft', userId: DEMO_USER_ID, name: 'Craft', color: 2, icon: 'briefcase', sortOrder: 1, archived: false, updatedAt },
    { id: 'd-cat-money', userId: DEMO_USER_ID, name: 'Money', color: 4, icon: 'coin', sortOrder: 2, archived: false, updatedAt },
    { id: 'd-cat-mind', userId: DEMO_USER_ID, name: 'Mind', color: 5, icon: 'book', sortOrder: 3, archived: false, updatedAt },
    { id: 'd-cat-people', userId: DEMO_USER_ID, name: 'People', color: 3, icon: 'users', sortOrder: 4, archived: false, updatedAt },
    { id: 'd-cat-spirit', userId: DEMO_USER_ID, name: 'Spirit', color: 1, icon: 'flame', sortOrder: 5, archived: false, updatedAt },
  ];

  const goals: GoalRow[] = [
    {
      id: 'd-goal-1',
      userId: DEMO_USER_ID,
      categoryId: 'd-cat-body',
      title: 'Reach 72 kg',
      doneWhen: 'Morning weigh-in at or below 72 kg',
      goalType: 'numeric',
      baseline: 76,
      target: 72,
      unit: 'kg',
      deadline: shiftLocalDate(todayLocal, 45),
      status: 'active',
      completedAt: null,
      updatedAt,
    },
    {
      id: 'd-goal-2',
      userId: DEMO_USER_ID,
      categoryId: 'd-cat-money',
      title: 'Ship 5 outreach sprints',
      doneWhen: 'Hit floor on outreach 5 days this week',
      goalType: 'weekly_count',
      baseline: 0,
      target: 5,
      unit: 'days',
      deadline: shiftLocalDate(todayLocal, 14),
      status: 'active',
      completedAt: null,
      updatedAt,
    },
  ];

  const trackables: TrackableRow[] = [
    { id: 'd-tk-workout', userId: DEMO_USER_ID, categoryId: 'd-cat-body', goalId: null, name: 'Workout', kind: 'tick', mode: 'threshold', unit: null, floorValue: 1, targetValue: 1, stretchValue: null, minValue: 0, maxValue: 1, effortWeight: 2, isCore: true, schedule: 127, archived: false, createdAt, updatedAt },
    { id: 'd-tk-weight', userId: DEMO_USER_ID, categoryId: 'd-cat-body', goalId: 'd-goal-1', name: 'Weight', kind: 'number', mode: 'log_only', unit: 'kg', floorValue: 0, targetValue: 72, stretchValue: null, minValue: 30, maxValue: 250, effortWeight: 1, isCore: false, schedule: 127, archived: false, createdAt, updatedAt },
    { id: 'd-tk-deep', userId: DEMO_USER_ID, categoryId: 'd-cat-craft', goalId: null, name: 'Deep work', kind: 'number', mode: 'threshold', unit: 'min', floorValue: 30, targetValue: 120, stretchValue: 180, minValue: 0, maxValue: 600, effortWeight: 3, isCore: true, schedule: 127, archived: false, createdAt, updatedAt },
    { id: 'd-tk-sends', userId: DEMO_USER_ID, categoryId: 'd-cat-money', goalId: 'd-goal-2', name: 'Outreach sends', kind: 'counter', mode: 'threshold', unit: 'sends', floorValue: 5, targetValue: 20, stretchValue: 30, minValue: 0, maxValue: 200, effortWeight: 2, isCore: true, schedule: 127, archived: false, createdAt, updatedAt },
    { id: 'd-tk-read', userId: DEMO_USER_ID, categoryId: 'd-cat-mind', goalId: null, name: 'Reading', kind: 'number', mode: 'threshold', unit: 'min', floorValue: 10, targetValue: 30, stretchValue: null, minValue: 0, maxValue: 300, effortWeight: 1, isCore: false, schedule: 127, archived: false, createdAt, updatedAt },
    { id: 'd-tk-people', userId: DEMO_USER_ID, categoryId: 'd-cat-people', goalId: null, name: 'Check in with friend', kind: 'tick', mode: 'threshold', unit: null, floorValue: 1, targetValue: 1, stretchValue: null, minValue: 0, maxValue: 1, effortWeight: 1, isCore: false, schedule: 127, archived: false, createdAt, updatedAt },
    { id: 'd-tk-meditate', userId: DEMO_USER_ID, categoryId: 'd-cat-spirit', goalId: null, name: 'Breathwork', kind: 'tick', mode: 'threshold', unit: null, floorValue: 1, targetValue: 1, stretchValue: null, minValue: 0, maxValue: 1, effortWeight: 1, isCore: false, schedule: 127, archived: false, createdAt, updatedAt },
  ];

  const events: LogEventRow[] = [];
  for (let d = 14; d >= 1; d--) {
    const localDate = shiftLocalDate(todayLocal, -d);
    const ts = `${localDate}T10:00:00.000Z`;
    const push = (tkId: string, val: number) => {
      events.push({
        id: `d-ev-${tkId}-${d}`,
        userId: DEMO_USER_ID,
        trackableId: tkId,
        value: val,
        occurredAt: ts,
        recordedAt: ts,
        localDate,
        scoreMult: 1,
        voidOf: null,
        createdAt: ts,
      });
    };

    if (d !== 6) push('d-tk-workout', 1);
    push('d-tk-weight', Number((75.8 - (14 - d) * 0.14).toFixed(1)));
    push('d-tk-deep', d % 4 === 0 ? 45 : 135);
    if (d % 3 !== 0) push('d-tk-sends', d % 2 === 0 ? 22 : 10);
    if (d % 2 === 0) push('d-tk-read', 30);
    if (d % 3 === 0) push('d-tk-people', 1);
    if (d % 2 === 1) push('d-tk-meditate', 1);
  }

  await db.transaction('rw', [db.categories, db.goals, db.trackables, db.events, db.stats], async () => {
    await db.categories.bulkPut(categories);
    await db.goals.bulkPut(goals);
    await db.trackables.bulkPut(trackables);
    await db.events.bulkPut(events);
    await db.stats.put({
      key: 'self',
      totalXp: 1420,
      level: 5,
      rankLetter: 'E',
      currentStreak: 5,
      bestStreak: 8,
      graceUsed: false,
      recoveryOpen: false,
      lastCountedDate: shiftLocalDate(todayLocal, -1),
      eventCount: events.length,
      updatedAt,
    });
  });
}
