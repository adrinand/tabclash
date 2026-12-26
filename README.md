# tabclash

React PWA for office and friend groups to log foosball and table tennis matches, verify results, and track ratings. The Go API lives in a separate repository, [`adrinand/tabclash-api`](https://github.com/adrinand/tabclash-api).

## Requirements

- Node 26 LTS (pinned in `.nvmrc`)
- pnpm 12 (`packageManager` in `package.json`)

This repo uses pnpm only; `npm` and `yarn` installs are rejected by `scripts/ensure-pnpm.mjs`.

## Local development

The API and web repos are separate and meet at the HTTP contract. Local development runs two processes and the browser stays same-origin:

1. Start the local API stack (Postgres + Go API on `http://localhost:8080`) — see the `tabclash-api` README.
2. In this repo:

```bash
cp .env.example .env
pnpm install
pnpm dev
```

The Vite dev server serves the app and proxies `/api` to `VITE_API_URL` (default `http://localhost:8080`), so no CORS configuration is needed. Check the proxy with `curl http://localhost:5173/api/health`.

## Scripts

| Command             | Purpose                                |
| ------------------- | -------------------------------------- |
| `pnpm dev`          | Vite dev server with `/api` proxy      |
| `pnpm build`        | Production build into `dist/`          |
| `pnpm preview`      | Serve the production build locally     |
| `pnpm lint`         | ESLint                                 |
| `pnpm format`       | Format with Prettier                   |
| `pnpm format:check` | Check formatting without writing       |
| `pnpm typecheck`    | TypeScript project references, no emit |
| `pnpm test`         | Vitest + React Testing Library         |

## Project layout

- `src/main.tsx` — app entry, wraps the router in `AuthProvider`.
- `src/router.tsx` — public `/signin`, `/auth/callback/:provider`, `/auth/merge`; guarded `/` (home snapshot), `/matches`, `/matches/new`, `/matches/:id`, `/groups`, `/groups/new`, `/groups/:id`, `/groups/:id/leaderboard`, `/groups/:id/members`, `/groups/:id/settings`, `/notifications`, `/profile`, `/profile/:userId`, `/onboarding` and `/join/:token`.
- `src/auth/` — `AuthContext` (session cookie via `GET /api/me`; pending merge token kept in memory only) and `RequireAuth` route guard.
- `src/pages/` — sign-in, OAuth callback, merge confirmation, home, match creation/list/detail, group leaderboard, notifications, groups, group settings/members, onboarding and profile screens.
- `src/components/` — shared match list/cards, score input/result form and admin edit form, invite link/QR panel, pull-to-refresh, recap sheet, achievements, group sub-navigation and form controls.
- `src/notifications/` — notifications and weekly recap contexts.
- `src/hooks/` — reusable hooks, including `useMatchStream` for revisioned SSE match live updates.
- `src/api/client.ts` — thin `fetch` wrapper: sends credentials, unwraps the API contract's `{"error": {"code", "message"}}` envelope into an `ApiError`.
- `src/api/*.ts` — endpoint helpers and contract types.
- `src/**/*.test.ts(x)` — Vitest tests, `src/test/setup.ts` loads jest-dom matchers.

## Contract rule

`Architecture/API Contract.md` in the project vault is the source of truth for the HTTP API. Update the contract before either repo diverges from it.
