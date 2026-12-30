# Gamelife: Architecture

Goal: run at **zero cost** and serve up to **about 50 users with no change to the architecture**. Part of the Gamelife spec set (see prd.md, trd.md, cybersecurity.md).

---

## 1. System overview

```
 Phone / laptop (installed PWA)                     Cloud (free tiers)
┌────────────────────────────────┐          ┌───────────────────────────────┐
│ React + Vite + TypeScript      │          │ Cloudflare Pages              │
│  UI · charts · XP preview      │◄─────────│  static files + security hdrs │
│                                │  HTTPS   └───────────────────────────────┘
│ Service worker (Workbox)       │
│  app shell cache, offline      │          ┌───────────────────────────────┐
│                                │          │ Supabase (free plan)          │
│ Dexie / IndexedDB              │  HTTPS   │  Auth (Google, email, TOTP)   │
│  local copy of all user data   │◄────────►│  Postgres + RLS               │
│  outbox of unsent events       │  REST/   │  SQL functions (RPC)          │
│                                │  RPC     │   · triggers compute XP       │
└────────────────────────────────┘          │   · leaderboard, friend views │
                                            └───────────────────────────────┘
                                                        ▲
 GitHub (free)                                          │
┌────────────────────────────────┐                      │
│ Repo · Actions                 │──────────────────────┘
│  CI: tests, RLS lint, build    │  keep-alive ping (every few days)
│  keep-alive · weekly encrypted │  weekly encrypted backup to a
│  backup                        │  private repo
└────────────────────────────────┘

 Dev laptop: Docker (Supabase CLI local stack) · Tailscale (test on real phones)
 Cloudflare Turnstile (CAPTCHA widget on sign-up, sign-in, reset)
```

## 2. Components

| Component | Role | Why this one |
|---|---|---|
| React + Vite + TypeScript | UI | Fast, huge ecosystem, works well with AI-assisted coding |
| Tailwind | Styling and tokens | Matches the design tokens in ui-ux.md |
| Dexie (IndexedDB) | Local database and outbox | Offline-first, simple API |
| Chart.js | Radar (hexagon) and line charts | Small, canvas-based, built-in radar type |
| vite-plugin-pwa (Workbox) | Manifest, service worker, update prompt | Standard PWA tooling |
| Supabase free plan | Auth, Postgres, RLS, RPC | Real SQL, row-level security, 50,000 monthly active users on the free plan |
| Cloudflare Pages | Static hosting, headers (CSP) | Free, custom headers supported; GitHub Pages is the fallback (it cannot set headers) |
| GitHub Actions | CI, keep-alive, backups | Free for the repo sizes involved (check the minute allowance for private repos) |
| Cloudflare Turnstile | CAPTCHA | Free |
| Docker + Supabase CLI | Local dev database, migrations, database tests | Same stack as production on the laptop |
| Tailscale | Test the dev server on real phones | Free personal plan. Development only. |

## 3. Core idea: local-first with an event log

1. Every user action that records progress is an **event**: a row with a client-generated UUID, the trackable, the value and the time. Events are never edited or deleted. A correction is a new "void" event.
2. The app writes the event to **IndexedDB first** and shows the result at once (optimistic XP and hexagon).
3. A **sync loop** sends unsent events to the server in batches. Because each event has a unique ID, the server ignores duplicates, so retrying is always safe.
4. The server **computes XP, streaks and levels** with database triggers and functions. The client never decides what counts.
5. The client **pulls** changes from the server by cursor and updates its local copy. The server's numbers win.
6. Configuration data (categories, goals, trackables, settings) is small. It is synced with last-write-wins by `updated_at`.

Why not a sync engine such as PowerSync: at this size an append-only log and a cursor are enough, and the free cloud tier of such services has limits (for example, projects deactivate after inactivity). It can be revisited if more than 50 users arrive.

### 3.1 Data flow: logging a tick offline

```
tap ✓ ─► write event to Dexie ─► update UI (pips, XP preview)
                │
          (no network)
                │
 outbox grows ──┴── network returns / app opens / every 60 s
                │
                ▼
      POST batch (≤ 50 events)  ──►  server trigger validates, rate-checks,
                                      scores, updates day results and stats
                │
                ◄── pull changes since cursor ──  server XP replaces preview
```

### 3.2 Read paths

| Need | Path |
|---|---|
| Own data (Today, Progress, Goals) | Local Dexie (instant, offline) |
| Leaderboard | RPC `get_leaderboard(scope, period, limit)` |
| Friend view | RPC `get_friend_progress(friend_id)`, which returns aggregates only |
| Friend list and requests | RPCs and own-row queries |

The browser never reads another user's tables. All cross-user data passes through security-definer functions that return a fixed, minimal shape (see cybersecurity.md).

No Realtime subscription in v1: polling when the app opens, on visibility change and every 60 seconds keeps connection counts and complexity low.

## 4. Repository layout

```
gamelife/
├─ apps/web/               React PWA
│  ├─ src/
│  │  ├─ features/         today, progress, goals, circle, me, onboarding
│  │  ├─ core/             xp, levels, streaks, hexagon (pure functions)
│  │  ├─ data/             dexie schema, outbox, sync loop, supabase client
│  │  ├─ ui/               design-system components and tokens
│  │  └─ main.tsx
│  ├─ public/              icons, manifest assets, _headers
│  └─ vite.config.ts
├─ supabase/
│  ├─ migrations/          timestamped SQL (schema, functions, policies)
│  ├─ tests/               pgTAP tests (RLS, XP, streaks)
│  └─ config.toml
├─ tests/                  parity vectors (shared JSON), Playwright e2e
├─ docs/                   the nine spec files
├─ .github/workflows/      ci.yml, keepalive.yml, backup.yml
└─ README.md
```

The pure functions in `core/` are the client mirror of the server's SQL. They share test vectors (see trd.md) so the two cannot drift silently.

## 5. Capacity and limits

Free-plan numbers below come from the vendors' published pages at the time of research. Re-check before relying on them.

| Resource | Free limit | Expected use at 50 active users | Headroom |
|---|---|---|---|
| Auth monthly active users | 50,000 | 50 | Huge |
| Database size | 500 MB | About 150 to 200 MB per year (see below) | About 2.5 years |
| Egress | 5 GB a month | Well under 1 GB (small JSON, local-first reads) | Large |
| Active projects | 2 | 2 (dev and production). Dev runs locally in Docker. | At limit, so keep dev local |
| Pause policy | Pauses after 1 week of low activity | Keep-alive ping every few days | Mitigated |
| Backups | None automatic | Weekly encrypted export | Mitigated |

**Database sizing:** 50 users × about 30 events a day ≈ 550,000 rows a year. At roughly 250 to 350 bytes per row including indexes, plus XP ledger and day-result rows, the total is about 150 to 200 MB a year. That is about 2.5 years before the 500 MB limit.

**Retention:** events older than 18 months are exported to a file and removed from the hot table. XP totals live in `user_stats` and `xp_ledger`, so history stays correct.

**Tripwires (act when any is hit):**

| Tripwire | Action |
|---|---|
| Database size at 350 MB | Run the archive job, review indexes |
| Egress at 3 GB in a month | Reduce polling, cache leaderboard responses |
| More than 40 monthly active users | Plan the next tier or a self-hosted migration (this doc, section 8) |
| Auth emails failing | Move to custom SMTP or Google-only sign-in |

## 6. Environments

| Env | Where | Data |
|---|---|---|
| Local dev | Docker (Supabase CLI), Vite dev server | Seed data only |
| Phone testing | Same dev server reached through Tailscale (HTTPS) | Seed data |
| Production | Cloudflare Pages and the Supabase production project | Real users |

Production is never the laptop: a sleeping laptop breaks sync, strangers cannot join a personal tailnet, and the free Tailscale plan is for personal, non-commercial use. A coding agent works only against the local or dev stack and never has production owner credentials.

## 7. Cost ledger

| Item | Cost |
|---|---|
| Supabase free plan | $0 |
| Cloudflare Pages and Turnstile | $0 |
| GitHub repo and Actions (within the allowance) | $0 |
| Domain | $0 (use the free `*.pages.dev` address) |
| Docker, Tailscale personal | $0 |
| Auth email (custom SMTP) | $0 if a provider free tier is used, otherwise Google-only sign-in |
| Apple developer account | Not used (no native iOS) |
| **Total** | **$0** |

## 8. Decisions (ADR style)

| # | Decision | Reason | Revisit when |
|---|---|---|---|
| A1 | PWA first, Android wrapper later | One codebase, zero cost, works on iPhone | Native iOS becomes affordable |
| A2 | Supabase over Firebase | Real SQL, row-level security, leaderboards are natural queries. Firebase's free plan has no server functions. | Free limits change |
| A3 | Supabase over AWS Amplify Gen 3 | Amplify's free tier hard-pauses at limits, idles pause after 7 days, and the platform is new (the free-tier figures I found come from a third-party article and are unverified) | AWS publishes a stable free tier |
| A4 | Cloudflare Pages over GitHub Pages | Can set a strict CSP and other headers | Never, unless the limit changes |
| A5 | Event log and outbox instead of PowerSync | Simpler, no extra vendor, fits 50 users | More than 50 users or multi-device conflicts become common |
| A6 | Server-side XP | The leaderboard cannot be edited from the browser | Never |
| A7 | No Realtime in v1 | Fewer moving parts and connections | Users ask for live updates |
| A8 | Cloudflare D1 not used | 500 MB per database and daily limits, and it would split auth from data | Not needed |
| A9 | Laptop is development-only | Availability and licence reasons above | Never |

## 9. Growth path beyond 50 users

1. Upgrade Supabase to Pro (a paid step the owner would choose then), or self-host the same Postgres on a small server.
2. Because all data is plain Postgres and all logic is SQL migrations, either move requires no app rewrite.
3. Add pg_cron jobs for refreshing stats if not already enabled.

## 10. Sources used for the numbers

Supabase pricing and platform limits; Supabase Auth MFA, CAPTCHA and password docs; Cloudflare Pages and Turnstile docs; Tailscale pricing and terms; Apple's documentation on web push and installed web apps; PowerSync free-tier notes; an article describing the 2026 AWS Amplify relaunch. Verify the current figures before launch.