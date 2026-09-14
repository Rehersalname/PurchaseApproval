# Standard tests

Use the shared render helper. Do not test implementation details (internal state, CSS class strings). Prefer roles, labels, and headings.

## Test render helper

`src/test/render.tsx` wraps RTL `render` with:

1. A **new** `QueryClient` (`retry: false`)
2. `AuthProvider`
3. Routing:
   - Vite: `createMemoryRouter` + `RouterProvider` from `react-router` / `react-router/dom`
   - Next: wrap with a tiny stub of `next/navigation` (`vi.mock("next/navigation")`) **or** render the page component inside `AppProviders` and assert content without full App Router. Prefer mocking `useRouter` / `usePathname` once in `src/test/setup.ts`.

Export `renderApp(ui, { route = "/", user }?)`. If `user` is passed, `setAccessToken("test-token")` and mock `GET /api/v1/auth/me` to return `{ user }` before render.

## Fetch mocking

Stub `globalThis.fetch` with `vi.fn()`. Helper:

```ts
function jsonResponse(data: unknown, status = 200) {
  return Promise.resolve(
    new Response(JSON.stringify(data), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  )
}
```

`afterEach`: `vi.restoreAllMocks()`, `sessionStorage.clear()`, `queryClient` garbage-collected via a fresh client per test.

## Required files

### `src/lib/auth-storage.test.ts`

- `setAccessToken` then `getAccessToken` returns the value
- `clearAccessToken` returns `null`
- `setAccessToken(null)` clears

### `src/lib/api-client.test.ts`

- With a stored token, `api.get("/api/v1/auth/me")` sends `Authorization: Bearer test-token`
- Without a token, no `Authorization` header
- Non-OK response throws `ApiError` with `status`
- `api.postForm` sends `FormData` and does **not** set `Content-Type: application/json`
- `api.getBlob` returns a `Blob` on 200

### `src/lib/compress-receipt.test.ts`

- Mock `browser-image-compression`: success returns the compressed `File`
- Mock throw: original ≤ 5 MB is returned; original over 5 MB throws / rejects submit

### `src/lib/datetime.test.ts`

- A known UTC instant formats with date and time (`9 Sep 2026, 4:12 PM`), no `(Yangon)` suffix
- Uses `Asia/Yangon` (spot-check offset vs UTC); does not follow the machine local zone

### `src/features/auth/schemas.test.ts`

- Login rejects empty email / invalid email
- Create-user schema rejects password shorter than 8
- Valid payloads parse

### `src/features/auth/login-form.test.tsx`

- Renders email + password fields and submit
- Submit empty → validation messages visible
- Successful login calls `POST /api/v1/auth/login` with JSON body and lands on `/`

### `src/features/auth/auth-provider.test.tsx`

- No token: `isAuthenticated` is false after ready
- Valid token: fetches `/me` and exposes `user`
- 401 from `/me`: clears token and stays logged out

### `src/features/auth/protected-route.test.tsx`

- Unauthenticated `/profile` → `/login`
- Authenticated `/profile` → profile heading

### `src/features/auth/guest-route.test.tsx`

- Authenticated `/login` → `/`

### `src/components/layout/header.test.tsx`

- Shows Home, Requests, Reports, Profile, Settings links
- Logged out: Login only — **no** Register
- Logged in as `BUYER`: Logout; **no** Users; no `/queues/:name` links
- Logged in as `MANAGER`: **no** Users
- Logged in as `BOSS` or `ADMIN`: Users link
- Logout opens Yes/No (`Log out?`) and does not sign out on No
- Notification badge counts `needsAction` only; a done item has Open request and no Mark as read

### `src/components/query-status.test.tsx`

- `isPending` → loading status
- `isError` → message + Retry fires `onRetry`
- Empty success → empty copy
- Children render on success with items

### `src/features/queues/use-queue.test.tsx`

- Pending: queue page shows loading status (mock a never-resolving fetch or delayed promise)
- Success: renders item titles from `PurchaseRequestListResponse`
- Error: shows error UI and Retry refetches
- While refetching with existing data: list stays visible

### `src/pages/queues/manager-queue-page.test.tsx`

- Authenticated `MANAGER` sees heading and items from `GET /api/v1/queues/manager`
- Authenticated `BUYER` does not see manager items (redirect)

### `src/pages/settings-page.test.tsx`

- Authenticated users see Settings, theme, change password, and display facts (Myanmar time, MMK, English)
- Change password opens Yes/No before `POST /users/me/password`
- No Cash / Cash Equivalents fields; do not call cash-account APIs

### `src/pages/reports-page.test.tsx`

- Cards: closed, ongoing, over-budget closes, within-budget closes — not cash totals
- Each title is a link to `/requests/:id`
- Variance column shows Within budget / Over budget labels

### `src/pages/users-page.test.tsx`

- Admin/Boss see Users; Buyer/Manager redirect
- Create user opens Yes/No (`Create this Buyer account?`) before `POST /users`
- Delete user opens Yes/No (`Delete this user?`) before `DELETE /users/:id`

## Scripts

`npx vitest run` must pass with **no skipped** required tests. Add `test` / `test:run` to `package.json`.
