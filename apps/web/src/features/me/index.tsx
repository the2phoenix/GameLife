import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ACHIEVEMENTS_CATALOG, evaluateAchievementKeys } from '../../core/achievements';
import { computeLocalDate, liveEventsFor, xpBoundsForLevel } from '../../core/engine';
import { computeCategoryScores, computeStreak } from '../../core/progress';
import { db } from '../../data/db';
import { useSync } from '../../data/useSync';
import { getBuildInfo } from '../../platform';
import type {
  CategoryRow,
  DayResultRow,
  GoalRow,
  LogEventRow,
  ReviewRow,
  TrackableRow,
  UserAchievementRow,
  UserStatsRow,
} from '../../data/types';
import { MfaSettingsCard, useAuth } from '../auth';
import { updateGlobalVisibility } from '../circle/leaderboardApi';
import { IosInstallModal, TourOverlay } from '../onboarding';
import { computeWeeklyReviewFacts } from '../progress/reviewStats';
import { WeeklyReviewSheet } from '../progress/WeeklyReviewSheet';
import { DataSheet } from './DataSheet';
import { DeleteAccountSheet } from './DeleteAccountSheet';
import { LegalSheet } from './LegalSheet';
import { SettingsSheet } from './SettingsSheet';

export function MePage() {
  const { user, profile, isDemo, exitDemo, refreshProfile, signOut } = useAuth();
  const { syncNow } = useSync();

  const [showTour, setShowTour] = useState(false);
  const [showIosInstall, setShowIosInstall] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showData, setShowData] = useState(false);
  const [showLegal, setShowLegal] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [visibilityBusy, setVisibilityBusy] = useState(false);

  const timeZone = profile?.timezone ?? 'UTC';
  const weekStart = profile?.week_start ?? 1;
  const todayLocal = computeLocalDate(new Date(), timeZone);

  const stats = useLiveQuery(() => db.stats.get('self'), [], undefined as UserStatsRow | undefined);
  const serverAchievements = useLiveQuery(
    () => db.achievements.toArray(),
    [],
    [] as UserAchievementRow[],
  );
  const categories = useLiveQuery(() => db.categories.toArray(), [], [] as CategoryRow[]);
  const trackables = useLiveQuery(() => db.trackables.toArray(), [], [] as TrackableRow[]);
  const events = useLiveQuery(() => db.events.toArray(), [], [] as LogEventRow[]);
  const goals = useLiveQuery(() => db.goals.toArray(), [], [] as GoalRow[]);
  const reviews = useLiveQuery(() => db.reviews.toArray(), [], [] as ReviewRow[]);
  const dayResults = useLiveQuery(() => db.dayResults.toArray(), [], [] as DayResultRow[]);

  const xpBounds = xpBoundsForLevel(stats?.totalXp ?? 0);

  const previewKeys = useMemo(() => {
    const live = liveEventsFor(events);
    const dayMap = new Map<string, Pick<DayResultRow, 'coreScheduled' | 'counted'>>();
    for (const r of dayResults) {
      dayMap.set(r.localDate, { coreScheduled: r.coreScheduled, counted: r.counted });
    }
    const streak = computeStreak(dayMap, trackables, todayLocal, timeZone);
    const { axes } = computeCategoryScores(categories, trackables, events, todayLocal, timeZone, 30);
    const minAxis = axes.length > 0 ? Math.min(...axes.map((a) => a.score)) : 0;
    const maxCatLevel = axes.length > 0 ? Math.max(...axes.map((a) => a.level)) : 1;
    const completedGoals = goals.filter((g) => g.status === 'done').length;

    return evaluateAchievementKeys({
      eventCount: Math.max(stats?.eventCount ?? 0, live.length),
      bestStreak: Math.max(stats?.bestStreak ?? 0, streak.bestStreak),
      bestCleanRun: streak.bestCleanRun,
      comebackEarned: streak.comebackEarned,
      axesCount: axes.length,
      daysWithData30: new Set(live.map((e) => e.localDate)).size,
      minAxisScore: minAxis,
      consecutiveReviews: reviews.length >= 4 ? 4 : 0,
      acceptedFriendsCount: 0,
      completedGoalsCount: completedGoals,
      maxCategoryLevel: maxCatLevel,
    });
  }, [categories, dayResults, events, goals, reviews.length, stats, timeZone, todayLocal, trackables]);

  const unlockedMap = useMemo(() => {
    const map = new Map<string, { unlockedAt: string | null }>();
    for (const row of serverAchievements) {
      map.set(row.key, { unlockedAt: row.unlockedAt });
    }
    if (isDemo) {
      for (const key of previewKeys) {
        if (!map.has(key)) {
          map.set(key, { unlockedAt: null });
        }
      }
    }
    return map;
  }, [isDemo, previewKeys, serverAchievements]);

  const reviewFacts = useMemo(
    () => computeWeeklyReviewFacts(categories, trackables, events, todayLocal, timeZone, weekStart),
    [categories, events, timeZone, todayLocal, trackables, weekStart],
  );

  async function toggleGlobalLeaderboard() {
    if (!user || !profile || isDemo) return;
    setVisibilityBusy(true);
    try {
      await updateGlobalVisibility(user.id, !profile.show_on_global);
      await refreshProfile();
    } finally {
      setVisibilityBusy(false);
    }
  }

  const nickname = profile?.nickname ?? 'Me';
  const initials = nickname.slice(0, 2).toUpperCase();
  const buildInfo = getBuildInfo();

  return (
    <section className="anim-fade-in space-y-4">
      <div className="system-panel space-y-3 p-4">
        <div className="flex items-center gap-3">
          <div
            className="numerals flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-primary/50 bg-surface-2 text-base font-bold text-primary"
            style={{ boxShadow: 'var(--glow-primary)' }}
          >
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="m-0 truncate text-xl font-semibold text-text">{nickname}</h1>
            <p className="numerals m-0 text-xs text-text-muted">
              Rank {xpBounds.rank} · Level {xpBounds.level} · 🔥 {stats?.currentStreak ?? 0}d (best{' '}
              {stats?.bestStreak ?? 0})
            </p>
          </div>
        </div>

        <div className="space-y-1">
          <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-300"
              style={{ width: `${Math.round(xpBounds.progress * 100)}%` }}
            />
          </div>
          <p className="numerals m-0 text-xs text-text-muted">
            XP to next level: <strong className="text-text">{xpBounds.remaining}</strong> · Total{' '}
            {stats?.totalXp ?? 0} XP
          </p>
        </div>
      </div>

      <div className="system-panel space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="m-0 text-base font-semibold text-text">Achievements</h2>
          <span className="numerals rounded-[8px] border border-primary/40 bg-surface-2 px-2.5 py-0.5 text-xs font-bold text-primary">
            {unlockedMap.size} of {ACHIEVEMENTS_CATALOG.length}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {ACHIEVEMENTS_CATALOG.map((ach) => {
            const unlocked = unlockedMap.get(ach.key);
            return (
              <article
                key={ach.key}
                className={`space-y-1 rounded-[10px] border p-3 transition-colors ${
                  unlocked
                    ? 'border-success/50 bg-surface-2'
                    : 'border-border bg-surface/60 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`truncate text-sm font-semibold ${
                      unlocked ? 'text-text' : 'text-text-muted'
                    }`}
                  >
                    {ach.name}
                  </span>
                  <span className="shrink-0 text-xs" aria-label={unlocked ? 'Unlocked' : 'Locked'}>
                    {unlocked ? '★' : '🔒'}
                  </span>
                </div>
                <p className="m-0 text-xs leading-snug text-text-muted">{ach.rule}</p>
                {unlocked?.unlockedAt ? (
                  <p className="numerals m-0 pt-0.5 text-[10px] text-success">
                    {new Date(unlocked.unlockedAt).toLocaleDateString()}
                  </p>
                ) : null}
              </article>
            );
          })}
        </div>
      </div>

      <div className="system-panel divide-y divide-border overflow-hidden">
        {[
          { label: 'Weekly reviews', onClick: () => setShowReview(true), meta: `${reviews.length}` },
          { label: 'Settings', onClick: () => setShowSettings(true), meta: timeZone },
          { label: 'Export / Import', onClick: () => setShowData(true), meta: 'JSON · CSV' },
          { label: 'Replay quick tour', onClick: () => setShowTour(true), meta: '' },
          { label: 'iPhone install guide', onClick: () => setShowIosInstall(true), meta: '' },
          { label: 'About · Privacy · Terms', onClick: () => setShowLegal(true), meta: '' },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={item.onClick}
            className="flex min-h-[52px] w-full items-center justify-between gap-2 px-4 text-left text-sm font-medium text-text hover:bg-surface-2/60"
          >
            <span>{item.label}</span>
            <span className="flex items-center gap-2 text-xs text-text-muted">
              {item.meta ? <span className="numerals">{item.meta}</span> : null}
              <span aria-hidden="true">›</span>
            </span>
          </button>
        ))}
      </div>

      {!isDemo ? (
        <div className="system-panel flex items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            <h2 className="m-0 text-sm font-semibold text-text">Appear on global leaderboard</h2>
            <p className="m-0 text-xs text-text-muted">
              Shows nickname, level, XP, and streak only.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={profile?.show_on_global ?? true}
            disabled={visibilityBusy}
            onClick={() => void toggleGlobalLeaderboard()}
            className={`numerals min-h-[40px] shrink-0 rounded-[8px] border px-3 text-xs font-bold disabled:opacity-60 ${
              (profile?.show_on_global ?? true)
                ? 'border-success/50 bg-success/20 text-success'
                : 'border-border bg-surface-2 text-text-muted'
            }`}
          >
            {(profile?.show_on_global ?? true) ? 'ON' : 'OFF'}
          </button>
        </div>
      ) : null}

      {!isDemo ? <MfaSettingsCard /> : null}

      <div className="system-panel space-y-2.5 p-4">
        <h2 className="m-0 text-base font-semibold text-text">
          {isDemo ? 'Demo mode' : 'Sessions & account'}
        </h2>
        {isDemo ? (
          <button
            type="button"
            onClick={() => void exitDemo()}
            className="min-h-[44px] w-full rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg"
          >
            Start for real
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => void signOut('local', false)}
              className="min-h-[44px] w-full rounded-[8px] border border-border bg-surface-2 px-4 text-sm font-medium text-text hover:border-primary/50"
            >
              Sign out on this device
            </button>
            <button
              type="button"
              onClick={() => void signOut('local', true)}
              className="min-h-[44px] w-full rounded-[8px] border border-warning/40 bg-surface-2 px-4 text-sm font-medium text-warning"
            >
              Sign out and clear local data
            </button>
            <button
              type="button"
              onClick={() => void signOut('global', true)}
              className="min-h-[44px] w-full rounded-[8px] border border-danger/40 bg-surface-2 px-4 text-sm font-medium text-danger"
            >
              Log out everywhere
            </button>
            <button
              type="button"
              onClick={() => setShowDelete(true)}
              className="min-h-[44px] w-full rounded-[8px] border border-danger/40 bg-transparent px-4 text-sm font-medium text-danger"
            >
              Delete account
            </button>
          </>
        )}
      </div>

      {showTour ? <TourOverlay onDone={() => setShowTour(false)} /> : null}
      {showIosInstall ? <IosInstallModal onClose={() => setShowIosInstall(false)} /> : null}
      {showSettings ? <SettingsSheet onClose={() => setShowSettings(false)} /> : null}
      {showData ? <DataSheet onClose={() => setShowData(false)} /> : null}
      {showLegal ? <LegalSheet onClose={() => setShowLegal(false)} /> : null}
      {showDelete ? <DeleteAccountSheet onClose={() => setShowDelete(false)} /> : null}
      {showReview && user ? (
        <WeeklyReviewSheet
          userId={user.id}
          facts={reviewFacts}
          history={reviews}
          onSaved={() => void syncNow(false)}
          onClose={() => setShowReview(false)}
        />
      ) : null}

      <p className="numerals m-0 pb-2 text-center text-[11px] text-text-muted">
        About · Gamelife {buildInfo.hash}
        {buildInfo.builtAt ? ` · ${buildInfo.builtAt.slice(0, 16).replace('T', ' ')} UTC` : ''}
      </p>
    </section>
  );
}
