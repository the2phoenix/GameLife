import { useRef, useState, type ChangeEvent } from 'react';
import {
  buildJsonExport,
  eventsToCsv,
  importBackupJson,
  triggerFileDownload,
  validateImportPayload,
} from '../../data/exportImport';
import { useSync } from '../../data/useSync';
import { useAuth } from '../auth';

interface DataSheetProps {
  onClose: () => void;
}

export function DataSheet({ onClose }: DataSheetProps) {
  const { user } = useAuth();
  const { syncNow } = useSync();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleExportJson() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const payload = await buildJsonExport();
      const date = new Date().toISOString().slice(0, 10);
      triggerFileDownload(
        `gamelife-export-${date}.json`,
        JSON.stringify(payload, null, 2),
        'application/json',
      );
      setNotice('JSON export downloaded.');
    } catch {
      setError('Could not export JSON data.');
    } finally {
      setBusy(false);
    }
  }

  async function handleExportCsv() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const payload = await buildJsonExport();
      const date = new Date().toISOString().slice(0, 10);
      triggerFileDownload(`gamelife-events-${date}.csv`, eventsToCsv(payload.events), 'text/csv');
      setNotice('CSV export downloaded.');
    } catch {
      setError('Could not export CSV logs.');
    } finally {
      setBusy(false);
    }
  }

  async function handleImportChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !user) return;

    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const validated = validateImportPayload(parsed);
      const summary = await importBackupJson(validated, user.id);
      setNotice(
        `Imported ${summary.categories} categories, ${summary.goals} goals, ${summary.trackables} trackables, ${summary.events} new events, and ${summary.reviews} reviews.`,
      );
      void syncNow(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not import that file.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="data-sheet-title"
      className="anim-fade-in fixed inset-0 z-50 flex items-end justify-center bg-bg/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="system-panel anim-slide-up w-full max-w-[480px] space-y-3 rounded-b-none border-b-0 p-5"
        style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="data-sheet-title" className="m-0 text-lg font-semibold text-text">
            Your data
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close data sheet"
            className="min-h-[44px] min-w-[44px] rounded-[8px] border border-border bg-surface-2 text-sm text-text-muted"
          >
            ✕
          </button>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleExportJson()}
          className="min-h-[44px] w-full rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg disabled:opacity-60"
        >
          Export everything (JSON)
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleExportCsv()}
          className="min-h-[44px] w-full rounded-[8px] border border-border bg-surface-2 px-4 text-sm font-medium text-text disabled:opacity-60"
        >
          Export logs (CSV)
        </button>

        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          onChange={(e) => void handleImportChange(e)}
          className="hidden"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
          className="min-h-[44px] w-full rounded-[8px] border border-primary/50 bg-surface-2 px-4 text-sm font-medium text-primary disabled:opacity-60"
        >
          Import from a Gamelife export
        </button>

        <p className="m-0 text-center text-xs text-text-muted">
          Import is safe to repeat (idempotent by event ID, max 20,000 events).
        </p>

        {error ? (
          <p role="alert" className="m-0 rounded-[8px] border border-danger/40 bg-surface-2 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p role="status" className="m-0 rounded-[8px] border border-success/40 bg-surface-2 px-3 py-2 text-sm text-success">
            {notice}
          </p>
        ) : null}
      </div>
    </div>
  );
}
