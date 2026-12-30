import { useRegisterSW } from 'virtual:pwa-register/react';

export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="system-panel fixed right-4 bottom-20 left-4 z-50 mx-auto flex max-w-[448px] items-center justify-between gap-3 px-4 py-3"
      style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
    >
      <p className="m-0 text-sm text-text">A new version of Gamelife is ready.</p>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={() => setNeedRefresh(false)}
          className="min-h-[44px] rounded-[8px] border border-border px-3 text-sm font-medium text-text-muted"
        >
          Later
        </button>
        <button
          type="button"
          onClick={() => void updateServiceWorker(true)}
          className="min-h-[44px] rounded-[8px] bg-primary px-3 text-sm font-semibold text-bg"
        >
          Reload
        </button>
      </div>
    </div>
  );
}
