---
name: purchase-approval-frontend
description: >-
  Implements and maintains the Purchase Approval Vite React SPA (Tailwind,
  React Query, RHF, typed API payloads, requests, receipt upload). Use when
  changing frontend/. This repo is Vite only — not Next.js. Approval only —
  no cash ledger.
---

# Purchase Approval Frontend

This repo’s SPA is **Vite + React** in `frontend/`. Product locks: [purchase-approval](../purchase-approval/SKILL.md). `PROJECT_SPEC.md` wins. Do not switch this repo to Next.js.

**This repo (shipped):** Header is Home, Requests, Reports, Profile, Settings, Users (Admin/Boss), bell, avatar, Login or Logout — no Register and no `/queues/:name` nav. Settings is theme, change password, and display facts. Click a receipt or profile photo to enlarge. Color only variance lines (green / amber + text). Yes/No confirm only for account changes — not Approve / Reject / receipt / close / theme / draft. Reports title opens the request. After you act, a notification with `needsAction` false is muted and hides Mark as read.

Read supporting files only as needed:

- Install and config (Vite vs Next.js) → [stack-setup.md](stack-setup.md)
- Providers, layout, auth, decoupled components → [architecture.md](architecture.md)
- Strict API payload interfaces → [api-types.md](api-types.md)
- Approval queues + React Query loading states → [approval-queues.md](approval-queues.md)
- Required tests → [tests.md](tests.md)

## Host choice

**Default: Next.js (Static Export)** — App Router, `output: "export"`, client-side data via React Query.

**Escape hatch: Vite (React)** — if the user names Vite, an SPA without Next, or wants `index.html` + React Router.

Shared application code (types, api client, auth, forms, queues, presentational components) is the same. Only the shell differs: Next.js `src/app/**` vs Vite `react-router`.

Do **not** mix hosts. Do **not** use Next.js server features that static export forbids (Server Actions, cookies, redirects config, proxy/middleware, ISR, default `next/image` optimizer, dynamic Route Handlers). Do **not** use axios, Redux, SWR, TanStack Router, or Pages Router.

Versions observed 2026-09 (npm latest at research time): Next.js **16.3.x**, Vite **8.x**, React **19.2.x**, Tailwind CSS **v4**, TanStack Query **5.101.x**, React Hook Form **7.83.x**, `@hookform/resolvers` **5.5.x**. Always prefer official CLIs and `@latest` over pinning patches in generated docs.

Official sources:

- https://nextjs.org/docs/app/guides/static-exports
- https://nextjs.org/docs/app/api-reference/cli/create-next-app
- https://vite.dev/guide/
- https://tailwindcss.com/docs/installation/framework-guides/nextjs
- https://tailwindcss.com/docs/installation/using-vite
- https://tanstack.com/query/latest/docs/framework/react/guides/queries
- https://tanstack.com/query/latest/docs/framework/react/guides/advanced-ssr
- https://react-hook-form.com/get-started
- https://vitest.dev/guide/

## Locked stack

| Layer | Choice |
| --- | --- |
| UI | React 19 + TypeScript (`strict`) |
| Host | Next.js 16 App Router **static export** **or** Vite 8 `react-ts` |
| Styling | Tailwind CSS v4 (`@import "tailwindcss"`) |
| Forms | React Hook Form + Zod + `@hookform/resolvers` |
| Data | `@tanstack/react-query` (`QueryClientProvider`) |
| HTTP | `fetch` wrapper in `src/lib/api-client.ts` (no axios); `postForm` for receipt photos |
| Images | `browser-image-compression` for receipt photos (≤ 1 MB / 1920px when the library loads) |
| Auth | JWT Bearer login + `GET /api/v1/auth/me` verification. No public register |
| Tests | Vitest + jsdom + React Testing Library + jest-dom + user-event |

Build responsive, decoupled React components.

Include a default empty layout with a header and Home, Profile, and Settings pages.

Include standard JWT login with token verification. No public register and no email invites. Admin or Boss create users on `/users`.

Implement React Query to handle loading states for the approval queues.

Ensure strict TypeScript interfaces for all API payloads.

## Workflow

Copy and track:

```
Progress:
- [ ] Pick host (Next static export default, or Vite)
- [ ] Scaffold + Tailwind v4 + TypeScript strict
- [ ] Providers in the required order
- [ ] Empty layout + Header + Home / Profile / Settings
- [ ] JWT login / token verification + guards (no `/register`)
- [ ] Strict API interfaces in src/types/api.ts
- [ ] Approval queues with React Query pending / error / empty / refetch UI
- [ ] Buyer receipt photo: compress + multipart `POST .../receipt` (no typed URL)
- [ ] Standard tests + vitest run passing
```

1. Scaffold with the official CLI for the chosen host. Follow [stack-setup.md](stack-setup.md).
2. Implement file tree, provider order, layout, and auth from [architecture.md](architecture.md).
3. Add payload types from [api-types.md](api-types.md). Every `api.get/post` call uses those types — no `any`.
4. Build queues from [approval-queues.md](approval-queues.md). Queue pages own `useQuery`; presentational components receive data only.
5. Write tests from [tests.md](tests.md). Run `npx vitest run` before declaring done.
6. Ship `.env.example`. Never commit secrets.

## File tree (required)

Shared under `src/` on both hosts:

```
src/
  app/providers.tsx
  components/
    layout/app-layout.tsx
    layout/header.tsx
    query-status.tsx          # pending / error / empty / refetch
    status-badge.tsx
  features/auth/
    auth-provider.tsx
    use-auth.ts
    protected-route.tsx
    guest-route.tsx
    login-form.tsx
    schemas.ts
  features/queues/
    queue-list.tsx            # presentational
    queue-card.tsx            # presentational
    use-queue.ts              # useQuery wrapper
    query-keys.ts
  lib/
    api-client.ts
    auth-storage.ts
    query-client.ts
    env.ts
    compress-receipt.ts       # browser-image-compression wrapper
    datetime.ts               # formatYangon — Asia/Yangon date and time
  types/
    api.ts                    # all request/response interfaces
  pages/                      # Vite: route elements. Next: re-export from app/
    home-page.tsx
    profile-page.tsx
    settings-page.tsx
    login-page.tsx
    queues/
      manager-queue-page.tsx
      boss-queue-page.tsx
      buyer-queue-page.tsx
      manual-queue-page.tsx
  test/
    setup.ts
    render.tsx
```

**Next.js extra** (`src/app/`): `layout.tsx`, `globals.css`, `page.tsx`, `profile/page.tsx`, `settings/page.tsx`, `login/page.tsx`, `queues/manager/page.tsx`, `queues/boss/page.tsx`, `queues/buyer/page.tsx`, `queues/manual/page.tsx`. Those files are thin wrappers around `src/pages/*`. Root layout wraps `AppProviders` + `AppLayout`. This repo is Vite — do not add `/register`.

**Vite extra**: `src/main.tsx`, `src/index.css`, `src/app/router.tsx`. `AppLayout` uses `<Outlet />`.

Colocate `*.test.ts(x)` next to the unit under test.

## Provider order (required)

```
StrictMode
  QueryClientProvider     // src/lib/query-client.ts
    AuthProvider          // JWT session + /me verification
      children            // router (Vite) or AppLayout + pages (Next)
```

Next.js: `src/app/providers.tsx` is `'use client'`. Mount it from the root Server Component layout. Do not put `QueryClientProvider` directly in a Server Component.

Vite: create the router **once** at module scope. `AuthProvider` must not call `useNavigate` (it sits above the router). Route guards handle redirects.

## Pages

Empty shell: `AppLayout` = `Header` + `<main>{children}</main>`. No sidebar, no dummy widgets.

| Path | Page | Access |
| --- | --- | --- |
| `/` | Home | public |
| `/profile` | Profile | authenticated |
| `/settings` | Settings | authenticated. Theme, change password, display facts. Yes/No before changing password. No opening balances. |
| `/login` | Login | guest |
| `/requests` | All requests | authenticated |
| `/requests/new` | New request | `BUYER` |
| `/requests/:id` | Request detail. Click a receipt photo to enlarge. Color only variance history lines. | authenticated |
| `/reports` | Closed-request report. Title opens the request. Variance uses Within / Over labels and colors. | authenticated |
| `/users` | Users | `ADMIN` or `BOSS` |

Header: app name, Home, Requests, Reports, Profile, Settings, **Users** (Admin and Boss only), notification bell, current-user avatar, Login or Logout. No Register. Do not add a fifth role. Responsive: row on `md+`, stacked/wrapped on small screens. Requests list: Status + From / To (created).

Home / Profile / Settings are real product pages (not empty chrome). Profile: name, email, role, own photo (click to enlarge). Settings: theme, change password (Yes/No first), display facts. Requests, detail, reports, and users are the data-heavy surfaces. Queue URLs from the starter skill are filters, not header links.

## Auth contract

Align with the backend starter (`/api/v1`):

```
POST /api/v1/auth/login     { email, password }        → { user, accessToken }
GET  /api/v1/auth/me        Authorization: Bearer <token>  → { user }
POST /api/v1/users          { name, email, password, role } → { user }  // ADMIN or BOSS
DELETE /api/v1/users/:id    ADMIN or BOSS → 204
```

`user` is `{ id, name, email, role, isActive }`. Roles: `BUYER` | `MANAGER` | `BOSS` | `ADMIN`. `ADMIN` is identity-only (users). `BOSS` can also manage users. There is no fifth role and no `EMPLOYEE` role in v1. There is **no** public register and **no** email invite. Header: Admin and Boss get a Users link (`/users`).

On boot, if a stored token exists, verify it with `/me`. 401 clears the session. Attach `Authorization: Bearer <token>` on every API call after login. Persist the access token in `sessionStorage` (key `accessToken`). Guard `window` (Next prerender + jsdom). Do not add refresh-token machinery unless the user asks. Do not decode JWT for authorization.

## Definition of done

- `npm run build` and `npx vitest run` succeed
- Next host: `output: "export"` and build emits `out/` (no server features)
- Unauthenticated `/profile` and `/settings` redirect to `/login`
- Authenticated `/login` redirects to `/`. There is no `/register` page
- Wrong-role queue routes redirect to `/`
- Login form and Admin/Boss create-user form validate with Zod + React Hook Form
- Token verification runs on startup via `/me`
- Each approval queue renders pending, error, empty, and success states via React Query
- Every API helper is typed with interfaces from `src/types/api.ts`
- Components that display queue data do not call `fetch` or `useQuery`
- Buyer logs a receipt as **1–5 multipart photos + one amount**, not a typed URL; compress runs when `browser-image-compression` is available
- Receipt and avatar previews use authenticated `GET` paths + object URLs. Do not invent public bucket URLs.
- Hosted SPA (Render static) sets `VITE_API_BASE_URL` to the API origin **at build time**. Local default remains `http://localhost:3000`.
- Timestamps use `formatYangon` (date and time, `Asia/Yangon`). CSV export downloads are authenticated blobs, not JSON
- User-facing copy is **English only** (`lang="en"`). No language toggle.
