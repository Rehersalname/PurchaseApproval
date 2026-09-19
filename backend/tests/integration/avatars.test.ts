import { existsSync } from "fs"
import path from "path"
import request from "supertest"
import { createApp } from "../../src/app"
import { env } from "../../src/config/env"
import { prisma } from "../../src/db/prisma"
import type { Role } from "../../src/types/role"
import { createTestUser } from "../helpers/users"
import { createTestOutlet } from "../helpers/outlets"

const app = createApp()

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9])
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
)

const ROLES: Role[] = [
  "OPERATION_MANAGER",
  "BOSS",
  "FINANCE_MANAGER",
  "PURCHASING",
  "ADMIN",
]

function avatarPath(userId: string) {
  return `/api/v1/users/${userId}/avatar-file`
}

describe("profile pictures", () => {
  it.each(ROLES)("lets a %s upload their own avatar", async (role) => {
    const account = await createTestUser(role)
    const file = role === "FINANCE_MANAGER" ? png : jpeg
    const filename = role === "FINANCE_MANAGER" ? "a.png" : "a.jpg"
    const contentType = role === "FINANCE_MANAGER" ? "image/png" : "image/jpeg"

    const uploaded = await request(app)
      .post("/api/v1/users/me/avatar")
      .set("Authorization", `Bearer ${account.accessToken}`)
      .attach("avatar", file, { filename, contentType })

    expect(uploaded.status).toBe(200)
    expect(uploaded.body.user.avatarUrl).toBe(avatarPath(account.user.id))
    expect(uploaded.body.user).not.toHaveProperty("passwordHash")

    const fileResponse = await request(app)
      .get(avatarPath(account.user.id))
      .set("Authorization", `Bearer ${account.accessToken}`)
    expect(fileResponse.status).toBe(200)
    expect(fileResponse.headers["content-type"]).toMatch(/^image\/(jpeg|png)/)
  })

  it("lets another authenticated user GET the avatar file", async () => {
    const admin = await createTestUser("ADMIN")
    const buyer = await createTestUser("OPERATION_MANAGER")

    const uploaded = await request(app)
      .post("/api/v1/users/me/avatar")
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .attach("avatar", jpeg, { filename: "a.jpg", contentType: "image/jpeg" })
    expect(uploaded.status).toBe(200)

    const fileResponse = await request(app)
      .get(avatarPath(admin.user.id))
      .set("Authorization", `Bearer ${buyer.accessToken}`)
    expect(fileResponse.status).toBe(200)
    expect(fileResponse.headers["content-type"]).toMatch(/image\/jpeg/)
  })

  it("returns 404 for a missing avatar or unknown user", async () => {
    const buyer = await createTestUser("OPERATION_MANAGER")
    const missingFile = await request(app)
      .get(avatarPath(buyer.user.id))
      .set("Authorization", `Bearer ${buyer.accessToken}`)
    expect(missingFile.status).toBe(404)

    const unknown = await request(app)
      .get("/api/v1/users/does-not-exist/avatar-file")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
    expect(unknown.status).toBe(404)
  })

  it("returns 401 without a token", async () => {
    const response = await request(app)
      .post("/api/v1/users/me/avatar")
      .attach("avatar", jpeg, { filename: "a.jpg", contentType: "image/jpeg" })
    expect(response.status).toBe(401)
  })

  it("returns 422 for a missing file or non-image", async () => {
    const buyer = await createTestUser("OPERATION_MANAGER")
    const missing = await request(app)
      .post("/api/v1/users/me/avatar")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
    expect(missing.status).toBe(422)
    expect(missing.body.error.code).toBe("VALIDATION_ERROR")

    const plaintext = await request(app)
      .post("/api/v1/users/me/avatar")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .attach("avatar", Buffer.from("hello"), {
        filename: "a.txt",
        contentType: "text/plain",
      })
    expect(plaintext.status).toBe(422)
    expect(plaintext.body.error.code).toBe("VALIDATION_ERROR")

    const spoofed = await request(app)
      .post("/api/v1/users/me/avatar")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .attach("avatar", Buffer.from("hello"), {
        filename: "a.jpg",
        contentType: "image/jpeg",
      })
    expect(spoofed.status).toBe(422)
    expect(spoofed.body.error.code).toBe("VALIDATION_ERROR")

    const oversized = await request(app)
      .post("/api/v1/users/me/avatar")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .attach("avatar", Buffer.alloc(5 * 1024 * 1024 + 1), {
        filename: "large.jpg",
        contentType: "image/jpeg",
      })
    expect(oversized.status).toBe(422)
    expect(oversized.body.error.code).toBe("VALIDATION_ERROR")
  })

  it("DELETE clears the file and /me avatarUrl", async () => {
    const buyer = await createTestUser("OPERATION_MANAGER")
    const uploaded = await request(app)
      .post("/api/v1/users/me/avatar")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .attach("avatar", jpeg, { filename: "a.jpg", contentType: "image/jpeg" })
    expect(uploaded.status).toBe(200)

    const removed = await request(app)
      .delete("/api/v1/users/me/avatar")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
    expect(removed.status).toBe(204)

    const fileResponse = await request(app)
      .get(avatarPath(buyer.user.id))
      .set("Authorization", `Bearer ${buyer.accessToken}`)
    expect(fileResponse.status).toBe(404)

    const me = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
    expect(me.status).toBe(200)
    expect(me.body.user.avatarUrl).toBeNull()
  })

  it("replace deletes the previous stored file", async () => {
    const buyer = await createTestUser("OPERATION_MANAGER")
    const first = await request(app)
      .post("/api/v1/users/me/avatar")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .attach("avatar", jpeg, { filename: "a.jpg", contentType: "image/jpeg" })
    expect(first.status).toBe(200)

    const stored = await prisma.user.findUnique({ where: { id: buyer.user.id } })
    const previousName = stored?.avatarUrl
    expect(previousName).toEqual(expect.any(String))

    const second = await request(app)
      .post("/api/v1/users/me/avatar")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .attach("avatar", png, { filename: "b.png", contentType: "image/png" })
    expect(second.status).toBe(200)
    expect(second.body.user.avatarUrl).toBe(avatarPath(buyer.user.id))

    const replaced = await prisma.user.findUnique({ where: { id: buyer.user.id } })
    expect(replaced?.avatarUrl).not.toBe(previousName)
    expect(existsSync(path.join(path.resolve(env.AVATARS_DIR), previousName as string))).toBe(
      false,
    )

    const fileResponse = await request(app)
      .get(avatarPath(buyer.user.id))
      .set("Authorization", `Bearer ${buyer.accessToken}`)
    expect(fileResponse.status).toBe(200)
  })

  it("includes actorAvatarUrl on purchase-request events", async () => {
    const buyer = await createTestUser("OPERATION_MANAGER")
    const outlet = await createTestOutlet()
    await request(app)
      .post("/api/v1/users/me/avatar")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .attach("avatar", jpeg, { filename: "a.jpg", contentType: "image/jpeg" })

    const created = await request(app)
      .post("/api/v1/purchase-requests")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .send({
        title: "Paper",
        budgetAmount: 10,
        currency: "MMK",
        submit: true,
        outletId: outlet.id,
      })
    expect(created.status).toBe(201)

    const detail = await request(app)
      .get(`/api/v1/purchase-requests/${created.body.purchaseRequest.id}`)
      .set("Authorization", `Bearer ${buyer.accessToken}`)
    expect(detail.status).toBe(200)
    expect(detail.body.purchaseRequest.events[0].actorAvatarUrl).toBe(
      avatarPath(buyer.user.id),
    )
  })
})
