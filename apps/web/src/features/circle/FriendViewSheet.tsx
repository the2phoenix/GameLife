import { useEffect, useState } from 'react';
import { ACHIEVEMENT_BY_KEY } from '../../core/achievements';
import type { CategoryScore } from '../../core/progress';
import { HexagonChart } from '../progress/HexagonChart';
import { blockUser, fetchFriendProgress, removeFriend } from './circleApi';
import type { FriendProgress } from './circleHelpers';

const DEMO_FRIEND_PROGRESS: FriendProgress = {
  nickname: 'riya',
  level: 10,
  rank: 'D',
  streak: 9,
  best_streak: 21,
  axes: [
    { name: 'Body', color: 0, icon: 'dumbbell', score: 84 },
    { name: 'Craft', color: 2, icon: 'briefcase', score: 71 },
    { name: 'Mind', color: 5, icon: 'book', score: 66 },
    { name: 'Money', color: 4, icon: 'coin', score: 52 },
    { name: 'People', color: 3, icon: 'users', score: 61 },
  ],
  achievements: ['first_step', 'week_one', 'squad_up'],
};

interface FriendViewSheetProps {
  friendId: string;
  nickname: string;
  isDemo: boolean;
  onChanged: () => void;
  onClose: () => void;
}

export function FriendViewSheet({
  friendId,
  nickname,
  isDemo,
  onChanged,
  onClose,
}: FriendViewSheetProps) {
  const [data, setData] = useState<FriendProgress | null>(isDemo ? DEMO_FRIEND_PROGRESS : null);
  const [error, setError] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<'remove' | 'block' | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (isDemo) return;
    let cancelled = false;
    void fetchFriendProgress(friendId)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not load friend progress.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [friendId, isDemo]);

  async function handleConfirm() {
    if (!confirmAction) return;
    if (isDemo) {
      onClose();
      return;
    }
    setBusy(true);
    try {
      if (confirmAction === 'remove') {
        await removeFriend(friendId);
      } else {
        await blockUser(friendId);
      }
      onChanged();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
      setBusy(false);
      setConfirmAction(null);
    }
  }

  const chartAxes: CategoryScore[] =
    data?.axes.map((axis, idx) => ({
      categoryId: `${friendId}-${idx}`,
      name: axis.name,
      color: axis.color,
      icon: axis.icon,
      score: axis.score,
      xp: 0,
      level: 1,
      trackables: [],
    })) ?? [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="friend-view-title"
      className="anim-fade-in fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-bg/80 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="system-panel anim-slide-up max-h-[92dvh] w-full max-w-[480px] space-y-4 overflow-y-auto rounded-b-none border-b-0 p-5"
        style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 id="friend-view-title" className="m-0 text-xl font-semibold text-text">
              {data?.nickname ?? nickname}
            </h2>
            {data ? (
              <p className="numerals m-0 text-xs text-text-muted">
                Rank {data.rank} · Level {data.level} · 🔥 {data.streak}d (best {data.best_streak})
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close friend view"
            className="min-h-[44px] min-w-[44px] rounded-[8px] border border-border bg-surface-2 text-sm text-text-muted"
          >
            ✕
          </button>
        </div>

        {error ? (
          <p
            role="alert"
            className="m-0 rounded-[8px] border border-danger/40 bg-surface-2 px-3 py-2 text-sm text-danger"
          >
            {error}
          </p>
        ) : !data ? (
          <div className="system-panel space-y-3 p-6">
            <div className="h-4 w-1/2 rounded bg-surface-2" />
            <div className="h-40 w-full rounded bg-surface-2" />
          </div>
        ) : (
          <>
            <HexagonChart axes={chartAxes} calibrating={false} onSelectAxis={() => {}} />

            <div className="space-y-2 rounded-[10px] border border-border bg-surface-2 p-3.5">
              <h3 className="m-0 text-xs font-semibold tracking-wider text-text-muted uppercase">
                Achievements ({data.achievements.length})
              </h3>
              {data.achievements.length === 0 ? (
                <p className="m-0 text-xs text-text-muted">None unlocked yet.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {data.achievements.map((key) => (
                    <span
                      key={key}
                      className="rounded-[8px] border border-success/40 bg-surface px-2.5 py-1 text-xs font-medium text-success"
                    >
                      ★ {ACHIEVEMENT_BY_KEY.get(key)?.name ?? key}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <p className="m-0 text-center text-[11px] text-text-muted">
              Only level, streak, category scores, and achievement names are shared. Goals stay
              private.
            </p>

            {confirmAction ? (
              <div className="space-y-2 rounded-[8px] border border-danger/40 bg-surface-2 p-3">
                <p className="m-0 text-sm text-text">
                  {confirmAction === 'remove'
                    ? `Remove ${data.nickname} from your friends?`
                    : `Block ${data.nickname}? They will not be able to send you requests.`}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmAction(null)}
                    className="min-h-[44px] flex-1 rounded-[8px] border border-border bg-surface px-3 text-sm text-text"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleConfirm()}
                    className="min-h-[44px] flex-1 rounded-[8px] bg-danger px-3 text-sm font-semibold text-bg disabled:opacity-60"
                  >
                    {busy ? 'Working…' : confirmAction === 'remove' ? 'Remove' : 'Block'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmAction('remove')}
                  className="min-h-[44px] flex-1 rounded-[8px] border border-border bg-surface-2 px-3 text-sm font-medium text-text-muted hover:text-text"
                >
                  Remove friend
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAction('block')}
                  className="min-h-[44px] rounded-[8px] border border-danger/40 bg-surface-2 px-4 text-sm font-medium text-danger"
                >
                  Block
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
