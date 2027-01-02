import { useCallback, useEffect, useState } from 'react';
import {
  buildPodiumOrder,
  fetchLeaderboard,
  type LeaderboardPeriod,
  type LeaderboardRow,
  type LeaderboardScope,
} from './leaderboardApi';

const DEMO_ROWS: LeaderboardRow[] = [
  { rank: 1, user_id: 'demo-riya', nickname: 'riya', level: 10, rank_letter: 'D', xp: 5030, streak: 9, is_me: false, is_friend: true },
  { rank: 2, user_id: 'demo-kabir', nickname: 'kabir', level: 9, rank_letter: 'E', xp: 4210, streak: 4, is_me: false, is_friend: false },
  { rank: 3, user_id: 'demo-dev', nickname: 'dev', level: 9, rank_letter: 'E', xp: 3980, streak: 6, is_me: false, is_friend: false },
  { rank: 4, user_id: 'demo-me', nickname: 'demo_player', level: 5, rank_letter: 'E', xp: 1420, streak: 5, is_me: true, is_friend: false },
];

interface LeaderboardViewProps {
  isDemo: boolean;
  onSelectFriend: (row: LeaderboardRow) => void;
  onSelectNonFriend: (row: LeaderboardRow, period: LeaderboardPeriod) => void;
}

const PERIOD_OPTIONS: ReadonlyArray<{ id: LeaderboardPeriod; label: string }> = [
  { id: 'all', label: 'All-time' },
  { id: 'month', label: 'Month' },
  { id: 'week', label: 'Week' },
];

export function LeaderboardView({
  isDemo,
  onSelectFriend,
  onSelectNonFriend,
}: LeaderboardViewProps) {
  const [scope, setScope] = useState<LeaderboardScope>('global');
  const [period, setPeriod] = useState<LeaderboardPeriod>('all');
  const [rows, setRows] = useState<LeaderboardRow[]>(isDemo ? DEMO_ROWS : []);
  const [loading, setLoading] = useState(!isDemo);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (isDemo) {
      setRows(
        scope === 'friends'
          ? DEMO_ROWS.filter((r) => r.is_me || r.is_friend).map((r, i) => ({ ...r, rank: i + 1 }))
          : DEMO_ROWS,
      );
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchLeaderboard(scope, period, 100);
      setRows(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load leaderboard.');
    } finally {
      setLoading(false);
    }
  }, [isDemo, period, scope]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void load();
      }
    }, 60_000);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
    };
  }, [load]);

  const podium = buildPodiumOrder(rows);
  const ownRow = rows.find((r) => r.is_me) ?? null;
  const showPinnedOwn = ownRow !== null && ownRow.rank > 10;

  function handleRowClick(row: LeaderboardRow) {
    if (row.is_me) return;
    if (row.is_friend) {
      onSelectFriend(row);
    } else {
      onSelectNonFriend(row, period);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {(['global', 'friends'] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={scope === s}
              onClick={() => setScope(s)}
              className={`min-h-[40px] rounded-[8px] border px-3 text-xs font-semibold capitalize ${
                scope === s
                  ? 'border-primary bg-surface-2 text-primary'
                  : 'border-border bg-surface-2 text-text-muted'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="min-h-[40px] rounded-[8px] border border-border bg-surface-2 px-3 text-xs font-medium text-text-muted hover:text-text disabled:opacity-60"
        >
          {loading ? 'Loading…' : '↻ Refresh'}
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {PERIOD_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            aria-pressed={period === opt.id}
            onClick={() => setPeriod(opt.id)}
            className={`min-h-[40px] rounded-[8px] border text-xs font-medium ${
              period === opt.id
                ? 'border-accent bg-surface-2 text-accent'
                : 'border-border bg-surface-2 text-text-muted'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {error ? (
        <p
          role="alert"
          className="m-0 rounded-[8px] border border-danger/40 bg-surface-2 px-3 py-2 text-sm text-danger"
        >
          {error}
        </p>
      ) : null}

      {loading && rows.length === 0 ? (
        <div className="system-panel space-y-2.5 p-4">
          <div className="h-20 w-full rounded bg-surface-2" />
          <div className="h-10 w-full rounded bg-surface-2" />
          <div className="h-10 w-full rounded bg-surface-2" />
        </div>
      ) : rows.length === 0 ? (
        <div className="system-panel p-5 text-center text-sm text-text-muted">
          No rankings yet. Log today to claim #1.
        </div>
      ) : (
        <>
          {podium.first ? (
            <div className="system-panel grid grid-cols-3 items-end gap-2 p-4 text-center">
              {[
                { row: podium.second, place: '②', height: 'pt-4', tone: 'text-text-muted' },
                { row: podium.first, place: '①', height: 'pb-2', tone: 'text-warning' },
                { row: podium.third, place: '③', height: 'pt-6', tone: 'text-text-muted' },
              ].map(({ row, place, height, tone }) =>
                row ? (
                  <button
                    key={row.user_id}
                    type="button"
                    onClick={() => handleRowClick(row)}
                    className={`flex flex-col items-center gap-1 rounded-[10px] border px-2 py-2.5 ${height} ${
                      row.is_me
                        ? 'border-primary/60 bg-surface-2'
                        : 'border-border bg-surface-2/60 hover:border-primary/40'
                    }`}
                  >
                    <span className={`numerals text-sm font-bold ${tone}`}>{place}</span>
                    <span className="numerals flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-xs font-bold text-text">
                      {row.nickname.slice(0, 2).toUpperCase()}
                    </span>
                    <span className="max-w-full truncate text-xs font-semibold text-text">
                      {row.nickname}
                    </span>
                    <span className="numerals text-[11px] font-bold text-primary">
                      {row.xp.toLocaleString()} XP
                    </span>
                  </button>
                ) : (
                  <div key={place} />
                ),
              )}
            </div>
          ) : null}

          <div className="system-panel divide-y divide-border overflow-hidden">
            {rows.map((row) => (
              <button
                key={row.user_id}
                type="button"
                onClick={() => handleRowClick(row)}
                className={`flex min-h-[54px] w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors ${
                  row.is_me
                    ? 'bg-primary/10'
                    : 'hover:bg-surface-2/70'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="numerals w-6 shrink-0 text-xs font-bold text-text-muted">
                    {row.rank}
                  </span>
                  <span className="numerals flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-surface-2 text-[11px] font-bold text-primary">
                    {row.nickname.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-text">
                      {row.nickname}
                      {row.is_me ? (
                        <span className="ml-1.5 text-[11px] text-primary">(you)</span>
                      ) : row.is_friend ? (
                        <span className="ml-1.5 text-[11px] text-success">friend</span>
                      ) : null}
                    </div>
                    <div className="numerals text-[11px] text-text-muted">
                      {row.rank_letter}·{row.level}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-3 text-right">
                  <span className="numerals text-sm font-bold text-text">
                    {row.xp.toLocaleString()}
                  </span>
                  <span className="numerals w-11 text-xs text-text-muted">
                    🔥{row.streak}
                  </span>
                </div>
              </button>
            ))}
          </div>

          {showPinnedOwn && ownRow ? (
            <div className="system-panel sticky bottom-20 flex items-center justify-between gap-2 border-primary/60 bg-surface-2 px-3 py-2.5">
              <div className="flex items-center gap-2.5">
                <span className="numerals text-xs font-bold text-primary">#{ownRow.rank}</span>
                <span className="text-sm font-semibold text-text">{ownRow.nickname} (you)</span>
                <span className="numerals text-xs text-text-muted">
                  {ownRow.rank_letter}·{ownRow.level}
                </span>
              </div>
              <span className="numerals text-sm font-bold text-primary">
                {ownRow.xp.toLocaleString()} XP
              </span>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
