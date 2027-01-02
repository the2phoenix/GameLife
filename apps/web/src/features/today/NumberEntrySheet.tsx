import { useState, type FormEvent } from 'react';
import {
  backfillMultForDates,
  computeLocalDate,
  shiftLocalDate,
  validateEventValue,
} from '../../core/engine';
import { buildOccurredAtForLocalDate } from '../../data/eventLog';
import type { TrackableRow } from '../../data/types';

interface NumberEntrySheetProps {
  trackable: TrackableRow;
  timeZone: string;
  lastValue: number | null;
  onSave: (value: number, localDate: string) => Promise<void>;
  onClose: () => void;
}

export function NumberEntrySheet({
  trackable,
  timeZone,
  lastValue,
  onSave,
  onClose,
}: NumberEntrySheetProps) {
  const todayLocal = computeLocalDate(new Date(), timeZone);
  const yesterdayLocal = shiftLocalDate(todayLocal, -1);
  const earliestLocal = shiftLocalDate(todayLocal, -7);

  const [rawValue, setRawValue] = useState('');
  const [selectedDate, setSelectedDate] = useState(todayLocal);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const now = new Date();
  const mult = backfillMultForDates(
    buildOccurredAtForLocalDate(selectedDate, timeZone, now),
    now,
  );

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = rawValue.trim();
    if (!trimmed) {
      setError('Enter a number first.');
      return;
    }
    const numeric = Number(trimmed);
    const rangeError = validateEventValue(trackable, numeric);
    if (rangeError) {
      setError(rangeError);
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await onSave(numeric, selectedDate);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save value.');
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="number-sheet-title"
      className="anim-fade-in fixed inset-0 z-50 flex items-end justify-center bg-bg/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        onClick={(e) => e.stopPropagation()}
        className="system-panel anim-slide-up w-full max-w-[480px] space-y-4 rounded-b-none border-b-0 p-5"
        style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
        noValidate
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 id="number-sheet-title" className="m-0 text-lg font-semibold text-text">
              {trackable.name}
            </h2>
            <p className="numerals m-0 text-xs text-text-muted">
              Last: {lastValue ?? '—'} · Target: {trackable.targetValue}
              {trackable.unit ? ` ${trackable.unit}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close number entry"
            className="min-h-[44px] min-w-[44px] rounded-[8px] border border-border bg-surface-2 text-sm text-text-muted"
          >
            ✕
          </button>
        </div>

        <div className="flex items-center gap-2">
          <input
            aria-label={`${trackable.name} value`}
            type="number"
            inputMode="decimal"
            step="any"
            autoFocus
            value={rawValue}
            onChange={(e) => {
              setRawValue(e.target.value);
              setError(null);
            }}
            placeholder={lastValue == null ? String(trackable.targetValue) : String(lastValue)}
            className="numerals min-h-[56px] w-full rounded-[8px] border border-border bg-surface-2 px-4 text-center text-2xl font-bold text-text"
          />
          {trackable.unit ? (
            <span className="numerals shrink-0 text-sm text-text-muted">{trackable.unit}</span>
          ) : null}
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-medium text-text-muted">Day</span>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              aria-pressed={selectedDate === todayLocal}
              onClick={() => setSelectedDate(todayLocal)}
              className={`min-h-[44px] rounded-[8px] border text-xs font-medium ${
                selectedDate === todayLocal
                  ? 'border-primary bg-surface-2 text-primary'
                  : 'border-border bg-surface-2 text-text-muted'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              aria-pressed={selectedDate === yesterdayLocal}
              onClick={() => setSelectedDate(yesterdayLocal)}
              className={`min-h-[44px] rounded-[8px] border text-xs font-medium ${
                selectedDate === yesterdayLocal
                  ? 'border-primary bg-surface-2 text-primary'
                  : 'border-border bg-surface-2 text-text-muted'
              }`}
            >
              Yesterday
            </button>
            <input
              aria-label="Pick date"
              type="date"
              min={earliestLocal}
              max={todayLocal}
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(e.target.value);
              }}
              className="numerals min-h-[44px] rounded-[8px] border border-border bg-surface-2 px-2 text-xs text-text"
            />
          </div>
          <p className="numerals m-0 text-xs text-text-muted">
            XP multiplier:{' '}
            <span
              className={
                mult === 1 ? 'text-success' : mult === 0.5 ? 'text-warning' : 'text-danger'
              }
            >
              x{mult.toFixed(1)}
            </span>
          </p>
        </div>

        {error ? (
          <p
            role="alert"
            className="m-0 rounded-[8px] border border-danger/40 bg-surface-2 px-3 py-2 text-sm text-danger"
          >
            {error}
          </p>
        ) : null}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] flex-1 rounded-[8px] border border-border bg-surface-2 px-4 text-sm font-medium text-text-muted"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="min-h-[44px] flex-1 rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg disabled:opacity-60"
          >
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
}
