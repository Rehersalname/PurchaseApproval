import request from "supertest"
import { createApp } from "../../src/app"
import { createTestUser } from "../helpers/users"

const app = createApp()

describe("users admin", () => {
  it("returns 403 when a Manager creates a user", async () => {
    const manager = await createTestUser("MANAGER")
    const response = await request(app)
      .post("/api/v1/users")
      .set("Authorization", `Bearer ${manager.accessToken}`)
      .send({
        name: "New",
        email: "new@example.com",
        password: "Password123!",
        role: "BUYER",
      })
    expect(response.status).toBe(403)
  })

  it("lets Admin and Boss create users", async () => {
    const admin = await createTestUser("ADMIN")
    const created = await request(app)
      .post("/api/v1/users")
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({
        name: "Staff",
        email: "staff@example.com",
        password: "Password123!",
        role: "MANAGER",
      })
    expect(created.status).toBe(201)
    expect(created.body.user.role).toBe("MANAGER")
    expect(created.body.user).not.toHaveProperty("passwordHash")
  })

  it("cannot change own role", async () => {
    const admin = await createTestUser("ADMIN")
    const response = await request(app)
      .patch(`/api/v1/users/${admin.user.id}`)
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({ role: "BOSS" })
    expect(response.status).toBe(403)
  })

  it("cannot deactivate the last remaining active Admin", async () => {
    const admin = await createTestUser("ADMIN")
    const response = await request(app)
      .patch(`/api/v1/users/${admin.user.id}`)
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({ isActive: false })
    expect(response.status).toBe(403)
  })

  it("returns 409 LAST_ADMIN when another admin deactivates the last Admin", async () => {
    const admin = await createTestUser("ADMIN")
    const boss = await createTestUser("BOSS")
    const response = await request(app)
      .patch(`/api/v1/users/${admin.user.id}`)
      .set("Authorization", `Bearer ${boss.accessToken}`)
      .send({ isActive: false })
    expect(response.status).toBe(409)
    expect(response.body.error.code).toBe("LAST_ADMIN")
  })
})
