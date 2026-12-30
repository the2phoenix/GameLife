# Gamelife: UI and UX Specification

Visual direction **A, "System"**: a dark, near-black interface with electric-blue glow, thin bordered panels and monospace numerals. It should feel like a status screen from a game, while staying fast and readable. Part of the Gamelife spec set (see prd.md, features.md, wireframe.md).

---

## 1. Design principles

1. **Log first, look later.** Today opens on the things to log. Charts are one tab away.
2. **Feedback within 100 ms.** Every tap changes something visible at once (state, number, ring).
3. **Calm, not cruel.** Misses are "recovery quests", never "you failed". No red walls of shame.
4. **Information never by colour alone.** Every state has an icon or label as well as colour.
5. **Dense but legible.** Panels are small and bordered, but text never goes under 14 px and touch targets never under 44 px.

## 2. Design tokens

### 2.1 Colour (dark theme, default)

| Token | Hex | Use |
|---|---|---|
| bg | #05070D | App background |
| surface | #0B1020 | Panels and cards |
| surface-2 | #111A33 | Raised elements, inputs |
| border | #1B2A4A | 1 px panel borders |
| text | #E6ECFF | Primary text (contrast about 15:1 on bg) |
| text-muted | #8FA0C8 | Secondary text (4.5:1 or better on surface) |
| primary | #3DA9FF | Actions, active tab, hexagon fill |
| accent | #8B5CF6 | XP bar, level-up, rank accents |
| success | #22D3A6 | Target reached, counted day |
| warning | #F5B342 | Floor only, grace day used, pending sync |
| danger | #FF5C7A | Destructive actions, errors |

Rules:
- Glow is a 0 to 12 px blur of primary at 25 to 40% opacity, used only on the active element and the hexagon polygon.
- Category colours come from 8 fixed hues that stay distinguishable for colour-blind users (blue, orange, teal, magenta, yellow, violet, green, red-pink). Each category also has an icon.
- Light theme is a v1.1 item (ST-07). Tokens must be CSS variables so it can be added without touching components.

### 2.2 Typography

| Role | Font | Size / weight |
|---|---|---|
| UI text | Inter (self-hosted, variable) | 14 to 16 px, 400/500 |
| Numerals, XP, levels, timers | JetBrains Mono (self-hosted) | 14 to 32 px, 500/700 |
| Headings | Inter | 20 / 24 px, 600 |
| Hero numbers (level) | JetBrains Mono | 40 px, 700 |

Fonts are self-hosted and subset to Latin (no Google Fonts requests, for privacy and offline use). `font-display: swap`. Tabular numerals on for all counters.

### 2.3 Spacing, shape, elevation

- Spacing scale: 4, 8, 12, 16, 24, 32. Screen padding 16.
- Radius: 12 for panels, 8 for buttons and chips, full for avatars.
- Panels: 1 px border, no heavy shadows. Corner "tick" accents are optional decoration.
- Touch targets 44 × 44 px or larger, with 8 px or more between neighbouring targets.

### 2.4 Motion

| Event | Motion | Duration |
|---|---|---|
| Tick | Check draws in, panel border flashes success | 180 ms |
| Counter | Number rolls, tiny pulse | 120 ms |
| XP gain | "+20 XP" floats up and fades | 600 ms |
| Tier reached | Ring around the trackable fills | 300 ms |
| Level up | Full-screen panel, number counts up, glow burst | 2.5 s max, skippable |
| Day closed | Summary slides up | 300 ms |
| Hexagon change | Polygon morphs to new values | 400 ms |

With `prefers-reduced-motion`, all of these become instant state changes and the level-up becomes a static panel. Animations use only `transform` and `opacity`.

## 3. Navigation

Five bottom tabs, always visible, labelled (icon plus text):

| Tab | Purpose |
|---|---|
| Today | Log, see the day's progress, bad-day mode |
| Progress | Hexagon, line graphs, weekly review |
| Goals | Categories, goals, trackables, management |
| Circle | Leaderboard and friends |
| Me | Profile, level, achievements, settings, export, help |

Rules: Today is the default tab. Each tab remembers its scroll position. The back gesture closes sheets before it leaves a screen. The tab bar respects the iOS home-indicator safe area.

## 4. Screens

### 4.1 Today
- Header: date, sync chip (Synced, N pending, Offline), XP bar for the current level.
- Day progress: "3 of 5 core floors met" as a segmented ring.
- Trackable rows grouped by category, with category icon and colour. Each row shows name, state (none, floor, target, stretch) as three small pips plus an icon, and its control (tick button, ± stepper, or number field).
- Bad-day toggle (LG-05) collapses the list to core floor items only.
- Streak flame and "recovery quest" banner when active.
- Row tap opens the detail sheet (history, edit, backdate).

### 4.2 Number entry sheet
Bottom sheet with a large numeric keypad area, unit label, last value as a hint, backdate chip (default Today) and a Save button. Out-of-range values show an inline message and block Save.

### 4.3 Progress
- Segmented control: Hexagon | Lines.
- Hexagon: polygon with category icons at the vertices, score labels at 0, 50 and 100%, tap an axis for the detail sheet. A table-view toggle ("Show as table") sits beside the chart.
- Lines: pick a number trackable, 7 / 30 / 90 day chips, target as a dashed line.
- Weekly review card above the charts on review day.

### 4.4 Goals
- Category list with colour, icon, level, active goals count.
- Goal card: title, type badge, progress bar, deadline countdown.
- "+" opens the goal wizard (5 steps). Starter packs are offered when the list is empty.

### 4.5 Circle
- Two sub-tabs: **Leaderboard** and **Friends**.
- Leaderboard: scope tabs (Global, Friends), period chips (All-time, Month, Week), podium for the top three, list, own row pinned. See features.md section 11.
- Friends: friend list with level, streak, a pending-requests badge, invite-code generate and redeem.
- Friend view (sheet or page): hexagon, level and rank letter, streak, achievements. Nothing else.

### 4.6 Me
Avatar, nickname, rank letter and level, XP to next level, achievements grid (locked ones greyed with the rule shown), weekly reviews, settings (timezone, week start, sound, vibration, leaderboard visibility, MFA, sessions), export and import, help, legal, delete account.

### 4.7 Special screens
- **Level up:** large level number counts up, rank letter, a short line ("Level 7 reached"). Tap to dismiss.
- **Day closed:** XP gained, streak, new achievements, a single "Done" button.
- **Welcome and onboarding:** see section 5.
- **Install screen (iOS):** three illustrated steps, shown only in Safari when not installed.

## 5. Onboarding flow

Goal: first log in under 2 minutes of real time on the signup path (ON-08).

1. **Welcome:** one sentence of value, "Try demo" and "Get started".
2. **Demo (optional):** the app opens on a demo account with 14 days of data and a filled hexagon, and a "Start for real" button.
3. **Sign in:** Google or email. Nickname.
4. **Pick a starter pack** (or "start empty"): Fit and Strong, Founder, Student, Mind and Spirit. Categories and trackables are created and are all editable.
5. **Tune:** each trackable shows floor and target with sensible defaults. One screen, skippable.
6. **First log:** the app drops the user on Today with one coach mark pointing at the first trackable. Logging it completes onboarding.
7. **Tour:** three more skippable coach marks appear over the first days (hexagon, Circle, review).

Install prompt: on Android, the native install banner is offered after the first log. On iOS, the install screen appears after the first log, since push and storage behave better when installed.

## 6. Key flows

**Log a tick:** Today, tap the row's check. Result: border flash, pips fill, "+20 XP" (floor and target are the same for a tick), the day ring updates. Undo toast for 10 seconds.

**Log a number:** tap the row, enter the value, Save. If the value reaches the target, the tier ring fills and XP appears.

**Backdate:** row detail, date chip, pick a day up to 7 days back. The sheet shows "XP x1.0" or "XP x0.5" before saving.

**Streak break:** the next-day open shows "Grace day used" (warning). If the second miss lands, a calm banner says "Streak reset. Recovery quest available." Best streak stays visible.

**Add a friend:** Circle, Friends, "Invite", the share sheet. The other person enters the code under "Add friend". Pending, then accepted.

## 7. States and feedback

| State | Treatment |
|---|---|
| Empty | One illustration-free message and a single button ("Add your first trackable") |
| Loading | Skeleton panels, never a blank screen. Local data renders first. |
| Offline | Sync chip shows "Offline". Everything keeps working. |
| Pending sync | Chip shows "N pending" in warning colour, plus a small clock icon on affected rows |
| Rejected event | Chip shows "Needs attention". Tapping it lists the events and the reason. |
| Error | Plain sentence plus one action ("Try again"). No error codes shown. |
| Destructive | A confirmation sheet that names what will be lost. Account deletion needs the nickname typed. |

## 8. Copy tone

- Short, direct, game-flavoured but not childish. Verbs first ("Log", "Add", "Start").
- Misses: "Grace day used", "Recovery quest". Never "failed", "lazy" or "streak lost forever".
- Achievements: the name plus the rule in plain words.
- Numbers always have units.
- Examples: "Floor met. Target in 20 minutes more." "+30 XP". "Day closed. 5 of 5."

## 9. Accessibility

- WCAG AA contrast for all text and for chart lines and axes against the background.
- Every icon-only button has an accessible name. Tab bar items have visible labels.
- Focus order follows reading order. Visible focus ring (2 px primary) on all focusable elements.
- Charts have a table alternative (PG-05) and a one-sentence text summary readable by screen readers ("Body is strongest at 82%, Money weakest at 31%").
- Status is conveyed by icon and text as well as colour.
- Supports system text size up to 200% without clipping. Layouts use rem and wrap.
- `prefers-reduced-motion` and `prefers-contrast` are respected.

## 10. Platform specifics

**iOS (installed PWA)**
- Use `env(safe-area-inset-*)` for the tab bar and sheets. Use `100dvh` rather than `100vh`.
- Inputs use at least 16 px text so Safari does not zoom.
- `apple-touch-icon` 180 px, splash colour matched to the background, `viewport-fit=cover`.
- No vibration (not supported). No push in v1.
- The status bar style is `black-translucent`.
- Warn users that storage in Safari is separate from the installed app, so they must sign in again after installing.

**Android (PWA now, wrapper later)**
- Maskable icon, themed address bar colour, vibration on tier reached if enabled.

**Desktop**
- Layout caps at 480 px wide and centres, with the tab bar at the bottom of that column. A real desktop layout is out of scope.

## 11. Performance budgets

| Metric | Budget |
|---|---|
| JavaScript, initial route (gzip) | 200 KB or less |
| Fonts | 2 weights of Inter and 1 of JetBrains Mono, subset, 100 KB total or less |
| First interactive (mid-range Android, warm) | 1 s or less |
| Tap to visible response | 100 ms or less |
| Chart render | 100 ms or less for 90 days of data |
| Lighthouse | Performance 90 or more, Accessibility 95 or more, PWA pass |

Charts are lazy-loaded. Heavy screens (Progress) are code-split.

## 12. Privacy and trackers

No third-party analytics, no ad or social SDKs, no remote fonts. The only third-party browser request is the Cloudflare Turnstile widget on auth screens.