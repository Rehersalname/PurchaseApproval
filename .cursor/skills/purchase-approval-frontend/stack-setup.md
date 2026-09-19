# Stack setup

Install latest packages. Do not pin patch versions in docs you generate.

Node.js **22.22+**. **This repo is Vite only** — do not scaffold Next.js.

## Vite (React)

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

`browser-image-compression` is required for receipt and proposal photos. Wrapper: `src/lib/compress-image.ts` — `maxSizeMB: 1`, `maxWidthOrHeight: 1920`, `useWebWorker: true`, prefer `image/jpeg`. If the library throws, upload the original only when `file.size <= 5 * 1024 * 1024`; otherwise block submit. Client compress is UX only; the API still rejects non-images and files over 5 MB.

Vite also:

```bash
npm install react-router
```

React Router data-mode imports (current official):

```ts
import { createBrowserRouter } from "react-router"
import { RouterProvider } from "react-router/dom"
```

Package is `react-router`, not `react-router-dom`.

TanStack Query v5 object API only:

```ts
useQuery({ queryKey: ["queues", "boss"], queryFn })
useMutation({ mutationFn, onSuccess })
```

Use `isPending` (not `isLoading`) and `gcTime` (not `cacheTime`). Official loading pattern: check `isPending`, then `isError`, then render `data` (this also narrows TypeScript).

## Query client

`src/lib/query-client.ts` — factory + browser singleton. Never share one `QueryClient` across tests; create a fresh client per test.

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

let browserQueryClient: QueryClient | undefined

export function getQueryClient() {
  if (typeof window === "undefined") return createQueryClient()
  if (!browserQueryClient) browserQueryClient = createQueryClient()
  return browserQueryClient
}

export const queryClient = getQueryClient()
```

Use `createQueryClient()` in tests so caches do not leak. Mount `<ReactQueryDevtools initialIsOpen={false} />` only in development.

Auth-gated lists fetch in the browser via `useQuery`. Do not invent build-time data fetches that need a Bearer token.

## Vitest

```bash
npm install -D vitest jsdom @testing-library/react @testing-library/dom @testing-library/user-event @testing-library/jest-dom
```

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

`.gitignore`: add `.vitest/`.

## Env

`.env.example`:

```
VITE_API_BASE_URL=http://localhost:3000
```

Default to `http://localhost:3000` if unset (backend port).

Hosted demo (Render static site): set `VITE_API_BASE_URL` to the Render API origin at **build** time. Do not put Supabase keys in the SPA. File bytes stay behind authenticated API GET routes. Planned $7 upgrade is API-only (Render Starter); the static site stays free.

`src/lib/env.ts`:

```ts
export function getApiBaseUrl(): string {
  return import.meta.env.VITE_API_BASE_URL || "http://localhost:3000"
}
```

## TypeScript

Keep `strict: true`. Ban `any` in `src/`. API functions take and return types from `src/types/api.ts`.
