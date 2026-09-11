# Purchase Approval — backend

Express 5 + Prisma 7 API. Full setup, stack, and workflow are in the [repository README](../README.md).

```bash
cp .env.example .env
docker compose up -d
npm install
npx prisma generate
npx prisma migrate deploy
npm run db:seed
npm run dev
```

API: http://localhost:3000 — `GET /health`. Postgres is mapped to host port **5434**.
