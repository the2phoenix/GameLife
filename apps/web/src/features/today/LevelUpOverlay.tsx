import { useEffect, useState } from 'react';
import { rankLetter } from '../../core/engine';

interface LevelUpOverlayProps {
  fromLevel: number;
  toLevel: number;
  onDismiss: () => void;
}

export function LevelUpOverlay({ fromLevel, toLevel, onDismiss }: LevelUpOverlayProps) {
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const [displayLevel, setDisplayLevel] = useState(prefersReducedMotion ? toLevel : fromLevel);

  useEffect(() => {
    const dismissTimer = window.setTimeout(onDismiss, 2500);
    if (prefersReducedMotion || toLevel <= fromLevel) {
      return () => window.clearTimeout(dismissTimer);
    }

    let step = fromLevel;
    const totalSteps = Math.max(1, toLevel - fromLevel);
    const stepMs = Math.max(90, Math.floor(700 / totalSteps));
    const interval = window.setInterval(() => {
      step += 1;
      setDisplayLevel(Math.min(step, toLevel));
      if (step >= toLevel) {
        window.clearInterval(interval);
      }
    }, stepMs);

    return () => {
      window.clearTimeout(dismissTimer);
      window.clearInterval(interval);
    };
  }, [fromLevel, onDismiss, prefersReducedMotion, toLevel]);

  const rank = rankLetter(toLevel);

  return (
    <button
      type="button"
      onClick={onDismiss}
      aria-label={`Level ${toLevel} reached. Tap to continue.`}
      className="anim-fade-in fixed inset-0 z-50 flex flex-col items-center justify-center bg-bg/92 p-6 text-center backdrop-blur-sm"
    >
      <div className="relative flex flex-col items-center space-y-4">
        <div
          className="anim-glow-pulse pointer-events-none absolute inset-0 -z-10 rounded-full"
          style={{
            background: 'radial-gradient(circle, rgb(139 92 246 / 0.45) 0%, transparent 70%)',
            transform: 'scale(2.1)',
          }}
        />
        <span className="numerals rounded-[8px] border border-accent/50 bg-surface-2 px-3 py-1 text-xs font-bold tracking-[0.2em] text-accent uppercase">
          Level up
        </span>
        <span className="numerals anim-pop text-6xl font-bold text-text">{displayLevel}</span>
        <span className="numerals text-base font-semibold text-primary">Rank {rank}</span>
        <span className="pt-4 text-xs text-text-muted">Tap to continue</span>
      </div>
    </button>
  );
}
