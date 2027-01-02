import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CATEGORY_COLORS } from '../../core/constants';
import { computeLocalDate } from '../../core/engine';
import { computeGoalProgress, daysUntilDeadline } from '../../core/goals';
import { db } from '../../data/db';
import { reorderCategories, saveGoal } from '../../data/repository';
import { useSync } from '../../data/useSync';
import type { CategoryRow, GoalRow, LogEventRow, TrackableRow } from '../../data/types';
import { CategoryIcon } from '../../ui/components/CategoryIcons';
import { useAuth } from '../auth';
import { HelpButton, StarterPackScreen } from '../onboarding';
import { CategoryEditorSheet } from './CategoryEditorSheet';
import { GoalWizardSheet } from './GoalWizardSheet';
import { TrackableEditorSheet } from './TrackableEditorSheet';

export function GoalsPage() {
  const { user, profile } = useAuth();
  const { syncNow } = useSync();
  const timeZone = profile?.timezone ?? 'UTC';
  const todayLocal = computeLocalDate(new Date(), timeZone);

  const categories = useLiveQuery(
    () =>
      db.categories
        .orderBy('sortOrder')
        .filter((cat) => !cat.archived)
        .toArray(),
    [],
    [] as CategoryRow[],
  );

  const goals = useLiveQuery(() => db.goals.toArray(), [], [] as GoalRow[]);
  const trackables = useLiveQuery(
    () => db.trackables.filter((tk) => !tk.archived).toArray(),
    [],
    [] as TrackableRow[],
  );
  const events = useLiveQuery(() => db.events.toArray(), [], [] as LogEventRow[]);

  const [editingCategory, setEditingCategory] = useState<CategoryRow | null | 'new'>(null);
  const [editingTrackable, setEditingTrackable] = useState<{
    trackable: TrackableRow | null;
    defaultCategoryId?: string;
  } | null>(null);
  const [showGoalWizard, setShowGoalWizard] = useState(false);

  if (!user) {
    return null;
  }

  async function moveCategory(index: number, delta: -1 | 1) {
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= categories.length) return;
    const ids = categories.map((cat) => cat.id);
    const current = ids[index];
    const swap = ids[targetIndex];
    if (!current || !swap) return;
    ids[index] = swap;
    ids[targetIndex] = current;
    await reorderCategories(ids);
    void syncNow(false);
  }

  async function updateGoalStatus(goal: GoalRow, status: 'done' | 'dropped') {
    await saveGoal({
      ...goal,
      status,
      completedAt: status === 'done' ? new Date().toISOString() : goal.completedAt,
    });
    void syncNow(false);
  }

  const canAddCategory = categories.length < 8;
  const activeGoals = goals.filter((g) => g.status === 'active');
  const pastGoals = goals.filter((g) => g.status !== 'active');

  return (
    <section className="anim-fade-in space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h1 className="m-0 text-xl font-semibold text-text">Goals</h1>
          <HelpButton topic="goals" />
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            disabled={!canAddCategory}
            onClick={() => setEditingCategory('new')}
            className="min-h-[40px] rounded-[8px] border border-border bg-surface-2 px-2.5 text-xs font-medium text-text disabled:opacity-50"
          >
            + Cat
          </button>
          <button
            type="button"
            disabled={categories.length === 0}
            onClick={() => setShowGoalWizard(true)}
            className="min-h-[40px] rounded-[8px] border border-primary/50 bg-surface-2 px-2.5 text-xs font-semibold text-primary disabled:opacity-50"
          >
            + Goal
          </button>
          <button
            type="button"
            disabled={categories.length === 0}
            onClick={() =>
              setEditingTrackable({ trackable: null, defaultCategoryId: categories[0]?.id })
            }
            className="min-h-[40px] rounded-[8px] bg-primary px-2.5 text-xs font-semibold text-bg disabled:opacity-50"
          >
            + Item
          </button>
        </div>
      </div>

      {categories.length === 0 ? (
        <div className="space-y-3">
          <StarterPackScreen
            userId={user.id}
            onComplete={() => {
              void syncNow(false);
            }}
          />
          <button
            type="button"
            onClick={() => setEditingCategory('new')}
            className="min-h-[44px] w-full rounded-[8px] border border-border bg-surface-2 px-4 text-sm font-medium text-text-muted hover:text-text"
          >
            Or create a single category manually
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {activeGoals.length > 0 ? (
            <div className="space-y-2.5">
              <h2 className="m-0 px-1 text-xs font-semibold tracking-wider text-text-muted uppercase">
                Active goals ({activeGoals.length})
              </h2>
              {activeGoals.map((goal) => {
                const cat = categories.find((c) => c.id === goal.categoryId);
                const catColor = CATEGORY_COLORS[cat?.color ?? 0] ?? CATEGORY_COLORS[0];
                const prog = computeGoalProgress(
                  goal,
                  trackables,
                  events,
                  todayLocal,
                  timeZone,
                  profile?.week_start ?? 1,
                );
                const daysLeft = daysUntilDeadline(goal.deadline, todayLocal);

                return (
                  <article key={goal.id} className="system-panel space-y-2.5 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="inline-block h-2 w-2 rounded-full"
                            style={{ backgroundColor: catColor }}
                          />
                          <span className="truncate text-sm font-semibold text-text">
                            {goal.title}
                          </span>
                        </div>
                        <p className="numerals m-0 mt-0.5 text-xs text-text-muted">
                          {goal.goalType.replace('_', ' ')} · {prog.label}
                          {daysLeft != null
                            ? daysLeft >= 0
                              ? ` · ${daysLeft}d left`
                              : ` · ${Math.abs(daysLeft)}d past`
                            : ''}
                        </p>
                      </div>
                      <span className="numerals shrink-0 text-xs font-bold text-primary">
                        {prog.percent}%
                      </span>
                    </div>

                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
                      <div
                        className="h-full rounded-full transition-[width] duration-300"
                        style={{ width: `${prog.percent}%`, backgroundColor: catColor }}
                      />
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void updateGoalStatus(goal, 'done')}
                        className="min-h-[36px] flex-1 rounded-[8px] border border-success/40 bg-surface-2 text-xs font-semibold text-success"
                      >
                        Mark done
                      </button>
                      <button
                        type="button"
                        onClick={() => void updateGoalStatus(goal, 'dropped')}
                        className="min-h-[36px] rounded-[8px] border border-border bg-surface-2 px-3 text-xs text-text-muted"
                      >
                        Drop
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : null}

          <div className="space-y-3">
            <h2 className="m-0 px-1 text-xs font-semibold tracking-wider text-text-muted uppercase">
              Categories & trackables
            </h2>
            {categories.map((cat, idx) => {
              const catColor = CATEGORY_COLORS[cat.color] ?? CATEGORY_COLORS[0];
              const catTrackables = trackables.filter((tk) => tk.categoryId === cat.id);

              return (
                <article key={cat.id} className="system-panel overflow-hidden">
                  <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => setEditingCategory(cat)}
                      className="flex min-h-[44px] flex-1 items-center gap-2.5 text-left"
                    >
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] text-bg"
                        style={{ backgroundColor: catColor }}
                      >
                        <CategoryIcon name={cat.icon} className="h-4 w-4" />
                      </span>
                      <span className="truncate text-sm font-semibold text-text">{cat.name}</span>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        aria-label={`Move ${cat.name} up`}
                        onClick={() => void moveCategory(idx, -1)}
                        className="min-h-[44px] min-w-[36px] rounded-[8px] border border-border bg-surface-2 text-xs text-text-muted disabled:opacity-40"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        disabled={idx === categories.length - 1}
                        aria-label={`Move ${cat.name} down`}
                        onClick={() => void moveCategory(idx, 1)}
                        className="min-h-[44px] min-w-[36px] rounded-[8px] border border-border bg-surface-2 text-xs text-text-muted disabled:opacity-40"
                      >
                        ↓
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 p-3">
                    {catTrackables.length === 0 ? (
                      <button
                        type="button"
                        onClick={() =>
                          setEditingTrackable({ trackable: null, defaultCategoryId: cat.id })
                        }
                        className="min-h-[44px] w-full rounded-[8px] border border-dashed border-border px-3 text-left text-xs text-text-muted hover:border-primary/50 hover:text-text"
                      >
                        + Add trackable in {cat.name}
                      </button>
                    ) : (
                      catTrackables.map((tk) => {
                        const startLocal = computeLocalDate(new Date(tk.createdAt), timeZone);
                        const isFuture = startLocal > todayLocal;
                        const startsLabel = isFuture
                          ? new Intl.DateTimeFormat(undefined, {
                              day: 'numeric',
                              month: 'short',
                              timeZone,
                            }).format(new Date(tk.createdAt))
                          : null;

                        return (
                          <button
                            key={tk.id}
                            type="button"
                            onClick={() => setEditingTrackable({ trackable: tk })}
                            className="flex min-h-[48px] w-full items-center justify-between gap-2 rounded-[8px] border border-border bg-surface-2 px-3 py-2 text-left hover:border-primary/40"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="truncate text-sm font-medium text-text">
                                  {tk.name}
                                </span>
                                {startsLabel ? (
                                  <span className="numerals shrink-0 rounded bg-surface px-1.5 py-0.5 text-[10px] font-medium text-text-muted">
                                    Starts {startsLabel}
                                  </span>
                                ) : null}
                              </div>
                              <div className="numerals text-xs text-text-muted">
                                {tk.kind}
                                {tk.kind !== 'tick'
                                  ? ` · floor ${tk.floorValue} · target ${tk.targetValue}${tk.unit ? ` ${tk.unit}` : ''}`
                                  : ''}
                                {tk.isCore ? ' · core' : ''}
                              </div>
                            </div>
                            <span className="numerals shrink-0 text-xs text-primary">
                              w{tk.effortWeight}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {pastGoals.length > 0 ? (
            <div className="space-y-2">
              <h2 className="m-0 px-1 text-xs font-semibold tracking-wider text-text-muted uppercase">
                History ({pastGoals.length})
              </h2>
              {pastGoals.map((g) => (
                <div
                  key={g.id}
                  className="system-panel flex items-center justify-between gap-2 px-3 py-2.5 text-sm"
                >
                  <span className="truncate text-text-muted">{g.title}</span>
                  <span
                    className={`numerals shrink-0 rounded px-2 py-0.5 text-[11px] font-semibold uppercase ${
                      g.status === 'done'
                        ? 'bg-success/20 text-success'
                        : 'bg-surface-2 text-text-muted'
                    }`}
                  >
                    {g.status}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      )}

      {editingCategory ? (
        <CategoryEditorSheet
          userId={user.id}
          initial={editingCategory === 'new' ? null : editingCategory}
          onClose={() => setEditingCategory(null)}
          onSaved={() => void syncNow(false)}
        />
      ) : null}

      {editingTrackable ? (
        <TrackableEditorSheet
          userId={user.id}
          categories={categories}
          goals={goals}
          initial={editingTrackable.trackable}
          defaultCategoryId={editingTrackable.defaultCategoryId}
          timeZone={timeZone}
          onClose={() => setEditingTrackable(null)}
          onSaved={() => void syncNow(false)}
        />
      ) : null}

      {showGoalWizard ? (
        <GoalWizardSheet
          userId={user.id}
          categories={categories}
          existingTrackables={trackables}
          onSaved={() => void syncNow(false)}
          onClose={() => setShowGoalWizard(false)}
        />
      ) : null}
    </section>
  );
}
