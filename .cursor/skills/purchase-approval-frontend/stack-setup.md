# Stack setup (bootstrap only)

**This app is already shipped** in `frontend/`. Do **not** re-run `npm create vite` for normal feature work. Prefer [SKILL.md](SKILL.md), [architecture.md](architecture.md), and the live `package.json` / `vite.config.ts`.

Use this file only when rebuilding the SPA from scratch or checking package majors.

## Locked host

Node.js **22.22+**. **Vite + React only** — do not scaffold Next.js.

## Bootstrap checklist (greenfield only)

1. `npm create vite@latest` with `react-ts`; Tailwind v4 via `@tailwindcss/vite` (`@import "tailwindcss"` in CSS — no `tailwind.config.js`).
2. Path alias `@/*` on tsconfig + `vite.config.ts` `resolve.alias`.
3. Packages: `@tanstack/react-query`, `react-hook-form`, `@hookform/resolvers`, `zod`, `browser-image-compression`, `react-router` (not `react-router-dom`).
4. Vitest + Testing Library (`jsdom`); `src/test/setup.ts` imports `@testing-library/jest-dom/vitest`.
5. Env: `VITE_API_BASE_URL` default `http://localhost:3000`. Hosted Render static: set API origin at **build** time. Never put Supabase keys in the SPA.

## Ports (this repo)

| App | Port |
| --- | --- |
| Vite SPA | **5173** |
| Express API | **3000** |

Query client: factory + browser singleton; fresh client per test. Use TanStack Query v5 (`isPending`, `gcTime`). Compress receipts/proposals client-side (≤ 1 MB / 1920px when the library loads); API still enforces image MIME and 5 MB.
