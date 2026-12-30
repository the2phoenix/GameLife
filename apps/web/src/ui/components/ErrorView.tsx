import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { HexLogo } from './Icons';

export type ErrorTone = 'primary' | 'warning' | 'danger';

export interface ErrorAction {
  label: string;
  to?: string;
  onClick?: () => void;
}

interface ErrorViewProps {
  badge: string;
  title: string;
  message: string;
  tone?: ErrorTone;
  primaryAction: ErrorAction;
  secondaryAction?: ErrorAction;
  footer?: ReactNode;
  fullScreen?: boolean;
}

const BADGE_CLASSES: Record<ErrorTone, string> = {
  primary: 'border-primary/40 text-primary',
  warning: 'border-warning/40 text-warning',
  danger: 'border-danger/40 text-danger',
};

function ActionButton({ action, primary }: { action: ErrorAction; primary: boolean }) {
  const classes = primary
    ? 'inline-flex min-h-[44px] w-full items-center justify-center rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg transition-opacity hover:opacity-90'
    : 'inline-flex min-h-[44px] w-full items-center justify-center rounded-[8px] border border-border bg-surface-2 px-4 text-sm font-medium text-text transition-colors hover:border-primary/50';

  if (action.to) {
    return (
      <Link to={action.to} className={classes}>
        {action.label}
      </Link>
    );
  }

  return (
    <button type="button" onClick={action.onClick} className={classes}>
      {action.label}
    </button>
  );
}

export function ErrorView({
  badge,
  title,
  message,
  tone = 'primary',
  primaryAction,
  secondaryAction,
  footer,
  fullScreen = false,
}: ErrorViewProps) {
  const containerClasses = fullScreen
    ? 'mx-auto flex min-h-[100dvh] w-full max-w-[480px] flex-col items-center justify-center bg-bg px-4 py-8'
    : 'flex flex-col items-center justify-center py-6';

  return (
    <div className={containerClasses}>
      <section
        role="alert"
        aria-live="polite"
        className="system-panel w-full space-y-5 p-6 text-center"
      >
        <div className="flex flex-col items-center gap-3">
          <HexLogo className="h-10 w-10" />
          <span
            className={`numerals inline-block rounded-[8px] border bg-surface-2 px-3 py-1 text-xs font-bold tracking-wider uppercase ${BADGE_CLASSES[tone]}`}
          >
            {badge}
          </span>
        </div>

        <div className="space-y-2">
          <h1 className="m-0 text-xl font-semibold text-text">{title}</h1>
          <p className="m-0 text-sm leading-relaxed text-text-muted">{message}</p>
        </div>

        <div className="flex flex-col gap-2.5 pt-1">
          <ActionButton action={primaryAction} primary />
          {secondaryAction ? <ActionButton action={secondaryAction} primary={false} /> : null}
        </div>

        {footer ? <div className="pt-1 text-xs text-text-muted">{footer}</div> : null}
      </section>
    </div>
  );
}
