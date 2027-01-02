import { useState } from 'react';

type LegalTab = 'about' | 'privacy' | 'terms';

export function LegalSheet({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<LegalTab>('about');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-sheet-title"
      className="anim-fade-in fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-bg/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="system-panel anim-slide-up max-h-[85dvh] w-full max-w-[480px] space-y-4 overflow-y-auto rounded-b-none border-b-0 p-5"
        style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="legal-sheet-title" className="m-0 text-lg font-semibold text-text">
            About · Privacy · Terms
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close legal info"
            className="min-h-[44px] min-w-[44px] rounded-[8px] border border-border bg-surface-2 text-sm text-text-muted"
          >
            ✕
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5 rounded-[10px] border border-border bg-surface p-1">
          {(['about', 'privacy', 'terms'] as const).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={tab === t}
              onClick={() => setTab(t)}
              className={`min-h-[40px] rounded-[8px] text-xs font-semibold capitalize ${
                tab === t ? 'bg-surface-2 text-primary' : 'text-text-muted'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === 'about' ? (
          <div className="space-y-2 text-sm leading-relaxed text-text-muted">
            <p className="m-0">
              <strong className="text-text">Gamelife</strong> is a free, offline-first web app for
              turning personal goals into daily inputs with XP, levels, streaks, and an adaptive
              hexagon.
            </p>
            <p className="m-0">No ads, no paid tiers, no third-party analytics trackers.</p>
          </div>
        ) : tab === 'privacy' ? (
          <div className="space-y-2 text-sm leading-relaxed text-text-muted">
            <p className="m-0">
              <strong className="text-text">What we store:</strong> your auth email (never shown to
              other users), chosen nickname, categories, goals, trackables, log events, and weekly
              reviews.
            </p>
            <p className="m-0">
              <strong className="text-text">Who sees it:</strong> only you can read your goals,
              trackables, values, and notes. Accepted friends see nickname, level, rank, streak,
              category names with 30-day scores, and generic achievement names.
            </p>
            <p className="m-0">
              <strong className="text-text">Third-party calls:</strong> only Supabase (auth &
              database), Cloudflare Turnstile (auth spam check), and Have I Been Pwned range API
              (first 5 chars of SHA-1 hash on signup). Fonts are self-hosted.
            </p>
            <p className="m-0">
              <strong className="text-text">Delete anytime:</strong> use Delete account in Me to
              remove all server and local data immediately.
            </p>
          </div>
        ) : (
          <div className="space-y-2 text-sm leading-relaxed text-text-muted">
            <p className="m-0">
              <strong className="text-text">18+ only:</strong> Gamelife is intended for users aged
              18 and older.
            </p>
            <p className="m-0">
              Data is self-reported for personal accountability and friendly competition. Nothing of
              monetary value is tied to leaderboard rank.
            </p>
            <p className="m-0">
              Provided as-is on free infrastructure. Export your JSON backup regularly to keep a
              personal copy.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
