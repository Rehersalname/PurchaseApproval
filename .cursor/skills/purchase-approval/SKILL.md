---
name: purchase-approval
description: >-
  Product locks for the Nara / Purchase Approval repo. Approval workflow
  only — no cash ledger. Use when implementing, reviewing, testing, auditing,
  or changing this app, its spec, skills, or agents.
---

# Purchase Approval (this repo)

`PROJECT_SPEC.md` is the source of truth. Ignore stale scaffold status names (`APPROVED`, `PURCHASED`, `RECONCILED`, `REJECTED`). Do not invent a `FINANCE` role.

## Product

Nara runs a **purchase-approval** workflow only. It does **not** calculate cash, cash equivalents, opening balances, liquidity, or a general ledger.

Keep:

- Roles: `BUYER` | `MANAGER` (Finance Manager) | `BOSS` | `ADMIN`
- Statuses: `SUBMITTED` → `PENDING_MANAGER` → `PENDING_BOSS` → `APPROVED_READY` → `RECEIPT_LOGGED` → `FINANCE_REVIEW` → `CLOSED` or `MANUAL_REVIEW` → `CLOSED`. Reject → `SUBMITTED`
- Variance (`checkFinanceVariance`) as **approval routing**: within budget → `CLOSED`; over → `MANUAL_REVIEW`
- Settings = theme, change password, display facts (Myanmar time, MMK, English)
- Reports cards: closed (period), ongoing (open now), over-budget closes, within-budget closes. Table is `CLOSED` rows for the period
- Times: `9 Sep 2026, 4:12 PM` (Myanmar / Asia/Yangon). No `(Yangon)` suffix
- Notification badge = still needs this user’s action. After you act (`needsAction` false): muted, no highlight, hide Mark as read. Open request stays
- Click a receipt or profile photo to enlarge (Esc / click outside; next/prev if several)
- Color only variance lines (green Within budget, amber Over budget) plus the text label
- Yes/No confirm only for account changes (logout, create user, role, activate/deactivate, passwords). Not Approve / Reject / receipt / close / theme / draft
- Reports title opens the request
- Users: **Admin or Boss only**. No public register, no `POST /auth/register`, no `/register`, no email invites. Local seed has the first Admin. Hosted first-Admin is deferred until deploy — do not invent public register to solve it
- Receipts: **1–5** photos, one `amount`. Download names from the title (or `receipt_<id>_001.jpg`)
- Requests list UI: Status + From / To (created)

Do not add: `/finance/accounts`, `/finance/summary`, `/finance/ledger`, `FinancialAccount`, `LedgerEntry`, Cash / Cash Equivalents Settings fields. Do not add public self-signup or email invites.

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
