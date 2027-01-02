import { useState, type FormEvent } from 'react';
import { redeemInviteCode } from './circleApi';
import { normalizeInviteCode, redeemMessageForStatus } from './circleHelpers';

interface RedeemCodeSheetProps {
  isDemo: boolean;
  onRedeemed: () => void;
  onClose: () => void;
}

export function RedeemCodeSheet({ isDemo, onRedeemed, onClose }: RedeemCodeSheetProps) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    text: string;
    tone: 'success' | 'warning' | 'danger';
  } | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const clean = normalizeInviteCode(code);
    if (clean.length !== 10) {
      setFeedback({ text: 'Enter the 10-character code (letters A–F and digits).', tone: 'danger' });
      return;
    }

    if (isDemo) {
      setFeedback({ text: 'Demo mode: sign in for real to add friends.', tone: 'warning' });
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const status = await redeemInviteCode(clean);
      const msg = redeemMessageForStatus(status);
      setFeedback(msg);
      if (status === 'requested') {
        setCode('');
        onRedeemed();
      }
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Could not redeem that code.',
        tone: 'danger',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="redeem-sheet-title"
      className="anim-fade-in fixed inset-0 z-50 flex items-end justify-center bg-bg/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        onClick={(e) => e.stopPropagation()}
        className="system-panel anim-slide-up w-full max-w-[480px] space-y-4 rounded-b-none border-b-0 p-5"
        style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
        noValidate
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="redeem-sheet-title" className="m-0 text-lg font-semibold text-text">
            Enter an invite code
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close code entry"
            className="min-h-[44px] min-w-[44px] rounded-[8px] border border-border bg-surface-2 text-sm text-text-muted"
          >
            ✕
          </button>
        </div>

        <input
          aria-label="Invite code"
          type="text"
          value={code}
          onChange={(e) => {
            setCode(e.target.value.toUpperCase());
            setFeedback(null);
          }}
          placeholder="A3F09-C27B1"
          maxLength={12}
          className="numerals min-h-[52px] w-full rounded-[8px] border border-border bg-surface-2 px-4 text-center text-xl font-bold tracking-widest text-text"
        />

        {feedback ? (
          <p
            role={feedback.tone === 'danger' ? 'alert' : 'status'}
            className={`m-0 rounded-[8px] border bg-surface-2 px-3 py-2 text-sm ${
              feedback.tone === 'success'
                ? 'border-success/40 text-success'
                : feedback.tone === 'warning'
                  ? 'border-warning/40 text-warning'
                  : 'border-danger/40 text-danger'
            }`}
          >
            {feedback.text}
          </p>
        ) : null}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] flex-1 rounded-[8px] border border-border bg-surface-2 px-4 text-sm font-medium text-text-muted"
          >
            Close
          </button>
          <button
            type="submit"
            disabled={busy}
            className="min-h-[44px] flex-1 rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg disabled:opacity-60"
          >
            {busy ? 'Checking…' : 'Send request'}
          </button>
        </div>
      </form>
    </div>
  );
}
