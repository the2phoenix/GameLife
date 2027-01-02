import { useState } from 'react';
import { MfaSettingsCard, useAuth } from '../auth';
import { IosInstallModal, TourOverlay } from '../onboarding';

export function MePage() {
  const { profile, isDemo, exitDemo, signOut } = useAuth();
  const [showTour, setShowTour] = useState(false);
  const [showIosInstall, setShowIosInstall] = useState(false);

  return (
    <section className="anim-fade-in space-y-4">
      <div className="system-panel space-y-1 p-4">
        <h1 className="m-0 text-xl font-semibold text-text">
          {profile?.nickname ?? 'Me'}
        </h1>
        <p className="m-0 text-sm text-text-muted">
          Timezone: <span className="numerals">{profile?.timezone ?? 'UTC'}</span>
        </p>
      </div>

      {!isDemo ? <MfaSettingsCard /> : null}

      <div className="system-panel space-y-2.5 p-4">
        <h2 className="m-0 text-base font-semibold text-text">Help & install guide</h2>
        <button
          type="button"
          onClick={() => setShowTour(true)}
          className="min-h-[44px] w-full rounded-[8px] border border-border bg-surface-2 px-4 text-sm font-medium text-text hover:border-primary/50"
        >
          Replay quick tour
        </button>
        <button
          type="button"
          onClick={() => setShowIosInstall(true)}
          className="min-h-[44px] w-full rounded-[8px] border border-border bg-surface-2 px-4 text-sm font-medium text-text hover:border-primary/50"
        >
          iPhone install instructions
        </button>
      </div>

      <div className="system-panel space-y-2.5 p-4">
        <h2 className="m-0 text-base font-semibold text-text">
          {isDemo ? 'Demo mode' : 'Sessions'}
        </h2>
        {isDemo ? (
          <button
            type="button"
            onClick={() => void exitDemo()}
            className="min-h-[44px] w-full rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg"
          >
            Start for real
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => void signOut('local', false)}
              className="min-h-[44px] w-full rounded-[8px] border border-border bg-surface-2 px-4 text-sm font-medium text-text hover:border-primary/50"
            >
              Sign out on this device
            </button>
            <button
              type="button"
              onClick={() => void signOut('local', true)}
              className="min-h-[44px] w-full rounded-[8px] border border-warning/40 bg-surface-2 px-4 text-sm font-medium text-warning"
            >
              Sign out and clear local data
            </button>
            <button
              type="button"
              onClick={() => void signOut('global', true)}
              className="min-h-[44px] w-full rounded-[8px] border border-danger/40 bg-surface-2 px-4 text-sm font-medium text-danger"
            >
              Log out everywhere
            </button>
          </>
        )}
      </div>

      {showTour ? <TourOverlay onDone={() => setShowTour(false)} /> : null}
      {showIosInstall ? <IosInstallModal onClose={() => setShowIosInstall(false)} /> : null}
    </section>
  );
}
