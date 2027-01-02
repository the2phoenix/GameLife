import { HexLogo } from '../../ui/components/Icons';

interface WelcomeScreenProps {
  onGetStarted: () => void;
  onTryDemo: () => void;
}

export function WelcomeScreen({ onGetStarted, onTryDemo }: WelcomeScreenProps) {
  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-[480px] flex-col justify-center bg-bg px-4 py-8">
      <section className="system-panel anim-fade-in space-y-6 p-6 text-center">
        <div className="flex flex-col items-center gap-3">
          <div style={{ filter: 'drop-shadow(0 0 12px rgb(61 169 255 / 0.35))' }}>
            <HexLogo className="h-14 w-14" />
          </div>
          <h1 className="m-0 text-3xl font-semibold tracking-widest text-text">GAMELIFE</h1>
          <p className="m-0 max-w-[280px] text-sm leading-relaxed text-text-muted">
            Turn your goals into a game you actually play. Log daily inputs in seconds, stay
            consistent, and keep goals private.
          </p>
        </div>

        <div className="space-y-2.5 pt-2">
          <button
            type="button"
            onClick={onGetStarted}
            className="min-h-[48px] w-full rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg active:scale-95"
          >
            Get started
          </button>
          <button
            type="button"
            onClick={onTryDemo}
            className="min-h-[48px] w-full rounded-[8px] border border-border bg-surface-2 px-4 text-sm font-medium text-text hover:border-primary/50 active:scale-95"
          >
            Try the demo
          </button>
        </div>

        <p className="m-0 border-t border-border pt-3 text-xs text-text-muted">
          18+ only · Free · No ads · Offline-first
        </p>
      </section>
    </div>
  );
}
