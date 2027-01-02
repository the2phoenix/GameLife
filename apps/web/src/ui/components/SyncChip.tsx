import { useState } from 'react';
import { dismissRejected } from '../../data/repository';
import { useSync } from '../../data/useSync';

export function SyncChip() {
  const { status, syncing, pendingCount, rejected, lastError, lastSyncAt, syncNow } = useSync();
  const [open, setOpen] = useState(false);

  const label =
    status === 'attention'
      ? 'Needs attention'
      : status === 'offline'
        ? 'Offline'
        : status === 'pending'
          ? `${pendingCount} pending`
          : syncing
            ? 'Syncing…'
            : 'Synced';

  const colorClass =
    status === 'attention'
      ? 'border-danger/50 text-danger'
      : status === 'offline'
        ? 'border-border text-text-muted'
        : status === 'pending'
          ? 'border-warning/50 text-warning'
          : 'border-success/40 text-success';

  const symbol =
    status === 'attention' ? '⚠' : status === 'offline' ? '○' : status === 'pending' ? '◔' : '●';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Sync status: ${label}`}
        className={`numerals inline-flex min-h-[44px] items-center gap-1.5 rounded-[8px] border bg-surface-2 px-2.5 text-xs font-medium ${colorClass}`}
      >
        <span aria-hidden="true">{symbol}</span>
        <span>{label}</span>
      </button>

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sync-sheet-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-bg/75 backdrop-blur-xs"
          onClick={() => setOpen(false)}
        >
          <div
            className="system-panel w-full max-w-[480px] space-y-4 rounded-b-none border-b-0 p-5"
            style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="sync-sheet-title" className="m-0 text-lg font-semibold text-text">
                Sync status
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-[8px] border border-border bg-surface-2 text-sm text-text-muted"
                aria-label="Close sync details"
              >
                ✕
              </button>
            </div>

            <div className="space-y-1 text-sm">
              <p className="m-0 text-text">
                State: <span className={`font-semibold ${colorClass}`}>{label}</span>
              </p>
              <p className="m-0 text-text-muted">
                Pending changes: <span className="numerals text-text">{pendingCount}</span>
              </p>
              <p className="m-0 text-text-muted">
                Last synced:{' '}
                <span className="numerals text-text">
                  {lastSyncAt ? new Date(lastSyncAt).toLocaleString() : 'Not yet'}
                </span>
              </p>
            </div>

            {lastError ? (
              <p className="m-0 rounded-[8px] border border-warning/40 bg-surface-2 px-3 py-2 text-xs text-warning">
                {lastError}
              </p>
            ) : null}

            {rejected.length > 0 ? (
              <div className="space-y-2">
                <h3 className="m-0 text-sm font-semibold text-danger">
                  Rejected events ({rejected.length})
                </h3>
                <ul className="m-0 max-h-48 list-none space-y-2 overflow-y-auto p-0">
                  {rejected.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-start justify-between gap-2 rounded-[8px] border border-danger/30 bg-surface-2 p-2.5 text-xs"
                    >
                      <span className="break-words text-text-muted">{item.reason}</span>
                      <button
                        type="button"
                        onClick={() => void dismissRejected(item.id)}
                        className="min-h-[36px] shrink-0 rounded-[8px] border border-border px-2 text-text"
                      >
                        Dismiss
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <button
              type="button"
              disabled={syncing || status === 'offline'}
              onClick={() => void syncNow(true)}
              className="min-h-[44px] w-full rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg disabled:opacity-60"
            >
              {syncing ? 'Syncing…' : status === 'offline' ? 'Waiting for network' : 'Sync now'}
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
