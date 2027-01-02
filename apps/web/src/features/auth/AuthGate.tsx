import { useState, type ReactNode } from 'react';
import { ErrorView } from '../../ui/components/ErrorView';
import { WelcomeScreen } from '../onboarding';
import { AuthScreen } from './AuthScreen';
import { MfaChallengeScreen } from './MfaChallengeScreen';
import { NicknameScreen } from './NicknameScreen';
import { useAuth } from './useAuth';

export function AuthGate({ children }: { children: ReactNode }) {
  const { configured, loading, isDemo, session, needsMfa, profile, startDemo } = useAuth();
  const [showAuth, setShowAuth] = useState(false);

  if (isDemo) {
    return <>{children}</>;
  }

  if (!configured) {
    if (!showAuth) {
      return (
        <WelcomeScreen
          onGetStarted={() => setShowAuth(true)}
          onTryDemo={() => void startDemo()}
        />
      );
    }
    return (
      <ErrorView
        badge="Setup needed"
        title="App is not connected yet"
        message="Missing Supabase configuration for this build. Try demo mode or check environment settings."
        tone="warning"
        fullScreen
        primaryAction={{ label: 'Try the demo', onClick: () => void startDemo() }}
        secondaryAction={{ label: 'Reload app', onClick: () => window.location.reload() }}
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
    if (!showAuth) {
      return (
        <WelcomeScreen
          onGetStarted={() => setShowAuth(true)}
          onTryDemo={() => void startDemo()}
        />
      );
    }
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
