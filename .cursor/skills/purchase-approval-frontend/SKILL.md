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

**This repo (shipped):** Header is Home, Requests, Reports, Profile, Settings, Users (Admin/Boss), bell, avatar, Login or Logout — no Register and no `/queues/:name` nav. Settings is theme, change password, and display facts. Click a receipt, proposal, or profile photo to enlarge. Color only variance lines (green / amber + text). Yes/No confirm only for account changes — not Approve / Reject / receipt / refuse / withdraw / theme / Save. Reports title opens the request. Reports table is Number (`N-YYMMDD-0001`), Date, Description, Outlet, Operation Manager, Boss, Finance Manager, Purchasing, Status (Needs revise / Withdrawn / variance labels). Operation Manager create is Submit only (no Save draft); Needs revise has Save / Submit / Withdraw. Requests list has no Submitter column. After you act, a notification with `needsAction` false is muted and hides Mark as read.

Read supporting files only as needed:

- Install and config → [stack-setup.md](stack-setup.md) (**bootstrap only** — app already shipped)
- Providers, layout, auth, decoupled components → [architecture.md](architecture.md)
- Strict API payload interfaces → [api-types.md](api-types.md)
- Approval queues + React Query loading states → [approval-queues.md](approval-queues.md)
- Required tests → [tests.md](tests.md)

## Host

**This repo is Vite + React only.** Do not scaffold Next.js. Do not mix hosts. Do not use axios, Redux, SWR, TanStack Router, or Pages Router.

Versions observed 2026-09: Vite **8.x**, React **19.2.x**, Tailwind CSS **v4**, TanStack Query **5.x**, React Hook Form **7.x**. Prefer official CLIs and current docs.

Official sources:

- https://vite.dev/guide/
- https://tailwindcss.com/docs/installation/using-vite
- https://tanstack.com/query/latest/docs/framework/react/guides/queries
- https://react-hook-form.com/get-started
- https://vitest.dev/guide/

## Locked stack

| Layer | Choice |
| --- | --- |
| UI | React 19 + TypeScript (`strict`) |
| Host | **Vite 8** `react-ts` + React Router (not Next.js) |
| Styling | Tailwind CSS v4 (`@import "tailwindcss"`) |
| Forms | React Hook Form + Zod + `@hookform/resolvers` |
| Data | `@tanstack/react-query` (`QueryClientProvider`) |
| HTTP | `fetch` wrapper in `src/lib/api-client.ts` (no axios); `postForm` for receipt / proposal / avatar photos |
| Images | `browser-image-compression` for receipt and proposal photos (≤ 1 MB / 1920px when the library loads) |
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
- [ ] Vite + Tailwind v4 + TypeScript strict
- [ ] Providers in the required order
- [ ] Empty layout + Header + Home / Profile / Settings
- [ ] JWT login / token verification + guards (no `/register`)
- [ ] Strict API interfaces in src/types/api.ts
- [ ] Requests / detail / reports with React Query pending / error / empty / refetch UI
- [ ] Purchasing receipt + OM proposal photos: compress + multipart (no typed URL)
- [ ] Standard tests + vitest run passing
```

1. Do not re-scaffold. Follow [stack-setup.md](stack-setup.md) only for a greenfield Vite tree; otherwise extend the existing `frontend/`.
2. Implement file tree, provider order, layout, and auth from [architecture.md](architecture.md).
3. Add payload types from [api-types.md](api-types.md). Every `api.get/post` call uses those types — no `any`.
4. Build lists/detail from [approval-queues.md](approval-queues.md). Pages own `useQuery`; presentational components receive data only.
5. Write tests from [tests.md](tests.md). Run `npx vitest run` before declaring done.
6. Ship `.env.example`. Never commit secrets.

## File tree (required)

```
src/
  app/providers.tsx
  app/router.tsx
  main.tsx
  index.css
  components/
    layout/app-layout.tsx
    layout/header.tsx
    query-status.tsx
    status-badge.tsx
  features/auth/
    auth-provider.tsx
    use-auth.ts
    protected-route.tsx
    guest-route.tsx
    login-form.tsx
    schemas.ts
  features/queues/
    queue-list.tsx
    queue-card.tsx
    use-queue.ts
    query-keys.ts
  features/requests/
    photo-files-field.tsx
    receipt-form.tsx
    action-panels.tsx
  lib/
    api-client.ts
    auth-storage.ts
    query-client.ts
    env.ts
    compress-image.ts
    datetime.ts
  types/
    api.ts
  pages/
    home-page.tsx
    profile-page.tsx
    settings-page.tsx
    login-page.tsx
    requests-page.tsx
    new-request-page.tsx
    request-detail-page.tsx
    reports-page.tsx
    users-page.tsx
  test/
    setup.ts
    render.tsx
```

Vite only: `AppLayout` uses `<Outlet />`. Do not add Next.js `src/app/**` pages. Do not add `/register`.

Colocate `*.test.ts(x)` next to the unit under test.

## Provider order (required)

```
StrictMode
  QueryClientProvider     // src/lib/query-client.ts
    AuthProvider          // JWT session + /me verification
      RouterProvider      // create once at module scope
```

Create the router **once** at module scope. `AuthProvider` must not call `useNavigate` (it sits above the router). Route guards handle redirects.

## Pages

Empty shell: `AppLayout` = `Header` + `<main>{children}</main>`. No sidebar, no dummy widgets.

| Path | Page | Access |
| --- | --- | --- |
| `/` | Home | public |
| `/profile` | Profile | authenticated |
| `/settings` | Settings | authenticated. Theme, change password, display facts. Yes/No before changing password. No opening balances. |
| `/login` | Login | guest |
| `/requests` | All requests | authenticated |
| `/requests/new` | New request (outlet + optional proposal photos) | `OPERATION_MANAGER` |
| `/requests/:id` | Request detail. Click a receipt or proposal photo to enlarge. Color only variance history lines. | authenticated |
| `/reports` | Snapshot report. Title opens the request. Columns: Number, Date, Description, Outlet, Operation Manager, Boss, Finance Manager, Purchasing, Status. | authenticated |
| `/users` | Users | `ADMIN` or `BOSS` |

Header: app name, Home, Requests, Reports, Profile, Settings, **Users** (Admin and Boss only), notification bell, current-user avatar, Login or Logout. No Register. The five roles are locked. Responsive: row on `md+`, stacked/wrapped on small screens. Requests list: Status + From / To (created); no Submitter column. Queue API paths exist for role filters; they are not header links.

Home / Profile / Settings are real product pages (not empty chrome). Profile: name, email, role, own photo (click to enlarge). Settings: theme, change password (Yes/No first), display facts. Requests, detail, reports, and users are the data-heavy surfaces.

## Auth contract

Align with the backend (`/api/v1`):

```
POST /api/v1/auth/login     { email, password }        → { user, accessToken }
GET  /api/v1/auth/me        Authorization: Bearer <token>  → { user }
POST /api/v1/users          { name, email, password, role } → { user }  // ADMIN or BOSS
DELETE /api/v1/users/:id    ADMIN or BOSS → 204
```

`user` is `{ id, name, email, role, isActive, avatarUrl }`. Roles: `OPERATION_MANAGER` | `BOSS` | `FINANCE_MANAGER` | `PURCHASING` | `ADMIN`. `ADMIN` is identity-only (users). `BOSS` can also manage users. There is **no** public register and **no** email invite. Header: Admin and Boss get a Users link (`/users`).

On boot, if a stored token exists, verify it with `/me`. 401 clears the session. Attach `Authorization: Bearer <token>` on every API call after login. Persist the access token in `sessionStorage` (key `accessToken`). Guard `window` for jsdom. Do not add refresh-token machinery unless the user asks. Do not decode JWT for authorization.

## Definition of done

- `npm run build` and `npx vitest run` succeed
- Unauthenticated `/profile` and `/settings` redirect to `/login`
- Authenticated `/login` redirects to `/`. There is no `/register` page
- Wrong-role routes (e.g. non-OM on `/requests/new`) redirect to `/`
- Login form and Admin/Boss create-user form validate with Zod + React Hook Form
- Token verification runs on startup via `/me`
- Requests / detail / reports render pending, error, empty, and success states via React Query
- Every API helper is typed with interfaces from `src/types/api.ts`
- Presentational components do not call `fetch` or `useQuery`
- Purchasing logs a receipt as **1–5 multipart photos + one amount**, or refuses with a note; Operation Manager may attach **1–5 proposal photos**; compress runs when `browser-image-compression` is available
- Receipt, proposal, and avatar previews use authenticated `GET` paths + object URLs. Do not invent public bucket URLs.
- Hosted SPA (Render static) sets `VITE_API_BASE_URL` to the API origin **at build time**. Local default remains `http://localhost:3000`.
- Timestamps use `formatYangon` (date and time, `Asia/Yangon`). CSV export downloads are authenticated blobs, not JSON
- User-facing copy is **English only** (`lang="en"`). No language toggle.
