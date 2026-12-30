export function TodayPage() {
  return (
    <section className="space-y-4">
      <div className="system-panel space-y-2 p-4">
        <h1 className="m-0 text-xl font-semibold text-text">Today</h1>
        <p className="m-0 text-sm text-text-muted">
          Gamelife app shell is ready and installable. Daily logging and XP arrive in Phase 3.
        </p>
        <div className="pt-2">
          <span
            className="numerals inline-block rounded-[8px] border border-primary/40 bg-surface-2 px-3 py-1.5 text-sm font-bold text-primary"
            style={{ boxShadow: 'var(--glow-primary)' }}
          >
            SYSTEM READY
          </span>
        </div>
      </div>
    </section>
  );
}
