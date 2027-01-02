import { Outlet } from 'react-router-dom';
import { useAuth } from '../../features/auth';
import { isMobileBuild, shouldUseServiceWorker } from '../../platform';
import { HexLogo } from './Icons';
import { SyncChip } from './SyncChip';
import { TabBar } from './TabBar';
import { UpdatePrompt } from './UpdatePrompt';

export function AppShell() {
  const { isDemo, exitDemo } = useAuth();

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-[480px] flex-col bg-bg">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-[8px] focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-bg"
      >
        Skip to main content
      </a>
      <header
        className="flex items-center justify-between gap-2 border-b border-border bg-surface/80 px-4 py-2 backdrop-blur"
        style={{ paddingTop: 'calc(0.5rem + env(safe-area-inset-top))' }}
      >
        <div className="flex items-center gap-2">
          <HexLogo className="h-6 w-6" />
          <span className="text-base font-semibold tracking-wide text-text">GAMELIFE</span>
          {isDemo ? (
            <span className="numerals rounded bg-warning/20 px-1.5 py-0.5 text-[10px] font-bold text-warning">
              DEMO
            </span>
          ) : null}
        </div>
        {isDemo ? (
          <button
            type="button"
            onClick={() => void exitDemo()}
            className="min-h-[40px] rounded-[8px] border border-primary/50 bg-surface-2 px-3 text-xs font-semibold text-primary"
          >
            Start for real
          </button>
        ) : (
          <SyncChip />
        )}
      </header>

      <main
        id="main-content"
        className="flex-1 px-4 pt-4"
        style={{ paddingBottom: 'calc(5.5rem + env(safe-area-inset-bottom))' }}
      >
        <Outlet />
      </main>

      {shouldUseServiceWorker(isMobileBuild()) ? <UpdatePrompt /> : null}
      <TabBar />
    </div>
  );
}
