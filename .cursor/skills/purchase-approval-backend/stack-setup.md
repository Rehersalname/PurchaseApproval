# Stack setup (bootstrap only)

**This app is already shipped** in `backend/`. Do **not** re-run `npm init` or recreate folders for normal feature work. Prefer `architecture.md`, `hosting.md`, `rbac.md`, and the live `package.json` / `docker-compose.yml`.

Use this file only when rebuilding the API from scratch or checking package majors. Day-to-day implementation → [SKILL.md](SKILL.md) + [architecture.md](architecture.md).

## Locked versions (observed; prefer live `package.json`)

- Express **5.x** (Node >= 18; hosted demo pins Node **22**)
- Prisma ORM **7.x** — `prisma@7` / `@prisma/client@7`. Do **not** use Prisma 8 for this product.
- tsx **4.x** — `tsx watch`
- Jest **30.x**, ts-jest **29.x**
- PostgreSQL **15+** (local Docker **16** on host port **5434**)

Official: Express 5, Prisma 7, tsx, express-validator, typescript-eslint, Jest.

## Bootstrap checklist (greenfield only)

1. Express + TypeScript (CommonJS, `"type"` unset) under `backend/`; scripts: `dev` (`tsx watch`), `build`, `start`, `test` (`jest --runInBand`), Prisma migrate/seed.
2. `tsconfig.json` / `tsconfig.build.json` as today — do not switch to Express’s `nodenext` + `noEmit` preset (fights Jest CJS).
3. ESLint flat config; ignore `dist/**`, `coverage/**`.
4. Jest + Supertest under `tests/`.
5. Docker Compose `postgres:16` — **host port 5434** → container 5432; separate `purchase_approval_test` DB for Jest.
6. Prisma 7 + `@prisma/adapter-pg` + `pg` `Pool`; URL in `prisma.config.ts`.
7. Env: see live `.env.example`. Local API **3000**; SPA CORS `http://localhost:5173`. Hosted: `FILE_STORAGE=supabase` — [hosting.md](hosting.md).

## Ports (this repo)

| App | Port |
| --- | --- |
| Express API | **3000** |
| Vite SPA | **5173** |
| Docker Postgres | host **5434** |

There is **no** Next.js app. Do not move the API off 3000 to “make room” for another UI host.
