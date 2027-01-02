import { createContext, useCallback, useEffect, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { clearLocalData } from '../../data/db';
import { isSupabaseConfigured, supabase } from '../../data/supabase';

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
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  needsMfa: boolean;
  mfaEnrolled: boolean;
  refreshProfile: () => Promise<void>;
  refreshAal: () => Promise<void>;
  signOut: (scope?: 'local' | 'global', clearLocal?: boolean) => Promise<void>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(isSupabaseConfigured);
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
    if (!supabase) {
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
  }, [syncState]);

  const refreshProfile = useCallback(async () => {
    await loadProfile(session, needsMfa);
  }, [loadProfile, needsMfa, session]);

  const refreshAal = useCallback(async () => {
    const mfaPending = await loadAal(session);
    await loadProfile(session, mfaPending);
  }, [loadAal, loadProfile, session]);

  const signOut = useCallback(async (scope: 'local' | 'global' = 'local', clearLocal = false) => {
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
  }, []);

  return (
    <AuthContext.Provider
      value={{
        configured: isSupabaseConfigured,
        loading,
        session,
        user: session?.user ?? null,
        profile,
        needsMfa,
        mfaEnrolled,
        refreshProfile,
        refreshAal,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
