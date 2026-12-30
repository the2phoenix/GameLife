interface IconProps {
  className?: string;
}

const baseProps = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

export function TodayIcon({ className = 'h-5 w-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...baseProps}>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M8.5 12.5l2.5 2.5 4.5-5" />
    </svg>
  );
}

export function ProgressIcon({ className = 'h-5 w-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...baseProps}>
      <polygon points="12 3 20 7.5 20 16.5 12 21 4 16.5 4 7.5" />
      <polygon points="12 7.5 16 10 16 14 12 16.5 8 14 8 10" />
    </svg>
  );
}

export function GoalsIcon({ className = 'h-5 w-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...baseProps}>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function CircleIcon({ className = 'h-5 w-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...baseProps}>
      <circle cx="9" cy="9" r="3.2" />
      <path d="M3.5 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5" />
      <circle cx="16.5" cy="9.5" r="2.3" />
      <path d="M16.5 14.5c2.2 0 4 1.4 4 4" />
    </svg>
  );
}

export function MeIcon({ className = 'h-5 w-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...baseProps}>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 19.5c0-3.5 3.1-6 7-6s7 2.5 7 6" />
    </svg>
  );
}

export function HexLogo({ className = 'h-6 w-6' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <polygon
        points="12 2 20.5 7 20.5 17 12 22 3.5 17 3.5 7"
        stroke="var(--color-primary)"
        strokeWidth="2"
        fill="rgb(61 169 255 / 0.14)"
      />
      <polygon
        points="12 6.5 16.5 9.2 16.5 14.8 12 17.5 7.5 14.8 7.5 9.2"
        stroke="var(--color-accent)"
        strokeWidth="1.5"
        fill="rgb(139 92 246 / 0.18)"
      />
    </svg>
  );
}
