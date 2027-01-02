// Mirrors public.achievements_catalog in supabase/migrations/20261230000001_schema.sql.
// Achievements give recognition only — never XP (docs/features.md GM-08).

export type AchievementKey =
  | 'first_step'
  | 'week_one'
  | 'iron_month'
  | 'automatic'
  | 'flawless_month'
  | 'comeback'
  | 'balanced_hexagon'
  | 'reviewer'
  | 'squad_up'
  | 'goal_getter'
  | 'century'
  | 'category_master';

export interface AchievementDef {
  key: AchievementKey;
  name: string;
  rule: string;
  sortOrder: number;
}

export const ACHIEVEMENTS_CATALOG: readonly AchievementDef[] = [
  { key: 'first_step', name: 'First Step', rule: 'Log anything once', sortOrder: 1 },
  { key: 'week_one', name: 'Week One', rule: 'Reach a 7-day streak', sortOrder: 2 },
  { key: 'iron_month', name: 'Iron Month', rule: 'Reach a 30-day streak', sortOrder: 3 },
  { key: 'automatic', name: 'Automatic', rule: 'Reach a 66-day streak', sortOrder: 4 },
  {
    key: 'flawless_month',
    name: 'Flawless Month',
    rule: '28 scheduled days in a row, all counted, no grace day',
    sortOrder: 5,
  },
  { key: 'comeback', name: 'Comeback', rule: 'Complete a recovery quest', sortOrder: 6 },
  {
    key: 'balanced_hexagon',
    name: 'Balanced Hexagon',
    rule: 'Every axis at 60% or more over 30 days (3+ axes, 14+ days)',
    sortOrder: 7,
  },
  { key: 'reviewer', name: 'Reviewer', rule: 'Four weekly reviews in a row', sortOrder: 8 },
  { key: 'squad_up', name: 'Squad Up', rule: 'Make your first friend', sortOrder: 9 },
  { key: 'goal_getter', name: 'Goal Getter', rule: 'Finish a goal', sortOrder: 10 },
  { key: 'century', name: 'Century', rule: 'Log 100 events', sortOrder: 11 },
  {
    key: 'category_master',
    name: 'Category Master',
    rule: 'Reach level 10 in any category',
    sortOrder: 12,
  },
];

export const ACHIEVEMENT_BY_KEY = new Map<string, AchievementDef>(
  ACHIEVEMENTS_CATALOG.map((def) => [def.key, def]),
);

export interface AchievementEvalInput {
  eventCount: number;
  bestStreak: number;
  bestCleanRun: number;
  comebackEarned: boolean;
  axesCount: number;
  daysWithData30: number;
  minAxisScore: number;
  consecutiveReviews: number;
  acceptedFriendsCount: number;
  completedGoalsCount: number;
  maxCategoryLevel: number;
}

/**
 * Pure client-side preview evaluator (used for offline preview & demo mode).
 * Server user_achievements always win once synced.
 */
export function evaluateAchievementKeys(input: AchievementEvalInput): Set<AchievementKey> {
  const earned = new Set<AchievementKey>();
  if (input.eventCount >= 1) earned.add('first_step');
  if (input.bestStreak >= 7) earned.add('week_one');
  if (input.bestStreak >= 30) earned.add('iron_month');
  if (input.bestStreak >= 66) earned.add('automatic');
  if (input.bestCleanRun >= 28) earned.add('flawless_month');
  if (input.comebackEarned) earned.add('comeback');
  if (input.axesCount >= 3 && input.daysWithData30 >= 14 && input.minAxisScore >= 60) {
    earned.add('balanced_hexagon');
  }
  if (input.consecutiveReviews >= 4) earned.add('reviewer');
  if (input.acceptedFriendsCount >= 1) earned.add('squad_up');
  if (input.completedGoalsCount >= 1) earned.add('goal_getter');
  if (input.eventCount >= 100) earned.add('century');
  if (input.maxCategoryLevel >= 10) earned.add('category_master');
  return earned;
}
