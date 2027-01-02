import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { CATEGORY_COLORS } from '../../core/constants';
import {
  computeDaySummary,
  computeLocalDate,
  tierLabel,
  xpBoundsForLevel,
} from '../../core/engine';
import { db } from '../../data/db';
import { recordEvent, voidEvent } from '../../data/eventLog';
import { useSync } from '../../data/useSync';
import type {
  CategoryRow,
  LogEventRow,
  OutboxRow,
  TrackableRow,
  UserStatsRow,
} from '../../data/types';
import { CategoryIcon } from '../../ui/components/CategoryIcons';
import { useAuth } from '../auth';
import { NumberEntrySheet } from './NumberEntrySheet';
import { TrackableDetailSheet } from './TrackableDetailSheet';
import { UndoToast, type UndoToastItem } from './UndoToast';

function TierPips({ tier }: { tier: 0 | 1 | 2 | 3 }) {
  return (
    <span className="inline-flex items-center gap-1" aria-label={tierLabel(tier)}>
      {[1, 2, 3].map((pip) => {
        const filled = tier >= pip;
        const fillClass =
          !filled
            ? 'bg-border'
            : tier >= 2
              ? 'bg-success'
              : 'bg-warning';
        return (
          <span
            key={pip}
            className={`inline-block h-2 w-2 rounded-full ${fillClass}`}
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
  const serverToday = useLiveQuery(() => db.dayResults.get(todayLocal), [todayLocal], undefined);

  const daySummary = useMemo(
    () => computeDaySummary(trackables, events, todayLocal, timeZone),
    [events, timeZone, todayLocal, trackables],
  );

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

  const handleLog = useCallback(
    async (trackable: TrackableRow, value: number, localDate = todayLocal) => {
      if (!user) return;
      setActionError(null);
      const beforeSummary = computeDaySummary(trackables, events, localDate, timeZone);

      try {
        const created = await recordEvent({
          userId: user.id,
          trackable,
          value,
          localDate,
          timeZone,
        });
        const afterSummary = computeDaySummary(trackables, [...events, created], localDate, timeZone);
        const xpDelta = afterSummary.cappedXp - beforeSummary.cappedXp;

        setToast({
          id: crypto.randomUUID(),
          label: `${trackable.name} logged`,
          xpDelta,
          eventId: created.id,
        });
        void syncNow(false);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Could not log entry.');
      }
    },
    [events, syncNow, timeZone, todayLocal, trackables, user],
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

  const todayDisplay = new Date().toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  const visibleTrackables = badDayMode
    ? trackables.filter((tk) => tk.isCore)
    : trackables;

  return (
    <section className="space-y-4">
      <div className="system-panel space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="m-0 text-xl font-semibold text-text">{todayDisplay}</h1>
            <p className="numerals m-0 text-xs text-text-muted">
              Rank {xpBounds.rank} · LV {xpBounds.level} · {xpBounds.current} / {xpBounds.needed} XP
            </p>
          </div>
          <span className="numerals rounded-[8px] border border-primary/40 bg-surface-2 px-2.5 py-1 text-xs font-bold text-primary">
            +{daySummary.cappedXp} XP
          </span>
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
          <div className="flex items-center gap-2 text-xs text-text-muted">
            <span>
              Core floors:{' '}
              <strong className="numerals text-text">
                {daySummary.coreFloorMet} of {daySummary.coreScheduled}
              </strong>
            </span>
            {daySummary.counted ? (
              <span className="rounded bg-success/20 px-1.5 py-0.5 text-[11px] font-semibold text-success">
                ✓ Counted
              </span>
            ) : null}
          </div>

          <button
            type="button"
            aria-pressed={badDayMode}
            onClick={() => setBadDayMode((prev) => !prev)}
            className={`min-h-[36px] rounded-[8px] border px-2.5 text-xs font-medium ${
              badDayMode
                ? 'border-warning bg-warning/15 text-warning'
                : 'border-border bg-surface-2 text-text-muted'
            }`}
          >
            {badDayMode ? 'Bad-day mode ON' : 'Bad-day mode'}
          </button>
        </div>
      </div>

      {actionError ? (
        <p
          role="alert"
          className="m-0 rounded-[8px] border border-danger/40 bg-surface-2 px-3 py-2 text-sm text-danger"
        >
          {actionError}
        </p>
      ) : null}

      {trackables.length === 0 ? (
        <div className="system-panel space-y-3 p-5 text-center">
          <p className="m-0 text-sm text-text-muted">
            Add your first category and trackable in Goals to start logging.
          </p>
          <Link
            to="/goals"
            className="inline-flex min-h-[44px] items-center justify-center rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg"
          >
            Open Goals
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
                  const borderClass =
                    tier >= 2
                      ? 'border-success/50'
                      : tier === 1
                        ? 'border-warning/50'
                        : 'border-border';

                  return (
                    <div
                      key={tk.id}
                      className={`system-panel flex min-h-[60px] items-center justify-between gap-2 px-3 py-2.5 transition-colors ${borderClass}`}
                    >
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
                          <span className="numerals">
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
                          ✓
                        </button>
                      ) : tk.kind === 'counter' ? (
                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            aria-label={`Subtract 1 from ${tk.name}`}
                            onClick={() => void handleLog(tk, -1)}
                            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[8px] border border-border bg-surface-2 text-base font-bold text-text active:scale-95"
                          >
                            −
                          </button>
                          <button
                            type="button"
                            aria-label={`Add 1 to ${tk.name}`}
                            onClick={() => void handleLog(tk, 1)}
                            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[8px] border border-primary/50 bg-surface-2 text-base font-bold text-primary active:scale-95"
                          >
                            +
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setNumberTarget(tk)}
                          className="numerals min-h-[44px] min-w-[64px] shrink-0 rounded-[8px] border border-primary/50 bg-surface-2 px-3 text-sm font-semibold text-primary active:scale-95"
                        >
                          {value == null ? 'Log' : value}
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

      <UndoToast
        item={toast}
        onUndo={(item) => void handleUndoToast(item)}
        onDismiss={() => setToast(null)}
      />
    </section>
  );
}
