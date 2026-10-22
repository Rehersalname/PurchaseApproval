# Purchase Approval — Project Specification

| Field | Value |
| --- | --- |
| Product | Purchase Approval |
| Version | 1.0 (v1) |
| Status | Approved for implementation |
| Stack | Independent Vite (React) SPA + Express 5 API (not a monorepo). Tailwind CSS, React Hook Form, PostgreSQL, Prisma ORM, JWT |

This document is the source of truth for the purchase-approval workflow. It supersedes earlier starter-skill status names where they conflict. A future agent should implement against this file, not against chat history. The shipped SPA header displays **Nara**; Purchase Approval is the workflow this file specifies.

Scaffolding skills for this product live in this repo: `.cursor/skills/purchase-approval-frontend/` and `.cursor/skills/purchase-approval-backend/`. Do not keep copies under the personal `~/.cursor/skills/` folder.

Clarifications locked with the product owner (2026-09-19; over-budget ack / withdraw **2026-09-21**):

- v1 roles are **Operation Manager, Boss, Finance Manager, Purchasing, Admin**. Purchasing is a separate person. Admin stays user-admin only.
- **ADMIN** manages users (create, set one role, deactivate, delete) so a Boss user-admin mistake can be fixed. **BOSS can do the same user-admin actions.** Admin is **not** a super-approver: Admin never Approve/Reject and never logs receipts.
- The persisted FSM uses: `SUBMITTED`, `PENDING_BOSS`, `PENDING_FINANCE`, `APPROVED_READY`, `RECEIPT_LOGGED`, `VARIANCE_REVIEW`, `CLOSED`, `WITHDRAWN`. There is no `PENDING_MANAGER`, `MANUAL_REVIEW`, or `MANUAL_CLOSE`.
- `budgetAmount` is the approved budget; `amount` is actual spend, set when Purchasing logs the receipt. **Within budget** → `CLOSED`. **Over budget** stays in `VARIANCE_REVIEW` with amount and receipts kept; **Boss** and **Finance Manager** each **Acknowledge** (required note); `CLOSED` only when **both** have acknowledged. Reject and Purchasing refuse still return to Operation Manager (`SUBMITTED`, Display Status **Needs revise**). Owning OM may **Withdraw** → `WITHDRAWN` (terminal, sets `closedAt`; history kept). A large pre-buy gap should be handled by Purchasing **refuse**, not by logging overspend.
- Architecture: **two independent apps** — `frontend/` (Vite + React SPA) and `backend/` (Express 5 + Prisma + PostgreSQL). Separate `package.json` and dependencies. No npm/pnpm/yarn workspaces, Turborepo, or Nx. The SPA calls `/api/v1` on the API origin (`VITE_API_BASE_URL`).
- Phase 5 is a **snapshot report**: all open requests plus `CLOSED` / `WITHDRAWN` rows in the period (by `closedAt`), with one cell per step (Operation Manager, Boss, Finance Manager, Purchasing) and Status. Cards stay closed (`CLOSED` only) / ongoing (excludes `CLOSED` and `WITHDRAWN`) / over-budget closes / within-budget closes.
- **No Save draft (2026-09-21):** SPA create is always create → optional proposal photos → submit. New-request page has **Submit** only. On **Needs revise**, OM has **Save** (patch) + **Submit** + **Withdraw**. Live badge for `SUBMITTED` is **Draft** (never submitted) or **Needs revise** — never plain “Submitted”. Requests list has **no Submitter column**.
- **Outlet (2026-09-19):** Operation Manager picks the shop the purchase is for from a seeded outlet list (`Main Shop`, `Downtown`, `North Branch`, `South Branch`). Required on create and submit. `GET /api/v1/outlets` returns active shops. There is no outlets admin page in v1.
- **Proposal photos (2026-09-19):** Operation Manager may attach optional **1–5** quote/item photos on create/revise (`POST .../proposal-photos`), same picker/compress/enlarge as Purchasing receipts. Not receipts. Kept through variance review and close.
- Notifications are **in-app only**.
- **Boss** reviews first (`PENDING_BOSS`). **Finance Manager** reviews second (`PENDING_FINANCE`). **Purchasing** logs the receipt (`APPROVED_READY`) or **refuses to buy** if the approved budget is not enough. Operation Manager owns submit/resubmit (`SUBMITTED`).
- Everyone may **list and open** requests. **Only the concerned actor** for the current status sees action buttons (Approve / Reject, the Purchasing receipt form, Refuse to buy, variance Acknowledge, or OM Save / Submit / Withdraw on Needs revise). Everyone else is **read-only** on that request.
- Each user has **exactly one role**, so self-approval cannot occur.
- Step 6 stores **1–5 uploaded receipt photos** (browser auto-compress with `browser-image-compression` when available), not a typed URL. One `amount` for the purchase; extra files are extra slips, not extra spends.
- **Receipts (2026-09-12):** max **5** photos per request, all in the same Ready-to-buy submit. Cannot add more after the request leaves `APPROVED_READY`. On-disk names stay unguessable. Download / `Content-Disposition` uses a safe ASCII name from the title (`Local_smoke_Paper_001.jpg`) or `receipt_<requestId>_001.jpg` when the title has no Latin letters. Never put the device filename in the header.
- Default (and v1 operating) currency is **Myanmar Kyat**, ISO `MMK`. Do not default to `USD`.
- Display timezone is **Asia/Yangon** for everyone, including people opening the app outside Myanmar. Format: `9 Sep 2026, 4:12 PM`. Settings states that times are Myanmar time. No browser-local timezone in v1.
- History is the **per-request timeline** (`PurchaseRequestEvent`). No company-wide activity page in v1.
- **CSV export** is available to every authenticated user (same as list/read). No Excel/PDF in v1.
- **UI language is English only.** Notifications, buttons, validation, API `message` text, and CSV headers are English. No language toggle and no extra locales.
- **Profile pictures (2026-09-11):** every role may upload, replace, and remove **their own** profile photo. Nobody sets another user’s picture (not even Admin/Boss). Optional; initials fallback when missing. Same MIME/size rules as receipts.
- **Hosting and file storage (2026-09-12):** demo host is **Render** (static SPA + Express web service) + **Supabase** (Postgres + private Storage). `FILE_STORAGE=local` writes `uploads/receipts/` and `uploads/avatars/` (gitignored) for local/test. Hosted demo sets `FILE_STORAGE=supabase` (private buckets `receipts` / `avatars`). Public JSON still exposes authenticated GET paths only — never a public bucket URL, never `public/`. On Supabase, **RLS is enabled on every public table with no policies** for PostgREST `anon` / `authenticated`; Prisma (table owner) bypasses RLS. Do not put the anon key in the SPA. Do not attach a Render persistent disk. Planned paid step: Render API **Starter (~$7/mo)** so the API does not sleep; keep Supabase for Postgres and photos. GitHub Action `keep-hosted-demo-awake` calls hosted `GET /health` (which runs `SELECT 1`) **three times daily** so Supabase Free receives a few database requests each day and is less likely to pause after ~1 week unused. This prevents inactivity pauses; it cannot resume an already-paused project. Optional `.do/app.yaml` is an alternate host, not the demo default.
- **Settings and reports (2026-09-19; over-budget ack / withdraw 2026-09-21):** Settings has theme, change password, and display facts (Myanmar time, MMK, English). Reports table is a **snapshot** of each request’s latest cycle (Date, Description, Outlet, Operation Manager, Boss, Finance Manager, Purchasing, Status). Rows: every open request plus `CLOSED` / `WITHDRAWN` whose `closedAt` falls in the selected period. Cards: closed in period (`CLOSED` only), ongoing (not `CLOSED` or `WITHDRAWN`), over-budget closes, within-budget closes. Variance is an **approval routing** check (within budget → close; over budget → dual Acknowledge by Boss and Finance Manager, then close). Over-budget closes count when both have acknowledged and the request is `CLOSED` over budget.
- **UI polish (2026-09-13; withdraw 2026-09-21):** Click a receipt, proposal, or profile photo to enlarge (overlay; Esc or click outside; next/prev when several). Color only variance lines — green **Within budget**, amber **Over budget** — with the text label so color is not the only cue. Yes/No confirm only for account changes (logout, create user, change role, activate/deactivate, delete user, change or set password). Not for Approve / Reject, receipt log, refuse to buy, variance Acknowledge, withdraw, theme, or Save. Reports title opens the request. After you act, a notification with `needsAction` false is muted, not highlighted, and hides Mark as read. Open request stays.
- **Over-budget acknowledgment (2026-09-21):** After Purchasing logs a receipt over budget, do **not** restart the Operation Manager. Stay in `VARIANCE_REVIEW`, keep `amount` and receipts. Boss and Finance Manager each Acknowledge with a required note (either order). Display Status while open: **Variance review** → **Boss acknowledged** or **Finance Manager acknowledged** → **Boss and Finance Manager acknowledged** then `CLOSED`.
- **No public register (2026-09-12):** there is no `/register` page and no `POST /auth/register`. Only **Admin or Boss** create users on `/users` (`POST /api/v1/users`). No email invites. Local seed creates the first Admin. Hosted first-Admin bootstrap is deferred until deploy (see §14).
- **Approval only:** v1 does not calculate cash, cash equivalents, opening balances, liquidity, or a general ledger. Variance is approval routing, not a cash posting.
- **Product name (UI):** the header mark and title are **Nara**.

---

## 1. Project overview

Purchase Approval is a web application that runs a rigid purchase-to-close workflow:

1. An **Operation Manager** submits (or resubmits) a purchase request with a budget.
2. A **Boss** reviews first (approve → Finance, reject → Operation Manager resubmit).
3. A **Finance Manager** reviews second (approve → ready to buy, reject → Operation Manager resubmit).
4. **Purchasing** logs the real purchase and receipt, or **refuses to buy** if the approved budget is not enough.
5. The system runs a **Variance check** (receipt total vs approved budget).
6. **Within budget** → auto-close. **Over budget** → short review: Boss and Finance Manager each **Acknowledge**; close only when both have acknowledged (amount and receipts kept).
7. Every **CLOSED** request appears on the closed-request report (budget vs actual), including over-budget closes after dual acknowledgment.

The workflow is a finite state machine. Each status has concerned actor(s). That person sees only **Approve / Reject**, the Purchasing receipt form / refuse to buy, variance **Acknowledge**, or (on Needs revise) OM **Save** / **Submit** / **Withdraw**. Anyone who is not concerned is **read-only** — there is no “skip to Ready to Buy” button. The API still returns `409 ILLEGAL_TRANSITION` if a stale or crafted request tries an illegal jump.

---

## 2. Goals

- Encode the flowchart as an explicit FSM with one legal transition table.
- Enforce RBAC so only the correct role can perform the action for a given state.
- Keep rejection loops explicit: Boss, Finance, or Purchasing refuse returns the request to `SUBMITTED` and notifies the Operation Manager to resubmit.
- Isolate variance math in a pure function; route over-budget work to dual Boss + Finance Manager acknowledgment, then `CLOSED`.
- Show closed requests on a simple report (budget vs actual), including over-budget closes.
- Ship independent frontend and backend projects that share `/api/v1` contracts and the same FSM table, so extra roles can land later without rewriting transitions.

---

## 3. Scope

### 3.1 In scope (v1)

- JWT login / session verify (`GET /api/v1/auth/me`). No public register.
- User administration: `ADMIN` and `BOSS` create users and assign exactly one role (fix Boss mistakes without giving Admin workflow powers).
- Purchase request lifecycle for the statuses in §7.1.
- In-app notifications (rejection to resubmit, plus “your action is required”).
- Receipt logging: actual `amount` plus **1–5 photo uploads** (auto-compress in the browser when the library is available).
- Automatic variance check; over budget stays open for Boss and Finance Manager acknowledgment, then closes.
- Snapshot report (period picker; Date / Description / Outlet / Operation Manager / Boss / Finance Manager / Purchasing / Status; CSV).
- Request **history timeline** (date and time, Asia/Yangon) and **CSV export** for everyone who can list.
- Empty chrome: header, Home, Profile, Settings, plus the approval and reporting screens below.
- **Profile pictures** for every role: own upload/replace/remove on `/profile`; shown in the header, `/users`, and request History.

### 3.2 Out of scope (v1)

- Extra submitter roles beyond Operation Manager. Five roles are locked: Operation Manager, Boss, Finance Manager, Purchasing, Admin.
- Email, SMS, or Slack notifications. No email invites or self-serve signup.
- Excel (`.xlsx`), PDF export, or a company-wide activity log. CSV + per-request timeline only.
- Non-English UI copy, a language toggle, extra locales, or `Accept-Language` switching. English only.
- Multi-currency FX, tax engines, three-way matching, PO/invoice OCR.
- External ERP/accounting push (QuickBooks, Xero, SAP).
- Refresh tokens, SSO, MFA.
- Next.js (including static export and fullstack Route Handlers), NestJS, FastAPI, and monorepo tooling (npm/pnpm workspaces, Turborepo, Nx).
- Cash / Cash Equivalents, opening balances, liquidity dashboards, or a general ledger.

### 3.3 Explicit non-goals

- Client-supplied `status` is never trusted. Only the FSM applies transitions.
- Finance review cannot be skipped: Boss approve always goes to `PENDING_FINANCE`. The UI never offers a skip action.
- No self-approval (one role per user).

---

## 4. User roles

| Role | v1 | Display name | Primary actions |
| --- | --- | --- | --- |
| `OPERATION_MANAGER` | Yes | Operation Manager | Create/submit; on **Needs revise** Save (patch), Submit, Withdraw. Otherwise read-only. |
| `BOSS` | Yes | Boss | Approve/reject only in `PENDING_BOSS`. **Acknowledge** over-budget variance in `VARIANCE_REVIEW` (until acknowledged). **Also** user-admin (same as Admin): create users, set role, deactivate, delete. |
| `FINANCE_MANAGER` | Yes | Finance Manager | Approve/reject only in `PENDING_FINANCE`. **Acknowledge** over-budget variance in `VARIANCE_REVIEW` (until acknowledged). Otherwise read-only. **Cannot** manage users. |
| `PURCHASING` | Yes | Purchasing | Receipt **or refuse to buy** only in `APPROVED_READY`. Separate person from Operation Manager. Otherwise read-only. |
| `ADMIN` | Yes | Admin | User-admin only: create users, set one role, deactivate, delete (fallback if Boss assigned the wrong person/role). **Read-only** on purchase requests. Never a concerned actor. |

Every user is created by **`ADMIN` or `BOSS`** on `/users`, or by local seed. There is **no** public register and **no** email invite. A user cannot change **their own** role. One role per user.

Local seed (`backend/prisma/seed.ts`): `admin@local.test` (**ADMIN**), `boss@local.test` (**BOSS**), `finance@local.test` (**FINANCE_MANAGER**), `operations@local.test` (**OPERATION_MANAGER**), `purchasing@local.test` (**PURCHASING**). All `isActive`. Shared local password is in `backend/.env.example` (not for production).

---

## 5. Functional requirements

### FR-1 Identity

- **No** `POST /auth/register` and **no** `/register` page.
- Login: `{ email, password }` → `{ user, accessToken }`. Deactivated user → `401 ACCOUNT_DISABLED`. Login is rate-limited (`429 TOO_MANY_REQUESTS`).
- `GET /me` verifies the Bearer token and returns `{ user }` (`id`, `name`, `email`, `role`, `isActive`, `avatarUrl`).
- Every authenticated request re-checks `isActive` and the current database role. A deactivated account’s existing JWT is rejected with `401 ACCOUNT_DISABLED`. A role change applies on the next request. The token’s `role` claim is not used for authorization.
- Passwords hashed with bcrypt. JWT payload: `{ sub, role }`. Default lifetime `8h` (`JWT_EXPIRES_IN`).
- Change own password on Settings: `POST /api/v1/users/me/password` `{ currentPassword, newPassword }` → **204**. Wrong current password → `401 INVALID_CREDENTIALS`. New password min 8.

### FR-2 Request CRUD and list

- Any authenticated user can **list and open** all purchase requests (no secret queues).
- Optional query `status` / `submitterId` for filtering. UI may offer tabs; they are filters, not permission boundaries.
- Interactive lists (`GET /purchase-requests`, queues, users, notifications) are cursor-paginated: `limit` default **50**, max **100**, opaque `cursor`. Response `{ items, nextCursor }`. Order is `createdAt` + `id` (requests/queues/notifications newest first; users oldest first). The SPA shows **Load more** when `nextCursor` is set.
- `GET /purchase-requests` also returns `actionableCount` (role-wide: Operation Manager own `SUBMITTED`; Boss `PENDING_BOSS` plus over-budget `VARIANCE_REVIEW` not yet Boss-acknowledged; Finance Manager `PENDING_FINANCE` plus over-budget `VARIANCE_REVIEW` not yet Finance-acknowledged; Purchasing `APPROVED_READY`; Admin 0). Home uses this count, not the current page.
- Only the **submitter** (Operation Manager owner) may create or edit fields, and only while `status = SUBMITTED`. Create/edit includes a required **Outlet** (shop) from `GET /api/v1/outlets`.
- **Concerned actor (UI):** show mutation controls only for the role (and owner, when required) whose action is due **now**. All other viewers of that request are read-only.

| Status | Concerned actor | Buttons / form |
| --- | --- | --- |
| `SUBMITTED` (Display **Draft**) | Owning Operation Manager | Legacy/interrupted create only; SPA always submits on create |
| `SUBMITTED` (Display **Needs revise**) | Owning Operation Manager | **Save** (patch), **Submit**, **Withdraw** |
| `PENDING_BOSS` | `BOSS` | Approve, Reject |
| `PENDING_FINANCE` | `FINANCE_MANAGER` | Approve, Reject |
| `APPROVED_READY` | `PURCHASING` | Log receipt (amount + 1–5 photos), or refuse to buy (required note) |
| `RECEIPT_LOGGED` | None (system) | Read-only (brief; variance runs in the same receipt call) |
| `VARIANCE_REVIEW` (within → closes immediately) | None (system) | Not shown as a waiting state |
| `VARIANCE_REVIEW` (over budget) | `BOSS` and/or `FINANCE_MANAGER` who have not yet acknowledged | **Acknowledge** (required note). The other role is read-only until they acknowledge. |
| `CLOSED` | None | Read-only |
| `WITHDRAWN` | None | Read-only (OM withdrew after Needs revise; soft terminate, history kept) |

`ADMIN` is never a concerned actor. They may open any request (read-only).

**Display Status** (list, detail, reports) while persisted `status` is `SUBMITTED`:

| History | Display Status |
| --- | --- |
| No `SUBMIT` event yet | **Draft** (legacy / interrupted create only; SPA always submits) |
| After Boss/Finance reject or Purchasing refuse | **Needs revise** |

Owning Operation Manager may **Withdraw** (`POST .../withdraw`) while Display Status is **Needs revise** → `WITHDRAWN` (terminal). Sets `closedAt`. Not a hard delete; history remains.

Do not show plain **Submitted** as the live badge for `SUBMITTED`.

**Display Status** while persisted `status` is `VARIANCE_REVIEW` and the outcome is over budget:

| Boss ack | Finance ack | Display Status |
| --- | --- | --- |
| No | No | Variance review |
| Yes | No | Boss acknowledged |
| No | Yes | Finance Manager acknowledged |
| Yes | Yes | Boss and Finance Manager acknowledged → then transition to `CLOSED` |

When `CLOSED` after over-budget dual ack, Status shows **Closed** (over-budget variance label remains on the variance history lines).

### FR-3 Submit / resubmit (Steps 1 and 5)

- Submit from `SUBMITTED` → `PENDING_BOSS`.
- Required on submit: title, `budgetAmount` ≥ 0, currency (default `MMK` — Myanmar Kyat), and `outletId` (active shop). Omit currency or send `MMK`. Do not default to `USD`. Missing outlet → `422 VALIDATION_ERROR`.
- Each request gets `requestNumber` once, at create: `N-YYMMDD-0001`. `YYMMDD` is the Asia/Yangon calendar day. The sequence restarts at `0001` each day and is never reused or changed (including after revise, withdraw, or close). Past `9999` in one day the sequence keeps growing (`N-YYMMDD-10000`). The client does not send it. JSON list, detail, and reports include `requestNumber`. Request CSV adds a `requestNumber` column. Report CSV adds a leading `number` column.
- Optional **proposal photos** (0–5): same image rules as receipts (JPEG/PNG/WebP, 5 MB, client compress). `POST /api/v1/purchase-requests/:id/proposal-photos` multipart file field `photo` **1–5** times, Operation Manager owner, only while `SUBMITTED`. Replaces the previous set. Public JSON `proposalPhotos[]` uses authenticated GET `/api/v1/purchase-requests/:id/proposal-photos/:photoId/file`. These are quote/item photos, not receipts. They survive variance review and close.
- `POST /purchase-requests` may include `submit: true` to create as `SUBMITTED` and run `SUBMIT` in the same call. The SPA always creates, optionally uploads proposal photos, then `POST .../submit` — **no Save draft** on `/requests/new`.
- After reject or purchasing refuse (Display Status **Needs revise**), the same Operation Manager may **Save** (patch), **Submit** (resubmit uses the same transition as submit), or **Withdraw**. Over-budget after receipt does **not** return here.

### FR-4 Boss review (first)

- Approve: `PENDING_BOSS` → `PENDING_FINANCE`.
- Reject: `PENDING_BOSS` → `SUBMITTED`, persist optional note, notify submitter (in-app) to resubmit.
- UI: Boss sees **Approve / Reject only** in `PENDING_BOSS`, and **Acknowledge** in over-budget `VARIANCE_REVIEW` until Boss has acknowledged. In every other status the Boss is read-only (except user-admin on `/users`).

### FR-5 Finance review (second)

- Approve: `PENDING_FINANCE` → `APPROVED_READY` (Ready to Buy). Freeze `budgetAmount` (no further Operation Manager edits to budget unless the request returns to `SUBMITTED` via reject or refuse).
- Reject: `PENDING_FINANCE` → `SUBMITTED`, optional note, in-app notify submitter.
- UI: Finance Manager sees **Approve / Reject only** in `PENDING_FINANCE`, and **Acknowledge** in over-budget `VARIANCE_REVIEW` until Finance has acknowledged. Otherwise read-only.

### FR-6 Purchasing logs purchase

- Only from `APPROVED_READY`. Any `PURCHASING` user, not the submitter.
- Purchasing enters **one** `amount` (actual / receipt total ≥ 0) and uploads **1–5 receipt photos** (camera or file picker). Extra photos are extra slips for the same purchase, not extra amounts. A URL-only receipt is **not** enough. Zero files or more than 5 → `422 VALIDATION_ERROR`.
- **Client auto-compress (required when the library loads):** `browser-image-compression` with `maxSizeMB: 1`, `maxWidthOrHeight: 1920`, `useWebWorker: true`, prefer `image/jpeg`, **per file**. Show a local preview of each compressed file. If compression fails for a file, upload that original **only if** it is ≤ 5 MB; otherwise block submit.
- Accept `image/jpeg`, `image/png`, `image/webp`. File input: `accept="image/*"` `multiple`, and `capture="environment"` so phones can take a photo.
- `POST /api/v1/purchase-requests/:id/receipt` as **multipart/form-data**: field `amount`, file field `receipt` repeated **1–5** times. Not JSON. This is the only upload; Purchasing cannot add photos after the request leaves `APPROVED_READY`.
- Server validates MIME + size (max **5 MB** each). Stores each file under an **unguessable** name via `FILE_STORAGE` (`local` → `uploads/receipts/`; `supabase` → private bucket `receipts`). Persist a `Receipt` row per file (`sortOrder` 1–5). Public JSON exposes `receipts[]` with authenticated GET paths `/api/v1/purchase-requests/:id/receipts/:receiptId/file`. Do not store files under `public/` or expose a public bucket URL.
- **Download name** (also `Content-Disposition` `filename`): ASCII only. Slug the request title (spaces → `_`, keep `A–Z a–z 0–9 _ -`, max 40 chars) then `_{NNN}` (`001`…`005` = `sortOrder`) and the MIME extension (`.jpg` / `.png` / `.webp`). If the slug is empty (e.g. Myanmar-only title), use `receipt_<purchaseRequestId>_{NNN}.jpg`. Never put the device filename in the header or in JSON.
- Client compression is UX only. The server still rejects non-images, oversized files, and a count outside 1–5.
- Transition: `APPROVED_READY` → `RECEIPT_LOGGED`, then the service **must** immediately run FR-7 in the same use-case (one HTTP call applies several legal FSM steps). Variance still uses the single `amount`, not a sum of files.
- **Refuse to buy:** if Purchasing finds the approved budget is not enough (especially a large gap), they do **not** log a receipt. `POST /api/v1/purchase-requests/:id/refuse` `{ note }` (required, trimmed, non-empty; else `422 VALIDATION_ERROR`). Event `PURCHASING_REFUSE`: `APPROVED_READY` → `SUBMITTED`. Persist the note as `reviewerNote`. Notify the submitter `RESUBMIT_REQUIRED`. Operation Manager revises and restarts Boss → Finance → Purchasing. No Yes/No confirm.

### FR-7 Variance check (Step 7)

- Pure function `checkVariance({ budgetAmount, amount })` in `src/domain/variance.ts`.
- Compare **logged receipt total (`amount`)** to **approved budget (`budgetAmount`)**.
- Cents rounding: `Math.round(value * 100)`; `amount <= budgetAmount` → `WITHIN_BUDGET`; else `OVER_BUDGET`.
- Persist `VARIANCE_REVIEW` as the state in which the check runs (audit), then:
  - Within budget → `CLOSED` immediately (same receipt HTTP transaction).
  - Over budget → **remain** in `VARIANCE_REVIEW`. Keep `amount` and receipt files. Record `varianceResult = OVER_BUDGET`. Do **not** notify Operation Manager to resubmit. Notify Bosses and Finance Managers `ACTION_REQUIRED` to Acknowledge.
- No other role may jump `RECEIPT_LOGGED` or `APPROVED_READY` directly to `CLOSED`.

### FR-8 Over-budget acknowledgment

- Purpose: ratify a purchase that already happened over the approved budget. Pre-buy “budget not enough” stays Purchasing **refuse** (FR-6).
- While `VARIANCE_REVIEW` and over budget: **Boss** and **Finance Manager** may each call Acknowledge **once**, in either order.
- `POST /api/v1/purchase-requests/:id/variance-acknowledge` `{ note }` (required, trimmed, non-empty; else `422`). Role must be `BOSS` or `FINANCE_MANAGER`. Wrong role → `403`. Already acknowledged by that role → `409 ILLEGAL_TRANSITION`. Not over-budget `VARIANCE_REVIEW` → `409`.
- Persist per role: `bossVarianceAcknowledgedAt` / `bossVarianceNote` and `financeVarianceAcknowledgedAt` / `financeVarianceNote` (or equivalent event + fields). Events: `BOSS_VARIANCE_ACK`, `FINANCE_VARIANCE_ACK`.
- When **both** acknowledgments exist → transition `VARIANCE_REVIEW` → `CLOSED` (over-budget close). Display Status briefly as **Boss and Finance Manager acknowledged**, then Closed.
- Until both have acknowledged, Display Status is **Variance review**, **Boss acknowledged**, or **Finance Manager acknowledged** as in FR-2.
- No Yes/No confirm on Acknowledge. Admin cannot acknowledge.

### FR-9 Notifications

- In-app `Notification` rows. Bell in the header. Mark read. Titles and bodies are **English**. Separate each item with a divider.
- Red badge count is notifications that **still need this user’s action** (`needsAction`). `GET /notifications` also returns `needsActionCount` for the badge (not a count of the current page). Taking the action (approve, reject, log receipt, refuse to buy, resubmit, variance acknowledge) clears that item from the badge. If `needsAction` is false, the row is muted, not highlighted, and **Mark as read** is hidden. Open request stays. Mark-as-read on an outstanding item does not hide the action.
- At minimum: on reject or purchasing refuse → submitter, type `RESUBMIT_REQUIRED`.
- Also: type `ACTION_REQUIRED` when a request enters a state that needs a role’s action (`PENDING_BOSS` → Bosses, `PENDING_FINANCE` → Finance Managers, `APPROVED_READY` → Purchasing, over-budget `VARIANCE_REVIEW` → Bosses and Finance Managers who have not yet acknowledged).
- `needsAction` is **derived** on `GET /notifications` from type + current request status + viewer (not a stored column).

### FR-10 Snapshot report (Phase 5)

- `/reports` lists **every open request** plus `CLOSED` / `WITHDRAWN` requests whose `closedAt` falls in the period. Title is a link to the request. Columns: Number (`requestNumber`), Date (`createdAt`, Yangon date and time), Description (title), Outlet, Operation Manager, Boss, Finance Manager, Purchasing, Status. Each JSON item includes `createdAt`. Actor cells come from the **last `SUBMIT` cycle** (`src/domain/report-snapshot.ts`): Operation Manager `DRAFT` / `SUBMITTED` / `REVISE`; Boss and Finance `null` / `PENDING` / `APPROVED` / `REJECTED`; Purchasing `null` / `PENDING` / `LOGGED` / `REFUSED`. UI shows `—` for `null`. Purchasing `PENDING` displays as **Buy**. Example: Finance reject → OM Revise, Boss Approved, Finance Reject, Purchasing —, Status **Needs revise**.
- Cards: closed count (`totals.count` = `CLOSED` in period only), ongoing count (not `CLOSED` and not `WITHDRAWN`, now), over-budget closes, within-budget closes. Over-budget closes count `CLOSED` rows in the period whose variance was over budget (dual-ack path). Any authenticated role may read and export CSV. `GET /api/v1/reports` **requires** `from` and `to` (ISO). Max span **366 days**; longer → `422 PERIOD_TOO_LONG`. If snapshot rows exceed **5000** → `422 EXPORT_TOO_LARGE` (same for the JSON report and both CSVs). Under the cap, return every snapshot row (no report-table pagination). `{ items, totals }` (`totals` includes `count` = closed purchases in period, `ongoingCount`, `overBudgetCount`, `withinBudgetCount`, `totalActual`, `totalBudget`). The UI default period is the current Myanmar-time month through now.

### FR-11 FSM engine

- Single module `src/domain/purchase-fsm.ts`: `canTransition(from, event)` and `applyTransition(from, event) → to`.
- Services never assign `status` except through this module.
- The UI never offers a skip/jump control. `409 ILLEGAL_TRANSITION` is the API safety net (stale page or crafted request), not a button the concerned person can press.
- Illegal transition → `409 CONFLICT` with code `ILLEGAL_TRANSITION`.

### FR-12 Date and time

- Persist all timestamps in UTC (`DateTime` / ISO-8601 with `Z` on the API).
- Display timezone is **`Asia/Yangon` for every user**, including people abroad. Do not use the browser’s local zone in v1.
- Helper: `src/lib/datetime.ts` (`formatYangon(iso)`).
- **Locked display:** `9 Sep 2026, 4:12 PM`. Settings explains that all times are Myanmar time. Do not append `(Yangon)` on every timestamp.
- **Always show date and time.** Never date-only. Never show raw UTC to the user.
- Surfaces: request list (created, last updated, closed), request detail header, **every history row**, reports, notifications, CSV columns.
- List API still accepts optional `createdFrom` / `createdTo`, `updatedFrom` / `updatedTo`, `closedFrom` / `closedTo` (Asia/Yangon, including time). The **Requests UI** exposes only **From / To** (created) plus Status.

### FR-13 Check history (request timeline)

- History is **only** the per-request timeline on `/requests/[id]`. No global activity page in v1.
- `GET /purchase-requests/:id` includes `events` oldest-first: `id`, `event`, `fromStatus`, `toStatus`, `note`, `createdAt`, `actorId`, `actorName`, `actorRole`, `actorAvatarUrl`.
- Variance / system steps still appear as rows; `actorRole` may be the Purchasing user who logged the receipt (same HTTP call) or `"SYSTEM"` when there is no user actor.
- Everyone who can open the request can see History (read-only). Notes from reject show on that row.

### FR-14 CSV export

- Any authenticated user. Same visibility as list/read.
- `GET /api/v1/purchase-requests/export` — same query filters as the list (ignore `limit`/`cursor`). Count matching rows first; more than **5000** → `422 EXPORT_TOO_LARGE`. UTF-8 with BOM. `Content-Disposition: attachment; filename="purchase-requests.csv"`. Columns include `outletName`, amounts in `MMK`, and **date+time** for created, updated, and closed (empty closed if still open).
- `GET /api/v1/reports/export?from=&to=` — required period, max 366 days. Snapshot rows (open + `CLOSED` / `WITHDRAWN` in period by `closedAt`). Same **5000**-row cap. Filename `reports.csv`. Columns: `date` (created, Yangon string), `description`, `outlet`, `operationManager`, `boss`, `financeManager`, `purchasing`, `status`. Empty string when that step has not started.
- Columns include amounts in `MMK` and **date+time** for created, updated, and closed (empty closed if still open). No `.xlsx` or PDF in v1.
- UI: **Export CSV** on `/requests` (current filters) and on `/reports` (current period). Datetimes in CSV use the same Yangon string as the UI.

### FR-15 User administration

- Who: **`ADMIN` or `BOSS`** (Boss may perform every Admin identity action). Operation Manager, Finance Manager, and Purchasing cannot.
- Purpose: **only** way to add users in v1 (any role). Also **correct a Boss mistake** (wrong role, wrong person) without letting Admin approve purchases. No public register. No email invite.
- `GET /api/v1/users` — list users (`id`, `name`, `email`, `role`, `isActive`, `createdAt`, `avatarUrl`) as `{ items, nextCursor }`. Never `passwordHash`.
- `POST /api/v1/users` — `{ name, email, password, role }` where `role` is `OPERATION_MANAGER | BOSS | FINANCE_MANAGER | PURCHASING | ADMIN`. Duplicate email → `409 EMAIL_TAKEN`.
- `PATCH /api/v1/users/:id` — `{ name?, role?, isActive? }`. Deactivate to keep purchase history.
- `DELETE /api/v1/users/:id` — **204**. Only when the user has **no** submitted requests and **no** history events. Otherwise `409 USER_HAS_HISTORY` (deactivate instead).
- `POST /api/v1/users/:id/password` — `{ password }` min 8. Admin/Boss set a new password for someone who is locked out. **403** if the target is self (use Settings).
- Forbidden: change **own** role; deactivate **self**; delete **self**; deactivate, delete, or change the role of the **last remaining active ADMIN** (`409 LAST_ADMIN`).
- Admin is **never** a concerned actor. Wrong-role review endpoints → 403.
- UI: `/users` for Admin and Boss only. Header link “Users”.
- User JSON includes `avatarUrl` (authenticated GET path or `null`). List/create/patch never accept a typed avatar URL.

### FR-16 Profile pictures

- **Every authenticated role** (`OPERATION_MANAGER`, `BOSS`, `FINANCE_MANAGER`, `PURCHASING`, `ADMIN`) may upload, replace, and remove **their own** profile picture. Optional — a missing picture is valid.
- Nobody uploads or deletes another user’s picture. Admin/Boss user-admin does **not** include avatar management for others.
- **Client auto-compress** when `browser-image-compression` loads: `maxSizeMB: 1`, `maxWidthOrHeight: 512`, `useWebWorker: true`, prefer `image/jpeg`. Show a local preview. If compression fails, upload the original **only if** it is ≤ 5 MB.
- Accept `image/jpeg`, `image/png`, `image/webp`. File input: `accept="image/*"` (camera capture optional).
- `POST /api/v1/users/me/avatar` as **multipart/form-data**, file field `avatar`. Not JSON. Returns `{ user }`. Replacing a picture deletes the previous stored file.
- `DELETE /api/v1/users/me/avatar` → **204**, clears stored file and `avatarUrl`.
- `GET /api/v1/users/:id/avatar-file` — any authenticated user; streams the image. **404** if that user has no picture (or unknown id). Do not store files under `public/`.
- Server validates MIME + size (max **5 MB**), stores an unguessable filename via `FILE_STORAGE` (`local` → `uploads/avatars/`; `supabase` → private bucket `avatars`). Persist `avatarUrl` (stored name internally; public JSON exposes `/api/v1/users/:id/avatar-file`), `avatarMimeType`, `avatarOriginalName`.
- Client compression is UX only. The server still rejects non-images and oversized files (`422 VALIDATION_ERROR`).
- UI: `/profile` has the upload/remove controls. Header shows the current user’s avatar (initials fallback). `/users` and request History show each person’s avatar when `avatarUrl` / `actorAvatarUrl` is set. Fetch files with `Authorization` and `URL.createObjectURL` (same as receipts).

---

## 6. Non-functional requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | TypeScript `strict`. Prisma enums for `PurchaseRequestStatus` and `Role`. No `any` on API payloads. |
| NFR-2 | All money stored as `Decimal(12,2)`. Variance uses integer cents; unit tests cover Within Budget and Over Budget. |
| NFR-3 | `/api/v1` versioning. Breaking changes go to `/api/v2`. |
| NFR-4 | HTTPS in production. Helmet on Express. CORS locked to the Vite origin. JWT secret ≥ 32 chars. Login rate-limited. Deactivated JWTs rejected on every authenticated request. CSV cells neutralize spreadsheet formulas (`=` `+` `-` `@`). |
| NFR-5 | List/detail p95 < 300 ms on typical dataset (< 10k requests) excluding cold start. Interactive lists use cursor pages (`limit` ≤ 100). Reports/CSV refuse more than 5000 snapshot or matching rows (`422 EXPORT_TOO_LARGE`). |
| NFR-6 | Audit: `PurchaseRequestEvent` row per successful transition (`fromStatus`, `toStatus`, `actorId`, `at`). |
| NFR-7 | Accessibility: forms labeled, queue/list loading via `role="status"`, keyboard operable header. |
| NFR-8 | Tests: unit (FSM + variance), integration (auth, illegal transitions, reject loop, purchasing refuse, variance within-close, over-budget dual acknowledge then close). |
| NFR-9 | PostgreSQL 15+; Prisma Migrate committed. No SQLite in v1. |
| NFR-10 | Modular layers: Express routes stay thin; domain stays pure; the Vite app does not import Prisma. |
| NFR-11 | Receipt photos: **1–5** JPEG/PNG/WebP files per request, max 5 MB each on the server. Client compresses each to ≤ 1 MB / 1920px when `browser-image-compression` loads. Bytes live in `uploads/receipts/` when `FILE_STORAGE=local`, or the private Supabase `receipts` bucket when `FILE_STORAGE=supabase`. |
| NFR-12 | Display timezone `Asia/Yangon` for everyone (including abroad). UI and CSV: `9 Sep 2026, 4:12 PM`. API stores UTC. No browser-local zone in v1. Settings states that times are Myanmar time. |
| NFR-13 | User-facing text is English only (`lang="en"`). API `error.message` is English. |
| NFR-14 | Profile pictures: JPEG/PNG/WebP, max 5 MB on the server. Client compresses to ≤ 1 MB / 512px when `browser-image-compression` loads. Bytes live in `uploads/avatars/` when `FILE_STORAGE=local`, or the private Supabase `avatars` bucket when `FILE_STORAGE=supabase`. |
| NFR-15 | Hosted demo: Render static site + Render web service (`render.yaml`) and Supabase Postgres (`DATABASE_URL` pooler; `DIRECT_URL` for `prisma migrate deploy`). Free API may sleep (~15 min idle). Planned upgrade: Render Starter (~$7) always-on API; same Supabase DB and Storage. Enable RLS on every public table with no policies for PostgREST `anon` / `authenticated` (Prisma bypasses). GitHub Action `.github/workflows/keep-hosted-demo-awake.yml` GETs hosted `/health` (DB `SELECT 1`) three times daily (`00:17`, `08:17`, `16:17` UTC) to reduce Supabase Free inactivity pauses. It must live on the default branch. It prevents pauses; an already-paused project still requires owner restore. Tests and local stay on Docker Postgres + `FILE_STORAGE=local`. |

---

## 7. Data model

### 7.1 Status enum (locked)

```text
SUBMITTED
PENDING_BOSS
PENDING_FINANCE
APPROVED_READY
RECEIPT_LOGGED
VARIANCE_REVIEW
CLOSED
WITHDRAWN
```

Do not persist `REJECTED` as a status; rejection **is** the transition back to `SUBMITTED` (Display Status **Needs revise** after a prior `SUBMIT`). Over-budget after receipt stays in `VARIANCE_REVIEW` until both acknowledgments, then `CLOSED`. `WITHDRAWN` is terminal soft terminate (OM withdraw after Needs revise; history kept). There is no `PENDING_MANAGER`, `MANUAL_REVIEW`, or `MANUAL_CLOSE`.

### 7.2 Prisma models (logical)

**User**

- `id` String cuid
- `name`, `email` (unique), `passwordHash`
- `role` enum `OPERATION_MANAGER | BOSS | FINANCE_MANAGER | PURCHASING | ADMIN`
- `isActive` Boolean default true
- `avatarUrl` String? — stored filename internally; API JSON is the authenticated GET path or `null`
- `avatarMimeType` String?
- `avatarOriginalName` String?
- timestamps

**Outlet**

- `id` String cuid
- `name` String unique
- `isActive` Boolean default true
- timestamps
- Seeded shops: Main Shop, Downtown, North Branch, South Branch. No outlets admin page in v1.

**PurchaseRequest**

| Field | Type | Notes |
| --- | --- | --- |
| `id` | String cuid | PK |
| `submitterId` | String FK → User | Operation Manager who owns the request |
| `outletId` | String FK → Outlet | Shop this purchase is for. Required. |
| `title` | String | Required |
| `description` | String? | Optional |
| `budgetAmount` | Decimal(12,2) | Approved / requested budget. Set on submit; Operation Manager may change only in `SUBMITTED`. Frozen after Finance approve until reject-back or purchasing refuse. |
| `amount` | Decimal(12,2)? | Actual spend. Null until receipt log. Variance input. Kept on over-budget variance review and through close. One total for the purchase, even when several photos exist. |
| `currency` | String | Default `MMK` (Myanmar Kyat). v1 is MMK-only; no FX. |
| `status` | PurchaseRequestStatus | FSM current state |
| `varianceResult` | enum? | `WITHIN_BUDGET` \| `OVER_BUDGET` after the variance check. Null until then. |
| `bossVarianceAcknowledgedAt` | DateTime? | Set when Boss acknowledges over-budget variance. |
| `bossVarianceNote` | String? | Required note on Boss variance ack. |
| `financeVarianceAcknowledgedAt` | DateTime? | Set when Finance Manager acknowledges over-budget variance. |
| `financeVarianceNote` | String? | Required note on Finance variance ack. |
| `reviewerNote` | String? | Last Boss, Finance, or Purchasing-refuse note (approve/reject/refuse). |
| `createdAt` / `updatedAt` | DateTime | UTC. UI shows Asia/Yangon date **and** time. |
| `closedAt` | DateTime? | Set on first transition into `CLOSED` or `WITHDRAWN`. Null until then. |

**Receipt** (0–5 rows per request; 1–5 after a successful log)

| Field | Type | Notes |
| --- | --- | --- |
| `id` | String cuid | PK |
| `purchaseRequestId` | String FK | Parent request |
| `storedName` | String | Unguessable on-disk / bucket object name. Never returned in public JSON. |
| `mimeType` | String | `image/jpeg` \| `image/png` \| `image/webp` |
| `sortOrder` | Int | 1–5, upload order |
| `downloadName` | String | Safe ASCII `Content-Disposition` name, e.g. `Local_smoke_Paper_001.jpg` |
| `createdAt` | DateTime | UTC |

Public JSON `receipts[]`: `{ id, url, mimeType, downloadName, sortOrder }` where `url` is `/api/v1/purchase-requests/:id/receipts/:receiptId/file`. Empty array until Purchasing logs. Kept through over-budget variance review and close. First item (`sortOrder` 1) is the list/detail preview.

**ProposalPhoto** (0–5 optional quote/item photos on the Operation Manager proposal)

Same columns as Receipt. Public JSON `proposalPhotos[]` uses `/api/v1/purchase-requests/:id/proposal-photos/:photoId/file`. Survive variance review and close. Replaceable only while `SUBMITTED` by the owning Operation Manager. Bytes use the same `FILE_STORAGE` as receipts (`uploads/receipts/` locally, or the private Supabase `receipts` bucket).

**PurchaseRequestEvent**

- `id`, `purchaseRequestId`, `actorId` (nullable for pure system rows), `event` (string, e.g. `FINANCE_REJECT`), `fromStatus`, `toStatus`, `note?`, `createdAt` (UTC; UI shows Asia/Yangon date and time)
- API also returns `actorName`, `actorRole` (join; `SYSTEM` if no actor), `actorAvatarUrl` (`null` if no actor or no picture)

**Notification**

- `id`, `userId`, `type`, `purchaseRequestId?`, `title`, `body`, `readAt?`, `createdAt`

Seed (`backend/prisma/seed.ts`): the five local users above plus the four outlet names.

---

## 8. API overview

Base path: **`/api/v1`**. Auth: `Authorization: Bearer <accessToken>`. Error envelope:

```json
{ "error": { "code": "ILLEGAL_TRANSITION", "message": "…", "details": [] } }
```

| Method | Path | Auth | Role action |
| --- | --- | --- | --- |
| POST | `/auth/login` | Public | Rate-limited |
| GET | `/auth/me` | JWT | Any. `{ user }` includes `avatarUrl` |
| GET | `/users` | JWT | `ADMIN` or `BOSS`. `{ items, nextCursor }`; `limit` default 50, max 100 |
| POST | `/users` | JWT | `ADMIN` or `BOSS` `{ name, email, password, role }`. Duplicate email → `409 EMAIL_TAKEN` |
| PATCH | `/users/:id` | JWT | `ADMIN` or `BOSS` `{ name?, role?, isActive? }`. Last active Admin role/deactivate → `409 LAST_ADMIN` |
| DELETE | `/users/:id` | JWT | `ADMIN` or `BOSS` → **204**. Not self. Last active Admin → `409 LAST_ADMIN`. Purchase history → `409 USER_HAS_HISTORY` |
| POST | `/users/me/password` | JWT | Any role. `{ currentPassword, newPassword }` → **204** |
| POST | `/users/:id/password` | JWT | `ADMIN` or `BOSS` `{ password }` → **204**. Not self |
| POST | `/users/me/avatar` | JWT | Any role. Multipart file `avatar` → `{ user }` |
| DELETE | `/users/me/avatar` | JWT | Any role. **204** |
| GET | `/users/:id/avatar-file` | JWT | Any authenticated role; streams image; **404** if none |
| GET | `/outlets` | JWT | Any. Active shops `{ items: [{ id, name, isActive }] }` |
| GET | `/purchase-requests` | JWT | Any (list). Optional `status`, `submitterId`, `createdFrom`, `createdTo`, `updatedFrom`, `updatedTo`, `closedFrom`, `closedTo` (ISO datetimes), `limit`, `cursor`. `{ items, nextCursor, actionableCount }`. Each item includes `receipts[]`, `proposalPhotos[]`, `outletId`, `outletName` |
| GET | `/purchase-requests/export` | JWT | Any. Same filters as list (not paginated). CSV (UTF-8 BOM). Over 5000 rows → `422 EXPORT_TOO_LARGE` |
| GET | `/purchase-requests/:id` | JWT | Any (read). Includes `events` timeline, `receipts[]`, `proposalPhotos[]`, `varianceResult`, Boss/Finance variance ack fields, and derived display status for over-budget review |
| POST | `/purchase-requests` | JWT | `OPERATION_MANAGER` create as `SUBMITTED`. Required `outletId`. Optional `{ submit: true }` also runs `SUBMIT` |
| PATCH | `/purchase-requests/:id` | JWT | `OPERATION_MANAGER` + `SUBMITTED` + owner. Optional `outletId` |
| POST | `/purchase-requests/:id/submit` | JWT | `OPERATION_MANAGER` owner: `SUBMITTED` → `PENDING_BOSS` |
| POST | `/purchase-requests/:id/withdraw` | JWT | `OPERATION_MANAGER` owner + Display Status **Needs revise** (`SUBMITTED` + prior `SUBMIT`): event `WITHDRAW` → `WITHDRAWN`. Sets `closedAt`. Soft terminate; history kept |
| POST | `/purchase-requests/:id/boss-review` | JWT | `BOSS` `{ decision: APPROVE\|REJECT, note? }` |
| POST | `/purchase-requests/:id/finance-review` | JWT | `FINANCE_MANAGER` `{ decision: APPROVE\|REJECT, note? }` |
| POST | `/purchase-requests/:id/refuse` | JWT | `PURCHASING` `{ note }` required. `APPROVED_READY` → `SUBMITTED` |
| POST | `/purchase-requests/:id/receipt` | JWT | `PURCHASING`, **multipart** `amount` + file field `receipt` **1–5** times → store photos, log, variance chain (within → `CLOSED`; over → stay `VARIANCE_REVIEW`) |
| POST | `/purchase-requests/:id/variance-acknowledge` | JWT | `BOSS` or `FINANCE_MANAGER` `{ note }` required. Over-budget `VARIANCE_REVIEW` only. Both acks → `CLOSED` |
| GET | `/purchase-requests/:id/receipts/:receiptId/file` | JWT | Any who can read the request; streams that image; **404** if missing |
| POST | `/purchase-requests/:id/proposal-photos` | JWT | `OPERATION_MANAGER` owner + `SUBMITTED`. Multipart file field `photo` **1–5** times. Replaces previous proposal photos |
| GET | `/purchase-requests/:id/proposal-photos/:photoId/file` | JWT | Any who can read the request; streams that image; **404** if missing |
| GET | `/queues/boss` | JWT | `BOSS`. Convenience list of `PENDING_BOSS`. |
| GET | `/queues/finance` | JWT | `FINANCE_MANAGER`. Convenience list of `PENDING_FINANCE`. |
| GET | `/queues/purchasing` | JWT | `PURCHASING`. Convenience list of `APPROVED_READY`. |
| GET | `/queues/operations` | JWT | `OPERATION_MANAGER`. Own `SUBMITTED` only. |
| GET | `/notifications` | JWT | Current user. `{ items, nextCursor, needsActionCount }`. Each item includes `needsAction` |
| POST | `/notifications/:id/read` | JWT | Owner |
| GET | `/reports` | JWT | Any. Required `from` and `to` (ISO, max 366 days). `{ items, totals }` — open requests plus `CLOSED` / `WITHDRAWN` in period (by `closedAt`), with snapshot cells and `createdAt`. Closed-purchases card counts `CLOSED` only; ongoing excludes `CLOSED` and `WITHDRAWN`. Over 5000 snapshot rows → `422 EXPORT_TOO_LARGE` |
| GET | `/reports/export` | JWT | Any. Same required `from` / `to`. CSV |
| GET | `/health` | Public | Express root (not under `/api/v1`). Runs `SELECT 1` against Postgres. `200` `{ status: "ok" }` when DB is reachable; `503` `{ status: "unavailable" }` when not. Used by Render health checks and the three-times-daily keep-awake Action. |

Review bodies and list shapes: `purchaseRequest` object; interactive lists `{ items, nextCursor }`. `user` never includes `passwordHash`. Queue endpoints are optional convenience filters over the same list; the SPA does not mount `/queues/:name` pages (Home / Requests use list + status filters).

---

## 9. UI overview

Stack: Vite + React 19 SPA (`frontend/`), Tailwind CSS v4, shadcn/ui, React Hook Form + Zod for **purchase submit** and **receipt logging**. Display amounts as Myanmar Kyat (`MMK`); do not format as USD. Display every timestamp as **date and time** in `Asia/Yangon`, e.g. `9 Sep 2026, 4:12 PM`.

### 9.1 Shell

- Header: **Nara** mark and name, Home, Requests, Reports, Profile, Settings, **Users** (Admin and Boss only), notification bell, theme toggle, current-user avatar (initials fallback), Login or Logout. No Register.
- `AppLayout` = Header + `<main>`. No sidebar required in v1.
- Responsive: stacked header on small screens; request table becomes cards.

### 9.2 Pages

| Route | Purpose |
| --- | --- |
| `/` | Home: short explanation + counts of items **actionable by current role** (informational; not a permission wall) |
| `/login` | JWT login. No `/register`. |
| `/profile` | Name, email, role (read-only role), **own** profile picture upload/replace/remove |
| `/settings` | Theme, change password, and display facts (Myanmar time, MMK, English). |
| `/users` | User list (avatar + name) + create/edit role / deactivate / delete. **`ADMIN` or `BOSS` only.** |
| `/requests` | Table/list of all requests; filters (Status + From / To on **created**); **Export CSV**; row actions **only for the concerned actor**. Columns: number (`N-YYMMDD-0001`), title, outlet, status, budget, amount, created, updated, closed (date and time). **No Submitter column.** |
| `/requests/new` | RHF: title, **outlet** (shop dropdown), optional **proposal photos** (1–5, same picker as receipts), description, `budgetAmount`; currency defaults to `MMK` (Myanmar Kyat); **Submit** only (no Save draft). Flow: create → optional photos → submit. |
| `/requests/[id]` | Detail + **History timeline** (date, time, actor avatar + name, action, note). Action panel only if this user is the concerned actor; otherwise **read-only**. On **Needs revise**, owning Operation Manager: **Save** (patch), **Submit**, **Withdraw**; may change outlet and proposal photos. Purchasing in `APPROVED_READY`: RHF amount + **1–5** photos with compress + previews, **or** refuse to buy with a required note. After log, a gallery of stored receipts. Click a photo to enlarge. |
| `/reports` | Snapshot table (period picker) + **Export CSV**. Title opens the request. Columns: Number, Date (`createdAt`), Description, Outlet, Operation Manager, Boss, Finance Manager, Purchasing, Status. |

### 9.3 Action panel rules (UI)

Show **Approve / Reject** (or the receipt form / refuse to buy) only when this user is the **concerned actor** for the current status. If they are not concerned, the panel is omitted — the page is read-only. Do not offer extra actions that would skip a step (there is no Finance “Ready to Buy” button).

If the UI is stale (status changed after the page loaded), a click still hits the API and may return **409** `ILLEGAL_TRANSITION`. Treat that as the source of truth: refresh and drop the buttons.

Receipt form (Purchasing, `APPROVED_READY`): React Hook Form — `amount` number + **multiple** file input (1–5). Run compress on **each** file before `FormData` submit. Show a thumbnail per file and “Compressing photo…”. Click a thumbnail (or a stored receipt / proposal / profile photo) to enlarge; Esc or click outside closes. Several photos: next/prev. Detail view shows proposal photos and receipts via authenticated GET file paths. **Locked:** fetch each file with `Authorization` and `URL.createObjectURL` for `<img src>`. Same panel: **Refuse to buy** with a required note (`POST .../refuse`). No Yes/No confirm.

Operation Manager create/revise: optional proposal photos with the same picker, compress, and enlarge behavior. New files replace the current set.

Yes/No confirm (accessible dialog, not `window.confirm`) only for **account changes**: logout, create user, change role, activate/deactivate, delete user, change own password, set someone else’s password. Do **not** confirm Approve, Reject, log receipt, refuse to buy, withdraw, theme, or Save.

### 9.4 Reports UI

- **Snapshot table:** Number (`N-YYMMDD-0001`), Date (`createdAt`, `9 Sep 2026, 4:12 PM`), Description (title link), Outlet, Operation Manager, Boss, Finance Manager, Purchasing, Status. Open requests always appear; `CLOSED` / `WITHDRAWN` rows stay if they closed in the selected period (`closedAt`). Actor cells use Draft / Submitted / Revise, Pending / Approved / Reject, Buy / Logged / Refused, or —. Status uses the same badge as the request list (**Needs revise**, **Withdrawn**, variance ack labels — not plain “Submitted” for live `SUBMITTED`).
- **Period report:** `from` / `to` in Asia/Yangon (include time). Default: current Myanmar-time month start through now. Cards: closed count (`CLOSED` only), ongoing (excludes `CLOSED` and `WITHDRAWN`), over-budget closes, within-budget closes.
- **Export CSV** for the current period (snapshot columns).

### 9.5 History UI

Vertical timeline on detail, oldest first (**locked: oldest first**). Each row: `formatYangon(createdAt)` e.g. `9 Sep 2026, 4:12 PM`, actor avatar (initials fallback) + name + role, action label, note. Color only `VARIANCE_WITHIN` / `VARIANCE_OVER` action labels (green / amber plus the text). Other rows stay normal. Read-only for everyone who can open the request.

---

## 10. Workflows

### 10.1 Finite state machine

Events: `SUBMIT`, `BOSS_APPROVE`, `BOSS_REJECT`, `FINANCE_APPROVE`, `FINANCE_REJECT`, `LOG_RECEIPT`, `PURCHASING_REFUSE`, `RUN_VARIANCE`, `VARIANCE_WITHIN`, `VARIANCE_OVER`, `BOSS_VARIANCE_ACK`, `FINANCE_VARIANCE_ACK`, `VARIANCE_ACK_COMPLETE`, `WITHDRAW`.

```text
SUBMITTED --SUBMIT--> PENDING_BOSS
SUBMITTED --WITHDRAW--> WITHDRAWN   (Needs revise only; service requires prior SUBMIT)
PENDING_BOSS --BOSS_APPROVE--> PENDING_FINANCE
PENDING_BOSS --BOSS_REJECT--> SUBMITTED
PENDING_FINANCE --FINANCE_APPROVE--> APPROVED_READY
PENDING_FINANCE --FINANCE_REJECT--> SUBMITTED
APPROVED_READY --LOG_RECEIPT--> RECEIPT_LOGGED
APPROVED_READY --PURCHASING_REFUSE--> SUBMITTED
RECEIPT_LOGGED --RUN_VARIANCE--> VARIANCE_REVIEW
VARIANCE_REVIEW --VARIANCE_WITHIN--> CLOSED
VARIANCE_REVIEW --VARIANCE_OVER--> VARIANCE_REVIEW   (stay; record over-budget; await acks)
VARIANCE_REVIEW --BOSS_VARIANCE_ACK--> VARIANCE_REVIEW
VARIANCE_REVIEW --FINANCE_VARIANCE_ACK--> VARIANCE_REVIEW
VARIANCE_REVIEW --VARIANCE_ACK_COMPLETE--> CLOSED   (when both acks exist)
```

`BOSS_VARIANCE_ACK` / `FINANCE_VARIANCE_ACK` leave status as `VARIANCE_REVIEW`. When **both** acknowledgments exist, the service applies `VARIANCE_ACK_COMPLETE` → `CLOSED`.

Illegal API calls (must 409). These are **not** UI buttons — the concerned actor only sees Approve / Reject for their own step (or Acknowledge when due; OM Save / Submit / Withdraw on Needs revise):

- `PENDING_BOSS` + `FINANCE_APPROVE` or any jump to `APPROVED_READY`
- `APPROVED_READY` → `CLOSED` without receipt + variance
- `SUBMITTED` + `BOSS_APPROVE`
- `SUBMITTED` + `WITHDRAW` when Display Status is not **Needs revise** (no prior `SUBMIT`)
- `CLOSED` or `WITHDRAWN` + any event
- Variance acknowledge when not over-budget `VARIANCE_REVIEW`, or when that role already acknowledged

`LOG_RECEIPT` HTTP handler applies `LOG_RECEIPT` then `RUN_VARIANCE` then `VARIANCE_WITHIN` (→ `CLOSED`) or `VARIANCE_OVER` (stay in `VARIANCE_REVIEW`) in one transaction.

### 10.2 Happy path (within budget)

Operation Manager create/submit → Boss approve → Finance approve → Purchasing receipt (`amount` ≤ `budgetAmount`) → `CLOSED`.

### 10.3 Rejection loop

Boss, Finance, or Purchasing refuse → `SUBMITTED` (Display Status **Needs revise**) → in-app `RESUBMIT_REQUIRED` → Operation Manager Save / Submit / Withdraw. Resubmit → `PENDING_BOSS` again (Finance review does not resume mid-stream; the Boss always sees it first). Withdraw → `WITHDRAWN` (terminal; `closedAt` set; history kept).

### 10.4 Over budget

After receipt, `amount` > `budgetAmount` → remain `VARIANCE_REVIEW`. Keep `amount` and receipts. Boss and Finance Manager each Acknowledge (required note, either order). When both have acknowledged → `CLOSED` (over-budget close). Display Status progresses: Variance review → Boss acknowledged / Finance Manager acknowledged → Boss and Finance Manager acknowledged → Closed. Large pre-buy gaps use Purchasing refuse instead of logging overspend.

```mermaid
stateDiagram-v2
  [*] --> SUBMITTED
  SUBMITTED --> PENDING_BOSS: SUBMIT
  SUBMITTED --> WITHDRAWN: WITHDRAW
  PENDING_BOSS --> PENDING_FINANCE: BOSS_APPROVE
  PENDING_BOSS --> SUBMITTED: BOSS_REJECT
  PENDING_FINANCE --> APPROVED_READY: FINANCE_APPROVE
  PENDING_FINANCE --> SUBMITTED: FINANCE_REJECT
  APPROVED_READY --> RECEIPT_LOGGED: LOG_RECEIPT
  APPROVED_READY --> SUBMITTED: PURCHASING_REFUSE
  RECEIPT_LOGGED --> VARIANCE_REVIEW: RUN_VARIANCE
  VARIANCE_REVIEW --> CLOSED: VARIANCE_WITHIN
  VARIANCE_REVIEW --> VARIANCE_REVIEW: VARIANCE_OVER
  VARIANCE_REVIEW --> CLOSED: both variance acks
```
---

## 11. Permissions

Authentication required except login and health.

| Action | OPERATION_MANAGER | BOSS | FINANCE_MANAGER | PURCHASING | ADMIN |
| --- | --- | --- | --- | --- | --- |
| List / read any request | Yes | Yes | Yes | Yes | Yes (read-only actions) |
| Create / patch own `SUBMITTED` | Yes (owner) | No | No | No | No |
| Submit / resubmit | Yes (owner) | No | No | No | No |
| Withdraw (Needs revise) | Yes (owner) | No | No | No | No |
| Boss approve/reject | No | Yes | No | No | No |
| Finance approve/reject | No | No | Yes | No | No |
| Log receipt | No | No | No | Yes | No |
| Refuse to buy | No | No | No | Yes | No |
| Acknowledge over-budget variance | No | Yes | Yes | No | No |
| View closed-request reports | Yes | Yes | Yes | Yes | Yes |
| Export CSV (list or reports) | Yes | Yes | Yes | Yes | Yes |
| Create / list / patch / delete users | No | Yes | No | No | Yes |
| Own profile picture upload / remove | Yes | Yes | Yes | Yes | Yes |

“See all, act only when concerned” is the v1 visibility rule. On a given request, non-concerned users are **read-only**. Role checks are **server-side** on every mutating endpoint. Missing JWT → 401. Wrong role or not owner → 403. Wrong state → 409.

---

## 12. Architecture

**Locked (product owner, 2026-09-09):** two independent applications in this product folder. Not a monorepo — no workspaces, no shared `node_modules`, no Turborepo/Nx.

| App | Path | Stack |
| --- | --- | --- |
| Frontend | `frontend/` | Vite 8 + React 19 + TypeScript, Tailwind v4, shadcn/ui, React Router data mode, TanStack Query, React Hook Form + Zod, i18n `en` only, JWT Bearer. Dev: port **5173**. |
| Backend | `backend/` | Express 5 + TypeScript, Prisma **7** (`prisma@7`, not Prisma 8), PostgreSQL 15+, `tsx watch`, express-validator, helmet, CORS, JWT `{ sub, role }`, English i18n messages. Dev: port **3000**. |

The two apps are shipped as independent folders. Vite SPA listens on **5173**. Express listens on **3000**. `VITE_API_BASE_URL` is the API origin (`http://localhost:3000`); the client calls **`/api/v1/*`** on that origin (auth is `/api/v1/auth/*`, not unversioned `/api/auth`). CORS origin is `http://localhost:5173`.

Local PostgreSQL is Docker Compose **`postgres:16`** (`backend/docker-compose.yml`). Host port **5434** maps to container 5432 so a local Postgres on 5432 is unused. `DATABASE_URL` is `postgresql://app:app@localhost:5434/purchase_approval`. Hosted demo uses **Supabase Postgres** (same Prisma schema). PostgreSQL in development, test, and production (NFR-9). No SQLite. No Next.js (App Router, Route Handlers, static export), NestJS, FastAPI, or workspaces.

### 12.4 Hosting (locked 2026-09-12)

| Environment | Compute | Database | Photo bytes |
| --- | --- | --- | --- |
| Local / CI | `npm run dev` on 5173 + 3000 | Docker `postgres:16` :5434 | `FILE_STORAGE=local` under `uploads/` |
| Demo (free) | Render static `frontend/` + Render web `backend/` (`plan: free`) | Supabase Postgres | `FILE_STORAGE=supabase` private buckets |
| Demo + ~$7 | Same; API instance **Starter** (no sleep) | Same Supabase Postgres | Same Supabase Storage |

- Blueprint: repo-root `render.yaml`. SPA `VITE_API_BASE_URL` is the Render API origin. API `CORS_ORIGIN` is the static site origin. `JWT_SECRET` ≥ 32 chars.
- `GET /health` stays on the Express root and **pokes Postgres** (`SELECT 1`): `200` `{ status: "ok" }` or `503` `{ status: "unavailable" }`. Public file URLs stay the existing authenticated GET routes.
- **Pause prevention:** `.github/workflows/keep-hosted-demo-awake.yml` (cron `00:17`, `08:17`, `16:17` UTC + `workflow_dispatch`) GETs hosted `/health` so Supabase Free sees a few DB requests each day. The workflow must exist on GitHub’s default branch. Default base URL is the demo API; override with repo variable `HOSTED_API_BASE_URL`. This does **not** resume a paused project; its owner must restore that project first.
- Supabase: **RLS enabled** on every public table (`User`, `Outlet`, `PurchaseRequest`, `Receipt`, `ProposalPhoto`, `PurchaseRequestEvent`, `Notification`) with **no policies** for `anon` / `authenticated`. Prisma bypasses RLS. Do **not** `FORCE ROW LEVEL SECURITY`. Do **not** put the anon key in the SPA.
- Do **not** use a Render persistent disk for receipts/avatars. Do **not** use Render free Postgres (30-day expiry) for the demo.
- `.do/app.yaml` remains an alternate DigitalOcean spec. Prefer Render + Supabase for the $0 / $7 path.

### 12.1 Backend layout (`backend/`)

```text
src/
  server.ts                    # listen only
  app.ts                       # createApp() for tests
  config/env.ts
  db/prisma.ts                 # Prisma 7 + @prisma/adapter-pg
  domain/
    purchase-fsm.ts            # pure transitions
    display-status.ts          # Draft / Needs revise / variance ack labels
    variance.ts                # pure cents compare
    report-snapshot.ts         # last-SUBMIT-cycle actor cells
    notification-needs-action.ts
  routes/v1/                   # thin: validators + middleware + controllers
  controllers/
  services/                    # Prisma, domain, file-store, receipt/avatar-storage, outlets
  middleware/                  # authenticate, authorize, validate, errors, i18n
  validators/
  utils/
  locales/en/translation.json
prisma/schema.prisma
prisma/migrations/
prisma/seed.ts
docker-compose.yml             # postgres:16, host 5434 → 5432
uploads/receipts/              # gitignored local bytes; not public/
uploads/avatars/               # gitignored local profile pictures
```

Layer rules: routes must not import Prisma; controllers must not import Prisma; services throw `HttpError`; `domain/*` is pure.

### 12.2 Frontend layout (`frontend/`)

Vite SPA with React Router data mode. Shell: `src/app/providers.tsx`, `src/app/router.tsx` (not Next.js App Router). Product pages: `/`, `/login`, `/profile`, `/settings`, `/requests`, `/requests/new`, `/requests/:id`, `/reports`, `/users`, notification bell. No `/register`. Presentational components do not call `useQuery`. `src/types/api.ts` matches this spec (not stale skill status names).

Providers: `QueryClientProvider` → `ThemeProvider` → `AuthProvider` → `RouterProvider`.

### 12.3 Consistency

The same domain names (`checkVariance`, status enums, `/api/v1` shapes) must match across the two apps. Do not fork the FSM table.

---

## 13. Implementation milestones

### Phase 0 — Foundation

- Scaffold independent `frontend/` (Vite) and `backend/` (Express) apps with their own `package.json`. Docker Compose PostgreSQL (`postgres:16`, host port **5434**) for the API.
- JWT login/me, header layout, Home / Profile / Settings, light/dark theme. No public register.
- `User` model and seed **Admin**, Boss, Finance Manager, Operation Manager, Purchasing (`isActive`).

### Phase 1 — Schema design

- `PurchaseRequest` with `submitterId`, `amount`, `budgetAmount`, `closedAt`, full status enum, plus `Receipt` rows (1–5 photos). `.gitignore` includes `uploads/`.
- `PurchaseRequestEvent`. First migration committed.

### Phase 2 — Authentication and routing

- RBAC helpers on every mutating route.
- Requests list/detail for all roles; **Approve / Reject only for the concerned actor**; everyone else read-only.
- List/detail show created, updated, closed as **date and time** (`Asia/Yangon`). Detail **History** timeline from `events`.
- `/users` for Admin and Boss; tests: Finance Manager 403 on user create; cannot deactivate, delete, or demote last Admin; cannot change own role; cannot delete a user who has purchase history.
- Unit tests: one role per user; Operation Manager cannot finance-review; Admin cannot boss-review.

### Phase 3 — Approval logic and rejection loops

- FSM module + submit, boss-review, finance-review endpoints.
- Reject → `SUBMITTED` + in-app notification for Operation Manager resubmit.
- Tests: Boss approve lands on `PENDING_FINANCE` (not Ready to Buy); reject returns to submit; resubmit goes to Boss not Finance. API 409 on illegal jumps.

### Phase 4 — Variance routing

- Receipt **1–5 photos** (multipart + client compress each) then `checkVariance`; within → `CLOSED`; over → stay `VARIANCE_REVIEW` with amount and receipts kept.
- Boss and Finance Manager each Acknowledge (required note); both → `CLOSED` over budget. There is no Operation Manager restart for over-budget after receipt.
- Tests: missing / too many / non-image file → 422; Within Budget and Over Budget unit tests; dual-ack close; single ack does not close.

### Phase 5 — Snapshot report

- `/reports` and `/reports/export` from open requests plus `CLOSED` / `WITHDRAWN` in the period (by `closedAt`), with last-cycle actor cells.
- `/reports` UI: Date, Description, Outlet, Operation Manager, Boss, Finance Manager, Purchasing, Status (including Needs revise / Withdrawn / Variance review / Boss acknowledged / Finance Manager acknowledged while open over budget).
- **Export CSV** on `/requests` and `/reports` (any authenticated user). UTF-8 BOM; timestamps include time.
- A within-budget close appears on the report. An over-budget dual-ack close increments the over-budget-closes card. Closed-purchases card counts `CLOSED` only; ongoing excludes `CLOSED` and `WITHDRAWN`.

### Definition of done (v1)

- `npm run build` and unit/integration tests pass.
- Illegal FSM transitions return 409 on the API (stale or crafted requests). The UI does not offer skip buttons.
- Rejection notifies the Operation Manager in-app. Display Status **Needs revise**; OM may Save, Submit, or Withdraw → `WITHDRAWN`.
- SPA create has **Submit** only (no Save draft). Requests list has no Submitter column.
- Over-budget after receipt stays in `VARIANCE_REVIEW` until Boss and Finance Manager both Acknowledge, then `CLOSED`. Amount and receipts are kept.
- Purchasing cannot leave `APPROVED_READY` without **1–5** receipt photos; compressed JPEG/WebP is stored via `FILE_STORAGE` (local dir or Supabase `receipts`). Download names are safe ASCII from the title (or `receipt_<id>_NNN`); never the device filename.
- Snapshot report lists open requests plus `CLOSED` / `WITHDRAWN` in-period rows with one cell per workflow step.
- Request detail shows a History timeline with date and time (`9 Sep 2026, 4:12 PM`). CSV export works for list and reports for any authenticated user.
- Admin and Boss can create users (the only way to add accounts); Admin cannot Approve/Reject; last Admin cannot be deactivated or deleted. No public register.
- Every role can set and remove their own profile picture; others see it (or initials) in the header, `/users`, and History. Files live via `FILE_STORAGE` (local dir or Supabase `avatars`).

---

## 14. Open items (explicitly deferred)

- Restricting report pages to Boss later.
- Extra submitter roles. Five roles are locked; do not add a sixth.
- Email notifications and email invites.
- Hosted first-Admin bootstrap (how the first Admin exists on Render + Supabase). Local seed already creates `admin@local.test`. Decide this at deploy; do not invent a public register to solve it.
- Browser-local timezone toggle (v1 is Myanmar time only; Settings states that).
- Render persistent disk for uploads (not planned; use Supabase Storage).
- Moving Postgres off Supabase onto paid Render Postgres (optional later; $7 Starter is API-only).

When these are needed, amend this specification; do not silently change the FSM.
