import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/jetbrains-mono/latin-700.css';
import './ui/index.css';
import { App } from './App';
import { ErrorBoundary } from './features/errors';
import { initNativeStatusBar } from './platform';

void initNativeStatusBar();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
