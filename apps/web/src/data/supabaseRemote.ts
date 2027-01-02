import type { SupabaseClient } from '@supabase/supabase-js';
import {
  achievementFromRemote,
  categoryFromRemote,
  categoryToRemote,
  dayResultFromRemote,
  eventFromRemote,
  eventToRemote,
  goalFromRemote,
  goalToRemote,
  reviewFromRemote,
  reviewToRemote,
  statsFromRemote,
  trackableDayFromRemote,
  trackableFromRemote,
  trackableToRemote,
  type DbRecord,
} from './mappers';
import { RemoteSyncError, type SyncRemote } from './syncEngine';
import type {
  CategoryRow,
  ConfigTableName,
  GoalRow,
  LogEventRow,
  ReviewRow,
  TrackableRow,
} from './types';

function throwPostgrestError(
  error: { message: string; code?: string },
  status?: number,
): never {
  // PostgREST / Postgres validation errors (check, FK, trigger RAISE EXCEPTION) are 4xx validation errors.
  const validationCodes = new Set(['22000', '22023', '22P02', '23502', '23503', '23505', '23514', 'P0001']);
  const isRateLimit = error.message.toLowerCase().includes('rate limit exceeded') || status === 429;
  const isValidation = !isRateLimit && Boolean(error.code && validationCodes.has(error.code));
  throw new RemoteSyncError(error.message, { status, isValidation, isRateLimit });
}

export function createSupabaseRemote(client: SupabaseClient, userId: string): SyncRemote {
  return {
    async upsertConfig(table: ConfigTableName, rows) {
      let payload: DbRecord[];
      switch (table) {
        case 'categories':
          payload = (rows as CategoryRow[]).map(categoryToRemote);
          break;
        case 'goals':
          payload = (rows as GoalRow[]).map(goalToRemote);
          break;
        case 'trackables':
          payload = (rows as TrackableRow[]).map(trackableToRemote);
          break;
        case 'reviews':
          payload = (rows as ReviewRow[]).map(reviewToRemote);
          break;
      }

      const { error, status } = await client
        .from(table)
        .upsert(payload, { onConflict: 'id' });
      if (error) {
        throwPostgrestError(error, status);
      }
    },

    async upsertEventsIgnoreDuplicates(rows: LogEventRow[]) {
      const payload = rows.map(eventToRemote);
      const { error, status } = await client
        .from('log_events')
        .upsert(payload, { onConflict: 'id', ignoreDuplicates: true });
      if (error) {
        throwPostgrestError(error, status);
      }
    },

    async pullConfig(table: ConfigTableName, sinceIso: string | null, offset: number, limit: number) {
      let query = client
        .from(table)
        .select('*')
        .eq('user_id', userId)
        .order('updated_at', { ascending: true })
        .order('id', { ascending: true })
        .range(offset, offset + limit - 1);

      if (sinceIso) {
        query = query.gte('updated_at', sinceIso);
      }

      const { data, error, status } = await query;
      if (error) {
        throwPostgrestError(error, status);
      }

      const rows = (data ?? []) as DbRecord[];
      switch (table) {
        case 'categories':
          return rows.map(categoryFromRemote);
        case 'goals':
          return rows.map(goalFromRemote);
        case 'trackables':
          return rows.map(trackableFromRemote);
        case 'reviews':
          return rows.map(reviewFromRemote);
      }
    },

    async pullEvents(sinceIso: string | null, offset: number, limit: number) {
      let query = client
        .from('log_events')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(offset, offset + limit - 1);

      if (sinceIso) {
        query = query.gte('created_at', sinceIso);
      }

      const { data, error, status } = await query;
      if (error) {
        throwPostgrestError(error, status);
      }
      return ((data ?? []) as DbRecord[]).map(eventFromRemote);
    },

    async pullDayResults(sinceDate: string) {
      const { data, error, status } = await client
        .from('day_results')
        .select('*')
        .eq('user_id', userId)
        .gte('local_date', sinceDate)
        .order('local_date', { ascending: true });
      if (error) {
        throwPostgrestError(error, status);
      }
      return ((data ?? []) as DbRecord[]).map(dayResultFromRemote);
    },

    async pullTrackableDays(sinceDate: string) {
      const { data, error, status } = await client
        .from('trackable_days')
        .select('*')
        .eq('user_id', userId)
        .gte('local_date', sinceDate)
        .order('local_date', { ascending: true });
      if (error) {
        throwPostgrestError(error, status);
      }
      return ((data ?? []) as DbRecord[]).map(trackableDayFromRemote);
    },

    async pullStats() {
      const { data, error, status } = await client
        .from('user_stats')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      if (error) {
        throwPostgrestError(error, status);
      }
      return data ? statsFromRemote(data as DbRecord) : null;
    },

    async pullAchievements() {
      const { data, error, status } = await client
        .from('user_achievements')
        .select('*')
        .eq('user_id', userId);
      if (error) {
        throwPostgrestError(error, status);
      }
      return ((data ?? []) as DbRecord[]).map(achievementFromRemote);
    },

    async refreshMyStats() {
      const { error, status } = await client.rpc('refresh_my_stats');
      if (error) {
        throwPostgrestError(error, status);
      }
    },
  };
}
