import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { AppShell } from './ui/components/AppShell';
import { TodayPage } from './features/today';
import { ProgressPage } from './features/progress';
import { GoalsPage } from './features/goals';
import { CirclePage } from './features/circle';
import { MePage } from './features/me';
import { AuthGate, AuthProvider } from './features/auth';
import {
  NotFoundPage,
  OfflinePage,
  RouteErrorPage,
  ServerErrorPage,
  UnauthorizedPage,
} from './features/errors';

const router = createBrowserRouter([
  {
    path: '/',
    element: (
      <AuthGate>
        <AppShell />
      </AuthGate>
    ),
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <TodayPage /> },
      { path: 'progress', element: <ProgressPage /> },
      { path: 'goals', element: <GoalsPage /> },
      { path: 'circle', element: <CirclePage /> },
      { path: 'me', element: <MePage /> },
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
