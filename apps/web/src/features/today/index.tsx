import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { CATEGORY_COLORS } from '../../core/constants';
import { db } from '../../data/db';
import type { CategoryRow, TrackableRow } from '../../data/types';
import { CategoryIcon } from '../../ui/components/CategoryIcons';

export function TodayPage() {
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

  const todayLabel = new Date().toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  return (
    <section className="space-y-4">
      <div className="system-panel flex items-center justify-between gap-2 p-4">
        <div>
          <h1 className="m-0 text-xl font-semibold text-text">Today</h1>
          <p className="numerals m-0 text-xs text-text-muted">{todayLabel}</p>
        </div>
        <span className="numerals rounded-[8px] border border-primary/40 bg-surface-2 px-2.5 py-1 text-xs font-bold text-primary">
          {trackables.length} items
        </span>
      </div>

      {trackables.length === 0 ? (
        <div className="system-panel space-y-3 p-5 text-center">
          <p className="m-0 text-sm text-text-muted">
            Add your first category and trackable in Goals to see it synced offline here.
          </p>
          <Link
            to="/goals"
            className="inline-flex min-h-[44px] items-center justify-center rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg"
          >
            Open Goals
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {categories.map((cat) => {
            const items = trackables.filter((tk) => tk.categoryId === cat.id);
            if (items.length === 0) return null;
            const color = CATEGORY_COLORS[cat.color] ?? CATEGORY_COLORS[0];

            return (
              <div key={cat.id} className="space-y-2">
                <div className="flex items-center gap-2 px-1 text-xs font-semibold tracking-wider text-text-muted uppercase">
                  <span style={{ color }}>
                    <CategoryIcon name={cat.icon} className="h-3.5 w-3.5" />
                  </span>
                  <span>{cat.name}</span>
                </div>
                {items.map((tk) => (
                  <div
                    key={tk.id}
                    className="system-panel flex min-h-[52px] items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-text">{tk.name}</div>
                      <div className="numerals text-xs text-text-muted">
                        {tk.kind}
                        {tk.kind !== 'tick'
                          ? ` · target ${tk.targetValue}${tk.unit ? ` ${tk.unit}` : ''}`
                          : ''}
                      </div>
                    </div>
                    <span className="numerals shrink-0 rounded-[8px] border border-border bg-surface-2 px-2 py-1 text-xs text-text-muted">
                      P3 logging
                    </span>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
