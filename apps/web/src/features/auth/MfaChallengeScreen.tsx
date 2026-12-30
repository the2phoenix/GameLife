import { useState, type FormEvent } from 'react';
import { supabase } from '../../data/supabase';
import { HexLogo } from '../../ui/components/Icons';
import { useAuth } from './useAuth';

export function MfaChallengeScreen() {
  const { refreshAal, signOut } = useAuth();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!supabase) {
      return;
    }

    const trimmed = code.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(trimmed)) {
      setError('Enter the 6-digit code from your authenticator app.');
      return;
    }

    setBusy(true);
    setError(null);

    const { data: factorsData, error: factorsError } = await supabase.auth.mfa.listFactors();
    const factor = factorsData?.totp.find((item) => item.status === 'verified');
    if (factorsError || !factor) {
      setError('Could not load your authenticator. Try signing in again.');
      setBusy(false);
      return;
    }

    const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
      factorId: factor.id,
      code: trimmed,
    });

    if (verifyError) {
      setError('Invalid code. Check your authenticator app and try again.');
      setBusy(false);
      return;
    }

    await refreshAal();
    setBusy(false);
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-[480px] flex-col justify-center bg-bg px-4 py-8">
      <section className="system-panel space-y-5 p-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <HexLogo className="h-10 w-10" />
          <h1 className="m-0 text-xl font-semibold text-text">Two-factor check</h1>
          <p className="m-0 text-sm text-text-muted">
            Enter the 6-digit code from your authenticator app.
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
          <input
            aria-label="Six-digit verification code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            placeholder="000000"
            className="numerals min-h-[52px] w-full rounded-[8px] border border-border bg-surface-2 px-4 text-center text-2xl font-bold tracking-[0.25em] text-text"
          />

          {error ? (
            <p
              role="alert"
              className="m-0 rounded-[8px] border border-danger/40 bg-surface-2 px-3 py-2 text-sm text-danger"
            >
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={busy}
            className="min-h-[48px] w-full rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {busy ? 'Verifying…' : 'Verify'}
          </button>
        </form>

        <button
          type="button"
          onClick={() => void signOut('local')}
          className="min-h-[44px] w-full rounded-[8px] border border-border bg-surface-2 px-4 text-sm font-medium text-text-muted hover:text-text"
        >
          Sign out
        </button>
      </section>
    </div>
  );
}
