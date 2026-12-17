# tabclash web

React PWA (Vite + React + TypeScript + Tailwind 4). The Go API lives in `adrinand/tabclash-api`; the two repos meet at the HTTP contract.

## Commands

Use pnpm; Node 26 is pinned in `.nvmrc`.

- `pnpm dev` — Vite dev server, proxies `/api` to `VITE_API_URL` (default `http://localhost:8080`)
- `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test`, `pnpm build` — all run in CI and must pass
- `pnpm format` — apply Prettier

## Conventions

- No CORS configuration: the browser is always same-origin, `/api` is proxied locally and routed by the ingress in production.
- All API calls go through `src/api/client.ts` (`apiRequest` / `ApiError`); it sends `credentials: 'include'` and unwraps the contract error envelope. Do not call `fetch` directly in components.
- The API contract is a document (`Architecture/API Contract.md` in the project vault), not a shared package. Update the contract before either side diverges from it. Per-endpoint TypeScript types stay out until the contract freezes into OpenAPI.
- Tailwind 4 is configured CSS-first (`@import 'tailwindcss'` in `src/index.css`); there is no `tailwind.config.js`.
- Styling is mobile-first.

## Layout

- `src/main.tsx` — entry, mounts `RouterProvider`
- `src/router.tsx` — routes
- `src/api/client.ts` — fetch wrapper and `ApiError`
- `src/test/setup.ts` — test setup (jest-dom)
- `scripts/ensure-pnpm.mjs` — preinstall guard against npm/yarn
