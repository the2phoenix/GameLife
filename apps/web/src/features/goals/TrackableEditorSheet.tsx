import { useState, type FormEvent } from 'react';
import { computeLocalDate, localDateToStartIso } from '../../core/engine';
import { archiveTrackable, saveTrackable } from '../../data/repository';
import type { CategoryRow, GoalRow, TrackableKind, TrackableMode, TrackableRow } from '../../data/types';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

interface TrackableEditorSheetProps {
  userId: string;
  categories: CategoryRow[];
  goals?: GoalRow[];
  initial: TrackableRow | null;
  defaultCategoryId?: string;
  timeZone?: string;
  onClose: () => void;
  onSaved: () => void;
}

export function TrackableEditorSheet({
  userId,
  categories,
  goals = [],
  initial,
  defaultCategoryId,
  timeZone = 'UTC',
  onClose,
  onSaved,
}: TrackableEditorSheetProps) {
  const todayLocal = computeLocalDate(new Date(), timeZone);
  const initialStartDate = initial
    ? computeLocalDate(new Date(initial.createdAt), timeZone)
    : todayLocal;

  const [name, setName] = useState(initial?.name ?? '');
  const [categoryId, setCategoryId] = useState(
    initial?.categoryId ?? defaultCategoryId ?? categories[0]?.id ?? '',
  );
  const [goalId, setGoalId] = useState<string>(initial?.goalId ?? '');
  const [kind, setKind] = useState<TrackableKind>(initial?.kind ?? 'tick');
  const [mode, setMode] = useState<TrackableMode>(initial?.mode ?? 'threshold');
  const [unit, setUnit] = useState(initial?.unit ?? '');
  const [floorValue, setFloorValue] = useState(String(initial?.floorValue ?? 1));
  const [targetValue, setTargetValue] = useState(String(initial?.targetValue ?? 1));
  const [stretchValue, setStretchValue] = useState(
    initial?.stretchValue == null ? '' : String(initial.stretchValue),
  );
  const [effortWeight, setEffortWeight] = useState<1 | 2 | 3>(initial?.effortWeight ?? 1);
  const [isCore, setIsCore] = useState(initial?.isCore ?? true);
  const [schedule, setSchedule] = useState(initial?.schedule ?? 127);
  const [startDate, setStartDate] = useState(initialStartDate);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function toggleDay(bitIndex: number) {
    setSchedule((prev) => prev ^ (1 << bitIndex));
  }

  function handleKindChange(nextKind: TrackableKind) {
    setKind(nextKind);
    if (nextKind === 'tick') {
      setFloorValue('1');
      setTargetValue('1');
      setStretchValue('');
      setUnit('');
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (trimmedName.length < 1 || trimmedName.length > 40) {
      setError('Trackable name must be 1 to 40 characters.');
      return;
    }
    if (!categoryId) {
      setError('Create a category first.');
      return;
    }

    const floor = kind === 'tick' ? 1 : Number(floorValue);
    const target = kind === 'tick' ? 1 : Number(targetValue);
    const stretch =
      kind === 'tick' || stretchValue.trim() === '' ? null : Number(stretchValue);

    if (!Number.isFinite(floor) || floor < 0 || !Number.isFinite(target)) {
      setError('Enter valid numbers for floor and target.');
      return;
    }
    if (floor > target) {
      setError('Floor must be less than or equal to target.');
      return;
    }
    if (stretch !== null && (!Number.isFinite(stretch) || stretch < target)) {
      setError('Stretch must be greater than or equal to target.');
      return;
    }
    if (schedule === 0) {
      setError('Pick at least one day of the week.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
      setError('Pick a valid start date.');
      return;
    }

    const createdAt =
      initial && startDate === initialStartDate
        ? initial.createdAt
        : !initial && startDate === todayLocal
          ? undefined
          : localDateToStartIso(startDate, timeZone);

    setBusy(true);
    setError(null);
    await saveTrackable({
      id: initial?.id,
      userId,
      categoryId,
      goalId: goalId || null,
      name: trimmedName,
      kind,
      mode: kind === 'number' ? mode : 'threshold',
      unit: kind === 'tick' ? null : unit,
      floorValue: floor,
      targetValue: target,
      stretchValue: stretch,
      minValue: initial?.minValue ?? 0,
      maxValue: initial?.maxValue ?? Math.max(100000, stretch ?? target, target * 10),
      effortWeight,
      isCore,
      schedule,
      createdAt,
    });
    setBusy(false);
    onSaved();
    onClose();
  }

  async function handleArchive() {
    if (!initial) return;
    setBusy(true);
    await archiveTrackable(initial.id);
    setBusy(false);
    onSaved();
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="trackable-sheet-title"
      className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-bg/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        onClick={(e) => e.stopPropagation()}
        className="system-panel max-h-[90dvh] w-full max-w-[480px] space-y-4 overflow-y-auto rounded-b-none border-b-0 p-5"
        style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
        noValidate
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="trackable-sheet-title" className="m-0 text-lg font-semibold text-text">
            {initial ? 'Edit trackable' : 'New trackable'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close trackable editor"
            className="min-h-[44px] min-w-[44px] rounded-[8px] border border-border bg-surface-2 text-sm text-text-muted"
          >
            ✕
          </button>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="tk-name" className="block text-sm font-medium text-text">
            Name
          </label>
          <input
            id="tk-name"
            type="text"
            maxLength={40}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            placeholder="Workout, Steps, Outreach sends…"
            className="min-h-[48px] w-full rounded-[8px] border border-border bg-surface-2 px-3 text-text"
            required
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="tk-cat" className="block text-sm font-medium text-text">
            Category
          </label>
          <select
            id="tk-cat"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="min-h-[48px] w-full rounded-[8px] border border-border bg-surface-2 px-3 text-text"
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        {goals.length > 0 ? (
          <div className="space-y-1.5">
            <label htmlFor="tk-goal" className="block text-sm font-medium text-text">
              Linked goal (optional)
            </label>
            <select
              id="tk-goal"
              value={goalId}
              onChange={(e) => setGoalId(e.target.value)}
              className="min-h-[44px] w-full rounded-[8px] border border-border bg-surface-2 px-3 text-text"
            >
              <option value="">None</option>
              {goals
                .filter((g) => g.status === 'active')
                .map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
            </select>
          </div>
        ) : null}

        <div className="space-y-1.5">
          <span className="block text-sm font-medium text-text">Kind</span>
          <div className="grid grid-cols-3 gap-2">
            {(['tick', 'counter', 'number'] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={kind === option}
                onClick={() => handleKindChange(option)}
                className={`min-h-[44px] rounded-[8px] border text-sm font-medium capitalize ${
                  kind === option
                    ? 'border-primary bg-surface-2 text-primary'
                    : 'border-border bg-surface-2 text-text-muted'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        {kind === 'number' ? (
          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-text">Mode</span>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'threshold', label: 'Threshold' },
                  { id: 'log_only', label: 'Log only' },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={mode === option.id}
                  onClick={() => setMode(option.id)}
                  className={`min-h-[44px] rounded-[8px] border text-sm font-medium ${
                    mode === option.id
                      ? 'border-primary bg-surface-2 text-primary'
                      : 'border-border bg-surface-2 text-text-muted'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {kind !== 'tick' ? (
          <>
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <label htmlFor="tk-floor" className="block text-xs font-medium text-text-muted">
                  Floor
                </label>
                <input
                  id="tk-floor"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  value={floorValue}
                  onChange={(e) => setFloorValue(e.target.value)}
                  className="numerals min-h-[44px] w-full rounded-[8px] border border-border bg-surface-2 px-2.5 text-text"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="tk-target" className="block text-xs font-medium text-text-muted">
                  Target
                </label>
                <input
                  id="tk-target"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                  className="numerals min-h-[44px] w-full rounded-[8px] border border-border bg-surface-2 px-2.5 text-text"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="tk-stretch" className="block text-xs font-medium text-text-muted">
                  Stretch
                </label>
                <input
                  id="tk-stretch"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  value={stretchValue}
                  placeholder="Optional"
                  onChange={(e) => setStretchValue(e.target.value)}
                  className="numerals min-h-[44px] w-full rounded-[8px] border border-border bg-surface-2 px-2.5 text-text"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="tk-unit" className="block text-sm font-medium text-text">
                Unit (optional)
              </label>
              <input
                id="tk-unit"
                type="text"
                maxLength={16}
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="steps, min, kg, sends…"
                className="min-h-[44px] w-full rounded-[8px] border border-border bg-surface-2 px-3 text-text"
              />
            </div>
          </>
        ) : null}

        <div className="space-y-1.5">
          <span className="block text-sm font-medium text-text">Scheduled days</span>
          <div className="grid grid-cols-7 gap-1.5">
            {WEEKDAYS.map((dayLabel, bit) => {
              const active = (schedule & (1 << bit)) !== 0;
              return (
                <button
                  key={bit}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleDay(bit)}
                  className={`min-h-[44px] rounded-[8px] border text-sm font-semibold ${
                    active
                      ? 'border-primary bg-primary/20 text-primary'
                      : 'border-border bg-surface-2 text-text-muted'
                  }`}
                >
                  {dayLabel}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="tk-start" className="block text-sm font-medium text-text">
            Start date
          </label>
          <input
            id="tk-start"
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setError(null);
            }}
            className="numerals min-h-[44px] w-full rounded-[8px] border border-border bg-surface-2 px-3 text-text"
          />
          <p className="m-0 text-xs text-text-muted">
            {startDate > todayLocal
              ? 'Hidden from Today and streaks until this date.'
              : "Won't affect days before this date."}
          </p>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="block text-sm font-medium text-text">Effort weight</span>
            <div className="flex gap-2">
              {([1, 2, 3] as const).map((weight) => (
                <button
                  key={weight}
                  type="button"
                  aria-pressed={effortWeight === weight}
                  onClick={() => setEffortWeight(weight)}
                  className={`numerals min-h-[44px] min-w-[44px] rounded-[8px] border text-sm font-bold ${
                    effortWeight === weight
                      ? 'border-primary bg-surface-2 text-primary'
                      : 'border-border bg-surface-2 text-text-muted'
                  }`}
                >
                  {weight}
                </button>
              ))}
            </div>
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm text-text">
            <input
              type="checkbox"
              checked={isCore}
              onChange={(e) => setIsCore(e.target.checked)}
              className="h-5 w-5 accent-primary"
            />
            <span>Core (streak)</span>
          </label>
        </div>

        {error ? (
          <p
            role="alert"
            className="m-0 rounded-[8px] border border-danger/40 bg-surface-2 px-3 py-2 text-sm text-danger"
          >
            {error}
          </p>
        ) : null}

        <div className="flex gap-2 pt-1">
          {initial ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleArchive()}
              className="min-h-[44px] rounded-[8px] border border-danger/40 bg-surface-2 px-4 text-sm font-medium text-danger disabled:opacity-60"
            >
              Archive
            </button>
          ) : null}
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
