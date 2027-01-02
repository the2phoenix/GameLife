import { MfaSettingsCard, useAuth } from '../auth';

export function MePage() {
  const { profile, signOut } = useAuth();

  return (
    <section className="space-y-4">
      <div className="system-panel space-y-1 p-4">
        <h1 className="m-0 text-xl font-semibold text-text">
          {profile?.nickname ?? 'Me'}
        </h1>
        <p className="m-0 text-sm text-text-muted">
          Timezone: <span className="numerals">{profile?.timezone ?? 'UTC'}</span>
        </p>
      </div>

      <MfaSettingsCard />

      <div className="system-panel space-y-2.5 p-4">
        <h2 className="m-0 text-base font-semibold text-text">Sessions</h2>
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
      </div>
    </section>
  );
}
