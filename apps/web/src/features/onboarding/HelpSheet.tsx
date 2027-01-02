import { useState } from 'react';

export const HELP_TOPICS = {
  today: {
    title: 'How Today & XP work',
    lines: [
      'Every trackable has a Floor (bad-day minimum), Target, and optional Stretch.',
      'Each tier hit awards 10 XP × effort weight (1–3) × backfill multiplier (daily cap 500 XP).',
      'Backdated logs earn 100% within 48 hours, 50% up to 7 days, and 0% after.',
      'A day counts for your streak once every scheduled core trackable meets its floor.',
    ],
  },
  progress: {
    title: 'How the Hexagon works',
    lines: [
      'Each active category becomes one axis (3–8 axes; fewer than 3 shows bars).',
      'Score is 30-day consistency: Target or Stretch = 100%, Floor only = 50%, missed = 0%.',
      'Scores are weighted by effort weight. Rest days and days before creation are excluded.',
      'For the first 3 days of logging, the chart shows a calibrating outline.',
    ],
  },
  goals: {
    title: 'Categories, Goals & Trackables',
    lines: [
      'Categories are life areas (3–8). Their names appear on your friend hexagon.',
      'Goals define outcomes you care about — their text stays completely private.',
      'Trackables are the daily inputs linked to goals that actually earn XP.',
      'Archiving keeps all your history intact.',
    ],
  },
} as const;

export type HelpTopicKey = keyof typeof HELP_TOPICS;

export function HelpButton({ topic }: { topic: HelpTopicKey }) {
  const [open, setOpen] = useState(false);
  const content = HELP_TOPICS[topic];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Help: ${content.title}`}
        className="numerals inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-[8px] border border-border bg-surface-2 text-sm font-bold text-text-muted hover:border-primary/50 hover:text-primary"
      >
        ?
      </button>

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="help-sheet-title"
          className="anim-fade-in fixed inset-0 z-50 flex items-end justify-center bg-bg/75 backdrop-blur-xs"
          onClick={() => setOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="system-panel anim-slide-up w-full max-w-[480px] space-y-3 rounded-b-none border-b-0 p-5"
            style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="help-sheet-title" className="m-0 text-lg font-semibold text-text">
                {content.title}
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close help"
                className="min-h-[44px] min-w-[44px] rounded-[8px] border border-border bg-surface-2 text-sm text-text-muted"
              >
                ✕
              </button>
            </div>
            <ul className="m-0 list-none space-y-2 p-0 text-sm leading-relaxed text-text-muted">
              {content.lines.map((line) => (
                <li key={line} className="rounded-[8px] border border-border bg-surface-2 px-3 py-2">
                  {line}
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="min-h-[44px] w-full rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg"
            >
              Got it
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
