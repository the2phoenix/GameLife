import { useEffect } from 'react';

export interface UndoToastItem {
  id: string;
  label: string;
  xpDelta: number;
  eventId: string;
}

interface UndoToastProps {
  item: UndoToastItem | null;
  onUndo: (item: UndoToastItem) => void;
  onDismiss: () => void;
}

export function UndoToast({ item, onUndo, onDismiss }: UndoToastProps) {
  useEffect(() => {
    if (!item) return;
    const timer = window.setTimeout(onDismiss, 10_000);
    return () => window.clearTimeout(timer);
  }, [item, onDismiss]);

  if (!item) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="system-panel anim-slide-up fixed right-4 bottom-20 left-4 z-50 mx-auto flex max-w-[448px] items-center justify-between gap-3 border-success/40 px-4 py-2.5"
      style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="min-w-0 text-sm">
        <span className="truncate font-medium text-text">{item.label}</span>
        {item.xpDelta > 0 ? (
          <span className="numerals ml-2 font-bold text-success">+{item.xpDelta} XP</span>
        ) : item.xpDelta < 0 ? (
          <span className="numerals ml-2 font-bold text-warning">{item.xpDelta} XP</span>
        ) : null}
      </div>
      <button
        type="button"
        onClick={() => onUndo(item)}
        className="min-h-[44px] shrink-0 rounded-[8px] border border-primary/50 bg-surface-2 px-3 text-xs font-semibold text-primary"
      >
        Undo
      </button>
    </div>
  );
}
