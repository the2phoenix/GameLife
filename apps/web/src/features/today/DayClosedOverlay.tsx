interface DayClosedOverlayProps {
  coreCount: number;
  xpToday: number;
  streak: number;
  comebackUnlocked: boolean;
  onDone: () => void;
}

export function DayClosedOverlay({
  coreCount,
  xpToday,
  streak,
  comebackUnlocked,
  onDone,
}: DayClosedOverlayProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="day-closed-title"
      className="anim-fade-in fixed inset-0 z-50 flex items-center justify-center bg-bg/85 p-4 backdrop-blur-xs"
      onClick={onDone}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="system-panel anim-slide-up w-full max-w-[380px] space-y-5 border-success/50 p-6 text-center"
        style={{ boxShadow: '0 0 24px rgb(34 211 166 / 0.22)' }}
      >
        <div className="space-y-1">
          <span className="numerals inline-block rounded-[8px] border border-success/40 bg-surface-2 px-3 py-1 text-xs font-bold tracking-wider text-success uppercase">
            Day closed
          </span>
          <h2 id="day-closed-title" className="m-0 pt-2 text-2xl font-semibold text-text">
            {coreCount} of {coreCount} floors met
          </h2>
        </div>

        <div className="space-y-2 py-1">
          <p className="numerals m-0 text-3xl font-bold text-primary">+{xpToday} XP</p>
          <p className="numerals m-0 text-sm text-text-muted">🔥 {streak}-day streak</p>
        </div>

        {comebackUnlocked ? (
          <div className="rounded-[8px] border border-accent/40 bg-surface-2 px-3 py-2 text-xs text-accent">
            Recovery quest complete · Comeback unlocked
          </div>
        ) : null}

        <button
          type="button"
          onClick={onDone}
          className="min-h-[48px] w-full rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg active:scale-95"
        >
          Done
        </button>
      </div>
    </div>
  );
}
