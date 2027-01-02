# Gamelife

A free, offline-first PWA that turns personal goals into daily inputs with XP, levels, streaks, an adaptive hexagon, and private-goal social accountability.

- **Live URL:** `https://gamelife.thephoenixoff.workers.dev`
- **Status:** v1.0 feature complete (Phases P0–P11 shipped)

## Stack
- React 19 + Vite + TypeScript (strict) + Tailwind CSS v4 + React Router
- Dexie (IndexedDB) local-first event log & outbox sync loop
- Chart.js (lazy-loaded radar hexagon & line graphs)
- `vite-plugin-pwa` (Workbox offline app shell, `NetworkOnly` for Supabase)
- Supabase free plan (Postgres, Auth, RLS, `security definer` RPCs, pgTAP tests)
- Cloudflare Workers static assets + strict CSP `_headers` + Turnstile
- GitHub Actions (`ci.yml`, `keepalive.yml`, `backup.yml`)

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

## Remaining manual checks before public sharing
- Confirm 2FA is enabled on **Supabase**, **Cloudflare**, **Google**, and **GitHub**.
- Rotate any secrets ever pasted in chat (DB password, Turnstile secret, Google client secret).
- Configure `SUPABASE_DB_URL`, `AGE_RECIPIENT`, `BACKUP_PRIVATE_REPO`, and `BACKUP_REPO_TOKEN` for `.github/workflows/backup.yml` (pushing encrypted backups to a **separate private repo**) and test one restore.
- Pin GitHub Actions in `.github/workflows/*.yml` to full commit SHAs before inviting strangers.
- Run the **iPhone install & 7-day real-phone test** (both Android Chrome & iPhone Safari home-screen install) and tag `v1.0`!
