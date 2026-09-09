import request from "supertest"
import { createApp } from "../../src/app"

const app = createApp()

describe("i18n", () => {
  it("returns English validation messages", async () => {
    const response = await request(app).post("/api/v1/auth/login").send({})
    expect(response.status).toBe(422)
    expect(response.body.error.message).toMatch(/validation/i)
    expect(JSON.stringify(response.body)).toMatch(/email|password/i)
  })

  it("ignores Accept-Language: fr and still returns English", async () => {
    const response = await request(app)
      .post("/api/v1/auth/login")
      .set("Accept-Language", "fr")
      .send({})
    expect(response.status).toBe(422)
    expect(response.body.error.message).toBe("Request validation failed")
  })
})
