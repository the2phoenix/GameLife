interface IosInstallModalProps {
  onClose: () => void;
}

export function IosInstallModal({ onClose }: IosInstallModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ios-install-title"
      className="anim-fade-in fixed inset-0 z-50 flex items-end justify-center bg-bg/80 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="system-panel anim-slide-up w-full max-w-[480px] space-y-4 rounded-b-none border-b-0 p-5"
        style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
      >
        <div className="space-y-1">
          <h2 id="ios-install-title" className="m-0 text-lg font-semibold text-text">
            Install Gamelife on iPhone
          </h2>
          <p className="m-0 text-xs text-text-muted">
            Installing gives you full-screen mode and better offline storage.
          </p>
        </div>

        <ol className="m-0 list-none space-y-2.5 p-0 text-sm text-text">
          <li className="flex items-start gap-3 rounded-[8px] border border-border bg-surface-2 p-3">
            <span className="numerals font-bold text-primary">1</span>
            <span>Tap the <strong>Share</strong> button (square with an up arrow) in Safari.</span>
          </li>
          <li className="flex items-start gap-3 rounded-[8px] border border-border bg-surface-2 p-3">
            <span className="numerals font-bold text-primary">2</span>
            <span>Scroll down and choose <strong>Add to Home Screen</strong>.</span>
          </li>
          <li className="flex items-start gap-3 rounded-[8px] border border-border bg-surface-2 p-3">
            <span className="numerals font-bold text-primary">3</span>
            <span>Open Gamelife from your home screen and sign in again (Safari storage is separate).</span>
          </li>
        </ol>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] flex-1 rounded-[8px] border border-border bg-surface-2 px-4 text-sm font-medium text-text-muted"
          >
            Later
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] flex-1 rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
