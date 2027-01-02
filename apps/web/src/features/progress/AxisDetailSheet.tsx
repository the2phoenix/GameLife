import { CATEGORY_COLORS } from '../../core/constants';
import type { CategoryScore } from '../../core/progress';
import { CategoryIcon } from '../../ui/components/CategoryIcons';

interface AxisDetailSheetProps {
  axis: CategoryScore;
  onClose: () => void;
}

export function AxisDetailSheet({ axis, onClose }: AxisDetailSheetProps) {
  const color = CATEGORY_COLORS[axis.color] ?? CATEGORY_COLORS[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="axis-detail-title"
      className="anim-fade-in fixed inset-0 z-50 flex items-end justify-center bg-bg/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="system-panel anim-slide-up w-full max-w-[480px] space-y-4 rounded-b-none border-b-0 p-5"
        style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] text-bg"
              style={{ backgroundColor: color }}
            >
              <CategoryIcon name={axis.icon} className="h-5 w-5" />
            </span>
            <div>
              <h2 id="axis-detail-title" className="m-0 text-lg font-semibold text-text">
                {axis.name}
              </h2>
              <p className="numerals m-0 text-xs text-text-muted">
                Level {axis.level} · {axis.score}% · {axis.xp} XP
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close axis detail"
            className="min-h-[44px] min-w-[44px] rounded-[8px] border border-border bg-surface-2 text-sm text-text-muted"
          >
            ✕
          </button>
        </div>

        <div className="space-y-2.5">
          <h3 className="m-0 text-xs font-semibold tracking-wider text-text-muted uppercase">
            Last 30 days breakdown
          </h3>
          {axis.trackables.length === 0 ? (
            <p className="m-0 text-sm text-text-muted">No active trackables in this category.</p>
          ) : (
            axis.trackables.map((item) => (
              <div
                key={item.trackableId}
                className="space-y-1.5 rounded-[8px] border border-border bg-surface-2 p-3"
              >
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate font-medium text-text">{item.name}</span>
                  <span className="numerals shrink-0 text-xs font-bold text-primary">
                    {item.score}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface">
                  <div
                    className="h-full rounded-full transition-[width] duration-300"
                    style={{ width: `${item.score}%`, backgroundColor: color }}
                  />
                </div>
                <p className="numerals m-0 text-[11px] text-text-muted">
                  {item.scheduledDays === 0
                    ? `Rest day / unscheduled so far · ${item.xp} XP total`
                    : `${item.scheduledDays} scheduled day${item.scheduledDays === 1 ? '' : 's'} · ${item.xp} XP total`}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
