import { useState } from 'react';
import { requestFriendByNickname, type LeaderboardPeriod, type LeaderboardRow } from './leaderboardApi';

interface NonFriendCardSheetProps {
  row: LeaderboardRow;
  period: LeaderboardPeriod;
  isDemo: boolean;
  onClose: () => void;
}

const PERIOD_LABELS: Record<LeaderboardPeriod, string> = {
  all: 'all-time',
  month: 'this month',
  week: 'this week',
};

export function NonFriendCardSheet({ row, period, isDemo, onClose }: NonFriendCardSheetProps) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; tone: 'success' | 'warning' | 'danger' } | null>(null);
  const [sent, setSent] = useState(false);

  async function handleAddFriend() {
    if (isDemo) {
      setMessage({ text: 'Demo mode: sign in for real to send friend requests.', tone: 'warning' });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const status = await requestFriendByNickname(row.nickname);
      if (status === 'requested') {
        setSent(true);
        setMessage({ text: 'Friend request sent! They need to accept before progress is shared.', tone: 'success' });
      } else if (status === 'self') {
        setMessage({ text: "That's you.", tone: 'warning' });
      } else {
        setMessage({ text: 'Player not found.', tone: 'danger' });
      }
    } catch (err) {
      setMessage({
        text: err instanceof Error ? err.message : 'Could not send request.',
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
      aria-labelledby="non-friend-title"
      className="anim-fade-in fixed inset-0 z-50 flex items-end justify-center bg-bg/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="system-panel anim-slide-up w-full max-w-[480px] space-y-4 rounded-b-none border-b-0 p-5 text-center"
        style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
      >
        <div className="flex flex-col items-center gap-2">
          <div className="numerals flex h-12 w-12 items-center justify-center rounded-full border border-primary/50 bg-surface-2 text-base font-bold text-primary">
            {row.nickname.slice(0, 2).toUpperCase()}
          </div>
          <h2 id="non-friend-title" className="m-0 text-xl font-semibold text-text">
            {row.nickname}
          </h2>
          <p className="numerals m-0 text-sm text-text-muted">
            Rank {row.rank_letter} · Level {row.level}
          </p>
          <p className="numerals m-0 text-sm text-text">
            {row.xp.toLocaleString()} XP ({PERIOD_LABELS[period]}) · 🔥 {row.streak} days
          </p>
        </div>

        {message ? (
          <p
            role={message.tone === 'danger' ? 'alert' : 'status'}
            className={`m-0 rounded-[8px] border bg-surface-2 px-3 py-2 text-sm ${
              message.tone === 'success'
                ? 'border-success/40 text-success'
                : message.tone === 'warning'
                  ? 'border-warning/40 text-warning'
                  : 'border-danger/40 text-danger'
            }`}
          >
            {message.text}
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
            type="button"
            disabled={busy || sent}
            onClick={() => void handleAddFriend()}
            className="min-h-[44px] flex-1 rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg disabled:opacity-60"
          >
            {sent ? 'Request sent' : busy ? 'Sending…' : 'Add friend'}
          </button>
        </div>
      </div>
    </div>
  );
}
