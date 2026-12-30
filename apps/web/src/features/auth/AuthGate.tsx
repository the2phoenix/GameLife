import type { ReactNode } from 'react';
import { ErrorView } from '../../ui/components/ErrorView';
import { AuthScreen } from './AuthScreen';
import { MfaChallengeScreen } from './MfaChallengeScreen';
import { NicknameScreen } from './NicknameScreen';
import { useAuth } from './useAuth';

export function AuthGate({ children }: { children: ReactNode }) {
  const { configured, loading, session, needsMfa, profile } = useAuth();

  if (!configured) {
    return (
      <ErrorView
        badge="Setup needed"
        title="App is not connected yet"
        message="Missing Supabase configuration for this build. Check your environment settings and reload."
        tone="warning"
        fullScreen
        primaryAction={{ label: 'Reload app', onClick: () => window.location.reload() }}
      />
    );
  }

  if (loading) {
    return (
      <div className="mx-auto flex min-h-[100dvh] w-full max-w-[480px] flex-col justify-center bg-bg px-4">
        <div className="system-panel space-y-3 p-6">
          <div className="h-5 w-28 rounded bg-surface-2" />
          <div className="h-4 w-full rounded bg-surface-2" />
          <div className="h-4 w-3/4 rounded bg-surface-2" />
        </div>
      </div>
    );
  }

  if (!session) {
    return <AuthScreen />;
  }

  if (needsMfa) {
    return <MfaChallengeScreen />;
  }

  if (!profile) {
    return <NicknameScreen />;
  }

  return <>{children}</>;
}
