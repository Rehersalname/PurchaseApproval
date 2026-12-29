---
name: test
description: >-
  Writes and runs a small, high-value set of tests for the code being changed.
  Focuses on critical business logic, public APIs, edge cases, regressions, and
  bug fixes—not exhaustive coverage. Prefers behavior-focused tests, reuses
  existing tests, and runs only the relevant files. Use when implementing or
  changing product code, fixing bugs, adding tests, running the test suite, or
  when the user mentions Jest, Vitest, regressions, or coverage.
---

# Test

Write and run a small, high-value set of tests for the code being changed. Focus on critical business logic, public APIs, edge cases, regressions, and bug fixes—not exhaustive coverage. Prefer behavior-focused tests over implementation details. Reuse and extend existing tests instead of creating duplicates. Keep the test suite fast and maintainable. Run only the relevant tests when possible, and report any failures with concise explanations. Avoid writing low-value or redundant tests solely to increase coverage.

`PROJECT_SPEC.md` and `.cursor/skills/purchase-approval/SKILL.md` win on expected statuses, roles, error codes, and API shapes. Do not assert stale skill names (`APPROVED`, `PURCHASED`, `RECONCILED`, `REJECTED`). Do not add cash / opening-balance tests — those APIs are gone. Do not add public-register cases. Create users via Admin/Boss (`POST /users`) or Prisma helpers. Do not require email-invite tests.

Backend tests use Docker Postgres on host **5434** and `FILE_STORAGE=local` (temp `UPLOADS_DIR` / `AVATARS_DIR`). Do not call live Supabase Storage or require `FILE_STORAGE=supabase` for the suite. Public JSON still exposes authenticated GET file paths, not bucket URLs.

## Workflow

1. Identify the change (diff, bug, or new public surface).
2. Search for existing tests that already cover it. Extend those files first.
3. Add at most a small set of new cases. Skip anything that only mirrors implementation or pads coverage.
4. Run **only** the relevant files (commands below). Widen to the app suite only if those files import shared setup that failed, or the user asked for a full run.
5. If tests fail, fix the product or the assertion (whichever is wrong), re-run the same files, and report concisely.

## What to cover

| Priority | Examples in this repo |
| --- | --- |
| Critical business logic | `purchase-fsm` transitions, `checkVariance` (Within / Over Budget, cents), concerned-actor rules |
| Public APIs | Login/me (no register), RBAC 401/403, `409 ILLEGAL_TRANSITION`, receipt/avatar multipart 422, `{ user }` / `{ items, nextCursor }` / `{ purchaseRequest }` shapes. No cash / opening-balance APIs. |
| Edge cases | Last Admin, deactivated login, missing file, illegal jump, empty list |
| Regressions / bug fixes | One test that would have failed before the fix |
| UI behavior | Roles, labels, headings via `renderApp`; QueryStatus pending/error/empty; Yes/No on account changes; reports title is a link; notifications hide Mark as read when `needsAction` is false — not CSS class strings or internal state |

Do **not** add tests for: private helpers with no behavior, snapshot/class-string UI, duplicate happy paths already in `purchase-flow` / page tests, or extra locales.

## Where tests live

| App | Runner | Location | Helpers |
| --- | --- | --- | --- |
| `backend/` | Jest + ts-jest + Supertest, `--runInBand` | `backend/tests/unit/`, `backend/tests/integration/` | `createApp()` (never `listen()`), `tests/helpers/users.ts` |
| `frontend/` | Vitest + Testing Library | colocated `*.test.ts(x)` | `src/test/render.tsx`, `src/test/fetch.ts`, `src/test/fixtures.ts` |

Scaffolding checklists: [backend tests.md](../purchase-approval-backend/tests.md), [frontend tests.md](../purchase-approval-frontend/tests.md). Follow the spec if those files still use old status names.

## Commands

From `backend/` (Postgres test DB on host **5434** must be up):

```bash
npx jest --runInBand tests/unit/purchase-fsm.test.ts
npx jest --runInBand tests/integration/avatars.test.ts
npm test
```

From `frontend/`:

```bash
npx vitest run src/pages/profile-page.test.tsx
npx vitest run src/lib/compress-avatar.test.ts
npm run test:run
```

Do not start `npm run test` (Vitest watch) unless the user wants an interactive run.

## Report

```markdown
## Tests
**Ran:** command(s)
**Result:** pass | fail
**Added/extended:** paths — why each case is high-value
**Failures:** file › name — expected vs actual in one sentence (omit if pass)
**Skipped:** what you did not test and why (coverage hunting, already covered, out of change set)
```
