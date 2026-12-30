// Shared gameplay constants mirroring app_private.app_config in docs/trd.md section 2.
// Changing any value requires a matching SQL migration and client release.

export const CFG = {
  xpTier1: 10,
  xpTier2: 10,
  xpTier3: 10,
  dailyXpCap: 500,
  backfillFullHours: 48,
  backfillHalfDays: 7,
  maxEventsPer10Min: 600,
} as const;

export const ROW_LIMITS = {
  categories: 30,
  goals: 300,
  trackables: 200,
  reviews: 700,
} as const;

export type RankLetter = 'E' | 'D' | 'C' | 'B' | 'A' | 'S';

export const RANK_THRESHOLDS: ReadonlyArray<{ minLevel: number; rank: RankLetter }> = [
  { minLevel: 80, rank: 'S' },
  { minLevel: 55, rank: 'A' },
  { minLevel: 35, rank: 'B' },
  { minLevel: 20, rank: 'C' },
  { minLevel: 10, rank: 'D' },
  { minLevel: 1, rank: 'E' },
];

export const CATEGORY_COLORS = [
  '#3DA9FF',
  '#FB923C',
  '#22D3A6',
  '#E879F9',
  '#FACC15',
  '#8B5CF6',
  '#4ADE80',
  '#FF5C7A',
] as const;
