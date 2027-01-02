import { useState, type FormEvent } from 'react';
import { Browser } from '@capacitor/browser';
import { supabase } from '../../data/supabase';
import { getAuthRedirectUrl, isNativePlatform } from '../../platform';
import { HexLogo } from '../../ui/components/Icons';
import { isPasswordBreached } from './hibp';
import { TurnstileWidget } from './TurnstileWidget';
import { MIN_PASSWORD_LENGTH, validateEmail, validatePassword } from './validation';

type AuthMode = 'signin' | 'signup' | 'reset';

export function AuthScreen() {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const hasCaptcha = Boolean(import.meta.env.VITE_TURNSTILE_SITE_KEY);

  function switchMode(next: AuthMode) {
    setMode(next);
    setError(null);
    setNotice(null);
    setPassword('');
    setCaptchaToken(null);
    setCaptchaResetKey((k) => k + 1);
  }

  async function handleGoogleSignIn() {
    if (!supabase) {
      return;
    }
    setBusy(true);
    setError(null);
    const native = isNativePlatform();
    const redirectTo = getAuthRedirectUrl(native, window.location.origin);

    if (native) {
      const { data, error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          skipBrowserRedirect: true,
        },
      });
      if (oauthError || !data?.url) {
        setError('Could not start Google sign-in. Try again.');
        setBusy(false);
        return;
      }
      await Browser.open({ url: data.url });
      setBusy(false);
      return;
    }

    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
      },
    });
    if (oauthError) {
      setError('Could not start Google sign-in. Try again.');
      setBusy(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!supabase) {
      return;
    }

    setError(null);
    setNotice(null);

    const emailErr = validateEmail(email);
    if (emailErr) {
      setError(emailErr);
      return;
    }

    if (mode === 'reset') {
      if (hasCaptcha && !captchaToken) {
        setError('Complete the verification check first.');
        return;
      }
      setBusy(true);
      await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: window.location.origin,
        captchaToken: captchaToken ?? undefined,
      });
      // Always show a generic message so account existence is never leaked.
      setNotice('If an account exists for that email, a reset link has been sent.');
      setCaptchaToken(null);
      setCaptchaResetKey((k) => k + 1);
      setBusy(false);
      return;
    }

    const passwordErr = validatePassword(password);
    if (passwordErr) {
      setError(mode === 'signin' ? 'Email or password is incorrect.' : passwordErr);
      return;
    }

    if (hasCaptcha && !captchaToken) {
      setError('Complete the verification check first.');
      return;
    }

    setBusy(true);

    if (mode === 'signup') {
      const breached = await isPasswordBreached(password);
      if (breached) {
        setError('This password appeared in a public breach. Pick a different one.');
        setBusy(false);
        return;
      }

      const { error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: window.location.origin,
          captchaToken: captchaToken ?? undefined,
        },
      });

      setCaptchaToken(null);
      setCaptchaResetKey((k) => k + 1);
      setBusy(false);

      if (signUpError) {
        setError('Could not create your account. Try again or sign in with Google.');
        return;
      }

      setNotice('Check your email to confirm your account before signing in.');
      setPassword('');
      return;
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
      options: {
        captchaToken: captchaToken ?? undefined,
      },
    });

    if (signInError) {
      setError('Email or password is incorrect.');
      setCaptchaToken(null);
      setCaptchaResetKey((k) => k + 1);
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-[480px] flex-col justify-center bg-bg px-4 py-8">
      <section className="system-panel space-y-5 p-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <HexLogo className="h-10 w-10" />
          <h1 className="m-0 text-2xl font-semibold tracking-wide text-text">GAMELIFE</h1>
          <p className="m-0 text-sm text-text-muted">
            {mode === 'signin'
              ? 'Sign in to continue your plan.'
              : mode === 'signup'
                ? 'Create your account.'
                : 'Reset your password.'}
          </p>
        </div>

        {mode !== 'reset' ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleGoogleSignIn()}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[8px] border border-border bg-surface-2 px-4 text-sm font-medium text-text transition-colors hover:border-primary/60 disabled:opacity-60"
            >
              <span className="numerals font-bold text-primary" aria-hidden="true">
                G
              </span>
              Continue with Google
            </button>

            <div className="flex items-center gap-3 text-xs text-text-muted">
              <span className="h-px flex-1 bg-border" />
              <span>or</span>
              <span className="h-px flex-1 bg-border" />
            </div>
          </>
        ) : null}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="auth-email" className="block text-sm font-medium text-text">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="min-h-[48px] w-full rounded-[8px] border border-border bg-surface-2 px-3 text-text placeholder:text-text-muted/60"
              placeholder="you@example.com"
              required
            />
          </div>

          {mode !== 'reset' ? (
            <div className="space-y-1.5">
              <label htmlFor="auth-password" className="block text-sm font-medium text-text">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="min-h-[48px] w-full rounded-[8px] border border-border bg-surface-2 px-3 text-text placeholder:text-text-muted/60"
                placeholder={mode === 'signup' ? `${MIN_PASSWORD_LENGTH}+ characters` : 'Your password'}
                required
              />
              {mode === 'signup' ? (
                <p className="m-0 text-xs text-text-muted">
                  Minimum {MIN_PASSWORD_LENGTH} characters. Checked locally against known breaches.
                </p>
              ) : null}
            </div>
          ) : null}

          <TurnstileWidget onToken={setCaptchaToken} resetKey={captchaResetKey} />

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

          <button
            type="submit"
            disabled={busy}
            className="min-h-[48px] w-full rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {busy
              ? 'Please wait…'
              : mode === 'signin'
                ? 'Sign in'
                : mode === 'signup'
                  ? 'Create account'
                  : 'Send reset link'}
          </button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-sm">
          {mode === 'signin' ? (
            <>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className="min-h-[44px] px-1 text-primary"
              >
                Create account
              </button>
              <button
                type="button"
                onClick={() => switchMode('reset')}
                className="min-h-[44px] px-1 text-text-muted hover:text-text"
              >
                Forgot password?
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className="min-h-[44px] px-1 text-primary"
            >
              Back to sign in
            </button>
          )}
        </div>

        <p className="m-0 border-t border-border pt-3 text-center text-xs text-text-muted">
          18+ only · Free · No ads
        </p>
      </section>
    </div>
  );
}
