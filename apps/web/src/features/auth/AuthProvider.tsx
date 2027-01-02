import { createContext, useCallback, useEffect, useState, type ReactNode } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import type { Session, User } from '@supabase/supabase-js';
import { clearLocalData } from '../../data/db';
import { isSupabaseConfigured, supabase } from '../../data/supabase';
import { extractAuthCode, isNativePlatform } from '../../platform';
import { DEMO_USER_ID, seedDemoData } from '../onboarding/demoSeed';
import { detectTimezone } from './validation';

const DEMO_STORAGE_KEY = 'gamelife:demo-mode';

export interface Profile {
  user_id: string;
  nickname: string;
  timezone: string;
  week_start: number;
  review_weekday: number;
  show_on_global: boolean;
}

export interface AuthContextValue {
  configured: boolean;
  loading: boolean;
  isDemo: boolean;
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  needsMfa: boolean;
  mfaEnrolled: boolean;
  startDemo: () => Promise<void>;
  exitDemo: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshAal: () => Promise<void>;
  signOut: (scope?: 'local' | 'global', clearLocal?: boolean) => Promise<void>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext<AuthContextValue | null>(null);

function makeDemoUser(): User {
  return {
    id: DEMO_USER_ID,
    app_metadata: {},
    user_metadata: {},
    aud: 'authenticated',
    created_at: new Date().toISOString(),
  } as User;
}

function makeDemoProfile(): Profile {
  return {
    user_id: DEMO_USER_ID,
    nickname: 'demo_player',
    timezone: detectTimezone(),
    week_start: 1,
    review_weekday: 0,
    show_on_global: false,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isDemo, setIsDemo] = useState(() => {
    try {
      return window.localStorage.getItem(DEMO_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [loading, setLoading] = useState(() => isSupabaseConfigured && !isDemo);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [needsMfa, setNeedsMfa] = useState(false);
  const [mfaEnrolled, setMfaEnrolled] = useState(false);

  const loadAal = useCallback(async (activeSession: Session | null): Promise<boolean> => {
    if (!supabase || !activeSession) {
      setNeedsMfa(false);
      setMfaEnrolled(false);
      return false;
    }

    const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error || !data) {
      setNeedsMfa(false);
      setMfaEnrolled(false);
      return false;
    }

    const enrolled = data.nextLevel === 'aal2';
    const required = data.nextLevel === 'aal2' && data.currentLevel !== 'aal2';
    setMfaEnrolled(enrolled);
    setNeedsMfa(required);
    return required;
  }, []);

  const loadProfile = useCallback(async (activeSession: Session | null, mfaPending: boolean) => {
    if (!supabase || !activeSession || mfaPending) {
      setProfile(null);
      return;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('user_id, nickname, timezone, week_start, review_weekday, show_on_global')
      .eq('user_id', activeSession.user.id)
      .maybeSingle();

    if (error) {
      setProfile(null);
      return;
    }
    setProfile(data as Profile | null);
  }, []);

  const syncState = useCallback(
    async (activeSession: Session | null) => {
      setSession(activeSession);
      const mfaPending = await loadAal(activeSession);
      await loadProfile(activeSession, mfaPending);
      setLoading(false);
    },
    [loadAal, loadProfile],
  );

  useEffect(() => {
    if (isDemo || !supabase) {
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (mounted) {
        void syncState(data.session);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (mounted) {
        void syncState(nextSession);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [isDemo, syncState]);

  useEffect(() => {
    if (isDemo || !supabase || !isNativePlatform()) {
      return;
    }

    const client = supabase;
    let active = true;
    let removeListener: (() => Promise<void>) | undefined;

    void CapacitorApp.addListener('appUrlOpen', async ({ url }) => {
      const code = extractAuthCode(url);
      if (!code || !active) {
        return;
      }
      void Browser.close().catch(() => undefined);
      await client.auth.exchangeCodeForSession(code);
    }).then((handle) => {
      if (active) {
        removeListener = () => handle.remove();
      } else {
        void handle.remove();
      }
    });

    return () => {
      active = false;
      if (removeListener) {
        void removeListener();
      }
    };
  }, [isDemo]);

  const startDemo = useCallback(async () => {
    setLoading(true);
    await seedDemoData(detectTimezone());
    try {
      window.localStorage.setItem(DEMO_STORAGE_KEY, '1');
    } catch {
      // ignore storage quota errors
    }
    setIsDemo(true);
    setLoading(false);
  }, []);

  const exitDemo = useCallback(async () => {
    setLoading(true);
    await clearLocalData();
    try {
      window.localStorage.removeItem(DEMO_STORAGE_KEY);
    } catch {
      // ignore
    }
    setIsDemo(false);
    setSession(null);
    setProfile(null);
    setLoading(false);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (isDemo) return;
    await loadProfile(session, needsMfa);
  }, [isDemo, loadProfile, needsMfa, session]);

  const refreshAal = useCallback(async () => {
    if (isDemo) return;
    const mfaPending = await loadAal(session);
    await loadProfile(session, mfaPending);
  }, [isDemo, loadAal, loadProfile, session]);

  const signOut = useCallback(
    async (scope: 'local' | 'global' = 'local', clearLocal = false) => {
      if (isDemo) {
        await exitDemo();
        return;
      }
      if (!supabase) {
        return;
      }
      await supabase.auth.signOut({ scope });
      if (clearLocal) {
        await clearLocalData();
      }
      setSession(null);
      setProfile(null);
      setNeedsMfa(false);
      setMfaEnrolled(false);
    },
    [exitDemo, isDemo],
  );

  const effectiveUser = isDemo ? makeDemoUser() : (session?.user ?? null);
  const effectiveProfile = isDemo ? makeDemoProfile() : profile;

  return (
    <AuthContext.Provider
      value={{
        configured: isSupabaseConfigured,
        loading,
        isDemo,
        session,
        user: effectiveUser,
        profile: effectiveProfile,
        needsMfa: isDemo ? false : needsMfa,
        mfaEnrolled: isDemo ? false : mfaEnrolled,
        startDemo,
        exitDemo,
        refreshProfile,
        refreshAal,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
