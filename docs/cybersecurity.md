# Gamelife: Cybersecurity

Goal: **no one can log into another person's account, read another person's private data, forge a place on the leaderboard from the browser, or take the app down cheaply**, using only free tools. Part of the Gamelife spec set. SQL is in trd.md section 5.

Be honest about the limit: this document makes the app hard to attack. It does not make it unhackable, and it has not been tested by an outside professional. Treat sections 12 and 13 as mandatory gates before anyone you do not know is invited.

---

## 1. What is being protected

| Asset | Why it matters |
|---|---|
| Accounts (email, Google identity, sessions) | Takeover exposes everything else |
| Private data (goals, trackables, values, notes, reviews) | Personal and sometimes sensitive (body, money, mental state) |
| Leaderboard and XP integrity | The friendly competition is the point of the app |
| Availability and the free-tier quotas | Abuse can pause the project or fill the 500 MB database |
| Secrets (service_role key, database password, SMTP key, backup key) | Any of these bypasses every other control |

## 2. Threat model

Attackers considered: a curious signed-in user, a stranger with the public app URL and anon key, someone who steals a phone or a session, a malicious or compromised dependency, and an AI coding agent that makes a mistake.

Not in scope for v1: nation-state attackers, attacks on Supabase or Cloudflare infrastructure themselves, physical coercion.

Key fact: **the anon key and the project URL are public** (they ship in the JavaScript). Security therefore rests on Row Level Security, database functions and Auth settings. It never rests on hiding the API.

## 3. Threats and controls

| ID | Threat | Controls |
|---|---|---|
| T1 | Log into someone else's account by guessing or stuffing passwords | Minimum 12-character passwords, breached-password check in the browser (S-03), CAPTCHA on sign-in, auth rate limits, generic error messages, optional TOTP MFA, Google sign-in |
| T2 | Takeover through password reset or email confirmation flows | Generic responses ("if the account exists..."), rate-limited resets, single-use short-lived links, redirect-URL allow-list, email confirmation required |
| T3 | Stolen session or token (lost phone, XSS) | Strict CSP and no third-party scripts (S-06), short access-token lifetime, refresh-token rotation, "log out everywhere", session list, device lock recommended |
| T4 | Read or change another user's data through the API (broken object-level authorisation) | RLS on every table (S-01), composite foreign keys that include `user_id`, no cross-user policies, CI lint and cross-user tests |
| T5 | Learn private data through shared views (leaderboard, friend view) | Security-definer functions with a fixed output shape (S-02). Friend view returns aggregates only. Nickname-only display. |
| T6 | Forge XP, streaks or leaderboard rank from the browser | Server computes XP in triggers. Clients cannot write derived tables. Plausibility ranges, rate limit, daily cap, clamped timestamps, append-only events (S-05) |
| T7 | Abuse of friend features (spam, harassment, enumeration) | Request limits, acceptance required, block, silent handling of blocked pairs, invite codes with expiry and attempt limits |
| T8 | Cost and denial of service (fill the database, exhaust quotas) | Row limits per user, event rate limit, request size caps, CAPTCHA on sign-up, email confirmation, monitoring tripwires (architecture.md section 5) |
| T9 | Cross-site scripting and injection | React escapes output, no `dangerouslySetInnerHTML`, parameterised database access only (no string-built SQL), CSP, validation at database level |
| T10 | Supply-chain attack (malicious npm package, compromised Action) | Lockfile, `npm ci`, `npm audit` in CI, Dependabot, minimal dependencies, pin third-party Actions by commit SHA, no install scripts from unknown packages |
| T11 | Secret leakage (service_role, DB password, SMTP key, backup key) | Secrets only in GitHub secrets and the Supabase dashboard, `.env*` in `.gitignore`, gitleaks in CI, the agent rule in S-09 |
| T12 | Data loss (accidental deletion, paused project, bad migration) | Append-only events, weekly encrypted backup, migrations in git, keep-alive, restore test |
| T13 | Privacy violation (data about minors, no deletion, third-party tracking) | 18+ only, account deletion, no third-party trackers, no remote fonts, privacy notice (S-12) |

## 4. Controls in detail

### S-01. Row Level Security everywhere
- Every table in `public` has RLS enabled. The anon role has no grants and no policies.
- Config tables have owner policies (`user_id = auth.uid()`) for select, insert and update. No delete grant.
- `log_events` allows select and insert for the owner only. There is no update or delete privilege, and a trigger forbids updates.
- Derived tables (`day_results`, `trackable_days`, `xp_ledger`, `user_stats`, `user_achievements`) allow select for the owner only.
- Composite foreign keys (for example `(category_id, user_id)`) stop a user attaching their row to someone else's parent row.
- CI fails if any public table has RLS off (query in trd.md section 9). A new table without policies is unreadable by default, which is the safe failure.

### S-02. Cross-user data only through narrow functions
- The browser never selects another user's rows. The leaderboard, friend list and friend view are `security definer` functions that return a fixed shape.
- Each function starts with `current_user_checked()`, uses `set search_path = ''` and fully qualified names (prevents search-path hijacking), and is granted to `authenticated` only. Only `ping()` is callable without signing in, and it returns the time.
- `get_friend_progress` refuses anyone who is not an accepted friend, and returns only nickname, level, rank, streaks, axis names with 30-day scores, and achievement keys. It never returns goals, trackable names, values or notes.
- The leaderboard returns nickname, level, rank letter, period XP and streak. A Settings toggle removes a user from the global board (default on, as the owner specified). A hidden user still sees their own row.
- Review the function list whenever one is added. A function that returns a whole row of another user is a bug.

### S-03. Authentication
- Sign-in methods: Google and email with password. No magic links, phone sign-in or anonymous sign-in in v1. Turn unused providers off.
- Passwords: 12 characters or more (set in Supabase Auth). The browser also checks a breached-password list using the k-anonymity range API (only the first 5 characters of a SHA-1 hash leave the device). Supabase's own leaked-password protection is a paid-plan feature, so this client check stands in for it. A determined attacker can skip a client check, so it is a nudge. Rate limits and CAPTCHA carry the real protection.
- Email confirmation required. Sign-up, sign-in and password reset sit behind Cloudflare Turnstile (supported by Supabase Auth).
- Optional TOTP MFA (free). Once a user enrols, a password-only session (aal1) is refused by a restrictive RLS policy on every user table and by every RPC (`mfa_ok`). The app must send the user through the TOTP challenge after the password step. The app warns that losing the authenticator can lock the account, and offers a recovery path through the owner (small user base). Encourage the owner and the friend to turn MFA on.
- Errors never reveal whether an email exists. Login failures say "Email or password is incorrect."
- Auth settings checklist (Supabase dashboard): Site URL set to the production address. Redirect allow-list contains only the production URL and the local dev URL. Email confirmations on. Password minimum 12. CAPTCHA on. Anonymous sign-ins off. Rate limits left at or below the defaults. Access-token lifetime short (default is fine). Refresh-token rotation on.
- Email delivery: the built-in email service is heavily rate-limited on the free plan, so use custom SMTP from a free provider tier, or launch with Google sign-in only. Never put the SMTP password anywhere except the Supabase dashboard.

### S-04. Sessions
- `signOut({ scope: 'global' })` powers "Log out everywhere" (AC-05). Changing a password should also trigger it.
- Tokens live in browser storage (the default for the client library), so the defence is XSS prevention (S-06) rather than hiding the token.
- Idle timeouts and session time-boxing are paid features. Recommend a device lock.
- Sign-out clears the local database (Dexie) on shared or public devices when the user chooses "Sign out and clear data".

### S-05. Integrity of XP and the leaderboard
The data is self-reported, so the goal is to stop **cheap, invisible** cheating, not to prove honesty.
- XP, streaks, levels and achievements are computed only by the database. The client's numbers are previews.
- Each event is range-checked against its trackable (ticks must equal 1, numbers within min and max, counters within the max).
- Per-user insert rate limit (600 events per 10 minutes), daily XP cap (500), one scoring per tier per trackable per day.
- Event times: not more than 5 minutes in the future, not more than 5 years in the past. `recorded_at` is clamped to the last 7 days and never earlier than the event. Late logs earn 50% or nothing. A clamped record earns nothing.
- Events are append-only. Voids are new rows and each event can be voided once.
- Row limits per user stop table flooding.
- **Residual risk (accepted):** a user can type false values, or set the device clock back within the 7-day window to claim full XP for a half-XP backfill. Nothing of value is tied to rank. Peers are friends. If cheating ever matters, the controls to add are per-trackable daily maximum plausibility values, and an owner-only "review" view of outliers.

### S-06. Web application security
- Content Security Policy and other headers are served by Cloudflare Pages through a `_headers` file (GitHub Pages cannot set headers, which is why it is only a fallback):

```
/*
  Content-Security-Policy: default-src 'self'; script-src 'self' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' https://YOUR-PROJECT-REF.supabase.co https://api.pwnedpasswords.com; frame-src https://challenges.cloudflare.com; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests
  Strict-Transport-Security: max-age=63072000; includeSubDomains
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
  Cross-Origin-Opener-Policy: same-origin
```
- `style-src 'unsafe-inline'` is a deliberate trade-off (inline style attributes from the UI and charts). `script-src` stays strict, which is what blocks script injection. Replace `YOUR-PROJECT-REF` with the real project reference.
- No inline scripts, no `eval`, no third-party scripts except the Turnstile widget on the auth screens. Fonts and icons are self-hosted.
- The output encoder is React's default. Never use `dangerouslySetInnerHTML`. Nicknames are restricted to letters, digits and underscore by a database constraint. Free text (review notes, goal titles) is only ever rendered as text.
- All database access goes through the client library and typed RPC calls. No SQL is ever built from strings in client code. The only dynamic SQL in the database (`enforce_row_limit`, the MFA policy loop) uses `format` with `%I`.
- Imports are parsed with a schema validator, capped at 20,000 events, and sent through the same checks as normal events.
- Open redirect protection: the redirect allow-list in Auth and no user-controlled redirect targets in the app.

### S-07. Rate limits and abuse controls

| Surface | Limit |
|---|---|
| Event inserts | 600 per 10 minutes per user |
| Friend requests (leaderboard or nickname) | 10 per day |
| Invite creation | 10 per day |
| Invite redemption attempts | 20 per hour (failed attempts count, because the function returns a status instead of raising) |
| Nickname availability checks | 60 per hour |
| Stats refresh | 30 per hour |
| Rows per user | 30 categories, 300 goals, 200 trackables, 700 reviews |
| Sign-up, sign-in, reset | Supabase Auth limits plus Turnstile |

Invite codes are 10 hex characters from a cryptographically secure source, expire in 24 hours and work once. With the attempt limit and expiry, guessing a live code is impractical.

### S-08. Secrets and keys
- The `service_role` key, the database password, the SMTP password, the backup encryption key and any personal access tokens are **never** in the repository, the client, a `.env` file that is committed, a screenshot or a prompt.
- The client only ever holds the project URL and the anon key.
- GitHub secrets hold only what Actions need (the anon key for keep-alive, the database connection string for backups). Rotate any key that is ever pasted somewhere it should not be.
- Dashboard access (Supabase, Cloudflare, GitHub, Google Cloud): strong unique passwords in a password manager plus two-factor authentication on all of them. Account takeover of the owner's dashboards defeats every control above.

### S-09. AI coding agent rules
AI-written code is the most likely source of an RLS gap or a leaked key. Therefore:
1. The agent works against the **local Docker stack or a dev project only**. It never receives production credentials, and never has owner rights on the production project.
2. Schema changes are migration files in git, reviewed by the owner against this document before they are applied to production.
3. Every prompt to the agent includes: "Never use the service_role key in client code. Every new table must have RLS enabled and tests in `supabase/tests`. Do not weaken the RLS or the CSP to make something work."
4. CI is the final judge: if the RLS lint, pgTAP tests or secret scan fail, the change is not merged.
5. Read the diff for `grant`, `policy`, `security definer`, `.env` and `service_role` before merging.

### S-10. Dependencies and build
- Keep dependencies few and well known. Prefer built-in browser APIs.
- Commit the lockfile. Install with `npm ci`. Run `npm audit` in CI (fail on high severity). Enable Dependabot alerts and updates.
- Pin third-party GitHub Actions to a full commit SHA. Give workflows the minimum `permissions` (read-only by default).
- Require pull-request checks to pass before merging to the main branch, even when working alone.

### S-11. Backups and recovery
- Weekly encrypted export of the database (see trd.md section 9). The key is stored outside GitHub.
- Test the restore on the local stack once before the freeze, and again after any major schema change.
- The free plan has no automatic backups and pauses inactive projects, so the keep-alive and the backup are part of security (availability), not optional extras.

### S-12. Privacy
- v1 is **18 and over**. State it at sign-up. This avoids the extra rules for children's data (check the current DPDP Act rules in India before inviting anyone under 18, and before inviting strangers).
- Other users see only a nickname. No email, real name or photo from Google is shown or stored beyond what Auth needs.
- Account deletion removes all server data at once (`delete_my_account`) and clears the local database.
- Provide About, Privacy and Terms pages in plain language (ST-06): what is collected, why, who can see it, how long it is kept, how to delete it, who to contact.
- No analytics, ad or social SDKs, and no external fonts. The only third-party browser calls are Supabase, Turnstile and the breached-password range API.
- Friends can see the **category names** on a friend's hexagon. Tell users this in the onboarding text, and avoid putting private details in category names. (A per-category "hide name from friends" switch is a possible v1.1 item.)

## 5. Monitoring and incident response

| Item | Practice |
|---|---|
| Logs | Review the Supabase Auth and API logs weekly in the first month, and after any report |
| Alerts | Quota tripwires from architecture.md section 5. GitHub notifications for failed workflows. |
| If an account is taken over | Force "log out everywhere", reset the password, check recent events, ask the user to enable MFA |
| If a key leaks | Rotate it first (Supabase dashboard), then clean git history, then review logs for misuse |
| If data is exposed | Fix the policy, verify with the cross-user tests, tell affected users plainly what was visible and for how long |
| Contact | A security contact address in the About page |

## 6. Residual risks (accepted, documented)

1. Self-reported data can be falsified (S-05).
2. Tokens are stored in browser storage, so a successful XSS would expose them. The CSP and the absence of third-party scripts are the mitigation.
3. Free-plan limits: no paid leaked-password protection, no idle session timeout, no automatic backups.
4. The 5-character range query to the breached-password service reveals a hash prefix (not the password).
5. Category names are visible to accepted friends.
6. A lost authenticator with MFA on locks the account until the owner intervenes.
7. No independent penetration test.

## 7. Acceptance gates (all must pass before the freeze)

| Gate | Check | Evidence |
|---|---|---|
| G1 | RLS lint query returns zero rows | CI log |
| G2 | pgTAP cross-user tests pass (read, insert, update and delete of another user's rows; friend view of a non-friend; void of another user's event) | CI log |
| G3 | With only the anon key and no login, `GET /rest/v1/<each table>` returns no rows or an error, and `rpc/get_leaderboard` is refused | Manual curl log |
| G4 | With user B's token, requesting A's rows by ID returns nothing | Manual curl log |
| G5 | Direct API insert into `day_results`, `xp_ledger`, `user_stats` or `user_achievements` is refused | Manual curl log |
| G6 | Inserting an event with another user's `user_id`, an out-of-range value, a future time or a duplicate void fails. Re-sending the same event ID does not double-count. | pgTAP and e2e |
| G7 | `service_role` and the database password do not appear in the built JavaScript, the repository history or the CI logs | Secret scan, `grep` of `dist/` |
| G8 | CSP and the other headers are present on the production site and the app works under them (no console violations) | Browser check |
| G9 | MFA: after enrolling, a password-only session cannot read data, and a TOTP session can | Manual test |
| G10 | Two-factor on the owner's GitHub, Supabase, Cloudflare and Google accounts | Screenshot (kept private) |
| G11 | Backup restore tested on the local stack | Written note |
| G12 | Delete account: the server rows are gone and the user can no longer sign in | Manual test |

## 8. Manual penetration checklist

Run once before the freeze and again before inviting strangers. Use two test accounts, A and B.

1. As anon: call every table and every function through the API. Expect no data.
2. As B: read, update and delete A's categories, goals, trackables, reviews, events. Expect nothing or an error.
3. As B: insert a trackable whose `category_id` belongs to A. Expect a foreign-key failure.
4. As B: insert an event for A's trackable. Expect failure.
5. As B: void A's event. Expect failure.
6. As B: write directly to `user_stats` with a huge XP. Expect failure.
7. As B: call `get_friend_progress(A)` before and after becoming friends. Expect refusal, then aggregates only. Confirm the response has no goal or trackable text.
8. As B: try 25 wrong invite codes in an hour. Expect the rate limit.
9. Send 700 events in 10 minutes. Expect a rate-limit rejection.
10. Send an event dated tomorrow and one dated 6 years ago. Expect rejection.
11. Log a past-dated event 6 days back and check XP is half. Log one 9 days back and check it is stored with no XP.
12. Put `<script>` and HTML in a goal title, nickname attempt and review note. Expect plain text display, and the nickname rejected.
13. Try to load the app inside an iframe on another site. Expect it to be blocked.
14. Open the built JavaScript and search for `service_role`, `eyJ` tokens other than the anon key, and any password. Expect none.
15. Reset-password with a real and a made-up email. Expect identical responses.
16. Block a user and check that they cannot send you a request or see anything new.

## 9. Sources used

Supabase documentation on Row Level Security, Auth (MFA, CAPTCHA, password strength and leaked-password protection, rate limits, sessions) and platform limits; Cloudflare Pages headers and Turnstile; OWASP Application Security Verification Standard and Cheat Sheet Series (authentication, session management, CSP); Have I Been Pwned range API documentation; Apple documentation on web apps. Verify current settings and limits in each dashboard before launch.