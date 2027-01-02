import { Outlet } from 'react-router-dom';
import { HexLogo } from './Icons';
import { SyncChip } from './SyncChip';
import { TabBar } from './TabBar';
import { UpdatePrompt } from './UpdatePrompt';

export function AppShell() {
  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-[480px] flex-col bg-bg">
      <header
        className="flex items-center justify-between gap-2 border-b border-border bg-surface/80 px-4 py-2 backdrop-blur"
        style={{ paddingTop: 'calc(0.5rem + env(safe-area-inset-top))' }}
      >
        <div className="flex items-center gap-2">
          <HexLogo className="h-6 w-6" />
          <span className="text-base font-semibold tracking-wide text-text">GAMELIFE</span>
        </div>
        <SyncChip />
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
