import request from "supertest"
import { createApp } from "../../src/app"
import { prisma } from "../../src/db/prisma"

const app = createApp()

describe("auth", () => {
  it("registers a BUYER and returns user + accessToken", async () => {
    const response = await request(app).post("/api/v1/auth/register").send({
      name: "Ada",
      email: "ada@example.com",
      password: "Password123!",
      role: "ADMIN",
    })
    expect(response.status).toBe(201)
    expect(response.body.accessToken).toEqual(expect.any(String))
    expect(response.body.user).toMatchObject({
      name: "Ada",
      email: "ada@example.com",
      role: "BUYER",
      isActive: true,
    })
    expect(response.body.user).not.toHaveProperty("passwordHash")
    const stored = await prisma.user.findUnique({
      where: { email: "ada@example.com" },
    })
    expect(stored?.passwordHash).not.toBe("Password123!")
  })

  it("rejects a duplicate email with 409 EMAIL_TAKEN", async () => {
    await request(app).post("/api/v1/auth/register").send({
      name: "Ada",
      email: "ada@example.com",
      password: "Password123!",
    })
    const response = await request(app).post("/api/v1/auth/register").send({
      name: "Ada",
      email: "ada@example.com",
      password: "Password123!",
    })
    expect(response.status).toBe(409)
    expect(response.body.error.code).toBe("EMAIL_TAKEN")
  })

  it("rejects a short password with 422 VALIDATION_ERROR", async () => {
    const response = await request(app).post("/api/v1/auth/register").send({
      name: "Ada",
      email: "ada@example.com",
      password: "short",
    })
    expect(response.status).toBe(422)
    expect(response.body.error.code).toBe("VALIDATION_ERROR")
    expect(response.body.error.details).toEqual(expect.any(Array))
  })

  it("logs in and uses the token on GET /me", async () => {
    await request(app).post("/api/v1/auth/register").send({
      name: "Ada",
      email: "ada@example.com",
      password: "Password123!",
    })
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
    await request(app).post("/api/v1/auth/register").send({
      name: "Ada",
      email: "ada@example.com",
      password: "Password123!",
    })
    const response = await request(app).post("/api/v1/auth/login").send({
      email: "ada@example.com",
      password: "wrong-password",
    })
    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe("INVALID_CREDENTIALS")
  })

  it("returns 401 ACCOUNT_DISABLED for a deactivated user", async () => {
    await request(app).post("/api/v1/auth/register").send({
      name: "Ada",
      email: "ada@example.com",
      password: "Password123!",
    })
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
