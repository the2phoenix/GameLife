import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CATEGORY_COLORS } from '../../core/constants';
import { db } from '../../data/db';
import { reorderCategories } from '../../data/repository';
import { useSync } from '../../data/useSync';
import type { CategoryRow, TrackableRow } from '../../data/types';
import { CategoryIcon } from '../../ui/components/CategoryIcons';
import { useAuth } from '../auth';
import { CategoryEditorSheet } from './CategoryEditorSheet';
import { TrackableEditorSheet } from './TrackableEditorSheet';

export function GoalsPage() {
  const { user } = useAuth();
  const { syncNow } = useSync();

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

  const [editingCategory, setEditingCategory] = useState<CategoryRow | null | 'new'>(null);
  const [editingTrackable, setEditingTrackable] = useState<{
    trackable: TrackableRow | null;
    defaultCategoryId?: string;
  } | null>(null);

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

  const canAddCategory = categories.length < 8;

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="m-0 text-xl font-semibold text-text">Goals & Setup</h1>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={!canAddCategory}
            onClick={() => setEditingCategory('new')}
            className="min-h-[44px] rounded-[8px] border border-border bg-surface-2 px-3 text-xs font-medium text-text disabled:opacity-50"
          >
            + Category
          </button>
          <button
            type="button"
            disabled={categories.length === 0}
            onClick={() =>
              setEditingTrackable({ trackable: null, defaultCategoryId: categories[0]?.id })
            }
            className="min-h-[44px] rounded-[8px] bg-primary px-3 text-xs font-semibold text-bg disabled:opacity-50"
          >
            + Trackable
          </button>
        </div>
      </div>

      {categories.length === 0 ? (
        <div className="system-panel space-y-3 p-5 text-center">
          <p className="m-0 text-sm text-text-muted">
            Start by adding a category (like Body, Craft, or Money). Works offline too.
          </p>
          <button
            type="button"
            onClick={() => setEditingCategory('new')}
            className="min-h-[44px] rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg"
          >
            Add your first category
          </button>
        </div>
      ) : (
        <div className="space-y-3">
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
                    catTrackables.map((tk) => (
                      <button
                        key={tk.id}
                        type="button"
                        onClick={() => setEditingTrackable({ trackable: tk })}
                        className="flex min-h-[48px] w-full items-center justify-between gap-2 rounded-[8px] border border-border bg-surface-2 px-3 py-2 text-left hover:border-primary/40"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-text">{tk.name}</div>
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
                    ))
                  )}
                </div>
              </article>
            );
          })}

          {categories.length < 3 ? (
            <p className="m-0 text-center text-xs text-text-muted">
              Add at least 3 categories for the hexagon chart (currently {categories.length}/3).
            </p>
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
          initial={editingTrackable.trackable}
          defaultCategoryId={editingTrackable.defaultCategoryId}
          onClose={() => setEditingTrackable(null)}
          onSaved={() => void syncNow(false)}
        />
      ) : null}
    </section>
  );
}
