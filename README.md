# Gamelife

A free, local-first PWA that turns personal goals into daily inputs with XP, levels, streaks, an adaptive hexagon, and private-goal social accountability.

See the full specification in [`docs/`](docs/):
- `prd.md`, `icp.md`, `features.md` — product and scope
- `ui-ux.md`, `wireframe.md` — dark "System" design tokens and screens
- `architecture.md`, `trd.md` — local-first sync, reference SQL, tests
- `cybersecurity.md` — threat model, controls, acceptance gates
- `gsd.md` — phase-by-phase build plan

## Repository layout

```text
gamelife/
├─ apps/web/               React + Vite + TS + Tailwind PWA
│  ├─ src/
│  │  ├─ features/         today, progress, goals, circle, me, onboarding
│  │  ├─ core/             shared constants & pure logic (xp, levels, streaks, hexagon)
│  │  ├─ data/             dexie schema, outbox, sync loop, supabase client (P2)
│  │  ├─ ui/               design-system components and tokens
│  │  └─ main.tsx
│  ├─ public/              icons, manifest assets, _headers
│  └─ vite.config.ts
├─ supabase/
│  ├─ migrations/          timestamped SQL (P1)
│  ├─ tests/               pgTAP tests (P1)
│  └─ config.toml
├─ tests/                  parity vectors & Playwright e2e (P3+)
├─ docs/                   the nine spec files
└─ .github/workflows/      ci.yml, keepalive.yml, backup.yml
```

## Local development

```bash
npm ci
cp .env.example apps/web/.env.local
npm run dev
```

Checks:

```bash
npm run lint
npm run typecheck
npm run test
npm run build
npm run audit:high
```

Local Supabase stack (requires Docker Desktop running):

```bash
npx supabase start
npx supabase status
```

## P0 manual setup checklist

Complete these in your own accounts (never paste production secrets into the repo or prompts):

- [ ] Push this repository to a **private** GitHub repository
- [ ] Enable **2FA** on GitHub, Supabase, Cloudflare, and Google (`docs/cybersecurity.md` S-08)
- [ ] Create the **Supabase production project** (dev stays local in Docker)
- [ ] Create a **Cloudflare Pages** project connected to the repo:
  - Build command: `npm run build`
  - Build output directory: `apps/web/dist`
  - Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_TURNSTILE_SITE_KEY`
- [ ] Replace `YOUR-PROJECT-REF` in `apps/web/public/_headers` with your Supabase project reference
- [ ] Create a **Cloudflare Turnstile** site; put the site key in Pages env and the secret key only in Supabase Auth settings
- [ ] Create a **Google OAuth** client (test mode works for initial two-user testing)
- [ ] Apply the Auth settings checklist (`docs/cybersecurity.md` S-03): min password 12, email confirmations on, CAPTCHA on, anonymous sign-ins off, refresh-token rotation on, redirect allow-list set
- [ ] Decide on custom SMTP or Google-only sign-in
- [ ] Install **Tailscale** on laptop and phone for testing dev builds on real devices
- [ ] Add GitHub repository secrets for `keepalive.yml` (`SUPABASE_URL`, `SUPABASE_ANON_KEY`) and later `backup.yml` (P10)
- [ ] **P0 phone test:** install the empty app from the Cloudflare Pages `*.pages.dev` URL on Android Chrome and confirm CI is green
