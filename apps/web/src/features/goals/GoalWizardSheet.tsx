import { useState } from 'react';
import { saveGoal, saveTrackable } from '../../data/repository';
import type { CategoryRow, GoalRow, GoalType, TrackableRow } from '../../data/types';

const GOAL_TYPES: ReadonlyArray<{ type: GoalType; label: string; example: string }> = [
  { type: 'numeric', label: 'Numeric', example: 'Reach 72 kg from 76 kg' },
  { type: 'milestone', label: 'Milestone', example: 'Ship portfolio site' },
  { type: 'weekly_count', label: 'Weekly count', example: 'Work out 4 times a week' },
  { type: 'daily_threshold', label: 'Daily threshold', example: 'Stay 80%+ consistent on Deep Work' },
];

interface GoalWizardSheetProps {
  userId: string;
  categories: CategoryRow[];
  existingTrackables: TrackableRow[];
  onSaved: () => void;
  onClose: () => void;
}

export function GoalWizardSheet({
  userId,
  categories,
  existingTrackables,
  onSaved,
  onClose,
}: GoalWizardSheetProps) {
  const [step, setStep] = useState(1);
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? '');
  const [goalType, setGoalType] = useState<GoalType>('numeric');
  const [title, setTitle] = useState('');
  const [doneWhen, setDoneWhen] = useState('');
  const [baseline, setBaseline] = useState('');
  const [target, setTarget] = useState('');
  const [unit, setUnit] = useState('');
  const [deadline, setDeadline] = useState('');
  const [selectedTrackableIds, setSelectedTrackableIds] = useState<string[]>([]);
  const [newTrackableName, setNewTrackableName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const catTrackables = existingTrackables.filter((t) => !t.archived && t.categoryId === categoryId);

  function toggleTrackable(id: string) {
    setSelectedTrackableIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function handleNext() {
    setError(null);
    if (step === 1 && !categoryId) {
      setError('Pick a category first.');
      return;
    }
    if (step === 3) {
      const trimmed = title.trim();
      if (trimmed.length < 1 || trimmed.length > 80) {
        setError('Title must be 1 to 80 characters.');
        return;
      }
      if (doneWhen.length > 140) {
        setError('"Done when" must be 140 characters or fewer.');
        return;
      }
      if (goalType === 'numeric' && (baseline.trim() === '' || target.trim() === '')) {
        setError('Enter both baseline and target numbers.');
        return;
      }
      if (goalType === 'weekly_count' && (!target.trim() || Number(target) <= 0)) {
        setError('Enter a weekly target count above 0.');
        return;
      }
    }
    setStep((s) => Math.min(5, s + 1));
  }

  async function handleSave() {
    setBusy(true);
    setError(null);
    const goalId = crypto.randomUUID();
    const now = new Date().toISOString();

    const goal: GoalRow = {
      id: goalId,
      userId,
      categoryId,
      title: title.trim(),
      doneWhen: doneWhen.trim() || null,
      goalType,
      baseline: goalType === 'numeric' ? Number(baseline) : null,
      target: goalType === 'numeric' || goalType === 'weekly_count' ? Number(target) : null,
      unit: unit.trim() || null,
      deadline: deadline || null,
      status: 'active',
      completedAt: null,
      updatedAt: now,
    };

    await saveGoal(goal);

    // Link existing selected trackables to this goal.
    for (const tkId of selectedTrackableIds) {
      const tk = existingTrackables.find((item) => item.id === tkId);
      if (!tk) continue;
      await saveTrackable({
        id: tk.id,
        userId: tk.userId,
        categoryId: tk.categoryId,
        goalId,
        name: tk.name,
        kind: tk.kind,
        mode: tk.mode,
        unit: tk.unit,
        floorValue: tk.floorValue,
        targetValue: tk.targetValue,
        stretchValue: tk.stretchValue,
        minValue: tk.minValue,
        maxValue: tk.maxValue,
        effortWeight: tk.effortWeight,
        isCore: tk.isCore,
        schedule: tk.schedule,
      });
    }

    // Optional quick-create trackable suggested in Step 4.
    if (newTrackableName.trim()) {
      await saveTrackable({
        userId,
        categoryId,
        goalId,
        name: newTrackableName.trim(),
        kind: goalType === 'numeric' ? 'number' : 'tick',
        mode: goalType === 'numeric' ? 'log_only' : 'threshold',
        unit: unit.trim() || null,
        floorValue: goalType === 'numeric' ? 0 : 1,
        targetValue: goalType === 'numeric' ? Number(target || 1) : 1,
        effortWeight: 1,
        isCore: true,
        schedule: 127,
      });
    }

    setBusy(false);
    onSaved();
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="goal-wizard-title"
      className="anim-fade-in fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-bg/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="system-panel anim-slide-up max-h-[90dvh] w-full max-w-[480px] space-y-4 overflow-y-auto rounded-b-none border-b-0 p-5"
        style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="numerals text-xs font-bold text-primary">Step {step} / 5</span>
            <h2 id="goal-wizard-title" className="m-0 text-lg font-semibold text-text">
              {step === 1
                ? 'Pick a category'
                : step === 2
                  ? 'Pick a goal type'
                  : step === 3
                    ? 'Describe the goal'
                    : step === 4
                      ? 'Link trackables'
                      : 'Review and save'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close goal wizard"
            className="min-h-[44px] min-w-[44px] rounded-[8px] border border-border bg-surface-2 text-sm text-text-muted"
          >
            ✕
          </button>
        </div>

        {step === 1 ? (
          <div className="grid grid-cols-2 gap-2">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                aria-pressed={categoryId === cat.id}
                onClick={() => setCategoryId(cat.id)}
                className={`min-h-[48px] rounded-[8px] border px-3 text-sm font-medium ${
                  categoryId === cat.id
                    ? 'border-primary bg-surface-2 text-primary'
                    : 'border-border bg-surface-2 text-text-muted'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-2">
            {GOAL_TYPES.map((item) => (
              <button
                key={item.type}
                type="button"
                aria-pressed={goalType === item.type}
                onClick={() => setGoalType(item.type)}
                className={`w-full rounded-[8px] border p-3 text-left ${
                  goalType === item.type
                    ? 'border-primary bg-surface-2 text-text'
                    : 'border-border bg-surface-2 text-text-muted'
                }`}
              >
                <div className="text-sm font-semibold">{item.label}</div>
                <div className="text-xs text-text-muted">{item.example}</div>
              </button>
            ))}
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-3">
            <label className="block space-y-1 text-sm text-text">
              <span>Title (private)</span>
              <input
                type="text"
                maxLength={80}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Reach 72 kg"
                className="min-h-[48px] w-full rounded-[8px] border border-border bg-surface-2 px-3 text-text"
              />
            </label>
            <label className="block space-y-1 text-sm text-text">
              <span>Done when (optional)</span>
              <input
                type="text"
                maxLength={140}
                value={doneWhen}
                onChange={(e) => setDoneWhen(e.target.value)}
                placeholder="Weigh-in is ≤ 72 kg"
                className="min-h-[44px] w-full rounded-[8px] border border-border bg-surface-2 px-3 text-text"
              />
            </label>
            {goalType === 'numeric' ? (
              <div className="grid grid-cols-3 gap-2">
                <label className="block space-y-1 text-xs text-text-muted">
                  <span>Start</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    value={baseline}
                    onChange={(e) => setBaseline(e.target.value)}
                    className="numerals min-h-[44px] w-full rounded-[8px] border border-border bg-surface-2 px-2 text-text"
                  />
                </label>
                <label className="block space-y-1 text-xs text-text-muted">
                  <span>Target</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                    className="numerals min-h-[44px] w-full rounded-[8px] border border-border bg-surface-2 px-2 text-text"
                  />
                </label>
                <label className="block space-y-1 text-xs text-text-muted">
                  <span>Unit</span>
                  <input
                    type="text"
                    maxLength={16}
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="kg"
                    className="min-h-[44px] w-full rounded-[8px] border border-border bg-surface-2 px-2 text-text"
                  />
                </label>
              </div>
            ) : goalType === 'weekly_count' ? (
              <label className="block space-y-1 text-sm text-text">
                <span>Times per week</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  placeholder="4"
                  className="numerals min-h-[44px] w-full rounded-[8px] border border-border bg-surface-2 px-3 text-text"
                />
              </label>
            ) : null}
            <label className="block space-y-1 text-sm text-text">
              <span>Deadline (optional)</span>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="numerals min-h-[44px] w-full rounded-[8px] border border-border bg-surface-2 px-3 text-text"
              />
            </label>
          </div>
        ) : null}

        {step === 4 ? (
          <div className="space-y-3">
            {catTrackables.length > 0 ? (
              <div className="space-y-1.5">
                <span className="block text-xs text-text-muted">Link existing trackables</span>
                {catTrackables.map((tk) => (
                  <button
                    key={tk.id}
                    type="button"
                    aria-pressed={selectedTrackableIds.includes(tk.id)}
                    onClick={() => toggleTrackable(tk.id)}
                    className={`flex min-h-[44px] w-full items-center justify-between rounded-[8px] border px-3 text-sm ${
                      selectedTrackableIds.includes(tk.id)
                        ? 'border-primary bg-surface-2 text-primary'
                        : 'border-border bg-surface-2 text-text-muted'
                    }`}
                  >
                    <span>{tk.name}</span>
                    <span>{selectedTrackableIds.includes(tk.id) ? '✓' : '+'}</span>
                  </button>
                ))}
              </div>
            ) : null}
            <label className="block space-y-1 text-sm text-text">
              <span>Or create a quick linked trackable (optional)</span>
              <input
                type="text"
                maxLength={40}
                value={newTrackableName}
                onChange={(e) => setNewTrackableName(e.target.value)}
                placeholder={goalType === 'numeric' ? 'Morning weigh-in' : 'Daily session'}
                className="min-h-[44px] w-full rounded-[8px] border border-border bg-surface-2 px-3 text-text"
              />
            </label>
          </div>
        ) : null}

        {step === 5 ? (
          <div className="space-y-2 rounded-[8px] border border-border bg-surface-2 p-3 text-sm">
            <div className="font-semibold text-text">{title}</div>
            <div className="numerals text-xs text-text-muted">
              {categories.find((c) => c.id === categoryId)?.name} · {goalType.replace('_', ' ')}
              {deadline ? ` · due ${deadline}` : ''}
            </div>
            {doneWhen ? <p className="m-0 text-xs text-text-muted">Done when: {doneWhen}</p> : null}
            <p className="m-0 text-xs text-primary">
              Linked trackables: {selectedTrackableIds.length + (newTrackableName.trim() ? 1 : 0)}
            </p>
          </div>
        ) : null}

        {error ? (
          <p
            role="alert"
            className="m-0 rounded-[8px] border border-danger/40 bg-surface-2 px-3 py-2 text-sm text-danger"
          >
            {error}
          </p>
        ) : null}

        <div className="flex gap-2">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="min-h-[44px] rounded-[8px] border border-border bg-surface-2 px-4 text-sm font-medium text-text"
            >
              Back
            </button>
          ) : null}
          {step < 5 ? (
            <button
              type="button"
              onClick={handleNext}
              className="min-h-[44px] flex-1 rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg"
            >
              Next
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSave()}
              className="min-h-[44px] flex-1 rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg disabled:opacity-60"
            >
              {busy ? 'Saving…' : 'Save goal'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
