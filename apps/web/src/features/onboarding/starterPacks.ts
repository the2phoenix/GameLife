import { saveCategory, saveTrackable } from '../../data/repository';
import type { TrackableKind, TrackableMode, TrackableRow } from '../../data/types';

export interface StarterTrackable {
  name: string;
  kind: TrackableKind;
  mode?: TrackableMode;
  unit?: string;
  floorValue: number;
  targetValue: number;
  stretchValue?: number;
  effortWeight: 1 | 2 | 3;
  isCore: boolean;
  schedule: number;
}

export interface StarterCategory {
  name: string;
  color: number;
  icon: string;
  trackables: StarterTrackable[];
}

export interface StarterPack {
  id: string;
  name: string;
  summary: string;
  categories: StarterCategory[];
}

export const STARTER_PACKS: readonly StarterPack[] = [
  {
    id: 'fit',
    name: 'Fit and Strong',
    summary: 'Training, movement, nutrition, recovery',
    categories: [
      {
        name: 'Body',
        color: 0,
        icon: 'dumbbell',
        trackables: [
          { name: 'Workout', kind: 'tick', floorValue: 1, targetValue: 1, effortWeight: 2, isCore: true, schedule: 62 },
          { name: 'Steps', kind: 'number', unit: 'steps', floorValue: 6000, targetValue: 10000, stretchValue: 14000, effortWeight: 1, isCore: true, schedule: 127 },
        ],
      },
      {
        name: 'Fuel',
        color: 2,
        icon: 'heart',
        trackables: [
          { name: 'Protein', kind: 'number', unit: 'g', floorValue: 100, targetValue: 140, effortWeight: 1, isCore: true, schedule: 127 },
          { name: 'Water', kind: 'counter', unit: 'glasses', floorValue: 6, targetValue: 8, effortWeight: 1, isCore: false, schedule: 127 },
        ],
      },
      {
        name: 'Recovery',
        color: 5,
        icon: 'flame',
        trackables: [
          { name: 'Sleep 7h+', kind: 'tick', floorValue: 1, targetValue: 1, effortWeight: 1, isCore: true, schedule: 127 },
        ],
      },
      {
        name: 'Mobility',
        color: 6,
        icon: 'star',
        trackables: [
          { name: 'Stretch', kind: 'number', unit: 'min', floorValue: 5, targetValue: 15, effortWeight: 1, isCore: false, schedule: 127 },
        ],
      },
    ],
  },
  {
    id: 'founder',
    name: 'Founder',
    summary: 'Outreach, craft, body, money, people',
    categories: [
      {
        name: 'Craft',
        color: 0,
        icon: 'briefcase',
        trackables: [
          { name: 'Deep work', kind: 'number', unit: 'min', floorValue: 30, targetValue: 120, stretchValue: 180, effortWeight: 3, isCore: true, schedule: 63 },
        ],
      },
      {
        name: 'Money',
        color: 4,
        icon: 'coin',
        trackables: [
          { name: 'Outreach sends', kind: 'counter', unit: 'sends', floorValue: 5, targetValue: 20, stretchValue: 30, effortWeight: 2, isCore: true, schedule: 127 },
        ],
      },
      {
        name: 'Body',
        color: 2,
        icon: 'dumbbell',
        trackables: [
          { name: 'Workout', kind: 'tick', floorValue: 1, targetValue: 1, effortWeight: 2, isCore: true, schedule: 62 },
        ],
      },
      {
        name: 'Mind',
        color: 5,
        icon: 'book',
        trackables: [
          { name: 'Reading', kind: 'number', unit: 'min', floorValue: 10, targetValue: 30, effortWeight: 1, isCore: false, schedule: 127 },
        ],
      },
      {
        name: 'People',
        color: 3,
        icon: 'users',
        trackables: [
          { name: 'Reach out to a friend', kind: 'tick', floorValue: 1, targetValue: 1, effortWeight: 1, isCore: false, schedule: 127 },
        ],
      },
    ],
  },
  {
    id: 'student',
    name: 'Student',
    summary: 'Study, revision, body, sleep',
    categories: [
      {
        name: 'Study',
        color: 0,
        icon: 'book',
        trackables: [
          { name: 'Focus blocks', kind: 'counter', unit: 'blocks', floorValue: 1, targetValue: 4, stretchValue: 6, effortWeight: 2, isCore: true, schedule: 63 },
        ],
      },
      {
        name: 'Practice',
        color: 1,
        icon: 'briefcase',
        trackables: [
          { name: 'Problems solved', kind: 'counter', unit: 'qs', floorValue: 3, targetValue: 10, effortWeight: 2, isCore: true, schedule: 63 },
        ],
      },
      {
        name: 'Body',
        color: 2,
        icon: 'dumbbell',
        trackables: [
          { name: 'Move 30m', kind: 'tick', floorValue: 1, targetValue: 1, effortWeight: 1, isCore: true, schedule: 127 },
        ],
      },
      {
        name: 'Recovery',
        color: 5,
        icon: 'heart',
        trackables: [
          { name: 'Sleep before 11:30', kind: 'tick', floorValue: 1, targetValue: 1, effortWeight: 1, isCore: false, schedule: 127 },
        ],
      },
    ],
  },
  {
    id: 'mind',
    name: 'Mind and Spirit',
    summary: 'Calm, journaling, reading, body',
    categories: [
      {
        name: 'Spirit',
        color: 5,
        icon: 'flame',
        trackables: [
          { name: 'Meditation', kind: 'number', unit: 'min', floorValue: 5, targetValue: 20, effortWeight: 2, isCore: true, schedule: 127 },
        ],
      },
      {
        name: 'Mind',
        color: 0,
        icon: 'book',
        trackables: [
          { name: 'Journal', kind: 'tick', floorValue: 1, targetValue: 1, effortWeight: 1, isCore: true, schedule: 127 },
        ],
      },
      {
        name: 'Body',
        color: 2,
        icon: 'heart',
        trackables: [
          { name: 'Walk outdoors', kind: 'number', unit: 'min', floorValue: 15, targetValue: 30, effortWeight: 1, isCore: true, schedule: 127 },
        ],
      },
      {
        name: 'People',
        color: 3,
        icon: 'users',
        trackables: [
          { name: 'Gratitude note', kind: 'tick', floorValue: 1, targetValue: 1, effortWeight: 1, isCore: false, schedule: 127 },
        ],
      },
    ],
  },
];

export async function applyStarterPack(userId: string, pack: StarterPack): Promise<TrackableRow[]> {
  const created: TrackableRow[] = [];
  for (let i = 0; i < pack.categories.length; i++) {
    const catDef = pack.categories[i]!;
    const cat = await saveCategory({
      userId,
      name: catDef.name,
      color: catDef.color,
      icon: catDef.icon,
      sortOrder: i,
    });
    for (const tkDef of catDef.trackables) {
      const tk = await saveTrackable({
        userId,
        categoryId: cat.id,
        name: tkDef.name,
        kind: tkDef.kind,
        mode: tkDef.mode,
        unit: tkDef.unit,
        floorValue: tkDef.floorValue,
        targetValue: tkDef.targetValue,
        stretchValue: tkDef.stretchValue ?? null,
        effortWeight: tkDef.effortWeight,
        isCore: tkDef.isCore,
        schedule: tkDef.schedule,
      });
      created.push(tk);
    }
  }
  return created;
}
