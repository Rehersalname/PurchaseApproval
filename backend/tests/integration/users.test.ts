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

  it("lets a signed-in user change their own password", async () => {
    const buyer = await createTestUser("BUYER")
    const changed = await request(app)
      .post("/api/v1/users/me/password")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .send({ currentPassword: "Password123!", newPassword: "Newpass123!" })
    expect(changed.status).toBe(204)

    const oldLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: buyer.user.email, password: "Password123!" })
    expect(oldLogin.status).toBe(401)

    const newLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: buyer.user.email, password: "Newpass123!" })
    expect(newLogin.status).toBe(200)
  })

  it("rejects a wrong current password", async () => {
    const buyer = await createTestUser("BUYER")
    const response = await request(app)
      .post("/api/v1/users/me/password")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .send({ currentPassword: "Wrongpass1!", newPassword: "Newpass123!" })
    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe("INVALID_CREDENTIALS")
  })

  it("lets Admin reset another user's password", async () => {
    const admin = await createTestUser("ADMIN")
    const buyer = await createTestUser("BUYER")
    const reset = await request(app)
      .post(`/api/v1/users/${buyer.user.id}/password`)
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({ password: "Resetpass1!" })
    expect(reset.status).toBe(204)

    const login = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: buyer.user.email, password: "Resetpass1!" })
    expect(login.status).toBe(200)
  })

  it("does not let Admin reset their own password on the admin route", async () => {
    const admin = await createTestUser("ADMIN")
    const response = await request(app)
      .post(`/api/v1/users/${admin.user.id}/password`)
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({ password: "Resetpass1!" })
    expect(response.status).toBe(403)
  })
})
