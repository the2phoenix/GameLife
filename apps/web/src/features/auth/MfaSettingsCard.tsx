import { useState, type FormEvent } from 'react';
import { supabase } from '../../data/supabase';
import { useAuth } from './useAuth';

interface PendingEnrollment {
  factorId: string;
  qrCode: string;
  secret: string;
}

export function MfaSettingsCard() {
  const { mfaEnrolled, refreshAal } = useAuth();
  const [enrollment, setEnrollment] = useState<PendingEnrollment | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function startEnroll() {
    if (!supabase) {
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);

    const { data, error: enrollError } = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: 'Gamelife Authenticator',
    });

    if (enrollError || !data) {
      setError('Could not start two-factor setup. Try again.');
      setBusy(false);
      return;
    }

    setEnrollment({
      factorId: data.id,
      qrCode: data.totp.qr_code,
      secret: data.totp.secret,
    });
    setBusy(false);
  }

  async function confirmEnroll(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !enrollment) {
      return;
    }
    const trimmed = code.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(trimmed)) {
      setError('Enter the 6-digit code from your authenticator app.');
      return;
    }

    setBusy(true);
    setError(null);

    const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
      factorId: enrollment.factorId,
      code: trimmed,
    });

    if (verifyError) {
      setError('Invalid code. Try again.');
      setBusy(false);
      return;
    }

    setEnrollment(null);
    setCode('');
    setNotice('Two-factor login is now enabled.');
    await refreshAal();
    setBusy(false);
  }

  async function cancelEnroll() {
    if (supabase && enrollment) {
      await supabase.auth.mfa.unenroll({ factorId: enrollment.factorId });
    }
    setEnrollment(null);
    setCode('');
    setError(null);
  }

  async function disableMfa() {
    if (!supabase) {
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);

    const { data: factorsData } = await supabase.auth.mfa.listFactors();
    const factor = factorsData?.totp.find((item) => item.status === 'verified');
    if (!factor) {
      setBusy(false);
      return;
    }

    const { error: unenrollError } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
    if (unenrollError) {
      setError('Could not turn off two-factor login. Try again.');
      setBusy(false);
      return;
    }

    setNotice('Two-factor login is now off.');
    await refreshAal();
    setBusy(false);
  }

  return (
    <div className="system-panel space-y-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="m-0 text-base font-semibold text-text">Two-factor login (TOTP)</h2>
        <span
          className={`numerals rounded-[8px] border px-2 py-0.5 text-xs font-bold ${
            mfaEnrolled
              ? 'border-success/40 bg-surface-2 text-success'
              : 'border-border bg-surface-2 text-text-muted'
          }`}
        >
          {mfaEnrolled ? 'ON' : 'OFF'}
        </span>
      </div>

      <p className="m-0 text-sm text-text-muted">
        Adds a 6-digit code step when you sign in. Warning: losing your authenticator app can lock
        your account.
      </p>

      {error ? (
        <p
          role="alert"
          className="m-0 rounded-[8px] border border-danger/40 bg-surface-2 px-3 py-2 text-sm text-danger"
        >
          {error}
        </p>
      ) : null}

      {notice ? (
        <p
          role="status"
          className="m-0 rounded-[8px] border border-success/40 bg-surface-2 px-3 py-2 text-sm text-success"
        >
          {notice}
        </p>
      ) : null}

      {enrollment ? (
        <form onSubmit={(e) => void confirmEnroll(e)} className="space-y-3">
          <div className="flex justify-center rounded-[8px] bg-white p-3">
            <img
              src={enrollment.qrCode}
              alt="QR code for your authenticator app"
              className="h-44 w-44"
            />
          </div>
          <p className="m-0 break-all text-xs text-text-muted">
            Manual key: <span className="numerals text-text">{enrollment.secret}</span>
          </p>
          <input
            aria-label="Six-digit verification code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            placeholder="000000"
            className="numerals min-h-[48px] w-full rounded-[8px] border border-border bg-surface-2 px-3 text-center text-lg font-bold tracking-[0.2em] text-text"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void cancelEnroll()}
              className="min-h-[44px] flex-1 rounded-[8px] border border-border bg-surface-2 px-3 text-sm font-medium text-text-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] flex-1 rounded-[8px] bg-primary px-3 text-sm font-semibold text-bg disabled:opacity-60"
            >
              {busy ? 'Saving…' : 'Enable'}
            </button>
          </div>
        </form>
      ) : mfaEnrolled ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => void disableMfa()}
          className="min-h-[44px] w-full rounded-[8px] border border-danger/40 bg-surface-2 px-4 text-sm font-medium text-danger disabled:opacity-60"
        >
          {busy ? 'Turning off…' : 'Turn off two-factor login'}
        </button>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => void startEnroll()}
          className="min-h-[44px] w-full rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg disabled:opacity-60"
        >
          {busy ? 'Preparing…' : 'Set up authenticator app'}
        </button>
      )}
    </div>
  );
}
