import express from "express"
import request from "supertest"
import { createAuthRateLimit } from "../../src/middleware/auth-rate-limit"
import { errorHandler } from "../../src/middleware/error-handler"

describe("auth rate limit", () => {
  it("returns 429 TOO_MANY_REQUESTS after the burst is exceeded", async () => {
    const app = express()
    app.post("/probe", createAuthRateLimit({ max: 2, windowMs: 60_000 }), (_req, res) => {
      res.status(200).json({ ok: true })
    })
    app.use(errorHandler)

    expect((await request(app).post("/probe")).status).toBe(200)
    expect((await request(app).post("/probe")).status).toBe(200)
    const blocked = await request(app).post("/probe")
    expect(blocked.status).toBe(429)
    expect(blocked.body.error.code).toBe("TOO_MANY_REQUESTS")
  })
})
