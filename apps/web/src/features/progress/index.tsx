import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { computeLocalDate } from '../../core/engine';
import { computeCategoryScores, type CategoryScore } from '../../core/progress';
import { db } from '../../data/db';
import { useSync } from '../../data/useSync';
import type { CategoryRow, LogEventRow, ReviewRow, TrackableRow } from '../../data/types';
import { useAuth } from '../auth';
import { HelpButton } from '../onboarding';
import { AxisDetailSheet } from './AxisDetailSheet';
import { HexagonChart } from './HexagonChart';
import { LineGraphView } from './LineGraphView';
import { computeWeeklyReviewFacts } from './reviewStats';
import { WeeklyReviewSheet } from './WeeklyReviewSheet';

export function ProgressPage() {
  const { user, profile } = useAuth();
  const { syncNow } = useSync();
  const timeZone = profile?.timezone ?? 'UTC';
  const weekStart = profile?.week_start ?? 1;
  const reviewWeekday = profile?.review_weekday ?? 0;
  const todayLocal = computeLocalDate(new Date(), timeZone);

  const [tab, setTab] = useState<'hexagon' | 'lines'>('hexagon');
  const [selectedAxis, setSelectedAxis] = useState<CategoryScore | null>(null);
  const [showReview, setShowReview] = useState(false);

  const categories = useLiveQuery(() => db.categories.toArray(), [], [] as CategoryRow[]);
  const trackables = useLiveQuery(() => db.trackables.toArray(), [], [] as TrackableRow[]);
  const events = useLiveQuery(() => db.events.toArray(), [], [] as LogEventRow[]);
  const reviews = useLiveQuery(() => db.reviews.toArray(), [], [] as ReviewRow[]);

  const { axes, calibrating } = useMemo(
    () => computeCategoryScores(categories, trackables, events, todayLocal, timeZone, 30),
    [categories, events, timeZone, todayLocal, trackables],
  );

  const reviewFacts = useMemo(
    () => computeWeeklyReviewFacts(categories, trackables, events, todayLocal, timeZone, weekStart),
    [categories, events, timeZone, todayLocal, trackables, weekStart],
  );

  const todayWeekday = useMemo(() => {
    const [y, m, d] = todayLocal.split('-').map(Number);
    return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1)).getUTCDay();
  }, [todayLocal]);

  const isReviewDay = todayWeekday === reviewWeekday;
  const alreadyReviewed = reviews.some((r) => r.periodStart === reviewFacts.periodStart);

  return (
    <section className="anim-fade-in space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="m-0 text-xl font-semibold text-text">Progress</h1>
        <HelpButton topic="progress" />
      </div>

      <div
        className={`system-panel flex items-center justify-between gap-3 p-3.5 ${
          isReviewDay && !alreadyReviewed ? 'border-primary/60' : ''
        }`}
      >
        <div className="min-w-0">
          <div className="text-sm font-semibold text-text">
            {isReviewDay && !alreadyReviewed ? 'Weekly review ready' : 'Weekly review'}
          </div>
          <p className="numerals m-0 text-xs text-text-muted">
            {reviewFacts.logsCount} logs · {reviewFacts.xpEarned} XP this week
            {alreadyReviewed ? ' · ✓ saved' : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowReview(true)}
          className={`min-h-[40px] shrink-0 rounded-[8px] px-3 text-xs font-semibold ${
            isReviewDay && !alreadyReviewed
              ? 'bg-primary text-bg'
              : 'border border-border bg-surface-2 text-text'
          }`}
        >
          {alreadyReviewed ? 'View' : 'Start'}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-[10px] border border-border bg-surface p-1">
        <button
          type="button"
          aria-pressed={tab === 'hexagon'}
          onClick={() => setTab('hexagon')}
          className={`min-h-[44px] rounded-[8px] text-sm font-semibold transition-colors ${
            tab === 'hexagon' ? 'bg-surface-2 text-primary' : 'text-text-muted'
          }`}
        >
          Hexagon
        </button>
        <button
          type="button"
          aria-pressed={tab === 'lines'}
          onClick={() => setTab('lines')}
          className={`min-h-[44px] rounded-[8px] text-sm font-semibold transition-colors ${
            tab === 'lines' ? 'bg-surface-2 text-primary' : 'text-text-muted'
          }`}
        >
          Lines
        </button>
      </div>

      {tab === 'hexagon' ? (
        <HexagonChart axes={axes} calibrating={calibrating} onSelectAxis={setSelectedAxis} />
      ) : (
        <LineGraphView
          trackables={trackables}
          events={events}
          todayLocal={todayLocal}
          timeZone={timeZone}
        />
      )}

      {selectedAxis ? (
        <AxisDetailSheet axis={selectedAxis} onClose={() => setSelectedAxis(null)} />
      ) : null}

      {showReview && user ? (
        <WeeklyReviewSheet
          userId={user.id}
          facts={reviewFacts}
          history={reviews}
          onSaved={() => void syncNow(false)}
          onClose={() => setShowReview(false)}
        />
      ) : null}
    </section>
  );
}
