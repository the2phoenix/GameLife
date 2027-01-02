import { useState } from 'react';
import { createInviteCode } from './circleApi';
import { formatInviteCode } from './circleHelpers';

interface InviteSheetProps {
  isDemo: boolean;
  onClose: () => void;
}

export function InviteSheet({ isDemo, onClose }: InviteSheetProps) {
  const [code, setCode] = useState<string | null>(isDemo ? 'A3F09C27B1' : null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const formatted = code ? formatInviteCode(code) : null;

  async function handleGenerate() {
    if (isDemo) {
      setCode('A3F09C27B1');
      return;
    }
    setBusy(true);
    setError(null);
    setCopied(false);
    try {
      const next = await createInviteCode();
      setCode(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create invite code.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCopy() {
    if (!formatted) return;
    try {
      await navigator.clipboard.writeText(formatted);
      setCopied(true);
    } catch {
      setError('Could not copy automatically. Select and copy the code above.');
    }
  }

  async function handleShare() {
    if (!formatted) return;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'Join me on Gamelife',
          text: `Add me on Gamelife with invite code: ${formatted}`,
        });
        return;
      } catch {
        // User cancelled or share unsupported — ignore quietly
      }
    }
    await handleCopy();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="invite-sheet-title"
      className="anim-fade-in fixed inset-0 z-50 flex items-end justify-center bg-bg/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="system-panel anim-slide-up w-full max-w-[480px] space-y-4 rounded-b-none border-b-0 p-5 text-center"
        style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
      >
        <div className="flex items-center justify-between gap-2 text-left">
          <h2 id="invite-sheet-title" className="m-0 text-lg font-semibold text-text">
            Invite a friend
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close invite sheet"
            className="min-h-[44px] min-w-[44px] rounded-[8px] border border-border bg-surface-2 text-sm text-text-muted"
          >
            ✕
          </button>
        </div>

        {formatted ? (
          <>
            <div className="space-y-1.5 rounded-[10px] border border-primary/50 bg-surface-2 p-4">
              <div className="numerals text-2xl font-bold tracking-widest text-primary">
                {formatted}
              </div>
              <p className="m-0 text-xs text-text-muted">Valid for 24 hours · single use</p>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void handleShare()}
                className="min-h-[44px] flex-1 rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg"
              >
                Share
              </button>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="min-h-[44px] flex-1 rounded-[8px] border border-border bg-surface-2 px-4 text-sm font-medium text-text"
              >
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </>
        ) : (
          <div className="space-y-3">
            <p className="m-0 text-sm text-text-muted">
              Generate a single-use code valid for 24 hours. Nothing is shared until you accept the
              request.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleGenerate()}
              className="min-h-[48px] w-full rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg disabled:opacity-60"
            >
              {busy ? 'Generating…' : 'Generate invite code'}
            </button>
          </div>
        )}

        {error ? (
          <p
            role="alert"
            className="m-0 rounded-[8px] border border-danger/40 bg-surface-2 px-3 py-2 text-sm text-danger"
          >
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
