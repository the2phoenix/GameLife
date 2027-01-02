import type {
  CategoryRow,
  DayResultRow,
  GoalRow,
  GoalStatus,
  GoalType,
  LogEventRow,
  ReviewRow,
  TrackableDayRow,
  TrackableKind,
  TrackableMode,
  TrackableRow,
  UserAchievementRow,
  UserStatsRow,
} from './types';

export type DbRecord = Record<string, unknown>;

export function categoryToRemote(row: CategoryRow): DbRecord {
  return {
    id: row.id,
    user_id: row.userId,
    name: row.name,
    color: row.color,
    icon: row.icon,
    sort_order: row.sortOrder,
    archived: row.archived,
  };
}

export function categoryFromRemote(raw: DbRecord): CategoryRow {
  return {
    id: String(raw.id),
    userId: String(raw.user_id),
    name: String(raw.name),
    color: Number(raw.color),
    icon: String(raw.icon ?? 'star'),
    sortOrder: Number(raw.sort_order ?? 0),
    archived: Boolean(raw.archived),
    updatedAt: String(raw.updated_at),
  };
}

export function goalToRemote(row: GoalRow): DbRecord {
  return {
    id: row.id,
    user_id: row.userId,
    category_id: row.categoryId,
    title: row.title,
    done_when: row.doneWhen,
    goal_type: row.goalType,
    baseline: row.baseline,
    target: row.target,
    unit: row.unit,
    deadline: row.deadline,
    status: row.status,
    completed_at: row.completedAt,
  };
}

export function goalFromRemote(raw: DbRecord): GoalRow {
  return {
    id: String(raw.id),
    userId: String(raw.user_id),
    categoryId: String(raw.category_id),
    title: String(raw.title),
    doneWhen: raw.done_when == null ? null : String(raw.done_when),
    goalType: String(raw.goal_type) as GoalType,
    baseline: raw.baseline == null ? null : Number(raw.baseline),
    target: raw.target == null ? null : Number(raw.target),
    unit: raw.unit == null ? null : String(raw.unit),
    deadline: raw.deadline == null ? null : String(raw.deadline),
    status: String(raw.status) as GoalStatus,
    completedAt: raw.completed_at == null ? null : String(raw.completed_at),
    updatedAt: String(raw.updated_at),
  };
}

export function trackableToRemote(row: TrackableRow): DbRecord {
  return {
    id: row.id,
    user_id: row.userId,
    category_id: row.categoryId,
    goal_id: row.goalId,
    name: row.name,
    kind: row.kind,
    mode: row.mode,
    unit: row.unit,
    floor_value: row.floorValue,
    target_value: row.targetValue,
    stretch_value: row.stretchValue,
    min_value: row.minValue,
    max_value: row.maxValue,
    effort_weight: row.effortWeight,
    is_core: row.isCore,
    schedule: row.schedule,
    archived: row.archived,
    // Optional created_at passthrough for trackables only (preserves future start dates on import).
    ...(row.createdAt ? { created_at: row.createdAt } : {}),
  };
}

export function trackableFromRemote(raw: DbRecord): TrackableRow {
  return {
    id: String(raw.id),
    userId: String(raw.user_id),
    categoryId: String(raw.category_id),
    goalId: raw.goal_id == null ? null : String(raw.goal_id),
    name: String(raw.name),
    kind: String(raw.kind) as TrackableKind,
    mode: String(raw.mode ?? 'threshold') as TrackableMode,
    unit: raw.unit == null ? null : String(raw.unit),
    floorValue: Number(raw.floor_value),
    targetValue: Number(raw.target_value),
    stretchValue: raw.stretch_value == null ? null : Number(raw.stretch_value),
    minValue: Number(raw.min_value ?? 0),
    maxValue: Number(raw.max_value ?? 100000),
    effortWeight: Number(raw.effort_weight ?? 1) as 1 | 2 | 3,
    isCore: Boolean(raw.is_core),
    schedule: Number(raw.schedule ?? 127),
    archived: Boolean(raw.archived),
    createdAt: String(raw.created_at),
    updatedAt: String(raw.updated_at),
  };
}

export function reviewToRemote(row: ReviewRow): DbRecord {
  return {
    id: row.id,
    user_id: row.userId,
    period_start: row.periodStart,
    what_broke: row.whatBroke,
    one_change: row.oneChange,
  };
}

export function reviewFromRemote(raw: DbRecord): ReviewRow {
  return {
    id: String(raw.id),
    userId: String(raw.user_id),
    periodStart: String(raw.period_start),
    whatBroke: raw.what_broke == null ? null : String(raw.what_broke),
    oneChange: raw.one_change == null ? null : String(raw.one_change),
    createdAt: String(raw.created_at),
    updatedAt: String(raw.updated_at),
  };
}

export function eventToRemote(row: LogEventRow): DbRecord {
  return {
    id: row.id,
    user_id: row.userId,
    trackable_id: row.trackableId,
    value: row.value,
    occurred_at: row.occurredAt,
    recorded_at: row.recordedAt,
    void_of: row.voidOf,
  };
}

export function eventFromRemote(raw: DbRecord): LogEventRow {
  return {
    id: String(raw.id),
    userId: String(raw.user_id),
    trackableId: String(raw.trackable_id),
    value: Number(raw.value),
    occurredAt: String(raw.occurred_at),
    recordedAt: String(raw.recorded_at),
    localDate: String(raw.local_date),
    scoreMult: Number(raw.score_mult ?? 1),
    voidOf: raw.void_of == null ? null : String(raw.void_of),
    createdAt: String(raw.created_at),
  };
}

export function dayResultFromRemote(raw: DbRecord): DayResultRow {
  return {
    localDate: String(raw.local_date),
    coreScheduled: Number(raw.core_scheduled ?? 0),
    coreFloorMet: Number(raw.core_floor_met ?? 0),
    counted: Boolean(raw.counted),
    xp: Number(raw.xp ?? 0),
  };
}

export function trackableDayFromRemote(raw: DbRecord): TrackableDayRow {
  return {
    trackableId: String(raw.trackable_id),
    localDate: String(raw.local_date),
    value: Number(raw.value),
    tier: Number(raw.tier ?? 0),
    mult: Number(raw.mult ?? 1),
  };
}

export function statsFromRemote(raw: DbRecord): UserStatsRow {
  return {
    key: 'self',
    totalXp: Number(raw.total_xp ?? 0),
    level: Number(raw.level ?? 1),
    rankLetter: String(raw.rank_letter ?? 'E'),
    currentStreak: Number(raw.current_streak ?? 0),
    bestStreak: Number(raw.best_streak ?? 0),
    graceUsed: Boolean(raw.grace_used),
    recoveryOpen: Boolean(raw.recovery_open),
    lastCountedDate: raw.last_counted_date == null ? null : String(raw.last_counted_date),
    eventCount: Number(raw.event_count ?? 0),
    updatedAt: String(raw.updated_at),
  };
}

export function achievementFromRemote(raw: DbRecord): UserAchievementRow {
  return {
    key: String(raw.achievement_key),
    unlockedAt: String(raw.unlocked_at),
    seen: Boolean(raw.seen),
  };
}
