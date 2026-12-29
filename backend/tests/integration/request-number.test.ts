import request from "supertest"
import { createApp } from "../../src/app"
import { prisma } from "../../src/db/prisma"
import { createTestOutlet } from "../helpers/outlets"
import { createTestUser } from "../helpers/users"
import { yangonDateKey } from "../../src/utils/request-number"

const app = createApp()

describe("purchase request numbers", () => {
  it("assigns N-YYMMDD-0001 per Myanmar day and keeps it after a title edit", async () => {
    await prisma.purchaseNumberCounter.deleteMany()
    const operations = await createTestUser("OPERATION_MANAGER")
    const outlet = await createTestOutlet()
    const authorization = `Bearer ${operations.accessToken}`
    const dateKey = yangonDateKey(new Date())

    const first = await request(app)
      .post("/api/v1/purchase-requests")
      .set("Authorization", authorization)
      .send({
        title: "Paper",
        budgetAmount: 100,
        currency: "MMK",
        outletId: outlet.id,
        submit: false,
      })
    expect(first.status).toBe(201)
    expect(first.body.purchaseRequest.requestNumber).toBe(`N-${dateKey}-0001`)

    const second = await request(app)
      .post("/api/v1/purchase-requests")
      .set("Authorization", authorization)
      .send({
        title: "Ink",
        budgetAmount: 50,
        currency: "MMK",
        outletId: outlet.id,
        submit: false,
      })
    expect(second.status).toBe(201)
    expect(second.body.purchaseRequest.requestNumber).toBe(`N-${dateKey}-0002`)

    const patched = await request(app)
      .patch(`/api/v1/purchase-requests/${first.body.purchaseRequest.id}`)
      .set("Authorization", authorization)
      .send({ title: "Paper revised" })
    expect(patched.status).toBe(200)
    expect(patched.body.purchaseRequest.requestNumber).toBe(`N-${dateKey}-0001`)
    expect(patched.body.purchaseRequest.title).toBe("Paper revised")
  })
})
