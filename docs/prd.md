# Gamelife: Product Requirements (PRD)

Version 1.0, locked 29 Dec 2026. Owner: Arnesh. Working title: **Gamelife** (check that the name is free before sharing the app publicly).

Doc map: prd.md (this file) · icp.md · features.md · ui-ux.md · wireframe.md · architecture.md · trd.md · cybersecurity.md · gsd.md

---

## 1. Summary

Gamelife is a free, local-first web app (PWA) that turns any set of goals into a few daily inputs, then rewards consistency with XP, levels, streaks and achievements. A hexagon graph, built from each user's own goal categories, shows where they are growing and where they are neglecting something. Friends can see each other's progress and a leaderboard, but never each other's goals.

It is general purpose: anyone can create their own categories, goals and trackables. The owner's own plan is one example user, not a special case in the code.

## 2. Problem

People who run ambitious plans across several areas (body, money, skills, mind, people) track them in notes, spreadsheets and single-purpose apps. Those setups fail for three reasons:

1. Logging takes too much effort, so it stops after a few weeks.
2. Daily inputs are not connected to the goals they serve, so nobody knows if the plan is working.
3. Nobody else can see the effort, so there is no accountability and no friendly competition.

## 3. Principles

1. **Inputs over outcomes.** XP is earned only for things the user controls (sends, workouts, study hours), never for results (replies, clients, weight).
2. **Logging in seconds.** One tap for a tick, two for a counter, three for a number. If it takes longer, it won't last.
3. **Goals are private, progress is social.** Friends see shape, level and streak. They never see goal text, trackable names or values.
4. **A bad day is not a failed day.** Every trackable has a floor. One missed day is free. Rest days never break a streak.
5. **Works offline and costs nothing.** No payment is required to build, host or run it up to 50 users, and no data lock-in.

## 4. Goals and non-goals

**Goals for v1**
- A user can sign in, define categories, goals and trackables, log daily inputs (offline too) and see XP, level, streak and hexagon update immediately.
- Two users (the owner on Android, a friend on iPhone) can use it daily on their phones with all data syncing correctly.
- Friends can see each other's progress. A standard XP leaderboard ranks users.
- A new user understands the app without help (demo mode, starter packs, tour, contextual help).
- Cross-user data access and account takeover are blocked by design (see cybersecurity.md).

**Non-goals for v1**
- Native iOS app (Apple requires the App Store and a paid developer account, which breaks the zero-cost rule).
- Paid features, ads or third-party analytics trackers.
- Push notifications, realtime updates, AI coach, prospect pipeline, formulas and alerts (all v1.1 or v2, see features.md).
- Users under 18.

## 5. Users

See icp.md. Day-one users: the owner (Android) and one friend (iPhone). Design target: up to 50 users on the free tiers with no architecture change.

## 6. Locked decisions

| # | Decision |
|---|---|
| D1 | Working title Gamelife. |
| D2 | One React PWA for everyone in v1. Android wrapper (Capacitor) comes after v1. No native iOS. |
| D3 | Zero cost. Free tiers only, no custom domain (use the free `*.pages.dev` address). |
| D4 | Backend: Supabase free plan (Postgres, Auth, Row Level Security). Frontend hosting: Cloudflare Pages, with GitHub Pages as fallback. |
| D5 | Development: Docker (Supabase CLI local stack), Tailscale for testing on real phones, GitHub Actions for CI, backups and keep-alive. Production never runs on the laptop. |
| D6 | Sync: local-first. Every log is an append-only event with a client-generated ID, queued offline and flushed when online. The server is the source of truth for XP. |
| D7 | XP comes from inputs only. Achievements give recognition, never XP. |
| D8 | Hexagon: adaptive, 3 to 8 axes (one per category, six by default). Fewer than 3 categories shows a bar view. Default view is 30-day consistency. The goal-progress toggle arrives in v1.1. |
| D9 | Backfill rule: logs recorded within 48 hours earn full XP, within 7 days earn half, older logs are stored but not scored. |
| D10 | Streak: a day counts when every scheduled core trackable reaches its floor. One missed day is free. A second miss in a row breaks the streak and opens a recovery quest. Rest days are neutral. |
| D11 | Leaderboard: standard XP leaderboard, exactly as specified by the owner (see features.md, LB section). |
| D12 | Visual direction A, the dark "System" look (see ui-ux.md). |
| D13 | Login: Google sign-in plus email and password, optional TOTP MFA, CAPTCHA on auth, custom SMTP for email. |
| D14 | Deferred to v2: prospect pipeline, formulas and threshold alerts, push notifications, openGym import. |

## 7. Scope by release

| Release | Contents | Target |
|---|---|---|
| v1 | Auth, nickname, onboarding and demo, categories, goals, tick/counter/number trackables, Today screen, XP, levels, ranks, streaks, recovery quest, 12 achievements, adaptive hexagon, line graphs, weekly review, friends, friend view, leaderboard, export/import | Freeze 10 Jan 2027 |
| v1.1 | Goal-progress hexagon, pace lines, heatmap, previous-month outline, duration timer, rating/text trackables, "at most" trackables, cue and reminder text, monthly review, overlay of two hexagons, light theme, Android wrapper | One prompt a day after v1 |
| v2 | Prospect pipeline, formulas and alerts, push notifications, openGym import, custom rewards, AI-ready weekly report, festival themes, multiple friend groups, challenges | After v1.1 |

## 8. Definition of done for v1

**One sentence:** v1 is done when the owner and one friend can each log a full week of trackables on their own phones (including offline), see their hexagon, level and streak, and both appear correctly on the leaderboard, with every security gate in cybersecurity.md passing.

Checklist:
- [ ] Sign-in works on Android Chrome and on iPhone Safari (installed to the home screen).
- [ ] 7 consecutive days logged by the owner and by the friend.
- [ ] An event logged offline appears on the server after reconnecting, once, with correct XP.
- [ ] Hexagon axes match the manual calculation for a test week.
- [ ] Friend view shows no goal text, trackable names or values (checked on the wire, not just the screen).
- [ ] RLS cross-user tests pass in CI. No public table without RLS.
- [ ] Export, then import into a fresh account, restores all data.
- [ ] Total cost is 0.

## 9. Core concepts

| Term | Meaning |
|---|---|
| Category | A life area the user names (Body, Money, Craft). 3 to 8 per user. Each becomes a hexagon axis. |
| Goal | A target in a category with a type, deadline and "done when" line. Types: numeric, milestone, weekly count, daily threshold. |
| Trackable | A daily or weekly input the user logs. Kinds: tick, counter, number. Has a floor, a target and an optional stretch. |
| Floor / target / stretch | Three levels of success for one day. Floor is the bad-day minimum. |
| Core trackable | A trackable whose floor decides whether the day counts for the streak. |
| Event | One log entry. Append-only. A correction is a new "void" event. |
| XP | Points from floor, target and stretch tiers: 10 each, times effort weight (1 to 3), times the backfill multiplier. Daily cap 500. |
| Level | Cumulative XP needed for level L is 50 × L × (L − 1). |
| Rank | Letter from overall level: E (1 to 9), D (10 to 19), C (20 to 34), B (35 to 54), A (55 to 79), S (80 and up). |
| Streak | Consecutive counted days with one free miss. |
| Hexagon | Radar graph with one axis per category. |

## 10. Non-functional requirements

| Area | Requirement |
|---|---|
| Performance | Today screen interactive in 1 second or less on a mid-range Android phone (warm start). Tap-to-feedback on a log 100 ms or less. Lighthouse performance and PWA scores 90 or more. |
| Offline | Today, logging, hexagon and history work with no network. |
| Sync | Online events reach the server within 60 seconds. No duplicates, no loss after any offline period. |
| Security | See cybersecurity.md. RLS on every table, server-computed XP, MFA available. |
| Accessibility | WCAG AA contrast, 44 px touch targets, no information by colour alone, table alternative to the hexagon, reduced-motion support. |
| Browsers | Android Chrome (current), iOS Safari 16.4 or later (installed PWA), desktop Chrome, Safari and Firefox (current). |
| Cost and capacity | $0 and up to 50 users with no architecture change (see architecture.md for limits and tripwires). |
| Privacy | Nickname only on any screen another user can see. Account deletion removes all data. No third-party trackers. |

## 11. Success metrics

Measured from the app's own database, with no third-party analytics.

| Metric | Target |
|---|---|
| Time from first open to first log (real signup path) | Median 2 minutes or less |
| Friend logs on at least 5 of their first 7 days | Yes |
| Offline-to-online sync | 99% or more delivered within 60 seconds of reconnect, zero loss |
| RLS cross-user tests | 100% pass on every CI run |
| Monthly cost | $0.00 |

## 12. Risks

| Risk | Mitigation |
|---|---|
| Timeline: 12 build phases in 12 days (29 Dec to 9 Jan) plus a freeze day, alongside Fusion 360 and reel pre-recording | Hard freeze 10 Jan. Cut line in gsd.md. Anything unfinished becomes one prompt a day after the freeze. |
| Opportunity cost: outreach starts 11 Jan and is the revenue engine | Outreach starts on 11 Jan whatever the state of the app. After the freeze, app work is capped at one prompt a day. |
| Supabase free project pauses after a week of low activity, and there are no automatic backups | Keep-alive workflow. Weekly encrypted export to a private repository. |
| iOS PWA limits: storage separate from Safari, push only after install, subscriptions can lapse | Install-first onboarding. Server is the source of truth. No push in v1. |
| Self-reported data can be falsified | Server-side XP, value ranges, rate limits, daily cap. The leaderboard measures reported effort among friends. Nothing of value is tied to rank. |
| AI-generated code leaves security gaps (RLS off, keys in the client) | Mandatory gates in cybersecurity.md. Agent works on a dev project only. |
| Privacy law when opened to strangers (India's DPDP Act) | Nickname only, deletion, privacy notice, 18+ only. Check current rules before inviting strangers. |
| Name collision | Rename before public sharing. |

## 13. Open questions

1. Final product name.
2. SMTP provider for auth emails (or Google-only sign-in at launch). The free Supabase default email is heavily limited.
3. Whether pg_cron is enabled on the free plan. If not, a GitHub Actions cron calls the refresh function.
4. Publishing the Google OAuth consent screen so that more than a handful of users can sign in. Verify current Google rules.
5. Tuning XP, level curve and the daily cap after two weeks of real data (all are config values, not code).
6. Confirm the current DPDP rules on users under 18 before inviting anyone under that age.