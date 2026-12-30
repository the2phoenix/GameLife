import { Outlet } from 'react-router-dom';
import { useAuth } from '../../features/auth';
import { HexLogo } from './Icons';
import { TabBar } from './TabBar';
import { UpdatePrompt } from './UpdatePrompt';

export function AppShell() {
  const { profile } = useAuth();

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-[480px] flex-col bg-bg">
      <header
        className="flex items-center justify-between border-b border-border bg-surface/80 px-4 py-3 backdrop-blur"
        style={{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top))' }}
      >
        <div className="flex items-center gap-2">
          <HexLogo className="h-6 w-6" />
          <span className="text-base font-semibold tracking-wide text-text">GAMELIFE</span>
        </div>
        <span className="numerals rounded-[8px] border border-border bg-surface-2 px-2.5 py-1 text-xs font-medium text-text-muted">
          {profile?.nickname ?? 'P1 AUTH'}
        </span>
      </header>

      <main
        className="flex-1 px-4 pt-4"
        style={{ paddingBottom: 'calc(5.5rem + env(safe-area-inset-bottom))' }}
      >
        <Outlet />
      </main>

      <UpdatePrompt />
      <TabBar />
    </div>
  );
}
