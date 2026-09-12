# Stack setup

Install current packages. Do not pin patch versions in generated docs. Prefer explicit major tags when `latest` is unsafe (Prisma).

Versions observed 2026-09-09:

- Express **5.2.x** (Node >= 18)
- Prisma ORM **7.10.x** — `npm install prisma@7 @prisma/client@7`
- `prisma@latest` on npm is **Prisma 8** (GA 2026-08-28, new contract/query API). Do **not** use it for this starter. Prisma 7 remains `prisma@prev`.
- tsx **4.x** — watch command is `tsx watch`
- Jest **30.x**, ts-jest **29.x**
- PostgreSQL **15+** (Prisma 8 floor is 15; use 15+ here too)

Official sources:

- https://expressjs.com/en/5x/starter/installing/
- https://www.prisma.io/docs/orm/v7
- https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/postgresql
- https://www.prisma.io/changelog/2026-08-28
- https://www.npmjs.com/package/tsx
- https://express-validator.github.io/docs/guides/getting-started
- https://typescript-eslint.io/getting-started/
- https://jestjs.io/

## 1. Project (Express)

```bash
npm init -y
npm install express cors helmet jsonwebtoken bcryptjs dotenv express-validator multer
npm install @prisma/client@7 @prisma/adapter-pg pg
npm install -D typescript tsx prisma@7 eslint @eslint/js typescript-eslint
npm install -D @types/node @types/express @types/cors @types/jsonwebtoken @types/bcryptjs @types/pg @types/multer
```

`"type"` stays **unset** (CommonJS). Jest + ts-jest stay reliable. `tsx watch` works with CJS.

`package.json` scripts:

```json
{
  "dev": "tsx watch --env-file=.env src/server.ts",
  "build": "tsc -p tsconfig.build.json",
  "start": "node dist/server.js",
  "typecheck": "tsc --noEmit",
  "lint": "eslint .",
  "test": "jest --runInBand",
  "db:generate": "prisma generate",
  "db:migrate": "prisma migrate dev",
  "db:migrate:prod": "prisma migrate deploy",
  "db:seed": "tsx prisma/seed.ts"
}
```

`test` uses `--runInBand` so tests share one Postgres database safely.

## 2. TypeScript

`tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "commonjs",
    "moduleResolution": "node",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "outDir": "dist",
    "rootDir": ".",
    "types": ["node"]
  },
  "include": ["src", "tests", "jest.config.ts", "prisma"]
}
```

`tsconfig.build.json` extends it, `"include": ["src"]`.

Do not copy Express's official `nodenext` + `noEmit` preset — it fights Jest CJS.

## 3. ESLint

```bash
npm install -D eslint @eslint/js typescript-eslint
```

`eslint.config.mjs`: official flat `js.configs.recommended` + `tseslint.configs.recommended`. Ignore `dist/**`, `coverage/**`, `src/generated/**`.

## 4. Jest + Supertest

```bash
npm install -D jest ts-jest @types/jest supertest @types/supertest
```

`jest.config.ts`: `preset: "ts-jest"`, `testEnvironment: "node"`, `roots: ["<rootDir>/tests"]`, `setupFilesAfterEnv: ["<rootDir>/tests/setup.ts"]`.

## 5. PostgreSQL (Docker)

`docker-compose.yml`:

```yaml
services:
  postgres:
    image: postgres:16
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: app
      POSTGRES_DB: purchase_approval
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app -d purchase_approval"]
      interval: 5s
      timeout: 5s
      retries: 10
volumes:
  pgdata:
```

Create a second database `purchase_approval_test` for Jest (SQL `CREATE DATABASE` after the container is healthy, or a compose `postgres-test` service on port `5433`). Do not run tests against the dev database.

## 6. Prisma 7

```bash
npx prisma init --datasource-provider postgresql
```

`prisma/schema.prisma` — `provider = "postgresql"`. URL lives in `prisma.config.ts`, not in `datasource`:

```ts
import "dotenv/config"
import { defineConfig, env } from "prisma/config"

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: env("DATABASE_URL") },
})
```

Instantiate the client with the pg adapter (`@prisma/adapter-pg` + `pg` `Pool`). Singleton on `globalThis` in non-production so `tsx watch` does not exhaust connections.

After models exist: `npx prisma migrate dev --name init`. Commit the SQL under `prisma/migrations/`. Production: `prisma migrate deploy`.

## 7. Env files

`.env.example`:

```
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://app:app@localhost:5432/purchase_approval
DIRECT_URL=
JWT_SECRET=change-me-to-a-long-random-string-min-32
JWT_EXPIRES_IN=1d
CORS_ORIGIN=http://localhost:5173
FILE_STORAGE=local
UPLOADS_DIR=uploads/receipts
AVATARS_DIR=uploads/avatars
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_RECEIPTS_BUCKET=receipts
SUPABASE_AVATARS_BUCKET=avatars
```

`.env.test` (dummy secrets OK to commit):

```
NODE_ENV=test
PORT=0
DATABASE_URL=postgresql://app:app@localhost:5432/purchase_approval_test
JWT_SECRET=test-secret-at-least-32-chars-long
JWT_EXPIRES_IN=1h
CORS_ORIGIN=http://localhost:5173
FILE_STORAGE=local
UPLOADS_DIR=uploads/receipts-test
AVATARS_DIR=uploads/avatars-test
```

`.gitignore`: `node_modules`, `dist`, `.env`, `coverage`, `uploads/` (keep `uploads/receipts/.gitkeep` if you want the folder in git).

Hosted demo (Render + Supabase) sets `FILE_STORAGE=supabase`, `DATABASE_URL` to the pooler, and `DIRECT_URL` to the direct Postgres URL. See [hosting.md](hosting.md). Tests stay on Docker Postgres + `FILE_STORAGE=local`.

Frontend sibling expects `http://localhost:3000`. If the Next.js app also wants port 3000, keep the API on 3000 and run the UI on another port.
