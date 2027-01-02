import { useState } from 'react';

const TOUR_STEPS = [
  {
    title: 'Today',
    body: 'This is home base. Only the daily inputs you control earn XP — never outcomes.',
  },
  {
    title: 'Fast logging',
    body: 'One tap for ticks, ±1 for counters, and a quick sheet for numbers. Everything works offline too.',
  },
  {
    title: 'Your Hexagon',
    body: 'Each category becomes an axis on Progress. Balance keeps every area strong over 30 days.',
  },
  {
    title: 'Circle (private goals)',
    body: 'Friends see your level, streak, and hexagon shape — never your goal text, trackable names, or values.',
  },
] as const;

interface TourOverlayProps {
  onDone: () => void;
}

export function TourOverlay({ onDone }: TourOverlayProps) {
  const [step, setStep] = useState(0);
  const current = TOUR_STEPS[step]!;
  const isLast = step === TOUR_STEPS.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tour-title"
      className="anim-fade-in fixed inset-0 z-50 flex items-center justify-center bg-bg/80 p-4 backdrop-blur-xs"
    >
      <div className="system-panel anim-slide-up w-full max-w-[380px] space-y-4 border-primary/50 p-5">
        <div className="flex items-center justify-between">
          <span className="numerals rounded-[8px] border border-primary/40 bg-surface-2 px-2.5 py-0.5 text-xs font-bold text-primary">
            {step + 1} / {TOUR_STEPS.length}
          </span>
          <button
            type="button"
            onClick={onDone}
            className="min-h-[36px] rounded-[8px] px-2 text-xs text-text-muted hover:text-text"
          >
            Skip
          </button>
        </div>

        <div className="space-y-1.5">
          <h2 id="tour-title" className="m-0 text-lg font-semibold text-text">
            {current.title}
          </h2>
          <p className="m-0 text-sm leading-relaxed text-text-muted">{current.body}</p>
        </div>

        <div className="flex gap-2 pt-1">
          {step > 0 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="min-h-[44px] rounded-[8px] border border-border bg-surface-2 px-4 text-sm font-medium text-text"
            >
              Back
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => (isLast ? onDone() : setStep((s) => s + 1))}
            className="min-h-[44px] flex-1 rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg"
          >
            {isLast ? 'Start logging' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}
