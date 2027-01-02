import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth';
import { fetchMyCircle, respondFriendRequest } from './circleApi';
import type { CircleMember } from './circleHelpers';
import { FriendViewSheet } from './FriendViewSheet';
import { InviteSheet } from './InviteSheet';
import type { LeaderboardPeriod, LeaderboardRow } from './leaderboardApi';
import { LeaderboardView } from './LeaderboardView';
import { NonFriendCardSheet } from './NonFriendCardSheet';
import { RedeemCodeSheet } from './RedeemCodeSheet';

const DEMO_CIRCLE: CircleMember[] = [
  {
    friendship_id: 'demo-f1',
    other_id: 'demo-riya',
    nickname: 'riya',
    status: 'accepted',
    incoming: false,
    level: 10,
    rank_letter: 'D',
    streak: 9,
  },
];

export function CirclePage() {
  const { isDemo } = useAuth();
  const [subTab, setSubTab] = useState<'leaderboard' | 'friends'>('leaderboard');
  const [members, setMembers] = useState<CircleMember[]>(isDemo ? DEMO_CIRCLE : []);
  const [loading, setLoading] = useState(!isDemo);
  const [error, setError] = useState<string | null>(null);
  const [showInvite, setShowInvite] = useState(false);
  const [showRedeem, setShowRedeem] = useState(false);
  const [selectedFriend, setSelectedFriend] = useState<{ id: string; nickname: string } | null>(null);
  const [selectedNonFriend, setSelectedNonFriend] = useState<{
    row: LeaderboardRow;
    period: LeaderboardPeriod;
  } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadCircle = useCallback(async () => {
    if (isDemo) return;
    setLoading(true);
    setError(null);
    try {
      const rows = await fetchMyCircle();
      setMembers(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load friends.');
    } finally {
      setLoading(false);
    }
  }, [isDemo]);

  useEffect(() => {
    if (isDemo) return;
    const timer = window.setTimeout(() => {
      void loadCircle();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [isDemo, loadCircle]);

  async function handleRespond(requestId: string, accept: boolean) {
    if (isDemo) return;
    setBusyId(requestId);
    setError(null);
    try {
      await respondFriendRequest(requestId, accept);
      await loadCircle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update request.');
    } finally {
      setBusyId(null);
    }
  }

  const incomingRequests = members.filter((m) => m.status === 'pending' && m.incoming);
  const outgoingRequests = members.filter((m) => m.status === 'pending' && !m.incoming);
  const friends = members.filter((m) => m.status === 'accepted');

  return (
    <section className="anim-fade-in space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="m-0 text-xl font-semibold text-text">Circle</h1>
        {incomingRequests.length > 0 ? (
          <span className="numerals rounded-[8px] border border-warning/50 bg-warning/15 px-2.5 py-1 text-xs font-bold text-warning">
            {incomingRequests.length} request{incomingRequests.length > 1 ? 's' : ''}
          </span>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-[10px] border border-border bg-surface p-1">
        <button
          type="button"
          aria-pressed={subTab === 'leaderboard'}
          onClick={() => setSubTab('leaderboard')}
          className={`min-h-[44px] rounded-[8px] text-sm font-semibold transition-colors ${
            subTab === 'leaderboard' ? 'bg-surface-2 text-primary' : 'text-text-muted'
          }`}
        >
          Leaderboard
        </button>
        <button
          type="button"
          aria-pressed={subTab === 'friends'}
          onClick={() => setSubTab('friends')}
          className={`min-h-[44px] rounded-[8px] text-sm font-semibold transition-colors ${
            subTab === 'friends' ? 'bg-surface-2 text-primary' : 'text-text-muted'
          }`}
        >
          Friends{incomingRequests.length > 0 ? ` (${incomingRequests.length})` : ''}
        </button>
      </div>

      {subTab === 'leaderboard' ? (
        <LeaderboardView
          isDemo={isDemo}
          onSelectFriend={(row) => setSelectedFriend({ id: row.user_id, nickname: row.nickname })}
          onSelectNonFriend={(row, period) => setSelectedNonFriend({ row, period })}
        />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setShowInvite(true)}
              className="min-h-[44px] rounded-[8px] bg-primary px-3 text-sm font-semibold text-bg"
            >
              Invite a friend
            </button>
            <button
              type="button"
              onClick={() => setShowRedeem(true)}
              className="min-h-[44px] rounded-[8px] border border-border bg-surface-2 px-3 text-sm font-medium text-text"
            >
              Enter a code
            </button>
          </div>

          {error ? (
            <p
              role="alert"
              className="m-0 rounded-[8px] border border-danger/40 bg-surface-2 px-3 py-2 text-sm text-danger"
            >
              {error}
            </p>
          ) : null}

          {incomingRequests.length > 0 ? (
            <div className="space-y-2">
              <h2 className="m-0 px-1 text-xs font-semibold tracking-wider text-warning uppercase">
                Pending requests ({incomingRequests.length})
              </h2>
              {incomingRequests.map((req) => (
                <div
                  key={req.friendship_id}
                  className="system-panel flex items-center justify-between gap-2 border-warning/40 p-3"
                >
                  <span className="truncate text-sm font-semibold text-text">{req.nickname}</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={busyId === req.friendship_id}
                      onClick={() => void handleRespond(req.friendship_id, false)}
                      className="min-h-[40px] rounded-[8px] border border-border bg-surface-2 px-3 text-xs text-text-muted"
                    >
                      Decline
                    </button>
                    <button
                      type="button"
                      disabled={busyId === req.friendship_id}
                      onClick={() => void handleRespond(req.friendship_id, true)}
                      className="min-h-[40px] rounded-[8px] bg-success px-3 text-xs font-semibold text-bg"
                    >
                      Accept
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {loading ? (
            <div className="system-panel space-y-2.5 p-4">
              <div className="h-5 w-1/3 rounded bg-surface-2" />
              <div className="h-10 w-full rounded bg-surface-2" />
            </div>
          ) : friends.length === 0 ? (
            <div className="system-panel space-y-2 p-5 text-center">
              <p className="m-0 text-sm text-text-muted">
                No friends yet. Share an invite code to compare streaks and hexagons while keeping
                goals private.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <h2 className="m-0 px-1 text-xs font-semibold tracking-wider text-text-muted uppercase">
                Friends ({friends.length})
              </h2>
              {friends.map((friend) => (
                <button
                  key={friend.friendship_id}
                  type="button"
                  onClick={() =>
                    setSelectedFriend({ id: friend.other_id, nickname: friend.nickname })
                  }
                  className="system-panel flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:border-primary/50"
                >
                  <div className="flex items-center gap-3">
                    <span className="numerals flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-primary/40 bg-surface-2 text-xs font-bold text-primary">
                      {friend.nickname.slice(0, 2).toUpperCase()}
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-text">{friend.nickname}</div>
                      <div className="numerals text-xs text-text-muted">
                        {friend.rank_letter ?? 'E'}·{friend.level ?? 1} · 🔥 {friend.streak ?? 0}d
                      </div>
                    </div>
                  </div>
                  <span className="text-text-muted" aria-hidden="true">
                    ›
                  </span>
                </button>
              ))}
            </div>
          )}

          {outgoingRequests.length > 0 ? (
            <div className="space-y-2">
              <h2 className="m-0 px-1 text-xs font-semibold tracking-wider text-text-muted uppercase">
                Sent requests ({outgoingRequests.length})
              </h2>
              {outgoingRequests.map((req) => (
                <div
                  key={req.friendship_id}
                  className="system-panel flex items-center justify-between px-3 py-2.5 text-sm"
                >
                  <span className="text-text-muted">{req.nickname}</span>
                  <span className="numerals text-xs text-warning">Pending</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      )}

      {showInvite ? <InviteSheet isDemo={isDemo} onClose={() => setShowInvite(false)} /> : null}
      {showRedeem ? (
        <RedeemCodeSheet
          isDemo={isDemo}
          onRedeemed={() => void loadCircle()}
          onClose={() => setShowRedeem(false)}
        />
      ) : null}
      {selectedFriend ? (
        <FriendViewSheet
          friendId={selectedFriend.id}
          nickname={selectedFriend.nickname}
          isDemo={isDemo}
          onChanged={() => void loadCircle()}
          onClose={() => setSelectedFriend(null)}
        />
      ) : null}
      {selectedNonFriend ? (
        <NonFriendCardSheet
          row={selectedNonFriend.row}
          period={selectedNonFriend.period}
          isDemo={isDemo}
          onClose={() => setSelectedNonFriend(null)}
        />
      ) : null}
    </section>
  );
}
