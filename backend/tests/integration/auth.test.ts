import request from "supertest"
import { createApp } from "../../src/app"
import { prisma } from "../../src/db/prisma"
import { createTestUser } from "../helpers/users"

const app = createApp()

describe("auth", () => {
  it("returns 404 for POST /auth/register", async () => {
    const response = await request(app).post("/api/v1/auth/register").send({
      name: "Ada",
      email: "ada@example.com",
      password: "Password123!",
    })
    expect(response.status).toBe(404)
    expect(response.body.error.code).toBe("NOT_FOUND")
  })

  it("logs in and uses the token on GET /me", async () => {
    await createTestUser("OPERATION_MANAGER", "ada@example.com")
    const login = await request(app).post("/api/v1/auth/login").send({
      email: "ada@example.com",
      password: "Password123!",
    })
    expect(login.status).toBe(200)
    const me = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${login.body.accessToken}`)
    expect(me.status).toBe(200)
    expect(me.body.user.email).toBe("ada@example.com")
  })

  it("returns 401 for a bad password", async () => {
    await createTestUser("OPERATION_MANAGER", "ada@example.com")
    const response = await request(app).post("/api/v1/auth/login").send({
      email: "ada@example.com",
      password: "wrong-password",
    })
    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe("INVALID_CREDENTIALS")
  })

  it("uses the database role on an existing token after a role change", async () => {
    const boss = await createTestUser("BOSS", "boss-role@example.com")
    const before = await request(app)
      .get("/api/v1/queues/boss")
      .set("Authorization", `Bearer ${boss.accessToken}`)
    expect(before.status).toBe(200)

    await prisma.user.update({
      where: { id: boss.user.id },
      data: { role: "PURCHASING" },
    })

    const after = await request(app)
      .get("/api/v1/queues/boss")
      .set("Authorization", `Bearer ${boss.accessToken}`)
    expect(after.status).toBe(403)
    expect(after.body.error.code).toBe("FORBIDDEN")

    const me = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${boss.accessToken}`)
    expect(me.status).toBe(200)
    expect(me.body.user.role).toBe("PURCHASING")
  })

  it("rejects a still-valid token after the account is deactivated", async () => {
    const created = await createTestUser("OPERATION_MANAGER", "ada@example.com")
    await prisma.user.update({
      where: { email: "ada@example.com" },
      data: { isActive: false },
    })
    const me = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${created.accessToken}`)
    expect(me.status).toBe(401)
    expect(me.body.error.code).toBe("ACCOUNT_DISABLED")
  })

  it("returns 401 ACCOUNT_DISABLED for a deactivated user", async () => {
    await createTestUser("OPERATION_MANAGER", "ada@example.com")
    await prisma.user.update({
      where: { email: "ada@example.com" },
      data: { isActive: false },
    })
    const response = await request(app).post("/api/v1/auth/login").send({
      email: "ada@example.com",
      password: "Password123!",
    })
    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe("ACCOUNT_DISABLED")
  })

  it("returns 401 for GET /me without a token", async () => {
    const response = await request(app).get("/api/v1/auth/me")
    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe("UNAUTHORIZED")
  })

  it("returns 401 for GET /me with a bad token", async () => {
    const response = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", "Bearer nope")
    expect(response.status).toBe(401)
  })

  it("returns 404 NOT_FOUND for an unknown v1 route", async () => {
    const response = await request(app).get("/api/v1/nope")
    expect(response.status).toBe(404)
    expect(response.body.error.code).toBe("NOT_FOUND")
  })
})
