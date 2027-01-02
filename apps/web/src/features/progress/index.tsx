import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { computeLocalDate } from '../../core/engine';
import { computeCategoryScores, type CategoryScore } from '../../core/progress';
import { db } from '../../data/db';
import type { CategoryRow, LogEventRow, TrackableRow } from '../../data/types';
import { useAuth } from '../auth';
import { HelpButton } from '../onboarding';
import { AxisDetailSheet } from './AxisDetailSheet';
import { HexagonChart } from './HexagonChart';
import { LineGraphView } from './LineGraphView';

export function ProgressPage() {
  const { profile } = useAuth();
  const timeZone = profile?.timezone ?? 'UTC';
  const todayLocal = computeLocalDate(new Date(), timeZone);

  const [tab, setTab] = useState<'hexagon' | 'lines'>('hexagon');
  const [selectedAxis, setSelectedAxis] = useState<CategoryScore | null>(null);

  const categories = useLiveQuery(() => db.categories.toArray(), [], [] as CategoryRow[]);
  const trackables = useLiveQuery(() => db.trackables.toArray(), [], [] as TrackableRow[]);
  const events = useLiveQuery(() => db.events.toArray(), [], [] as LogEventRow[]);

  const { axes, calibrating } = useMemo(
    () => computeCategoryScores(categories, trackables, events, todayLocal, timeZone, 30),
    [categories, events, timeZone, todayLocal, trackables],
  );

  return (
    <section className="anim-fade-in space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="m-0 text-xl font-semibold text-text">Progress</h1>
        <HelpButton topic="progress" />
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
        <HexagonChart
          axes={axes}
          calibrating={calibrating}
          onSelectAxis={setSelectedAxis}
        />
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
    </section>
  );
}
