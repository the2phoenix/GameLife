import { useEffect, useState, type FormEvent } from 'react';
import { supabase } from '../../data/supabase';
import { HexLogo } from '../../ui/components/Icons';
import { useAuth } from './useAuth';
import { detectTimezone, validateNickname } from './validation';

type Availability = 'idle' | 'checking' | 'available' | 'taken' | 'error';

export function NicknameScreen() {
  const { user, refreshProfile, signOut } = useAuth();
  const [nickname, setNickname] = useState('');
  const [availability, setAvailability] = useState<Availability>('idle');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = nickname.trim();
    if (!supabase || !trimmed || validateNickname(trimmed)) {
      return;
    }

    let cancelled = false;

    const timer = window.setTimeout(() => {
      void supabase?.rpc('nickname_available', { p_nickname: trimmed }).then(({ data, error: rpcError }) => {
        if (cancelled) {
          return;
        }
        if (rpcError) {
          setAvailability('error');
          return;
        }
        setAvailability(data ? 'available' : 'taken');
      });
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [nickname]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !user) {
      return;
    }

    const trimmed = nickname.trim();
    const formatError = validateNickname(trimmed);
    if (formatError) {
      setError(formatError);
      return;
    }

    setBusy(true);
    setError(null);

    const { error: insertError } = await supabase.from('profiles').insert({
      user_id: user.id,
      nickname: trimmed,
      timezone: detectTimezone(),
    });

    if (insertError) {
      setError(
        insertError.code === '23505'
          ? 'That nickname is already taken. Try another one.'
          : 'Could not save your nickname. Try again.',
      );
      setBusy(false);
      return;
    }

    await refreshProfile();
    setBusy(false);
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-[480px] flex-col justify-center bg-bg px-4 py-8">
      <section className="system-panel space-y-5 p-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <HexLogo className="h-10 w-10" />
          <h1 className="m-0 text-xl font-semibold text-text">Pick a nickname</h1>
          <p className="m-0 text-sm text-text-muted">
            Other users will only see this. Never your email or real name.
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="nickname-input" className="block text-sm font-medium text-text">
              Nickname
            </label>
            <input
              id="nickname-input"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              value={nickname}
              onChange={(e) => {
                const next = e.target.value;
                setNickname(next);
                setError(null);
                const trimmed = next.trim();
                setAvailability(supabase && trimmed && !validateNickname(trimmed) ? 'checking' : 'idle');
              }}
              className="numerals min-h-[48px] w-full rounded-[8px] border border-border bg-surface-2 px-3 text-text placeholder:text-text-muted/60"
              placeholder="iron_builder"
              maxLength={20}
              required
            />
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-text-muted">3–20 letters, digits, underscore</span>
              {availability === 'checking' ? (
                <span className="text-text-muted">Checking…</span>
              ) : availability === 'available' ? (
                <span className="text-success">✓ Available</span>
              ) : availability === 'taken' ? (
                <span className="text-danger">Taken</span>
              ) : null}
            </div>
          </div>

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
            disabled={busy || availability === 'taken'}
            className="min-h-[48px] w-full rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {busy ? 'Saving…' : 'Continue'}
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
