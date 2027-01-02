import { db } from './db';
import type { CategoryRow, GoalRow, TrackableKind, TrackableMode, TrackableRow } from './types';

function newId(): string {
  return crypto.randomUUID();
}

function nowIso(): string {
  return new Date().toISOString();
}

export interface CategoryInput {
  id?: string;
  userId: string;
  name: string;
  color: number;
  icon: string;
  sortOrder?: number;
  archived?: boolean;
}

export async function saveCategory(input: CategoryInput): Promise<CategoryRow> {
  const now = nowIso();
  const existing = input.id ? await db.categories.get(input.id) : undefined;
  const maxSort = existing
    ? existing.sortOrder
    : (await db.categories.count());

  const row: CategoryRow = {
    id: input.id ?? newId(),
    userId: input.userId,
    name: input.name.trim(),
    color: input.color,
    icon: input.icon,
    sortOrder: input.sortOrder ?? maxSort,
    archived: input.archived ?? existing?.archived ?? false,
    updatedAt: now,
  };

  await db.transaction('rw', db.categories, db.configOutbox, async () => {
    await db.categories.put(row);
    await db.configOutbox.add({ table: 'categories', rowId: row.id, queuedAt: now });
  });

  return row;
}

export async function archiveCategory(id: string): Promise<void> {
  const existing = await db.categories.get(id);
  if (!existing) {
    return;
  }
  const now = nowIso();
  await db.transaction('rw', db.categories, db.configOutbox, async () => {
    await db.categories.put({ ...existing, archived: true, updatedAt: now });
    await db.configOutbox.add({ table: 'categories', rowId: id, queuedAt: now });
  });
}

export async function reorderCategories(orderedIds: string[]): Promise<void> {
  const now = nowIso();
  await db.transaction('rw', db.categories, db.configOutbox, async () => {
    for (let i = 0; i < orderedIds.length; i++) {
      const id = orderedIds[i];
      if (!id) continue;
      const existing = await db.categories.get(id);
      if (!existing || existing.sortOrder === i) continue;
      await db.categories.put({ ...existing, sortOrder: i, updatedAt: now });
      await db.configOutbox.add({ table: 'categories', rowId: id, queuedAt: now });
    }
  });
}

export interface TrackableInput {
  id?: string;
  userId: string;
  categoryId: string;
  goalId?: string | null;
  name: string;
  kind: TrackableKind;
  mode?: TrackableMode;
  unit?: string | null;
  floorValue: number;
  targetValue: number;
  stretchValue?: number | null;
  minValue?: number;
  maxValue?: number;
  effortWeight: 1 | 2 | 3;
  isCore: boolean;
  schedule: number;
  archived?: boolean;
  createdAt?: string;
}

export async function saveTrackable(input: TrackableInput): Promise<TrackableRow> {
  const now = nowIso();
  const existing = input.id ? await db.trackables.get(input.id) : undefined;

  const row: TrackableRow = {
    id: input.id ?? newId(),
    userId: input.userId,
    categoryId: input.categoryId,
    goalId: input.goalId ?? existing?.goalId ?? null,
    name: input.name.trim(),
    kind: input.kind,
    mode: input.kind === 'number' ? (input.mode ?? 'threshold') : 'threshold',
    unit: input.unit?.trim() ? input.unit.trim() : null,
    floorValue: input.floorValue,
    targetValue: input.targetValue,
    stretchValue: input.stretchValue ?? null,
    minValue: input.minValue ?? 0,
    maxValue: input.maxValue ?? 100000,
    effortWeight: input.effortWeight,
    isCore: input.isCore,
    schedule: input.schedule,
    archived: input.archived ?? existing?.archived ?? false,
    createdAt: input.createdAt ?? existing?.createdAt ?? now,
    updatedAt: now,
  };

  await db.transaction('rw', db.trackables, db.configOutbox, async () => {
    await db.trackables.put(row);
    await db.configOutbox.add({ table: 'trackables', rowId: row.id, queuedAt: now });
  });

  return row;
}

export async function archiveTrackable(id: string): Promise<void> {
  const existing = await db.trackables.get(id);
  if (!existing) {
    return;
  }
  const now = nowIso();
  await db.transaction('rw', db.trackables, db.configOutbox, async () => {
    await db.trackables.put({ ...existing, archived: true, updatedAt: now });
    await db.configOutbox.add({ table: 'trackables', rowId: id, queuedAt: now });
  });
}

export async function saveGoal(row: GoalRow): Promise<void> {
  const now = nowIso();
  await db.transaction('rw', db.goals, db.configOutbox, async () => {
    await db.goals.put({ ...row, updatedAt: now });
    await db.configOutbox.add({ table: 'goals', rowId: row.id, queuedAt: now });
  });
}

export async function dismissRejected(id: string): Promise<void> {
  await db.rejected.delete(id);
}
