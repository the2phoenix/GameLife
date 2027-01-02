import { useState } from 'react';
import {
  backfillMultForDates,
  computeLocalDate,
  liveEventsFor,
  shiftLocalDate,
} from '../../core/engine';
import { buildOccurredAtForLocalDate } from '../../data/eventLog';
import type { LogEventRow, TrackableRow } from '../../data/types';

interface TrackableDetailSheetProps {
  trackable: TrackableRow;
  events: LogEventRow[];
  timeZone: string;
  onLogForDate: (value: number, localDate: string) => Promise<void>;
  onVoidEvent: (event: LogEventRow) => Promise<void>;
  onClose: () => void;
}

export function TrackableDetailSheet({
  trackable,
  events,
  timeZone,
  onLogForDate,
  onVoidEvent,
  onClose,
}: TrackableDetailSheetProps) {
  const todayLocal = computeLocalDate(new Date(), timeZone);
  const yesterdayLocal = shiftLocalDate(todayLocal, -1);
  const earliestLocal = shiftLocalDate(todayLocal, -7);

  const [selectedDate, setSelectedDate] = useState(todayLocal);
  const [backdateVal, setBackdateVal] = useState(trackable.kind === 'tick' ? '1' : '');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const now = new Date();
  const mult = backfillMultForDates(
    buildOccurredAtForLocalDate(selectedDate, timeZone, now),
    now,
  );

  const history = liveEventsFor(events)
    .filter((ev) => ev.trackableId === trackable.id)
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
    .slice(0, 30);

  async function handleQuickBackdate() {
    const numeric = trackable.kind === 'tick' ? 1 : Number(backdateVal);
    if (trackable.kind !== 'tick' && (!backdateVal.trim() || !Number.isFinite(numeric))) {
      setError('Enter a value first.');
      return;
    }
    setBusyId('backdate');
    setError(null);
    try {
      await onLogForDate(numeric, selectedDate);
      if (trackable.kind !== 'tick') setBackdateVal('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not log entry.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemove(ev: LogEventRow) {
    setBusyId(ev.id);
    setError(null);
    try {
      await onVoidEvent(ev);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-sheet-title"
      className="anim-fade-in fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-bg/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="system-panel anim-slide-up max-h-[88dvh] w-full max-w-[480px] space-y-4 overflow-y-auto rounded-b-none border-b-0 p-5"
        style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 id="detail-sheet-title" className="m-0 text-lg font-semibold text-text">
              {trackable.name}
            </h2>
            <p className="numerals m-0 text-xs text-text-muted">
              {trackable.kind}
              {trackable.kind !== 'tick'
                ? ` · floor ${trackable.floorValue} · target ${trackable.targetValue}${
                    trackable.stretchValue != null ? ` · stretch ${trackable.stretchValue}` : ''
                  }${trackable.unit ? ` ${trackable.unit}` : ''}`
                : ''}{' '}
              · w{trackable.effortWeight}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close detail sheet"
            className="min-h-[44px] min-w-[44px] rounded-[8px] border border-border bg-surface-2 text-sm text-text-muted"
          >
            ✕
          </button>
        </div>

        <div className="space-y-2 rounded-[8px] border border-border bg-surface-2 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-text">Backdate log (up to 7 days)</span>
            <span
              className={`numerals text-xs font-bold ${
                mult === 1 ? 'text-success' : mult === 0.5 ? 'text-warning' : 'text-danger'
              }`}
            >
              XP x{mult.toFixed(1)}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              aria-pressed={selectedDate === todayLocal}
              onClick={() => setSelectedDate(todayLocal)}
              className={`min-h-[40px] rounded-[8px] border text-xs font-medium ${
                selectedDate === todayLocal
                  ? 'border-primary bg-surface text-primary'
                  : 'border-border bg-surface text-text-muted'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              aria-pressed={selectedDate === yesterdayLocal}
              onClick={() => setSelectedDate(yesterdayLocal)}
              className={`min-h-[40px] rounded-[8px] border text-xs font-medium ${
                selectedDate === yesterdayLocal
                  ? 'border-primary bg-surface text-primary'
                  : 'border-border bg-surface text-text-muted'
              }`}
            >
              Yesterday
            </button>
            <input
              aria-label="Backdate calendar"
              type="date"
              min={earliestLocal}
              max={todayLocal}
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(e.target.value);
              }}
              className="numerals min-h-[40px] rounded-[8px] border border-border bg-surface px-2 text-xs text-text"
            />
          </div>

          <div className="flex gap-2">
            {trackable.kind !== 'tick' ? (
              <input
                type="number"
                inputMode="decimal"
                step="any"
                value={backdateVal}
                onChange={(e) => {
                  setBackdateVal(e.target.value);
                  setError(null);
                }}
                placeholder={trackable.unit ? `Value (${trackable.unit})` : 'Value'}
                className="numerals min-h-[44px] flex-1 rounded-[8px] border border-border bg-surface px-3 text-sm text-text"
              />
            ) : null}
            <button
              type="button"
              disabled={busyId === 'backdate'}
              onClick={() => void handleQuickBackdate()}
              className="min-h-[44px] flex-1 rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg disabled:opacity-60"
            >
              {busyId === 'backdate' ? 'Saving…' : 'Log entry'}
            </button>
          </div>
        </div>

        {error ? (
          <p
            role="alert"
            className="m-0 rounded-[8px] border border-danger/40 bg-surface-2 px-3 py-2 text-sm text-danger"
          >
            {error}
          </p>
        ) : null}

        <div className="space-y-2">
          <h3 className="m-0 text-sm font-semibold text-text">History (last 30 entries)</h3>
          {history.length === 0 ? (
            <p className="m-0 text-xs text-text-muted">No entries logged yet.</p>
          ) : (
            <ul className="m-0 list-none space-y-2 p-0">
              {history.map((ev) => (
                <li
                  key={ev.id}
                  className="flex items-center justify-between gap-2 rounded-[8px] border border-border bg-surface-2 px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="numerals text-sm font-medium text-text">
                      {trackable.kind === 'tick'
                        ? '✓ Done'
                        : `${ev.value}${trackable.unit ? ` ${trackable.unit}` : ''}`}
                    </div>
                    <div className="numerals text-xs text-text-muted">
                      {ev.localDate} · x{ev.scoreMult.toFixed(1)}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === ev.id}
                    onClick={() => void handleRemove(ev)}
                    className="min-h-[40px] shrink-0 rounded-[8px] border border-danger/40 bg-surface px-3 text-xs font-medium text-danger disabled:opacity-60"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
