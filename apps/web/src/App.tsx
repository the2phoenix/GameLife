import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './ui/components/AppShell';
import { TodayPage } from './features/today';
import { ProgressPage } from './features/progress';
import { GoalsPage } from './features/goals';
import { CirclePage } from './features/circle';
import { MePage } from './features/me';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<TodayPage />} />
          <Route path="progress" element={<ProgressPage />} />
          <Route path="goals" element={<GoalsPage />} />
          <Route path="circle" element={<CirclePage />} />
          <Route path="me" element={<MePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
