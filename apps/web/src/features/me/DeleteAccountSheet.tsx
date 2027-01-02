import { useState, type FormEvent } from 'react';
import { clearLocalData } from '../../data/db';
import { supabase } from '../../data/supabase';
import { useAuth } from '../auth';

interface DeleteAccountSheetProps {
  onClose: () => void;
}

export function DeleteAccountSheet({ onClose }: DeleteAccountSheetProps) {
  const { profile, signOut } = useAuth();
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const expected = profile?.nickname ?? '';
  const matches = expected.length > 0 && confirmText.trim() === expected;

  async function handleDelete(event: FormEvent) {
    event.preventDefault();
    if (!matches || !supabase) return;

    setBusy(true);
    setError(null);

    const { error: rpcError } = await supabase.rpc('delete_my_account');
    if (rpcError) {
      setError('Could not delete account right now. Try again.');
      setBusy(false);
      return;
    }

    await clearLocalData();
    await signOut('local', true);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-sheet-title"
      className="anim-fade-in fixed inset-0 z-50 flex items-end justify-center bg-bg/80 backdrop-blur-xs"
      onClick={onClose}
    >
      <form
        onSubmit={(e) => void handleDelete(e)}
        onClick={(e) => e.stopPropagation()}
        className="system-panel anim-slide-up w-full max-w-[480px] space-y-4 rounded-b-none border-b-0 border-danger/50 p-5"
        style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
        noValidate
      >
        <div className="space-y-1">
          <h2 id="delete-sheet-title" className="m-0 text-lg font-semibold text-danger">
            Delete account permanently
          </h2>
          <p className="m-0 text-sm text-text-muted">
            This removes all your categories, goals, trackables, logs, reviews, friendships, and
            account immediately. Export your data first if you want a copy.
          </p>
        </div>

        <label className="block space-y-1 text-sm text-text">
          <span>
            Type <strong className="numerals text-danger">{expected}</strong> to confirm
          </span>
          <input
            type="text"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder={expected}
            className="numerals min-h-[48px] w-full rounded-[8px] border border-danger/40 bg-surface-2 px-3 text-text"
          />
        </label>

        {error ? (
          <p role="alert" className="m-0 rounded-[8px] border border-danger/40 bg-surface-2 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        ) : null}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] flex-1 rounded-[8px] border border-border bg-surface-2 px-4 text-sm font-medium text-text"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!matches || busy}
            className="min-h-[44px] flex-1 rounded-[8px] bg-danger px-4 text-sm font-semibold text-bg disabled:opacity-40"
          >
            {busy ? 'Deleting…' : 'Delete forever'}
          </button>
        </div>
      </form>
    </div>
  );
}
