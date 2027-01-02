import { useState } from 'react';
import { saveTrackable } from '../../data/repository';
import type { TrackableRow } from '../../data/types';
import { STARTER_PACKS, applyStarterPack, type StarterPack } from './starterPacks';

interface StarterPackScreenProps {
  userId: string;
  onComplete: () => void;
}

export function StarterPackScreen({ userId, onComplete }: StarterPackScreenProps) {
  const [busy, setBusy] = useState(false);
  const [tuneItems, setTuneItems] = useState<TrackableRow[] | null>(null);

  async function pickPack(pack: StarterPack) {
    setBusy(true);
    const created = await applyStarterPack(userId, pack);
    setBusy(false);
    setTuneItems(created);
  }

  async function updateThreshold(tk: TrackableRow, field: 'floorValue' | 'targetValue', val: number) {
    if (!Number.isFinite(val) || val < 0) return;
    const nextFloor = field === 'floorValue' ? val : tk.floorValue;
    const nextTarget = field === 'targetValue' ? Math.max(val, nextFloor) : Math.max(tk.targetValue, nextFloor);
    const updated: TrackableRow = { ...tk, floorValue: nextFloor, targetValue: nextTarget };
    setTuneItems((prev) => prev?.map((item) => (item.id === tk.id ? updated : item)) ?? null);
    await saveTrackable({
      id: tk.id,
      userId: tk.userId,
      categoryId: tk.categoryId,
      goalId: tk.goalId,
      name: tk.name,
      kind: tk.kind,
      mode: tk.mode,
      unit: tk.unit,
      floorValue: nextFloor,
      targetValue: nextTarget,
      stretchValue: tk.stretchValue,
      minValue: tk.minValue,
      maxValue: tk.maxValue,
      effortWeight: tk.effortWeight,
      isCore: tk.isCore,
      schedule: tk.schedule,
    });
  }

  if (tuneItems) {
    return (
      <div className="system-panel anim-slide-up space-y-4 p-5">
        <div className="space-y-1">
          <h2 className="m-0 text-lg font-semibold text-text">Set your minimums</h2>
          <p className="m-0 text-xs text-text-muted">
            Floor = bad-day minimum that keeps your streak alive. Edit anything later.
          </p>
        </div>

        <div className="space-y-2.5">
          {tuneItems
            .filter((tk) => tk.kind !== 'tick')
            .map((tk) => (
              <div
                key={tk.id}
                className="space-y-2 rounded-[8px] border border-border bg-surface-2 p-3"
              >
                <div className="flex items-center justify-between text-sm font-medium text-text">
                  <span>{tk.name}</span>
                  {tk.unit ? <span className="numerals text-xs text-text-muted">{tk.unit}</span> : null}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1 text-xs text-text-muted">
                    <span>Floor</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      value={tk.floorValue}
                      onChange={(e) => void updateThreshold(tk, 'floorValue', Number(e.target.value))}
                      className="numerals min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-2.5 text-text"
                    />
                  </label>
                  <label className="space-y-1 text-xs text-text-muted">
                    <span>Target</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      value={tk.targetValue}
                      onChange={(e) => void updateThreshold(tk, 'targetValue', Number(e.target.value))}
                      className="numerals min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-2.5 text-text"
                    />
                  </label>
                </div>
              </div>
            ))}
        </div>

        <button
          type="button"
          onClick={onComplete}
          className="min-h-[48px] w-full rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg active:scale-95"
        >
          Looks good
        </button>
      </div>
    );
  }

  return (
    <div className="system-panel anim-fade-in space-y-4 p-5">
      <div className="space-y-1">
        <h2 className="m-0 text-lg font-semibold text-text">What are you building?</h2>
        <p className="m-0 text-xs text-text-muted">
          Pick a starter pack to create categories and trackables in one tap. Edit anything later.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {STARTER_PACKS.map((pack) => (
          <button
            key={pack.id}
            type="button"
            disabled={busy}
            onClick={() => void pickPack(pack)}
            className="flex min-h-[96px] flex-col justify-between rounded-[10px] border border-border bg-surface-2 p-3 text-left transition-colors hover:border-primary/60 disabled:opacity-60"
          >
            <div>
              <div className="text-sm font-semibold text-text">{pack.name}</div>
              <p className="m-0 mt-1 text-xs text-text-muted">{pack.summary}</p>
            </div>
            <span className="numerals pt-2 text-[11px] font-medium text-primary">
              {pack.categories.length} categories
            </span>
          </button>
        ))}
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={onComplete}
        className="min-h-[44px] w-full rounded-[8px] border border-border bg-surface-2 px-4 text-sm font-medium text-text-muted hover:text-text"
      >
        Start empty
      </button>
    </div>
  );
}
