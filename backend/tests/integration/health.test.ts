import request from "supertest"
import { createApp } from "../../src/app"

const app = createApp()

describe("GET /health", () => {
  it("returns 200 { status: ok }", async () => {
    const response = await request(app).get("/health")
    expect(response.status).toBe(200)
    expect(response.body).toEqual({ status: "ok" })
  })
})
