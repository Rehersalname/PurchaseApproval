# Hosting and file storage

Product lock (`PROJECT_SPEC.md` §12.4 / NFR-15). Do not invent Firebase, public buckets, or a Render persistent disk.

## Environments

| Environment | Compute | Database | Photo bytes |
| --- | --- | --- | --- |
| Local / CI | Vite 5173 + Express 3000 | Docker `postgres:16` host **5434** | `FILE_STORAGE=local` under `uploads/` |
| Demo (free) | Render static `frontend/` + Render web `backend/` (`plan: free`) | Supabase Postgres | `FILE_STORAGE=supabase` private buckets |
| Demo + ~$7 | Same; upgrade **only** the Render API to **Starter** (always-on) | Same Supabase Postgres | Same Supabase Storage |

The $7 step does **not** move files onto Render disk. It does **not** replace Supabase Postgres.

## Redeploy note (variance dual-ack + withdraw, 2026-09-21)

No new Render env vars or Supabase buckets. Redeploy **API** (runs `prisma migrate deploy`) + **web** after these migrations:

- `20260921120000_variance_dual_ack` — `varianceResult` + Boss/Finance ack columns
- `20260921180000_withdrawn_status` — `WITHDRAWN` enum

Existing private `receipts` / `avatars` buckets stay. Demo branch in use: `cursor/api-doc` (keep Render services on that branch, or merge to `main` before switching).

## Pause prevention (Supabase Free)

Supabase Free may pause after ~1 week unused. Mitigation (not Render Starter):

- `GET /health` runs `SELECT 1` against Postgres (`200` `{ status: "ok" }` / `503` `{ status: "unavailable" }`).
- GitHub Action `.github/workflows/keep-hosted-demo-awake.yml` — cron **00:17, 08:17, and 16:17 UTC daily** + `workflow_dispatch` — GETs hosted `/health` with cold-start retries.
- The workflow must be present on GitHub's **default branch** or its schedule will not run.
- Default base URL: `https://purchase-approval-api-6q3n.onrender.com`. Override with repo **Actions variable** `HOSTED_API_BASE_URL` (no trailing slash).
- This is **pause prevention**, not auto-restore. If Supabase is already paused, the owner must resume it in the Dashboard (or use the privileged Management API) before `/health` can succeed.
- Three daily Render cold starts use only a small share of free monthly hours. Do not turn this into a high-frequency uptime monitor; it does not replace Starter for API sleep.

## `FILE_STORAGE`

`src/config/env.ts` + `src/services/file-store.ts`. Thin wrappers: `receipt-storage.ts`, `avatar-storage.ts`.

| Value | When | Bytes |
| --- | --- | --- |
| `local` (default) | Local, Jest, any machine without Supabase | `UPLOADS_DIR` / `AVATARS_DIR` (gitignored). Tests use temp dirs. |
| `supabase` | Hosted demo / production | Private buckets. **`SUPABASE_SERVICE_ROLE_KEY` must be the legacy `service_role` JWT** (starts with `eyJ`, payload `role: "service_role"`) from Supabase → Settings → API Keys → **Legacy**. Do **not** use `sb_secret_…` or the `anon` JWT — Storage then inserts as `anon` and returns `new row violates row-level security policy`. Also set `SUPABASE_URL`. Defaults buckets: `receipts`, `avatars`. API uses Node **22** (or `ws` transport) because supabase-js boots Realtime and needs a WebSocket. |

Public JSON still exposes authenticated GET paths only:

- `/api/v1/purchase-requests/:id/receipts/:receiptId/file`
- `/api/v1/purchase-requests/:id/proposal-photos/:photoId/file`
- `/api/v1/users/:id/avatar-file`

Never persist a public bucket URL. Never put files under `public/`. Stream through the API with the same RBAC as today. Open-stream helpers are **async**.

## Postgres URLs

| Env | Use |
| --- | --- |
| `DATABASE_URL` | App + Prisma Client. Local Docker, or Supabase **transaction pooler** `:6543` (add `?pgbouncer=true` if Prisma warns). |
| `DIRECT_URL` | `prisma migrate deploy`. Prefer Supabase **direct** `db.<ref>.supabase.co:5432`, or session pooler `:5432` if the host is IPv4-only. Do **not** set both env vars to the exact same string when one should be transaction pooler and the other direct/session. |

Enable TLS when `NODE_ENV=production`, the host is Supabase, or the URL has `sslmode=require`.

Supabase still exposes PostgREST on the project URL with the public `anon` key. Enable **RLS on every public table and add no policies** for `anon` / `authenticated`. Prisma (table owner / superuser) bypasses RLS. Do **not** `FORCE ROW LEVEL SECURITY` and do **not** put the anon key in the SPA. Private Storage buckets stay private; photos still stream through the Express API. Storage `storage.objects` RLS is separate — the API must call Storage with the **legacy service_role JWT** so uploads bypass that RLS.

## Render (`render.yaml` at repo root)

- Static site: `frontend/` build, `VITE_API_BASE_URL` = API origin (build-time).
- Web service: `backend/`, `plan: free` now; later change **that service only** to Starter.
- Secrets (`sync: false`): `JWT_SECRET`, `DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CORS_ORIGIN`.
- `FILE_STORAGE=supabase` on the web service.
- Do **not** add a Render disk. Do **not** use Render free Postgres.

`.do/app.yaml` is an alternate DigitalOcean spec. Prefer Render + Supabase for the $0 / $7 path. DigitalOcean ephemeral disk is not a file store — use `FILE_STORAGE=supabase` there too.

This repo’s API is Express. Do not add NestJS or FastAPI hosts.
