# Gamelife: Feature Catalog

Every feature has an ID and an acceptance criterion. Release tags: **v1** (freeze 10 Jan 2027), **v1.1** (one prompt a day after), **v2** (later). Constants in this file are defaults held in configuration, not code.

---

## 1. Account and access

| ID | Feature | Acceptance criteria | Rel. |
|---|---|---|---|
| AC-01 | Google sign-in | Sign in with Google in 3 taps or fewer. Session survives app restarts. | v1 |
| AC-02 | Email and password | Sign-up needs email confirmation. Password of 12 or more characters, checked against a breached-password list in the browser. A wrong login shows a generic error. | v1 |
| AC-03 | Nickname | Required after first sign-in. 3 to 20 characters of letters, digits and underscore. Unique, case-insensitive. No email or real name is shown to other users anywhere. | v1 |
| AC-04 | Optional TOTP MFA | Enrol by QR code in Settings. A warning explains that losing the authenticator app can lock the account. Login asks for the code when enrolled. | v1 |
| AC-05 | Session control | "Log out everywhere" signs out all devices. | v1 |
| AC-06 | Password reset | Email link, rate-limited, generic confirmation message. | v1 |
| AC-07 | Delete account | Confirm by typing the nickname. All server data and local data are removed immediately. | v1 |

## 2. Onboarding and guide

| ID | Feature | Acceptance criteria | Rel. |
|---|---|---|---|
| ON-01 | Demo mode | "Try demo" loads example data (a filled hexagon and 14 days of history) with no account. Clearly badged as demo. "Start for real" removes it. | v1 |
| ON-02 | Starter packs | At least four packs (Fit and Strong, Founder, Student, Mind and Spirit) create categories and trackables in one tap, all editable. | v1 |
| ON-03 | First-run tour | Four skippable coach marks: Today, logging, hexagon, Circle. | v1 |
| ON-04 | Goal wizard | Five steps. Four goal types with an example each. Suggests matching trackables with default floor and target. | v1 |
| ON-05 | iPhone install screen | Shown in iOS Safari when the app is not installed. Steps for Share, then Add to Home Screen. Dismissible and reopenable from Me. | v1 |
| ON-06 | Contextual help | A "?" on each main screen opens a 3 to 5 line explainer (XP, floor and target, hexagon, streak). | v1 |
| ON-07 | Empty states | Every list shows a single clear action when empty. | v1 |
| ON-08 | Fast start | Median time from first open to first log is 2 minutes or less (real signup path). | v1 |

## 3. Categories

| ID | Feature | Acceptance criteria | Rel. |
|---|---|---|---|
| CT-01 | Manage categories | 3 to 8 active categories. Create, rename, reorder and archive. Hard delete is not available, so history is never lost. | v1 |
| CT-02 | Icon and colour | Choose from a fixed set of 8 distinguishable colours and an icon set. | v1 |
| CT-03 | Small-set fallback | With fewer than 3 categories the progress screen shows a bar view instead of a polygon. | v1 |

## 4. Goals

| ID | Feature | Acceptance criteria | Rel. |
|---|---|---|---|
| GL-01 | Goal types | Numeric (baseline to target), milestone (done or not), weekly count, daily threshold. | v1 |
| GL-02 | Goal details | Title up to 80 characters, "done when" up to 140, optional deadline with a countdown. | v1 |
| GL-03 | Link trackables | A goal can have any number of linked trackables. | v1 |
| GL-04 | Finish or drop | Marking done sets a completion time and counts toward Goal Getter. Dropped goals stay in history. | v1 |
| GL-05 | Progress per goal | Numeric: from the latest value of a linked number trackable. Milestone: 0 or 100. Weekly count: current week. Daily threshold: 30-day consistency. | v1 |
| GL-06 | Pace line | Needed rate against actual 14-day rate. Ahead at 110% or more, on track at 90% or more, otherwise behind. | v1.1 |
| GL-07 | Goal-progress hexagon | Toggle on the progress screen. Axis equals the average progress of that category's active goals. | v1.1 |
| GL-08 | Milestone steps | Optional checklist inside a milestone goal. | v1.1 |

## 5. Trackables

| ID | Feature | Acceptance criteria | Rel. |
|---|---|---|---|
| TK-01 | Tick | One tap marks done for the day. | v1 |
| TK-02 | Counter | +1 and −1 events. Day value is the sum. | v1 |
| TK-03 | Number | Threshold mode (value must reach the target) or log-only mode (any entry counts, for weigh-ins and measurements). Day value is the latest entry. | v1 |
| TK-04 | Schedule | Choose days of the week. Unscheduled days are rest days: no XP expected, no effect on streaks or scores. | v1 |
| TK-05 | Floor, target, stretch | Floor ≤ target ≤ stretch. The tier reached is set by the day value. | v1 |
| TK-06 | Effort weight | 1, 2 or 3. Multiplies XP. | v1 |
| TK-07 | Core flag | Core trackables decide whether a day counts for the streak. On by default. | v1 |
| TK-08 | Edit and archive | Archived trackables keep their history. Changed thresholds apply to future days only. | v1 |
| TK-09 | Duration timer | Start and stop timer that logs minutes. | v1.1 |
| TK-10 | Rating and text | A 1 to 5 rating or a short note per day. | v1.1 |
| TK-11 | "At most" direction | For limits such as screen time. | v1.1 |
| TK-12 | Cue and reminder | If-then cue text and an optional reminder time. | v1.1 |
| TK-13 | Goal link | A trackable can optionally belong to one goal. | v1 |

## 6. Logging

| ID | Feature | Acceptance criteria | Rel. |
|---|---|---|---|
| LG-01 | One-tap logging | Tick takes 1 tap, counter step 1 tap, number 3 taps or fewer. Visual feedback within 100 ms. | v1 |
| LG-02 | Undo | A 10-second undo toast, and a "remove" action in history. Removal is a void event, never a deletion. | v1 |
| LG-03 | Backdate | Date picker up to 7 days back. The screen shows the XP multiplier (100% within 48 hours of recording, 50% up to 7 days). | v1 |
| LG-04 | Offline logging | Works with no network. A pending badge shows. Events sync on reconnect with no duplicates. | v1 |
| LG-05 | Bad-day mode | Toggle on Today that shows only core floor items. The day counts if those floors are met. | v1 |
| LG-06 | History | Last 30 entries per trackable with remove. | v1 |
| LG-07 | Plausibility guard | Values outside the trackable's allowed range are rejected with a clear message. | v1 |

## 7. Gamification

| ID | Feature | Acceptance criteria | Rel. |
|---|---|---|---|
| GM-01 | XP tiers | Floor, target and stretch each add 10 XP × effort weight × backfill multiplier. Awarded once per tier, per trackable, per day. | v1 |
| GM-02 | Daily cap | A user cannot earn more than 500 XP in a local day. | v1 |
| GM-03 | Server authority | The app shows an optimistic XP preview. After sync, the server's value replaces it. | v1 |
| GM-04 | Category levels | Level from category XP. Cumulative XP for level L is 50 × L × (L − 1). | v1 |
| GM-05 | Overall level and rank | Level from total XP. Rank letters E, D, C, B, A, S at levels 1, 10, 20, 35, 55, 80. | v1 |
| GM-06 | Streak with grace | A day counts when every scheduled core trackable reaches its floor. One missed day is free. A second miss in a row resets the streak to 0. Best streak is kept. Rest days and the current open day are neutral. | v1 |
| GM-07 | Recovery quest | After a streak break, a banner offers a recovery quest: hit the floor on all core trackables today. Completing it earns the Comeback achievement (first time only). No XP bonus. | v1 |
| GM-08 | Achievements | The 12 in section 7.1. Recognition only, never XP. | v1 |
| GM-09 | Day-closed summary | Appears when all core floors are met: XP gained, streak, new achievements. Unseen achievements also show on next open. | v1 |
| GM-10 | Level-up screen | 2.5 seconds or less, skippable, still readable with reduced motion. | v1 |
| GM-11 | Sound and vibration | Sound off by default. Vibration on Android only (iOS web does not support it). Both can be toggled. | v1 |

### 7.1 The 12 achievements

| Key | Name | Rule | Visible to friends |
|---|---|---|---|
| first_step | First Step | First log | Yes |
| week_one | Week One | Streak reaches 7 | Yes |
| iron_month | Iron Month | Streak reaches 30 | Yes |
| automatic | Automatic | Streak reaches 66 | Yes |
| flawless_month | Flawless Month | 28 consecutive scheduled days all counted, with no grace day used | Yes |
| comeback | Comeback | Complete a recovery quest | Yes |
| balanced_hexagon | Balanced Hexagon | At least 3 axes, 14 or more days of data, every axis 60% or higher over 30 days | Yes |
| reviewer | Reviewer | 4 weekly reviews in a row | Yes |
| squad_up | Squad Up | First accepted friend | Yes |
| goal_getter | Goal Getter | First goal marked done | Yes |
| century | Century | 100 logged events | Yes |
| category_master | Category Master | Any category reaches level 10 | Yes |

Achievement names are generic, so showing them to friends leaks nothing.

## 8. Progress

| ID | Feature | Acceptance criteria | Rel. |
|---|---|---|---|
| PG-01 | Adaptive hexagon | One axis per active category (3 to 8). Axis score is 30-day consistency: a day where the target or stretch was met counts 100%, floor only counts 50%, nothing counts 0, weighted by effort weight, rest days excluded. | v1 |
| PG-02 | Axis detail | Tap an axis for its score, level, XP and a per-trackable breakdown. | v1 |
| PG-03 | Ghost outline | For the first 3 days the polygon shows as an outline with a "calibrating" label. | v1 |
| PG-04 | Line graph | Any number trackable, with 7, 30 and 90 day ranges and the target as a dashed line when set. | v1 |
| PG-05 | Accessible table | Every chart has a table alternative for screen readers. | v1 |
| PG-06 | Heatmap | 90 days of counted, missed and rest days. | v1.1 |
| PG-07 | Previous-month outline | Faint outline of the previous 30 days on the hexagon. | v1.1 |

## 9. Weekly review

| ID | Feature | Acceptance criteria | Rel. |
|---|---|---|---|
| RV-01 | Review card | Appears on the chosen weekday (default Sunday) and is reachable from Progress. | v1 |
| RV-02 | Auto-filled facts | Logs count, XP, hexagon change against the previous week, floor and target hit rate per category, missed days. | v1 |
| RV-03 | Two inputs | "What broke" (up to 500 characters) and "One change" (up to 200 characters, exactly one). | v1 |
| RV-04 | History | List of past reviews. Reviews earn no XP. | v1 |
| RV-05 | Monthly review | Same structure over a month. | v1.1 |

## 10. Social

| ID | Feature | Acceptance criteria | Rel. |
|---|---|---|---|
| SC-01 | Invite code | Generate a 10-character code. Valid 24 hours, single use. Share through the system share sheet or copy. | v1 |
| SC-02 | Redeem code | Entering a valid code sends a pending friend request. | v1 |
| SC-03 | Accept or decline | Pending requests appear in Circle with a badge. Nothing is shared until accepted. | v1 |
| SC-04 | Remove and block | Either side can remove a friend. Blocking prevents new requests. | v1 |
| SC-05 | Friend view | Hexagon (category names and 30-day scores), overall level and rank, current and best streak, achievements. Never goal text, trackable names, values or notes. | v1 |
| SC-06 | Add from leaderboard | "Add friend" on a leaderboard card. At most 10 requests a day. Requires acceptance. | v1 |
| SC-07 | Friend heatmap | In the friend view. | v1.1 |
| SC-08 | Overlay compare | Two hexagons on one chart. | v1.1 |
| SC-09 | Challenges | Time-boxed friend challenges. | v2 |

## 11. Leaderboard (specified by the owner)

A standard XP leaderboard, as specified. It is not modified by design opinions in other documents.

| ID | Feature | Acceptance criteria | Rel. |
|---|---|---|---|
| LB-01 | Ranking | Ranked by XP, highest first. Ties broken by current streak, then nickname. | v1 |
| LB-02 | Scope tabs | **Global** (all users who appear on the global board) and **Friends** (accepted friends plus you). | v1 |
| LB-03 | Period filter | All-time (default), This month, This week. Boundaries are UTC; the week starts on Monday. | v1 |
| LB-04 | Row contents | Rank, avatar, nickname, rank letter and level, XP for the selected period, current streak. | v1 |
| LB-05 | Podium | Top three shown as a podium header. | v1 |
| LB-06 | Own row | Your row is pinned at the bottom when it is outside the visible list. | v1 |
| LB-07 | Row tap | A friend opens the friend view. Anyone else opens a card (nickname, rank, level, XP, streak) with "Add friend". | v1 |
| LB-08 | Privacy requirement | The board shows nickname only. Settings has "Appear on global leaderboard", on by default. | v1 |
| LB-09 | Freshness | Reflects server XP within 60 seconds. Pull to refresh. | v1 |
| LB-10 | Size | Loads the top 100 plus your own row. | v1 |

## 12. Data

| ID | Feature | Acceptance criteria | Rel. |
|---|---|---|---|
| DT-01 | Export JSON | Full export of categories, goals, trackables, events and reviews. | v1 |
| DT-02 | Export CSV | Events as CSV. | v1 |
| DT-03 | Import JSON | Imports the app's own export. Idempotent by event ID. Capped at 20,000 events. | v1 |
| DT-04 | Sync status | Chip shows Synced, N pending, Offline, or Needs attention (list of rejected events with reason). | v1 |
| DT-05 | Weekly backup | Encrypted weekly database export to a private repository (operations, not user-facing). | v1 |

## 13. Settings

| ID | Feature | Acceptance criteria | Rel. |
|---|---|---|---|
| ST-01 | Timezone | Auto-detected, editable. | v1 |
| ST-02 | Week and review day | Week start (Monday or Sunday) and review weekday. | v1 |
| ST-03 | Sound and vibration | Toggles. | v1 |
| ST-04 | Leaderboard visibility | See LB-08. | v1 |
| ST-05 | Help and install guide | Reopens tour, explainers and the iPhone install screen. | v1 |
| ST-06 | Legal | About, Privacy and Terms pages (needed before inviting strangers). | v1 |
| ST-07 | Light theme | Light variant of the System look. | v1.1 |

## 14. PWA

| ID | Feature | Acceptance criteria | Rel. |
|---|---|---|---|
| PW-01 | Installable | Manifest, icons (including maskable), standalone display, theme colour. | v1 |
| PW-02 | Offline shell | The app opens and Today works with no network. | v1 |
| PW-03 | Update prompt | A banner appears when a new version is ready. | v1 |
| PW-04 | iOS polish | Safe-area insets, dynamic viewport height, no layout jump when the keyboard opens. | v1 |
| PW-05 | Android wrapper | Capacitor build of the same code, installed as an APK. | v1.1 |
| PW-06 | Push notifications | Best effort on iOS, only after installation. | v2 |

## 15. v2 backlog

| ID | Feature |
|---|---|
| V2-01 | Prospect pipeline: prospects, stages, follow-up cadence |
| V2-02 | Formulas across trackables (for example reply rate) and threshold alerts |
| V2-03 | openGym import for Body XP |
| V2-04 | Custom rewards attached to goals and levels |
| V2-05 | AI-ready weekly report export |
| V2-06 | Festival themes |
| V2-07 | Multiple friend groups |

## 16. Out of scope

Native iOS app, paid plans, third-party analytics, ads, wearables, AI coach, realtime sync, users under 18.