import { lazy, Suspense } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { SyncProvider } from './data/SyncProvider';
import { AppShell } from './ui/components/AppShell';
import { TodayPage } from './features/today';
import { AuthGate, AuthProvider } from './features/auth';
import {
  NotFoundPage,
  OfflinePage,
  RouteErrorPage,
  ServerErrorPage,
  UnauthorizedPage,
} from './features/errors';

const ProgressPage = lazy(() =>
  import('./features/progress').then((m) => ({ default: m.ProgressPage })),
);
const GoalsPage = lazy(() => import('./features/goals').then((m) => ({ default: m.GoalsPage })));
const CirclePage = lazy(() => import('./features/circle').then((m) => ({ default: m.CirclePage })));
const MePage = lazy(() => import('./features/me').then((m) => ({ default: m.MePage })));

function PageFallback() {
  return (
    <div className="system-panel space-y-3 p-4">
      <div className="h-5 w-28 rounded bg-surface-2" />
      <div className="h-4 w-full rounded bg-surface-2" />
    </div>
  );
}

const withSuspense = (element: React.ReactNode) => (
  <Suspense fallback={<PageFallback />}>{element}</Suspense>
);

const router = createBrowserRouter([
  {
    path: '/',
    element: (
      <AuthGate>
        <SyncProvider>
          <AppShell />
        </SyncProvider>
      </AuthGate>
    ),
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <TodayPage /> },
      { path: 'progress', element: withSuspense(<ProgressPage />) },
      { path: 'goals', element: withSuspense(<GoalsPage />) },
      { path: 'circle', element: withSuspense(<CirclePage />) },
      { path: 'me', element: withSuspense(<MePage />) },
    ],
  },
  { path: '/offline', element: <OfflinePage />, errorElement: <RouteErrorPage /> },
  {
    path: '/unauthorized',
    element: <UnauthorizedPage mode="unauthorized" />,
    errorElement: <RouteErrorPage />,
  },
  {
    path: '/forbidden',
    element: <UnauthorizedPage mode="forbidden" />,
    errorElement: <RouteErrorPage />,
  },
  {
    path: '/rate-limited',
    element: <ServerErrorPage status={429} />,
    errorElement: <RouteErrorPage />,
  },
  {
    path: '/unavailable',
    element: <ServerErrorPage status={503} />,
    errorElement: <RouteErrorPage />,
  },
  { path: '/error', element: <ServerErrorPage status={500} />, errorElement: <RouteErrorPage /> },
  { path: '*', element: <NotFoundPage fullScreen />, errorElement: <RouteErrorPage /> },
]);

export function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  );
}
