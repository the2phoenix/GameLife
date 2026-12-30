import { Component, type ErrorInfo, type ReactNode } from 'react';
import { HexLogo } from '../../ui/components/Icons';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) {
      console.error('Unhandled UI error:', error, info);
    }
  }

  private handleReset = () => {
    this.setState({ hasError: false });
    window.location.assign('/');
  };

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="mx-auto flex min-h-[100dvh] w-full max-w-[480px] flex-col items-center justify-center bg-bg px-4 py-8">
        <section
          role="alert"
          className="system-panel w-full space-y-5 p-6 text-center"
        >
          <div className="flex flex-col items-center gap-3">
            <HexLogo className="h-10 w-10" />
            <span className="numerals inline-block rounded-[8px] border border-danger/40 bg-surface-2 px-3 py-1 text-xs font-bold tracking-wider text-danger uppercase">
              App crashed
            </span>
          </div>

          <div className="space-y-2">
            <h1 className="m-0 text-xl font-semibold text-text">Something went wrong</h1>
            <p className="m-0 text-sm leading-relaxed text-text-muted">
              This screen hit an unexpected snag. Your saved data is safe on this device.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg transition-opacity hover:opacity-90"
            >
              Try again
            </button>
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[8px] border border-border bg-surface-2 px-4 text-sm font-medium text-text transition-colors hover:border-primary/50"
            >
              Go to Today
            </button>
          </div>
        </section>
      </div>
    );
  }
}
