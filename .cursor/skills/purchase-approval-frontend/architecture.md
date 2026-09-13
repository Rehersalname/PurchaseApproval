# Architecture

## Decoupled components

Split **containers** (hooks, routing, auth, `useQuery`) from **presentational** components (props in, JSX out).

| Kind | May | Must not |
| --- | --- | --- |
| Presentational (`QueueList`, `QueueCard`, `StatusBadge`, `QueryStatus`, `Header` chrome) | Receive typed props, Tailwind layout | Call `fetch`, `useQuery`, `useMutation`, or `useAuth` except Header |
| Container / page | `useQuery` / `useMutation` / `useAuth`, map API → props | Duplicate markup that belongs in a shared presentational component |
| `lib/*` | `fetch`, storage, QueryClient | Import React components |

Responsive: mobile-first Tailwind. Header wraps (`flex-col gap-3 md:flex-row md:items-center`). Queue lists are one column, `sm:grid-cols-2`, `xl:grid-cols-3`. Main has `container mx-auto px-4 py-6`. Interactive targets at least `min-h-10`. Do not hide primary nav behind hover-only desktop patterns.

## Layout

`AppLayout`:

```tsx
<div className="min-h-svh bg-zinc-50 text-zinc-900">
  <Header />
  <main className="container mx-auto px-4 py-6">{children}</main>
</div>
```

Vite: `{children}` is `<Outlet />`. Next: `{children}` is the App Router `children` from the root layout (Header lives in the client layout wrapper).

Do not add charts or fake stats. Home, Profile, Settings, Requests, Reports, and Users are real product pages — not empty chrome.

## Providers

`src/app/providers.tsx` accepts `children` (and on Vite, optional `queryClient` for tests):

```tsx
<QueryClientProvider client={queryClient}>
  <AuthProvider>{children}</AuthProvider>
</QueryClientProvider>
```

**Vite `src/main.tsx`:**

```tsx
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppProviders queryClient={queryClient}>
      <RouterProvider router={router} />
    </AppProviders>
  </StrictMode>,
)
```

**Next `src/app/layout.tsx`:** Server Component. Import `globals.css`. Wrap `<body>` with `<AppProviders>`. Put `AppLayout` inside providers (client wrapper) so `Header` can call `useAuth`.

## API client

`src/lib/api-client.ts` — thin `fetch` wrapper:

- `baseURL` from `getApiBaseUrl()` (local default `http://localhost:3000`; Render static sets `VITE_API_BASE_URL` at build time)
- JSON headers
- If `getAccessToken()` is set, send `Authorization: Bearer ${token}`
- Receipt and avatar bytes: `api.getBlob` on authenticated GET paths. Do not use public bucket URLs or put Supabase keys in the SPA.
- Throw a typed `ApiError` on non-OK (`status`, `code?`, `message` from `{ error: { code, message } }` when present)
- Helpers: `api.get<T>(path)`, `api.post<T, B>(path, body?)` with explicit generics from `src/types/api.ts`
- `api.postForm<T>(path, formData: FormData)` — same auth/error handling; **do not** set `Content-Type` (browser sets multipart boundary). Used for receipt photo upload.
- `api.getBlob(path)` — returns `Blob` (`.../receipts/:receiptId/file`). Not JSON.

Never return `Response.json()` as `any`.

`src/lib/auth-storage.ts`:

- `getAccessToken()`, `setAccessToken(token | null)`, `clearAccessToken()`
- `sessionStorage` key `accessToken`
- Safe on SSR/prerender/jsdom: guard `window`

## Auth provider

`AuthProvider` state: `{ user, isAuthenticated, isReady }`.

Boot:

1. `isReady = false`
2. If no token → `user = null`, `isReady = true`
3. If token → `GET /api/v1/auth/me` via React Query key `queryKeys.auth.me`
4. Success → set `user`; 401/error → `clearAccessToken()`, `user = null`
5. `isReady = true`

Actions:

- `login(body: LoginRequest)` → `POST /api/v1/auth/login` → store token → set user → invalidate `queryKeys.auth.me`
- `logout()` → clear token, `queryClient.removeQueries({ queryKey: ["auth"] })`, `user = null`
- There is **no** `register` action. Admin/Boss create users on `/users` (`POST /api/v1/users`) and stay signed in as themselves

`useAuth()` throws if used outside `AuthProvider`.

While `!isReady`, guards render a small centered "Loading…" label, not the page.

## Forms

Zod schemas in `src/features/auth/schemas.ts`:

- Login: `email` (email), `password` (min 1)
- Create user (`/users`, Admin/Boss): `name` (min 1), `email` (email), `password` (min 8), `role`

`useForm` + `zodResolver`. Do **not** pass a single generic `useForm<z.infer<typeof schema>>()` when input and output differ (`z.coerce` / `.transform`). Omit the generic or pass `useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>()`.

Native `<form noValidate>` + `register()`. Login submit calls `login`, then navigate to `/`. Map API errors to a form-level message. Do not add a public register form.

Receipt logging (Buyer, ready-to-buy): Zod + RHF for one `amount` (≥ 0) plus **1–5** files. Before submit, `await compressReceipt(file)` on **each** file from `src/lib/compress-receipt.ts`. Show “Compressing photo…” and a thumbnail per file. Build `FormData` with `amount` and file field `receipt` appended 1–5 times. JPEG/PNG/WebP only. Cannot add photos after the request leaves `APPROVED_READY`.

```ts
import imageCompression from "browser-image-compression"

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024

export async function compressReceipt(file: File): Promise<File> {
  try {
    return await imageCompression(file, {
      maxSizeMB: 1,
      maxWidthOrHeight: 1920,
      useWebWorker: true,
      fileType: "image/jpeg",
    })
  } catch {
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new Error("Receipt photo is too large. Use a photo under 5 MB.")
    }
    return file
  }
}
```

Format timestamps with `src/lib/datetime.ts`:

```ts
const TZ = "Asia/Yangon"

export function formatYangon(iso: string): string {
  const body = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso))
  return `${body}`
}
```

Always include date **and** time, e.g. `9 Sep 2026, 4:12 PM`. Settings states that times are Myanmar time. Do not append `(Yangon)`. Do not use the browser’s local zone in v1. Do not show UTC in the UI.

## Routes

**Vite** — `src/app/router.tsx`, created once at module scope:

```ts
createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      {
        element: <ProtectedRoute />,
        children: [
          { path: "profile", element: <ProfilePage /> },
          { path: "settings", element: <SettingsPage /> },
          {
            element: <RoleRoute allow={["MANAGER"]} />,
            children: [
              { path: "queues/manager", element: <ManagerQueuePage /> },
              { path: "queues/finance", element: <FinanceQueuePage /> },
            ],
          },
        ],
      },
      {
        element: <GuestRoute />,
        children: [
          { path: "login", element: <LoginPage /> },
        ],
      },
    ],
  },
])
```

`ProtectedRoute`: if `!isAuthenticated` → `<Navigate to="/login" replace state={{ from: location }} />`, else `<Outlet />`.

`GuestRoute`: if `isAuthenticated` → `<Navigate to="/" replace />`, else `<Outlet />`.

`RoleRoute`: if `user.role` not in `allow` → `<Navigate to="/" replace />`, else `<Outlet />`.

**Next.js:** same rules in small client wrappers (`ProtectedRoute`, `GuestRoute`, `RoleRoute`) around each page. Use `useRouter().replace(...)` from `next/navigation`. Static export cannot use `next.config` redirects.

## Header

Flex wrap. Links: Home, Requests, Reports, Profile, Settings. **`ADMIN` or `BOSS` → Users** (`/users`). No `/queues/:name` header links. Logged out: Login only (no Register). Logged in: Logout with Yes/No confirm. Requests list filters: Status + From / To (created).

Active link: `aria-current="page"` plus a visible underline/weight change.
