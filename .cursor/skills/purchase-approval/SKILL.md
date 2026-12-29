---
name: purchase-approval
description: >-
  Product locks for the Nara / Purchase Approval repo. Approval workflow
  only — no cash ledger. Use when implementing, reviewing, testing, auditing,
  or changing this app, its spec, skills, or agents.
---

# Purchase Approval (this repo)

`PROJECT_SPEC.md` is the source of truth. Ignore stale scaffold status names (`APPROVED`, `PURCHASED`, `RECONCILED`, `REJECTED`).

## Product

Nara runs a **purchase-approval** workflow only. It does **not** calculate cash, cash equivalents, opening balances, liquidity, or a general ledger.

Keep:

- Roles: `OPERATION_MANAGER` | `BOSS` | `FINANCE_MANAGER` | `PURCHASING` | `ADMIN`
- Statuses: `SUBMITTED` → `PENDING_BOSS` → `PENDING_FINANCE` → `APPROVED_READY` → `RECEIPT_LOGGED` → `VARIANCE_REVIEW` → `CLOSED`. Reject or purchasing refuse → `SUBMITTED` (**Needs revise**). OM may **Withdraw** → `WITHDRAWN` (terminal). Over-budget after receipt stays in `VARIANCE_REVIEW` until Boss and Finance Manager both Acknowledge → `CLOSED`
- Variance (`checkVariance`) as **approval routing**: within budget → `CLOSED`; over → stay `VARIANCE_REVIEW` (keep amount + receipts); Boss and Finance Manager each Acknowledge (required note); both → `CLOSED`. Display Status: Needs revise / Withdrawn; Variance review / Boss acknowledged / Finance Manager acknowledged / Boss and Finance Manager acknowledged (over-budget)
- Settings = theme, change password, display facts (Myanmar time, MMK, English)
- Reports cards: closed (period), ongoing (open now), over-budget closes, within-budget closes. Table is a **snapshot** of open requests plus `CLOSED`/`WITHDRAWN` in period: Number (`N-YYMMDD-0001`), Date, Description, Outlet, Operation Manager, Boss, Finance Manager, Purchasing, Status. Actor cells from the last SUBMIT cycle.
- Times: `9 Sep 2026, 4:12 PM` (Myanmar / Asia/Yangon). No `(Yangon)` suffix
- Notification badge = still needs this user’s action. After you act (`needsAction` false): muted, no highlight, hide Mark as read. Open request stays
- Click a receipt or profile photo to enlarge (Esc / click outside; next/prev if several)
- Color only variance lines (green Within budget, amber Over budget) plus the text label
- Yes/No confirm only for account changes (logout, create user, role, activate/deactivate, delete user, passwords). Not Approve / Reject / receipt / refuse / variance Acknowledge / withdraw / theme
- Reports title opens the request
- Users: **Admin or Boss only**. No public register, no `POST /auth/register`, no `/register`, no email invites. Local seed has the first Admin. Hosted first-Admin is deferred until deploy — do not invent public register to solve it
- Receipts: **1–5** photos, one `amount`, logged by **Purchasing**. Purchasing may **refuse to buy** if the approved budget is not enough (`PURCHASING_REFUSE` → `SUBMITTED`, required note). Download names from the title (or `receipt_<id>_001.jpg`)
- Proposal photos: optional **1–5** on the Operation Manager create/revise step (`POST .../proposal-photos`). Same image rules as receipts. Not receipts; kept through variance review and close.
- Requests list UI: Number (`N-YYMMDD-0001`, assigned once at create, Asia/Yangon day, sequence restarts daily), Status + From / To (created). No Submitter column. No Save draft — create submits to Boss. Outlet (shop) is required on the Operation Manager create/revise form. Seeded shops via `GET /api/v1/outlets`. No outlets admin page.

Do not add: cash-account APIs, cash/ledger models, Cash / Cash Equivalents Settings fields. Do not add public self-signup or email invites.

## Stack (shipped)

| App | Path | Host |
| --- | --- | --- |
| SPA | `frontend/` | Vite + React. Not Next.js. |
| API | `backend/` | Express 5 + Prisma 7 + Postgres 16 on host **5434**. Not NestJS or FastAPI. |

English UI/API copy. Currency `MMK`. Display timezone `Asia/Yangon`. Hosted demo later: Render + Supabase — do not configure it unless the user asks.

## Also read

- Implement API → [purchase-approval-backend](../purchase-approval-backend/SKILL.md)
- Implement UI → [purchase-approval-frontend](../purchase-approval-frontend/SKILL.md)
- Tests → [test](../test/SKILL.md)
