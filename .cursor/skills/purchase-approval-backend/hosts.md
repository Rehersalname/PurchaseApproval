# NestJS and FastAPI escape hatches

Same `/api/v1` contract, JWT claims `{ sub, role }`, Prisma 7 + PostgreSQL (Nest), RBAC matrix, and `checkFinanceVariance`. Only the host wiring changes.

## NestJS 11

```bash
npx @nestjs/cli@11 new <app-name>
```

Use the official Nest watch script (`nest start --watch`), not `tsx`. Prisma 7 + `@prisma/adapter-pg` as in [stack-setup.md](stack-setup.md). Official Prisma+Nest guide: https://www.prisma.io/docs/guides/v7/frameworks/nestjs

Map folders:

| Express | Nest |
| --- | --- |
| `routes` + `controllers` | `@Controller('api/v1/...')` |
| `services` | `@Injectable()` services |
| `middleware/authenticate` | global JWT guard |
| `middleware/authorize` | global roles guard + `@Roles()` |
| `validators` | ValidationPipe + class-validator DTOs |
| `utils/*` | `src/utils/*` (same variance file) |

Do **not** use Passport unless the user asks; `jsonwebtoken` verify in the guard is enough and stays consistent with Express.

Receipt photo: `FileInterceptor('receipt')` + the same `FILE_STORAGE` switch as Express (`local` → `uploads/receipts/`; `supabase` → private bucket). Same MIME/size rules. Do not accept a JSON `receiptUrl`. See [hosting.md](hosting.md).

`createApp` equivalent: export `NestFactory.create` app without `listen` for Supertest.

## FastAPI

Prisma Client Python is **deprecated** — do not install it.

```bash
# uv or venv
pip install fastapi uvicorn[standard] sqlmodel psycopg2-binary alembic pyjwt pwdlib[argon2] python-multipart
pip install -D pytest httpx
```

Official JWT tutorial uses **PyJWT**: https://fastapi.tiangolo.com/tutorial/security/oauth2-jwt/

Keep a layered layout:

```
app/
  main.py
  api/v1/router.py
  api/v1/auth.py
  api/v1/purchase_requests.py
  api/v1/queues.py
  services/
  middleware/   # or dependencies.py for auth/roles
  validators/   # Pydantic models
  utils/finance_variance.py
  utils/jwt.py
  utils/password.py
```

Dev: `uvicorn app.main:app --reload`.  
Migrations: Alembic against PostgreSQL.  
Tests: pytest; variance tests ported 1:1 from [finance-variance.md](finance-variance.md).  
Register/login JSON bodies stay `{ name, email, password }` / `{ email, password }` (not OAuth2 form), so the sibling frontend works unchanged. Swagger OAuth2 form is optional extra, not the SPA contract.

Receipt log uses `UploadFile` / `python-multipart` on `POST .../receipt` (`amount` form field + `receipt` file). Same 5 MB / JPEG-PNG-WebP rules. Store via the same `FILE_STORAGE` switch (`local` → `uploads/receipts/`; `supabase` → private bucket). See [hosting.md](hosting.md).
