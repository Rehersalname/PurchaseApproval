import request from "supertest"
import { createApp } from "../../src/app"
import { prisma } from "../../src/db/prisma"

const app = createApp()

describe("GET /health", () => {
  it("returns 200 { status: ok } when Postgres answers SELECT 1", async () => {
    const response = await request(app).get("/health")
    expect(response.status).toBe(200)
    expect(response.body).toEqual({ status: "ok" })
  })

  it("returns 503 { status: unavailable } when Postgres is unreachable", async () => {
    const spy = jest
      .spyOn(prisma, "$queryRaw")
      .mockRejectedValueOnce(new Error("db down"))
    const response = await request(app).get("/health")
    spy.mockRestore()
    expect(response.status).toBe(503)
    expect(response.body).toEqual({ status: "unavailable" })
  })
})
