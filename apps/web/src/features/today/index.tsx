import { useCallback, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { CATEGORY_COLORS } from '../../core/constants';
import { ACHIEVEMENT_BY_KEY } from '../../core/achievements';
import {
  computeDaySummary,
  computeLocalDate,
  isScheduledOnDate,
  tierLabel,
  xpBoundsForLevel,
} from '../../core/engine';
import { computeStreak } from '../../core/progress';
import { db } from '../../data/db';
import { recordEvent, voidEvent } from '../../data/eventLog';
import { triggerHaptic } from '../../data/prefs';
import { supabase } from '../../data/supabase';
import { useSync } from '../../data/useSync';
import type {
  CategoryRow,
  DayResultRow,
  LogEventRow,
  OutboxRow,
  TrackableRow,
  UserAchievementRow,
  UserStatsRow,
} from '../../data/types';
import { CategoryIcon } from '../../ui/components/CategoryIcons';
import { useAuth } from '../auth';
import {
  HelpButton,
  IosInstallModal,
  StarterPackScreen,
  TourOverlay,
  isIosSafariNotInstalled,
} from '../onboarding';
import { DayClosedOverlay } from './DayClosedOverlay';
import { LevelUpOverlay } from './LevelUpOverlay';
import { NumberEntrySheet } from './NumberEntrySheet';
import { TrackableDetailSheet } from './TrackableDetailSheet';
import { UndoToast, type UndoToastItem } from './UndoToast';

interface RowPulse {
  nonce: number;
  xpDelta: number;
  kind: 'tick' | 'counter' | 'number';
}

function TierPips({ tier }: { tier: 0 | 1 | 2 | 3 }) {
  return (
    <span className="inline-flex items-center gap-1" aria-label={tierLabel(tier)}>
      {[1, 2, 3].map((pip) => {
        const filled = tier >= pip;
        const fillClass = !filled ? 'bg-border' : tier >= 2 ? 'bg-success' : 'bg-warning';
        return (
          <span
            key={pip}
            className={`inline-block h-2 w-2 rounded-full transition-colors duration-200 ${fillClass}`}
            aria-hidden="true"
          />
        );
      })}
    </span>
  );
}

export function TodayPage() {
  const { user, profile } = useAuth();
  const { syncNow } = useSync();
  const timeZone = profile?.timezone ?? 'UTC';
  const todayLocal = computeLocalDate(new Date(), timeZone);

  const [badDayMode, setBadDayMode] = useState(false);
  const [numberTarget, setNumberTarget] = useState<TrackableRow | null>(null);
  const [detailTarget, setDetailTarget] = useState<TrackableRow | null>(null);
  const [toast, setToast] = useState<UndoToastItem | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pulses, setPulses] = useState<Map<string, RowPulse>>(() => new Map());
  const [dayClosedInfo, setDayClosedInfo] = useState<{
    coreCount: number;
    xpToday: number;
    streak: number;
    comebackUnlocked: boolean;
  } | null>(null);
  const [levelUpInfo, setLevelUpInfo] = useState<{ from: number; to: number } | null>(null);
  const [showTour, setShowTour] = useState(() => {
    try {
      return window.localStorage.getItem('gamelife:tour-done') !== '1';
    } catch {
      return false;
    }
  });
  const [showIosInstall, setShowIosInstall] = useState(false);
  const pulseCounterRef = useRef(0);

  const categories = useLiveQuery(
    () =>
      db.categories
        .orderBy('sortOrder')
        .filter((cat) => !cat.archived)
        .toArray(),
    [],
    [] as CategoryRow[],
  );

  const trackables = useLiveQuery(
    () => db.trackables.filter((tk) => !tk.archived).toArray(),
    [],
    [] as TrackableRow[],
  );

  const events = useLiveQuery(() => db.events.toArray(), [], [] as LogEventRow[]);
  const outbox = useLiveQuery(() => db.outbox.toArray(), [], [] as OutboxRow[]);
  const stats = useLiveQuery(() => db.stats.get('self'), [], undefined as UserStatsRow | undefined);
  const dayResults = useLiveQuery(() => db.dayResults.toArray(), [], [] as DayResultRow[]);
  const unseenAchievements = useLiveQuery(
    () => db.achievements.filter((a) => !a.seen).toArray(),
    [],
    [] as UserAchievementRow[],
  );

  const daySummary = useMemo(
    () => computeDaySummary(trackables, events, todayLocal, timeZone),
    [events, timeZone, todayLocal, trackables],
  );

  const serverToday = useMemo(
    () => dayResults.find((row) => row.localDate === todayLocal),
    [dayResults, todayLocal],
  );

  const streakPreview = useMemo(() => {
    const map = new Map<string, Pick<DayResultRow, 'coreScheduled' | 'counted'>>();
    for (const row of dayResults) {
      map.set(row.localDate, { coreScheduled: row.coreScheduled, counted: row.counted });
    }
    map.set(todayLocal, {
      coreScheduled: daySummary.coreScheduled,
      counted: daySummary.counted,
    });
    return computeStreak(map, trackables, todayLocal, timeZone);
  }, [dayResults, daySummary.coreScheduled, daySummary.counted, timeZone, todayLocal, trackables]);

  // Prefer server streak when no local override exists, otherwise live preview.
  const currentStreak =
    dayResults.length > 0 ? streakPreview.currentStreak : (stats?.currentStreak ?? streakPreview.currentStreak);
  const bestStreak = Math.max(stats?.bestStreak ?? 0, streakPreview.bestStreak);
  const graceUsed = streakPreview.graceUsed || Boolean(stats?.graceUsed && !daySummary.counted);
  const recoveryOpen = streakPreview.recoveryOpen || Boolean(stats?.recoveryOpen && !daySummary.counted);

  // Optimistic total XP: server total + difference on today's unsynced preview.
  const serverTotalXp = stats?.totalXp ?? 0;
  const serverTodayXp = serverToday?.xp ?? 0;
  const optimisticTotalXp = Math.max(0, serverTotalXp + (daySummary.cappedXp - serverTodayXp));
  const xpBounds = xpBoundsForLevel(optimisticTotalXp);

  const pendingTrackableIds = useMemo(() => {
    const outboxIds = new Set(outbox.map((entry) => entry.id));
    const trackableIds = new Set<string>();
    for (const ev of events) {
      if (outboxIds.has(ev.id)) {
        trackableIds.add(ev.trackableId);
      }
    }
    return trackableIds;
  }, [events, outbox]);

  const triggerPulse = useCallback((trackableId: string, xpDelta: number, kind: TrackableRow['kind']) => {
    pulseCounterRef.current += 1;
    const nonce = pulseCounterRef.current;
    setPulses((prev) => {
      const next = new Map(prev);
      next.set(trackableId, { nonce, xpDelta, kind });
      return next;
    });
    window.setTimeout(() => {
      setPulses((prev) => {
        if (prev.get(trackableId)?.nonce !== nonce) return prev;
        const next = new Map(prev);
        next.delete(trackableId);
        return next;
      });
    }, 700);
  }, []);

  const handleLog = useCallback(
    async (trackable: TrackableRow, value: number, localDate = todayLocal) => {
      if (!user) return;
      setActionError(null);
      const beforeSummary = computeDaySummary(trackables, events, localDate, timeZone);
      const beforeLevel = xpBoundsForLevel(
        Math.max(0, serverTotalXp + (beforeSummary.cappedXp - serverTodayXp)),
      ).level;

      try {
        const created = await recordEvent({
          userId: user.id,
          trackable,
          value,
          localDate,
          timeZone,
        });
        const afterSummary = computeDaySummary(
          trackables,
          [...events, created],
          localDate,
          timeZone,
        );
        const xpDelta = afterSummary.cappedXp - beforeSummary.cappedXp;

        triggerPulse(trackable.id, xpDelta, trackable.kind);
        triggerHaptic(afterSummary.counted && !beforeSummary.counted ? [18, 40, 24] : 16);
        setToast({
          id: crypto.randomUUID(),
          label: `${trackable.name} logged`,
          xpDelta,
          eventId: created.id,
        });

        if (localDate === todayLocal) {
          const afterLevel = xpBoundsForLevel(
            Math.max(0, serverTotalXp + (afterSummary.cappedXp - serverTodayXp)),
          ).level;

          if (!beforeSummary.counted && afterSummary.counted) {
            setDayClosedInfo({
              coreCount: afterSummary.coreScheduled,
              xpToday: afterSummary.cappedXp,
              streak: currentStreak + (daySummary.counted ? 0 : 1),
              comebackUnlocked: recoveryOpen,
            });
          } else if (afterLevel > beforeLevel) {
            setLevelUpInfo({ from: beforeLevel, to: afterLevel });
          }
        }

        if (events.length === 0 && isIosSafariNotInstalled()) {
          try {
            if (window.localStorage.getItem('gamelife:ios-install-dismissed') !== '1') {
              setShowIosInstall(true);
            }
          } catch {
            // ignore
          }
        }

        void syncNow(false);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Could not log entry.');
      }
    },
    [
      currentStreak,
      daySummary.counted,
      events,
      recoveryOpen,
      serverTodayXp,
      serverTotalXp,
      syncNow,
      timeZone,
      todayLocal,
      trackables,
      triggerPulse,
      user,
    ],
  );

  const handleVoid = useCallback(
    async (target: LogEventRow) => {
      if (!user) return;
      await voidEvent(user.id, target);
      void syncNow(false);
    },
    [syncNow, user],
  );

  const handleUndoToast = useCallback(
    async (item: UndoToastItem) => {
      setToast(null);
      const ev = await db.events.get(item.eventId);
      if (ev && user) {
        await voidEvent(user.id, ev);
        void syncNow(false);
      }
    },
    [syncNow, user],
  );

  const handleMarkAchievementsSeen = useCallback(async () => {
    const keys = unseenAchievements.map((a) => a.key);
    if (keys.length === 0) return;
    await db.transaction('rw', db.achievements, async () => {
      for (const a of unseenAchievements) {
        await db.achievements.put({ ...a, seen: true });
      }
    });
    if (supabase) {
      await supabase.rpc('mark_achievements_seen');
    }
  }, [unseenAchievements]);

  const todayDisplay = new Date().toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  // Show only trackables whose created_at local date is <= today and that are scheduled today
  // (future-dated items stay hidden until their start date and do not affect streaks).
  const activeTodayTrackables = useMemo(
    () =>
      trackables.filter((tk) => {
        const createdLocal = computeLocalDate(new Date(tk.createdAt), timeZone);
        if (createdLocal > todayLocal) return false;
        return isScheduledOnDate(tk.schedule, todayLocal);
      }),
    [timeZone, todayLocal, trackables],
  );

  const visibleTrackables = badDayMode
    ? activeTodayTrackables.filter((tk) => tk.isCore)
    : activeTodayTrackables;

  return (
    <section className="anim-fade-in space-y-4">
      <div className="system-panel space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-start gap-2">
            <div>
              <h1 className="m-0 text-xl font-semibold text-text">{todayDisplay}</h1>
              <p className="numerals m-0 text-xs text-text-muted">
                Rank {xpBounds.rank} · LV {xpBounds.level} · {xpBounds.current} / {xpBounds.needed} XP
              </p>
            </div>
            <HelpButton topic="today" />
          </div>
          <div className="flex flex-col items-end gap-1">
            <span className="numerals rounded-[8px] border border-primary/40 bg-surface-2 px-2.5 py-1 text-xs font-bold text-primary">
              +{daySummary.cappedXp} XP
            </span>
            <span className="numerals text-[11px] text-text-muted">
              🔥 {currentStreak}d{bestStreak > currentStreak ? ` (best ${bestStreak})` : ''}
            </span>
          </div>
        </div>

        <div
          className="h-2 w-full overflow-hidden rounded-full bg-surface-2"
          role="progressbar"
          aria-valuenow={Math.round(xpBounds.progress * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Level XP progress"
        >
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-300"
            style={{ width: `${Math.round(xpBounds.progress * 100)}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
            <span>
              Core floors:{' '}
              <strong className="numerals text-text">
                {daySummary.coreFloorMet} of {daySummary.coreScheduled}
              </strong>
            </span>
            {daySummary.counted ? (
              <span className="anim-pop rounded bg-success/20 px-1.5 py-0.5 text-[11px] font-semibold text-success">
                ✓ Counted
              </span>
            ) : null}
            {graceUsed ? (
              <span className="rounded bg-warning/20 px-1.5 py-0.5 text-[11px] font-semibold text-warning">
                Grace day used
              </span>
            ) : null}
          </div>

          <button
            type="button"
            aria-pressed={badDayMode}
            onClick={() => setBadDayMode((prev) => !prev)}
            className={`min-h-[36px] rounded-[8px] border px-2.5 text-xs font-medium transition-colors ${
              badDayMode
                ? 'border-warning bg-warning/15 text-warning'
                : 'border-border bg-surface-2 text-text-muted'
            }`}
          >
            {badDayMode ? 'Bad-day mode ON' : 'Bad-day mode'}
          </button>
        </div>
      </div>

      {unseenAchievements.length > 0 ? (
        <div
          role="status"
          className="system-panel anim-slide-up flex items-center justify-between gap-3 border-accent/50 p-3.5"
        >
          <div className="min-w-0">
            <p className="m-0 text-sm font-semibold text-accent">
              ★ New achievement{unseenAchievements.length > 1 ? 's' : ''} unlocked
            </p>
            <p className="m-0 truncate text-xs text-text-muted">
              {unseenAchievements
                .map((a) => ACHIEVEMENT_BY_KEY.get(a.key)?.name ?? a.key)
                .join(' · ')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleMarkAchievementsSeen()}
            className="min-h-[40px] shrink-0 rounded-[8px] border border-accent/50 bg-surface-2 px-3 text-xs font-semibold text-accent"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {recoveryOpen ? (
        <div
          role="status"
          className="system-panel anim-slide-up space-y-1 border-warning/50 p-3.5"
        >
          <p className="m-0 text-sm font-semibold text-warning">Recovery quest available</p>
          <p className="m-0 text-xs text-text-muted">
            Hit the floor on every core item today to unlock Comeback.
          </p>
        </div>
      ) : null}

      {actionError ? (
        <p
          role="alert"
          className="m-0 rounded-[8px] border border-danger/40 bg-surface-2 px-3 py-2 text-sm text-danger"
        >
          {actionError}
        </p>
      ) : null}

      {trackables.length === 0 && user ? (
        <div className="space-y-3">
          <StarterPackScreen
            userId={user.id}
            onComplete={() => {
              void syncNow(false);
            }}
          />
          <Link
            to="/goals"
            className="flex min-h-[44px] w-full items-center justify-center rounded-[8px] border border-border bg-surface-2 px-4 text-sm font-medium text-text-muted hover:text-text"
          >
            Or open Goals to add manually
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {categories.map((cat) => {
            const items = visibleTrackables.filter((tk) => tk.categoryId === cat.id);
            if (items.length === 0) return null;
            const catColor = CATEGORY_COLORS[cat.color] ?? CATEGORY_COLORS[0];

            return (
              <div key={cat.id} className="space-y-2">
                <div className="flex items-center gap-2 px-1 text-xs font-semibold tracking-wider text-text-muted uppercase">
                  <span style={{ color: catColor }}>
                    <CategoryIcon name={cat.icon} className="h-3.5 w-3.5" />
                  </span>
                  <span>{cat.name}</span>
                </div>

                {items.map((tk) => {
                  const preview = daySummary.byTrackable.get(tk.id);
                  const tier = preview?.tier ?? 0;
                  const value = preview?.value ?? null;
                  const pending = pendingTrackableIds.has(tk.id);
                  const pulse = pulses.get(tk.id);
                  const borderClass =
                    tier >= 2
                      ? 'border-success/50'
                      : tier === 1
                        ? 'border-warning/50'
                        : 'border-border';

                  return (
                    <div
                      key={tk.id}
                      className={`system-panel relative flex min-h-[60px] items-center justify-between gap-2 px-3 py-2.5 transition-colors duration-200 ${borderClass}`}
                    >
                      {pulse ? (
                        <span
                          key={`ring-${pulse.nonce}`}
                          aria-hidden="true"
                          className={`anim-flash-ring pointer-events-none absolute inset-0 rounded-[12px] border-2 ${
                            tier >= 2 ? 'border-success' : 'border-primary'
                          }`}
                        />
                      ) : null}

                      {pulse && pulse.xpDelta > 0 ? (
                        <span
                          key={`xp-${pulse.nonce}`}
                          aria-hidden="true"
                          className="anim-float-xp numerals pointer-events-none absolute top-0 left-1/2 z-10 rounded bg-surface-2 px-2 py-0.5 text-xs font-bold text-success"
                        >
                          +{pulse.xpDelta} XP
                        </span>
                      ) : null}

                      <button
                        type="button"
                        onClick={() => setDetailTarget(tk)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-medium text-text">{tk.name}</span>
                          {pending ? (
                            <span
                              className="text-xs text-warning"
                              title="Waiting to sync"
                              aria-label="Waiting to sync"
                            >
                              ◔
                            </span>
                          ) : null}
                          {preview && !preview.scheduled ? (
                            <span className="rounded bg-surface-2 px-1.5 py-0.5 text-[10px] text-text-muted">
                              Rest
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-xs text-text-muted">
                          <TierPips tier={tier} />
                          <span
                            key={pulse ? `val-${pulse.nonce}` : `val-static`}
                            className={`numerals inline-block ${pulse ? 'anim-pop' : ''}`}
                          >
                            {tk.kind === 'tick'
                              ? tierLabel(tier)
                              : `${value ?? 0}/${tk.targetValue}${tk.unit ? ` ${tk.unit}` : ''}`}
                          </span>
                          {preview && preview.xp > 0 ? (
                            <span className="numerals text-success">+{preview.xp} XP</span>
                          ) : null}
                        </div>
                      </button>

                      {tk.kind === 'tick' ? (
                        <button
                          type="button"
                          aria-label={tier >= 1 ? `${tk.name} completed` : `Mark ${tk.name} done`}
                          disabled={tier >= 1}
                          onClick={() => void handleLog(tk, 1)}
                          className={`flex min-h-[44px] min-w-[52px] shrink-0 items-center justify-center rounded-[8px] border text-base font-bold transition-transform active:scale-95 ${
                            tier >= 1
                              ? 'border-success bg-success/20 text-success'
                              : 'border-primary/50 bg-surface-2 text-primary'
                          }`}
                        >
                          <span key={pulse ? `chk-${pulse.nonce}` : 'chk'} className={pulse ? 'anim-check' : ''}>
                            ✓
                          </span>
                        </button>
                      ) : tk.kind === 'counter' ? (
                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            aria-label={`Subtract 1 from ${tk.name}`}
                            onClick={() => void handleLog(tk, -1)}
                            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[8px] border border-border bg-surface-2 text-base font-bold text-text transition-transform active:scale-90"
                          >
                            −
                          </button>
                          <button
                            type="button"
                            aria-label={`Add 1 to ${tk.name}`}
                            onClick={() => void handleLog(tk, 1)}
                            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[8px] border border-primary/50 bg-surface-2 text-base font-bold text-primary transition-transform active:scale-90"
                          >
                            +
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setNumberTarget(tk)}
                          className="numerals min-h-[44px] min-w-[64px] shrink-0 rounded-[8px] border border-primary/50 bg-surface-2 px-3 text-sm font-semibold text-primary transition-transform active:scale-95"
                        >
                          <span key={pulse ? `num-${pulse.nonce}` : 'num'} className={pulse ? 'anim-pop inline-block' : ''}>
                            {value == null ? 'Log' : value}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}

      {numberTarget ? (
        <NumberEntrySheet
          trackable={numberTarget}
          timeZone={timeZone}
          lastValue={daySummary.byTrackable.get(numberTarget.id)?.value ?? null}
          onSave={(val, date) => handleLog(numberTarget, val, date)}
          onClose={() => setNumberTarget(null)}
        />
      ) : null}

      {detailTarget ? (
        <TrackableDetailSheet
          trackable={detailTarget}
          events={events}
          timeZone={timeZone}
          onLogForDate={(val, date) => handleLog(detailTarget, val, date)}
          onVoidEvent={handleVoid}
          onClose={() => setDetailTarget(null)}
        />
      ) : null}

      {dayClosedInfo ? (
        <DayClosedOverlay
          coreCount={dayClosedInfo.coreCount}
          xpToday={dayClosedInfo.xpToday}
          streak={dayClosedInfo.streak}
          comebackUnlocked={dayClosedInfo.comebackUnlocked}
          onDone={() => setDayClosedInfo(null)}
        />
      ) : null}

      {levelUpInfo && !dayClosedInfo ? (
        <LevelUpOverlay
          fromLevel={levelUpInfo.from}
          toLevel={levelUpInfo.to}
          onDismiss={() => setLevelUpInfo(null)}
        />
      ) : null}

      <UndoToast
        item={toast}
        onUndo={(item) => void handleUndoToast(item)}
        onDismiss={() => setToast(null)}
      />

      {showTour && trackables.length > 0 ? (
        <TourOverlay
          onDone={() => {
            setShowTour(false);
            try {
              window.localStorage.setItem('gamelife:tour-done', '1');
            } catch {
              // ignore
            }
          }}
        />
      ) : null}

      {showIosInstall ? (
        <IosInstallModal
          onClose={() => {
            setShowIosInstall(false);
            try {
              window.localStorage.setItem('gamelife:ios-install-dismissed', '1');
            } catch {
              // ignore
            }
          }}
        />
      ) : null}
    </section>
  );
}
