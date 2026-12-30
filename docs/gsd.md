# Gamelife: Get Stuff Done (GSD)

The execution plan for building v1 between **29 Dec 2026 and the freeze on 10 Jan 2027**, then keeping the app alive on a small daily budget while outreach runs. Part of the Gamelife spec set (prd.md has the goal, features.md has the scope, trd.md has the how).

---

## 1. The constraint

Outreach starts on **11 Jan** (Day 1 of the 100-day plan). The app exists to be used, not to be built forever. So:

- 12 build phases (P0 to P11), one per day, 29 Dec to 9 Jan. 10 Jan is freeze day.
- Each phase ends with a **phone test**, not a feeling. If the test fails at the end of the day, the phase is not done.
- A phase never steals time from the next day. If it overruns, use the cut line (section 5). Do not extend.
- After the freeze: **one prompt a day** in the 16:00 slot, with a 30-minute cap. Outreach comes first on every day from 11 Jan.

Honest warning: this is aggressive. Twelve phases in twelve days, while you also have Fusion 360 work and reel pre-recording, leaves no slack. The plan only works if you cut scope early instead of late. The cut line exists so that "I'm behind" has a pre-agreed answer.

## 2. Phase plan

| Phase | Date | Goal | Features (IDs in features.md) | Done when (phone test) |
|---|---|---|---|---|
| P0 | Tue 29 Dec | Foundations | Repo, Vite + React + TS + Tailwind, PWA shell, design tokens, Docker local Supabase, CI skeleton, Cloudflare Pages deploy, Supabase production project | The empty app installs on your Android phone from the production URL, and CI is green |
| P1 | Wed 30 Dec | Database, RLS, auth | Migrations 001 to 004, pgTAP tests, Google and email sign-in, nickname, MFA enrolment screen | Sign in on your phone, nickname saved, the cross-user pgTAP tests pass, the RLS lint is clean |
| P2 | Thu 31 Dec | Local-first core | Dexie schema, outbox, sync loop (push and pull), sync chip, categories and trackables CRUD (basic) | Create a trackable in airplane mode, reconnect, see it on the server once |
| P3 | Fri 1 Jan | Today screen and XP engine | LG-01 to LG-07, GM-01 to GM-03, client XP preview, server scoring check against the vectors | Log a tick, a counter and a number. XP matches the golden vectors on client and server |
| P4 | Sat 2 Jan | Streaks, levels, progress | GM-04 to GM-07, GM-09, GM-10, PG-01 to PG-05 | Hexagon matches a hand calculation for a test week. Grace day and reset behave per the vectors |
| P5 | Sun 3 Jan | Onboarding and guide | ON-01 to ON-08, GL-01 to GL-05, TK-04 to TK-08, TK-13 | A fresh account reaches its first log in 2 minutes or less. Demo mode works with no account |
| P6 | Mon 4 Jan | Achievements | GM-08, the 12 achievements, Me tab | Each of achievements 1 to 6 unlocks in a test. Locked ones show their rule |
| P7 | Tue 5 Jan | Friends | SC-01 to SC-05, friend view | Two phones become friends with a code. The friend view shows no goal text (check the network response) |
| P8 | Wed 6 Jan | Leaderboard | LB-01 to LB-10, SC-06 | Both users appear in the right order for all three periods and both scopes. Add-friend from a card works. The hide toggle works |
| P9 | Thu 7 Jan | Review, data, settings | RV-01 to RV-04, DT-01 to DT-04, ST-01 to ST-06 | Export, delete account, import into a new account, and the data matches. The weekly review saves |
| P10 | Fri 8 Jan | Hardening | cybersecurity.md gates G1 to G12, the manual penetration checklist, CSP in place, keep-alive and backup workflows, restore test | All gates pass or are written down as open. Secret scan clean |
| P11 | Sat 9 Jan | iPhone and accessibility pass | PW-01 to PW-04, ON-05, AA contrast check, reduced motion, screen reader on the chart tables, Lighthouse run | Your friend installs it on the iPhone, logs offline, reconnects, and the numbers match. Lighthouse targets met |
| Freeze | Sun 10 Jan | Freeze and the week-long test begins | No new features. Bug fixes only. Tag `v1.0`. | The app is in daily use by you and your friend |

The definition of done for v1 is in prd.md section 8: a full week of logging by both of you, offline included, correct hexagon, level, streak and leaderboard, with every security gate passing. The week starts on 10 Jan, so "v1 is done" is confirmed on about 17 Jan. The app is usable from 10 Jan, and the freeze rule is what protects outreach.

## 3. How to work each phase

### 3.1 The prompt skeleton

Give the coding agent one phase at a time, using this skeleton:

```
Context: read docs/prd.md, docs/features.md, docs/trd.md and docs/cybersecurity.md.
Task: build phase P<N> only: <list of feature IDs and the "done when" test>.
Rules:
- Work on the local Docker Supabase stack. Do not use or ask for production keys.
- Never put the service_role key in client code. Every new table needs RLS and a pgTAP test.
- Do not weaken RLS, CSP or any rule in cybersecurity.md to make something work.
- Do not add features outside this phase. Do not redesign the leaderboard.
- Keep constants in the config table and the shared constants file.
Done when: <the phone test>, plus tests passing in CI.
Finish by listing: files changed, tests added, anything left undone.
```

### 3.2 The day shape
1. **Start (10 minutes):** write the phone test for the phase in one line. Run the prompt.
2. **Build:** review each diff for `grant`, `policy`, `security definer`, `service_role`.
3. **Test on the phone** (not only on the laptop, through Tailscale for development builds).
4. **Close:** merge only if CI is green. Write one line in a log: "P<N> done / partly done, cut: <what>".

### 3.3 Rules that keep it moving
- No new idea enters the phase. It goes on a backlog list.
- The agent proposes, you decide. You review every migration.
- Done means the phone test passed. "Almost" is not done.
- If a phase is not done by the end of its day, apply the slip rule (section 5), do not borrow tomorrow.

## 4. Environment setup (P0 checklist)

- [ ] GitHub repository (private) with the layout from architecture.md section 4
- [ ] Two-factor authentication on GitHub, Supabase, Cloudflare and Google (cybersecurity.md S-08)
- [ ] Supabase production project created. Dev runs in Docker with the Supabase CLI.
- [ ] Cloudflare Pages project connected to the repository, `_headers` file present
- [ ] Turnstile site created, site key in the environment, secret key only in the Supabase Auth dashboard
- [ ] Google OAuth client created (test mode is enough for you and your friend, see the open question in prd.md about publishing)
- [ ] Auth settings checklist from cybersecurity.md S-03 applied
- [ ] Custom SMTP chosen, or Google-only sign-in decided
- [ ] Tailscale on laptop and phone for testing the dev build on real devices
- [ ] `.gitignore` covers `.env*`. gitleaks added to CI.

## 5. The cut line

If time runs out, cut from the top of this list first. Do not cut from the bottom.

**Cut first**
1. CSV export (DT-02)
2. Achievements 7 to 12 (Balanced Hexagon, Reviewer, Squad Up, Goal Getter, Century, Category Master)
3. Demo mode polish (ON-01 can ship as a plain example account)
4. Weekly review history (keep the review form)
5. Sound and vibration (GM-11)
6. Level-up animation (keep a static level-up panel)

**Cut last (the core that must exist on 10 Jan)**
1. The core loop: trackables, logging, XP, level, streak, hexagon
2. Auth with RLS and the security gates
3. Offline sync
4. The leaderboard with the Friends tab and the friend view
5. Onboarding with starter packs

**Slip rule:** if a phase is not done by the end of its day, finish only what is on the "cut last" list, move the rest to the backlog, and start the next phase on time. If two phases slip, drop the whole "cut first" list at once.

## 6. After the freeze (11 Jan onward)

- Outreach has priority every day. The app gets **one prompt a day, in the 16:00 slot, 30 minutes maximum**.
- Backlog order (v1.1). Each item may take several days of 30-minute prompts:
  1. Bug fixes from the week-long test (always first)
  2. Pace lines (GL-06)
  3. Goal-progress hexagon (GL-07)
  4. Heatmap (PG-06)
  5. Duration timer (TK-09)
  6. Rating and text trackables (TK-10)
  7. "At most" trackables (TK-11)
  8. Cue and reminder text (TK-12)
  9. Previous-month outline (PG-07)
  10. Monthly review (RV-05)
  11. Overlay compare and friend heatmap (SC-07, SC-08)
  12. Light theme (ST-07)
  13. Android wrapper (PW-05)
- After v1.1: the v2 list in features.md section 15, starting with the prospect pipeline (it supports the agency work directly).
- A new feature is only started when the previous one passes its phone test, and each release is tagged.

## 7. Weekly rhythm once it is live

| When | What | Time |
|---|---|---|
| Daily | Log your own trackables (this is the real test of the app) | 2 minutes |
| Sunday | Weekly review in the app, one change for the week | 10 minutes |
| Weekly | Check the keep-alive and backup workflows ran. Scan Supabase usage against the tripwires in architecture.md section 5. | 5 minutes |
| Monthly | Review dependency updates, rotate nothing unless needed, run the penetration checklist subset (steps 1 to 7) | 30 minutes |

## 8. Risks to the plan

| Risk | Early sign | Response |
|---|---|---|
| Building eats outreach time | Any outreach task skipped for app work after 11 Jan | Stop app work for the day. The 16:00 slot is a hard cap. |
| Scope creep ("one more feature") | New items appear inside a phase | Write it on the backlog and move on |
| Agent output looks fine but is insecure | A migration with a broad grant, or a policy using `true` on user data | Reject the diff. G1 to G7 in CI are the backstop. |
| Free-tier surprise | Auth emails not arriving, project paused | Use the SMTP decision from P0 and the keep-alive workflow |
| iPhone behaves differently | Friend cannot install or loses data | Do the P11 pass early on a real device, not only at the end |
| Perfectionism on visuals | Time spent on glow effects before logging works | The core loop first. Polish only in the last two hours of a phase. |

## 9. Definition of success for this plan

On 10 Jan the app is in daily use by two people, with no data loss and no open security gate, and on 11 Jan you start outreach without thinking about the app again except in the 16:00 slot.