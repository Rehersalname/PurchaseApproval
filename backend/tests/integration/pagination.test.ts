import request from "supertest"
import { createApp } from "../../src/app"
import { createTestUser } from "../helpers/users"
import { createTestOutlet } from "../helpers/outlets"

const app = createApp()

describe("cursor pagination", () => {
  it("returns at most limit purchase requests and the next page via cursor", async () => {
    const buyer = await createTestUser("OPERATION_MANAGER")
    const authorization = `Bearer ${buyer.accessToken}`

    const outlet = await createTestOutlet()
    for (const title of ["One", "Two", "Three"]) {
      const created = await request(app)
        .post("/api/v1/purchase-requests")
        .set("Authorization", authorization)
        .send({ title, budgetAmount: 10, outletId: outlet.id })
      expect(created.status).toBe(201)
    }

    const first = await request(app)
      .get("/api/v1/purchase-requests")
      .query({ limit: 2 })
      .set("Authorization", authorization)
    expect(first.status).toBe(200)
    expect(first.body.items).toHaveLength(2)
    expect(first.body.nextCursor).toEqual(expect.any(String))
    expect(first.body.actionableCount).toBe(3)

    const second = await request(app)
      .get("/api/v1/purchase-requests")
      .query({ limit: 2, cursor: first.body.nextCursor })
      .set("Authorization", authorization)
    expect(second.status).toBe(200)
    expect(second.body.items).toHaveLength(1)
    expect(second.body.nextCursor).toBeNull()
    expect(second.body.items[0].id).not.toBe(first.body.items[0].id)
    expect(second.body.items[0].id).not.toBe(first.body.items[1].id)

    const tooWide = await request(app)
      .get("/api/v1/purchase-requests")
      .query({ limit: 101 })
      .set("Authorization", authorization)
    expect(tooWide.status).toBe(422)
  })
})
