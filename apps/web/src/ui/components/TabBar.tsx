import { NavLink } from 'react-router-dom';
import { CircleIcon, GoalsIcon, MeIcon, ProgressIcon, TodayIcon } from './Icons';

const TABS = [
  { to: '/', label: 'Today', Icon: TodayIcon, end: true },
  { to: '/progress', label: 'Progress', Icon: ProgressIcon, end: false },
  { to: '/goals', label: 'Goals', Icon: GoalsIcon, end: false },
  { to: '/circle', label: 'Circle', Icon: CircleIcon, end: false },
  { to: '/me', label: 'Me', Icon: MeIcon, end: false },
] as const;

export function TabBar() {
  return (
    <nav
      aria-label="Main navigation"
      className="fixed bottom-0 left-1/2 z-40 w-full max-w-[480px] -translate-x-1/2 border-t border-border bg-surface/95 backdrop-blur"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <ul className="m-0 grid list-none grid-cols-5 p-0">
        {TABS.map(({ to, label, Icon, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                [
                  'flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-xs font-medium transition-colors',
                  isActive ? 'text-primary' : 'text-text-muted hover:text-text',
                ].join(' ')
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className="flex h-7 w-7 items-center justify-center rounded-lg"
                    style={isActive ? { boxShadow: 'var(--glow-primary)' } : undefined}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
