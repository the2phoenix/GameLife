import { useState, type FormEvent } from 'react';
import { CATEGORY_COLORS } from '../../core/constants';
import { archiveCategory, saveCategory } from '../../data/repository';
import type { CategoryRow } from '../../data/types';
import { CATEGORY_ICON_OPTIONS, CategoryIcon } from '../../ui/components/CategoryIcons';

interface CategoryEditorSheetProps {
  userId: string;
  initial: CategoryRow | null;
  onClose: () => void;
  onSaved: () => void;
}

export function CategoryEditorSheet({
  userId,
  initial,
  onClose,
  onSaved,
}: CategoryEditorSheetProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [color, setColor] = useState(initial?.color ?? 0);
  const [icon, setIcon] = useState(initial?.icon ?? 'star');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 1 || trimmed.length > 30) {
      setError('Category name must be 1 to 30 characters.');
      return;
    }

    setBusy(true);
    setError(null);
    await saveCategory({
      id: initial?.id,
      userId,
      name: trimmed,
      color,
      icon,
      sortOrder: initial?.sortOrder,
    });
    setBusy(false);
    onSaved();
    onClose();
  }

  async function handleArchive() {
    if (!initial) return;
    setBusy(true);
    await archiveCategory(initial.id);
    setBusy(false);
    onSaved();
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="category-sheet-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-bg/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        onClick={(e) => e.stopPropagation()}
        className="system-panel w-full max-w-[480px] space-y-4 rounded-b-none border-b-0 p-5"
        style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
        noValidate
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="category-sheet-title" className="m-0 text-lg font-semibold text-text">
            {initial ? 'Edit category' : 'New category'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close category editor"
            className="min-h-[44px] min-w-[44px] rounded-[8px] border border-border bg-surface-2 text-sm text-text-muted"
          >
            ✕
          </button>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cat-name" className="block text-sm font-medium text-text">
            Name
          </label>
          <input
            id="cat-name"
            type="text"
            maxLength={30}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            placeholder="Body, Craft, Money…"
            className="min-h-[48px] w-full rounded-[8px] border border-border bg-surface-2 px-3 text-text"
            required
          />
          <p className="m-0 text-xs text-text-muted">
            Friends see category names on your hexagon. Avoid private details.
          </p>
        </div>

        <div className="space-y-1.5">
          <span className="block text-sm font-medium text-text">Colour</span>
          <div className="grid grid-cols-8 gap-2">
            {CATEGORY_COLORS.map((hex, index) => (
              <button
                key={hex}
                type="button"
                aria-label={`Colour ${index + 1}`}
                aria-pressed={color === index}
                onClick={() => setColor(index)}
                className={`flex min-h-[44px] items-center justify-center rounded-[8px] border ${
                  color === index ? 'border-text ring-2 ring-primary' : 'border-border'
                }`}
                style={{ backgroundColor: hex }}
              >
                {color === index ? (
                  <span className="text-xs font-bold text-bg" aria-hidden="true">
                    ✓
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block text-sm font-medium text-text">Icon</span>
          <div className="grid grid-cols-4 gap-2">
            {CATEGORY_ICON_OPTIONS.map((option) => (
              <button
                key={option.key}
                type="button"
                aria-pressed={icon === option.key}
                onClick={() => setIcon(option.key)}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-[8px] border px-2 text-xs font-medium ${
                  icon === option.key
                    ? 'border-primary bg-surface-2 text-primary'
                    : 'border-border bg-surface-2 text-text-muted'
                }`}
              >
                <CategoryIcon name={option.key} className="h-4 w-4" />
                <span>{option.label}</span>
              </button>
            ))}
          </div>
        </div>

        {error ? (
          <p
            role="alert"
            className="m-0 rounded-[8px] border border-danger/40 bg-surface-2 px-3 py-2 text-sm text-danger"
          >
            {error}
          </p>
        ) : null}

        <div className="flex gap-2 pt-1">
          {initial ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleArchive()}
              className="min-h-[44px] rounded-[8px] border border-danger/40 bg-surface-2 px-4 text-sm font-medium text-danger disabled:opacity-60"
            >
              Archive
            </button>
          ) : null}
          <button
            type="submit"
            disabled={busy}
            className="min-h-[44px] flex-1 rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg disabled:opacity-60"
          >
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
}
