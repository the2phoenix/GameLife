import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { AppShell } from './ui/components/AppShell';
import { TodayPage } from './features/today';
import { ProgressPage } from './features/progress';
import { GoalsPage } from './features/goals';
import { CirclePage } from './features/circle';
import { MePage } from './features/me';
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
    element: <AppShell />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <TodayPage /> },
      { path: 'progress', element: <ProgressPage /> },
      { path: 'goals', element: <GoalsPage /> },
      { path: 'circle', element: <CirclePage /> },
      { path: 'me', element: <MePage /> },
      { path: 'offline', element: <OfflinePage /> },
      { path: 'unauthorized', element: <UnauthorizedPage mode="unauthorized" /> },
      { path: 'forbidden', element: <UnauthorizedPage mode="forbidden" /> },
      { path: 'rate-limited', element: <ServerErrorPage status={429} /> },
      { path: 'unavailable', element: <ServerErrorPage status={503} /> },
      { path: 'error', element: <ServerErrorPage status={500} /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

export function App() {
  return <RouterProvider router={router} />;
}
