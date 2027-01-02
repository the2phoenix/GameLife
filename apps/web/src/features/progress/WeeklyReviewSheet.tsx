import { useState, type FormEvent } from 'react';
import { db } from '../../data/db';
import type { ReviewRow } from '../../data/types';
import type { WeeklyReviewFacts } from './reviewStats';

interface WeeklyReviewSheetProps {
  userId: string;
  facts: WeeklyReviewFacts;
  history: ReviewRow[];
  onSaved: () => void;
  onClose: () => void;
}

export function WeeklyReviewSheet({
  userId,
  facts,
  history,
  onSaved,
  onClose,
}: WeeklyReviewSheetProps) {
  const existing = history.find((r) => r.periodStart === facts.periodStart);
  const [whatBroke, setWhatBroke] = useState(existing?.whatBroke ?? '');
  const [oneChange, setOneChange] = useState(existing?.oneChange ?? '');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    if (whatBroke.length > 500) {
      setError('"What broke?" must be 500 characters or fewer.');
      return;
    }
    if (oneChange.length > 200) {
      setError('"One change" must be 200 characters or fewer.');
      return;
    }

    setBusy(true);
    setError(null);
    const now = new Date().toISOString();
    const row: ReviewRow = {
      id: existing?.id ?? crypto.randomUUID(),
      userId,
      periodStart: facts.periodStart,
      whatBroke: whatBroke.trim() || null,
      oneChange: oneChange.trim() || null,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    await db.transaction('rw', db.reviews, db.configOutbox, async () => {
      await db.reviews.put(row);
      await db.configOutbox.add({ table: 'reviews', rowId: row.id, queuedAt: now });
    });

    setBusy(false);
    setNotice('Review saved. (Reviews earn no XP.)');
    onSaved();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-sheet-title"
      className="anim-fade-in fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-bg/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="system-panel anim-slide-up max-h-[90dvh] w-full max-w-[480px] space-y-4 overflow-y-auto rounded-b-none border-b-0 p-5"
        style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 id="review-sheet-title" className="m-0 text-lg font-semibold text-text">
              Week review
            </h2>
            <p className="numerals m-0 text-xs text-text-muted">
              {facts.periodStart} to {facts.periodEnd}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close weekly review"
            className="min-h-[44px] min-w-[44px] rounded-[8px] border border-border bg-surface-2 text-sm text-text-muted"
          >
            ✕
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-[8px] border border-border bg-surface-2 p-2.5">
            <div className="numerals text-base font-bold text-text">{facts.logsCount}</div>
            <div className="text-[11px] text-text-muted">Logs</div>
          </div>
          <div className="rounded-[8px] border border-border bg-surface-2 p-2.5">
            <div className="numerals text-base font-bold text-primary">{facts.xpEarned}</div>
            <div className="text-[11px] text-text-muted">XP</div>
          </div>
          <div className="rounded-[8px] border border-border bg-surface-2 p-2.5">
            <div className="numerals text-base font-bold text-warning">{facts.missedDays}</div>
            <div className="text-[11px] text-text-muted">Missed days</div>
          </div>
        </div>

        {facts.changes.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {facts.changes.map((c) => (
              <span
                key={c.categoryId}
                className="numerals rounded-[8px] border border-border bg-surface-2 px-2.5 py-1 text-xs"
              >
                <span className="text-text-muted">{c.name}</span>{' '}
                <span
                  className={
                    c.delta > 0 ? 'text-success' : c.delta < 0 ? 'text-danger' : 'text-text'
                  }
                >
                  {c.delta > 0 ? `+${c.delta}` : c.delta}
                </span>
              </span>
            ))}
          </div>
        ) : null}

        <form onSubmit={(e) => void handleSave(e)} className="space-y-3" noValidate>
          <label className="block space-y-1 text-sm text-text">
            <span>What broke? ({whatBroke.length}/500)</span>
            <textarea
              rows={3}
              maxLength={500}
              value={whatBroke}
              onChange={(e) => {
                setWhatBroke(e.target.value);
                setNotice(null);
              }}
              placeholder="Where consistency slipped this week…"
              className="w-full rounded-[8px] border border-border bg-surface-2 px-3 py-2 text-text"
            />
          </label>

          <label className="block space-y-1 text-sm text-text">
            <span>One change for next week ({oneChange.length}/200)</span>
            <input
              type="text"
              maxLength={200}
              value={oneChange}
              onChange={(e) => {
                setOneChange(e.target.value);
                setNotice(null);
              }}
              placeholder="Exactly one adjustment…"
              className="min-h-[44px] w-full rounded-[8px] border border-border bg-surface-2 px-3 text-text"
            />
          </label>

          {error ? (
            <p
              role="alert"
              className="m-0 rounded-[8px] border border-danger/40 bg-surface-2 px-3 py-2 text-sm text-danger"
            >
              {error}
            </p>
          ) : null}
          {notice ? (
            <p
              role="status"
              className="m-0 rounded-[8px] border border-success/40 bg-surface-2 px-3 py-2 text-sm text-success"
            >
              {notice}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={busy}
            className="min-h-[44px] w-full rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg disabled:opacity-60"
          >
            {busy ? 'Saving…' : 'Save review'}
          </button>
        </form>

        {history.length > 0 ? (
          <div className="space-y-2 border-t border-border pt-3">
            <h3 className="m-0 text-xs font-semibold tracking-wider text-text-muted uppercase">
              Past reviews ({history.length})
            </h3>
            {[...history]
              .sort((a, b) => b.periodStart.localeCompare(a.periodStart))
              .slice(0, 12)
              .map((rev) => (
                <article
                  key={rev.id}
                  className="space-y-1 rounded-[8px] border border-border bg-surface-2 p-3 text-xs"
                >
                  <div className="numerals font-bold text-primary">Week of {rev.periodStart}</div>
                  {rev.whatBroke ? (
                    <p className="m-0 text-text-muted">Broke: {rev.whatBroke}</p>
                  ) : null}
                  {rev.oneChange ? (
                    <p className="m-0 text-text">Change: {rev.oneChange}</p>
                  ) : null}
                </article>
              ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
