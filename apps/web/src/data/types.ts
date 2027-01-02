export type GoalType = 'numeric' | 'milestone' | 'weekly_count' | 'daily_threshold';
export type GoalStatus = 'active' | 'done' | 'dropped';
export type TrackableKind = 'tick' | 'counter' | 'number';
export type TrackableMode = 'threshold' | 'log_only';

export type ConfigTableName = 'categories' | 'goals' | 'trackables' | 'reviews';

export interface MetaRow {
  key: string;
  value: string;
}

export interface CategoryRow {
  id: string;
  userId: string;
  name: string;
  color: number; // 0..7
  icon: string;
  sortOrder: number;
  archived: boolean;
  updatedAt: string;
}

export interface GoalRow {
  id: string;
  userId: string;
  categoryId: string;
  title: string;
  doneWhen: string | null;
  goalType: GoalType;
  baseline: number | null;
  target: number | null;
  unit: string | null;
  deadline: string | null;
  status: GoalStatus;
  completedAt: string | null;
  updatedAt: string;
}

export interface TrackableRow {
  id: string;
  userId: string;
  categoryId: string;
  goalId: string | null;
  name: string;
  kind: TrackableKind;
  mode: TrackableMode;
  unit: string | null;
  floorValue: number;
  targetValue: number;
  stretchValue: number | null;
  minValue: number;
  maxValue: number;
  effortWeight: 1 | 2 | 3;
  isCore: boolean;
  schedule: number; // bitmask 0..127, bit 0 = Mon ... bit 6 = Sun
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LogEventRow {
  id: string;
  userId: string;
  trackableId: string;
  value: number;
  occurredAt: string;
  recordedAt: string;
  localDate: string;
  scoreMult: number;
  voidOf: string | null;
  createdAt: string;
}

export interface OutboxRow {
  id: string;
  queuedAt: string;
}

export interface ConfigOutboxRow {
  seq?: number;
  table: ConfigTableName;
  rowId: string;
  queuedAt: string;
}

export interface RejectedRow {
  id: string;
  reason: string;
  rejectedAt: string;
}

export interface DayResultRow {
  localDate: string;
  coreScheduled: number;
  coreFloorMet: number;
  counted: boolean;
  xp: number;
}

export interface TrackableDayRow {
  trackableId: string;
  localDate: string;
  value: number;
  tier: number;
  mult: number;
}

export interface UserStatsRow {
  key: 'self';
  totalXp: number;
  level: number;
  rankLetter: string;
  currentStreak: number;
  bestStreak: number;
  graceUsed: boolean;
  recoveryOpen: boolean;
  lastCountedDate: string | null;
  eventCount: number;
  updatedAt: string;
}

export interface UserAchievementRow {
  key: string;
  unlockedAt: string;
  seen: boolean;
}

export interface ReviewRow {
  id: string;
  userId: string;
  periodStart: string;
  whatBroke: string | null;
  oneChange: string | null;
  createdAt: string;
  updatedAt: string;
}

export type SyncChipStatus = 'synced' | 'pending' | 'offline' | 'attention';
