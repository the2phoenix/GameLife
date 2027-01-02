import { createContext, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useAuth } from '../features/auth';
import { clearLocalData, db } from './db';
import { dexieSyncStore } from './dexieSyncStore';
import { supabase } from './supabase';
import { createSupabaseRemote } from './supabaseRemote';
import { runSyncCycle } from './syncEngine';
import type { RejectedRow, SyncChipStatus } from './types';

export interface SyncContextValue {
  status: SyncChipStatus;
  online: boolean;
  syncing: boolean;
  pendingCount: number;
  rejected: RejectedRow[];
  lastError: string | null;
  lastSyncAt: string | null;
  syncNow: (refreshStats?: boolean) => Promise<void>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const SyncContext = createContext<SyncContextValue | null>(null);

const SYNC_INTERVAL_MS = 60_000;

export function SyncProvider({ children }: { children: ReactNode }) {
  const { user, profile, isDemo } = useAuth();
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  const [syncing, setSyncing] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);

  const inFlightRef = useRef(false);
  const backoffMsRef = useRef(0);
  const nextAllowedAtRef = useRef(0);

  const pendingConfigCount = useLiveQuery(() => db.configOutbox.count(), [], 0);
  const pendingEventCount = useLiveQuery(() => db.outbox.count(), [], 0);
  const rejected = useLiveQuery(() => db.rejected.toArray(), [], [] as RejectedRow[]);
  const lastSyncMeta = useLiveQuery(() => db.meta.get('lastSyncAt'), [], undefined);

  const pendingCount = pendingConfigCount + pendingEventCount;

  const status: SyncChipStatus =
    rejected.length > 0
      ? 'attention'
      : !online
        ? 'offline'
        : pendingCount > 0
          ? 'pending'
          : 'synced';

  const syncNow = useCallback(
    async (refreshStats = false) => {
      if (isDemo || !supabase || !user || !profile) {
        return;
      }
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setOnline(false);
        return;
      }
      if (inFlightRef.current) {
        return;
      }
      if (!refreshStats && Date.now() < nextAllowedAtRef.current) {
        return;
      }

      const execute = async () => {
        inFlightRef.current = true;
        setSyncing(true);
        try {
          // Ensure local Dexie always belongs to the active signed-in user.
          const storedUserId = await dexieSyncStore.getMeta('userId');
          if (storedUserId && storedUserId !== user.id) {
            await clearLocalData();
          }
          if (!storedUserId || storedUserId !== user.id) {
            await dexieSyncStore.setMeta('userId', user.id);
          }

          const remote = createSupabaseRemote(supabase!, user.id);
          const result = await runSyncCycle(dexieSyncStore, remote, {
            refreshStats,
            previousBackoffMs: backoffMsRef.current,
          });

          backoffMsRef.current = result.backoffMs;
          nextAllowedAtRef.current = result.backoffMs > 0 ? Date.now() + result.backoffMs : 0;
          setLastError(result.ok ? null : (result.errorMessage ?? 'Could not sync right now.'));
        } finally {
          inFlightRef.current = false;
          setSyncing(false);
        }
      };

      if (typeof navigator !== 'undefined' && 'locks' in navigator && navigator.locks) {
        await navigator.locks.request('gamelife-sync', { ifAvailable: true }, async (lock) => {
          if (!lock) return;
          await execute();
        });
      } else {
        await execute();
      }
    },
    [isDemo, profile, user],
  );

  // Sync on app open / sign-in (with server stats refresh).
  useEffect(() => {
    if (isDemo || !user || !profile) return;
    const timer = window.setTimeout(() => {
      void syncNow(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [isDemo, profile, syncNow, user]);

  // Listen to online/offline, visibilitychange, and 60s foreground polling.
  useEffect(() => {
    const handleOnline = () => {
      setOnline(true);
      nextAllowedAtRef.current = 0;
      void syncNow(false);
    };
    const handleOffline = () => {
      setOnline(false);
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void syncNow(false);
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void syncNow(false);
      }
    }, SYNC_INTERVAL_MS);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(interval);
    };
  }, [syncNow]);

  return (
    <SyncContext.Provider
      value={{
        status,
        online,
        syncing,
        pendingCount,
        rejected,
        lastError,
        lastSyncAt: lastSyncMeta?.value ?? null,
        syncNow,
      }}
    >
      {children}
    </SyncContext.Provider>
  );
}
