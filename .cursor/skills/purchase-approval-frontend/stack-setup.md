# Stack setup

Install latest packages. Do not pin patch versions in docs you generate. If a CLI prompt appears, take the default that still matches this skill (TypeScript, Tailwind, App Router, `@/*`).

Node.js **22.22+**.

## A. Next.js (Static Export) — default host

```bash
npx create-next-app@latest <app-name> --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --yes
cd <app-name>
```

`create-next-app` already wires Tailwind v4 (`@import "tailwindcss"` + `@tailwindcss/postcss`). Do not add `tailwind.config.js` or `@tailwind` directives.

`next.config.ts`:

```ts
import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
}

export default nextConfig
```

`trailingSlash: true` emits `/about/index.html` (friendlier for static hosts). `images.unoptimized` is required because the default image optimizer is unsupported in static export. Prefer `<img>` unless the user asks for `next/image`.

**Forbidden with this host:** Server Actions, cookies, `redirects`/`rewrites`/`headers` in config, proxy/middleware, ISR, Route Handlers that read the request, `dynamicParams: true` without `generateStaticParams`. Auth and queues are 100% client-side.

Env: `NEXT_PUBLIC_API_BASE_URL`. Read in `src/lib/env.ts`.

Devtools only when `process.env.NODE_ENV === "development"`.

## B. Vite (React) — escape hatch

```bash
npm create vite@latest <app-name> -- --template react-ts
cd <app-name>
npm install
npm install tailwindcss @tailwindcss/vite
```

`src/index.css` — replace contents with `@import "tailwindcss";`. No `tailwind.config.js`, no PostCSS.

Path alias on **both** `tsconfig.json` and `tsconfig.app.json`:

```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": { "@/*": ["./src/*"] }
  }
}
```

```bash
npm install -D @types/node
```

`vite.config.ts`:

```ts
import path from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
  },
})
```

Import `defineConfig` from `vitest/config` if the `test` field does not type-check on `vite`.

Env: `VITE_API_BASE_URL`. Read in `src/lib/env.ts`.

## Shared packages

```bash
npm install @tanstack/react-query react-hook-form @hookform/resolvers zod browser-image-compression
npm install -D @tanstack/react-query-devtools @tanstack/eslint-plugin-query
```

`browser-image-compression` is required for Step 6. Wrapper: `src/lib/compress-receipt.ts` — `maxSizeMB: 1`, `maxWidthOrHeight: 1920`, `useWebWorker: true`, prefer `image/jpeg`. If the library throws, upload the original only when `file.size <= 5 * 1024 * 1024`; otherwise block submit. Client compress is UX only; the API still rejects non-images and files over 5 MB.

Vite also:

```bash
npm install react-router
```

React Router data-mode imports (current official):

```ts
import { createBrowserRouter } from "react-router"
import { RouterProvider } from "react-router/dom"
```

Package is `react-router`, not `react-router-dom`. Next.js uses `next/link` and `next/navigation` instead — do not install React Router on the Next host.

TanStack Query v5 object API only:

```ts
useQuery({ queryKey: ["queues", "manager"], queryFn })
useMutation({ mutationFn, onSuccess })
```

Use `isPending` (not `isLoading`) and `gcTime` (not `cacheTime`). Official loading pattern: check `isPending`, then `isError`, then render `data` (this also narrows TypeScript).

## Query client

`src/lib/query-client.ts` — factory + browser singleton (official TanStack Next.js pattern). Next prerenders Client Components at build, so never share one `QueryClient` across the "server" pass and a later browser session.

```ts
import { QueryClient } from "@tanstack/react-query"

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        gcTime: 5 * 60_000,
        retry: 1,
        refetchOnWindowFocus: false,
      },
    },
  })
}

function isServer() {
  return typeof window === "undefined"
}

let browserQueryClient: QueryClient | undefined

export function getQueryClient() {
  if (isServer()) return createQueryClient()
  if (!browserQueryClient) browserQueryClient = createQueryClient()
  return browserQueryClient
}

export const queryClient = getQueryClient()
```

If the installed `@tanstack/react-query` exports `environmentManager.isServer()`, use that instead of `typeof window`. Do **not** initialize the client with `useState(() => new QueryClient())` unless there is a Suspense boundary below the provider.

Use `createQueryClient()` in tests so caches do not leak. Mount `<ReactQueryDevtools initialIsOpen={false} />` only in development.

Do **not** prefetch auth-gated queues during `next build`. Static export cannot send the user's Bearer token at generate time. Queues fetch in the browser via `useQuery`.

## Vitest (both hosts)

```bash
npm install -D vitest jsdom @testing-library/react @testing-library/dom @testing-library/user-event @testing-library/jest-dom
```

Next.js: add a separate `vitest.config.ts` (do not stuff Vitest into `next.config.ts`). Alias `@` the same way.

`src/test/setup.ts`:

```ts
import "@testing-library/jest-dom/vitest"
```

`package.json` scripts:

```json
{
  "test": "vitest",
  "test:run": "vitest run"
}
```

`.gitignore`: add `.vitest/` and Next `out/`.

## Env

`.env.example`:

```
VITE_API_BASE_URL=http://localhost:3000
NEXT_PUBLIC_API_BASE_URL=http://localhost:3000
```

Keep only the variable for the chosen host in the real `.env`. Default to `http://localhost:3000` if unset (backend starter port).

Hosted demo (Render static site): set `VITE_API_BASE_URL` to the Render API origin at **build** time. Do not put Supabase keys in the SPA. File bytes stay behind authenticated API GET routes. Planned $7 upgrade is API-only (Render Starter); the static site stays free.

`src/lib/env.ts`:

```ts
export function getApiBaseUrl(): string {
  const fromVite = import.meta.env?.VITE_API_BASE_URL
  const fromNext = process.env.NEXT_PUBLIC_API_BASE_URL
  return fromVite || fromNext || "http://localhost:3000"
}
```

Guard `import.meta.env` if the Next TypeScript config does not define it — then read only `NEXT_PUBLIC_*` on that host.

## TypeScript

Keep `strict: true`. Ban `any` in `src/`. API functions take and return types from `src/types/api.ts`.
