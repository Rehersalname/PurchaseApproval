import request from "supertest"
import { createApp } from "../../src/app"
import { createTestUser } from "../helpers/users"

const app = createApp()
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9])

describe("finance", () => {
  it("requires auth for CSV export", async () => {
    const response = await request(app).get("/api/v1/finance/reports/export")
    expect(response.status).toBe(401)
  })

  it("returns summary, ledger, and CSV after a closed purchase", async () => {
    const buyer = await createTestUser("BUYER")
    const manager = await createTestUser("MANAGER")
    const boss = await createTestUser("BOSS")

    const created = await request(app)
      .post("/api/v1/purchase-requests")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .send({ title: "Paper", budgetAmount: 100, submit: true })
    const id = created.body.purchaseRequest.id as string

    await request(app)
      .post(`/api/v1/purchase-requests/${id}/manager-review`)
      .set("Authorization", `Bearer ${manager.accessToken}`)
      .send({ decision: "APPROVE" })
    await request(app)
      .post(`/api/v1/purchase-requests/${id}/boss-review`)
      .set("Authorization", `Bearer ${boss.accessToken}`)
      .send({ decision: "APPROVE" })
    await request(app)
      .post(`/api/v1/purchase-requests/${id}/receipt`)
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .field("amount", "40")
      .attach("receipt", jpeg, { filename: "r.jpg", contentType: "image/jpeg" })

    const summary = await request(app)
      .get("/api/v1/finance/summary")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
    expect(summary.status).toBe(200)
    expect(summary.body.cashBalance).toBe(-40)

    const ledger = await request(app)
      .get("/api/v1/finance/ledger")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
    expect(ledger.body.items).toHaveLength(1)

    const csv = await request(app)
      .get("/api/v1/purchase-requests/export")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
    expect(csv.status).toBe(200)
    expect(csv.headers["content-type"]).toMatch(/csv/)
    expect(csv.text.charCodeAt(0)).toBe(0xfeff)

    const reportCsv = await request(app)
      .get("/api/v1/finance/reports/export")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
    expect(reportCsv.status).toBe(200)
    expect(reportCsv.headers["content-disposition"]).toMatch(/finance-report.csv/)
  })

  it("lets any authenticated user patch opening balances", async () => {
    const buyer = await createTestUser("BUYER")
    const list = await request(app)
      .get("/api/v1/finance/accounts")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
    const cash = list.body.items.find((item: { kind: string }) => item.kind === "CASH")
    const patched = await request(app)
      .patch(`/api/v1/finance/accounts/${cash.id}`)
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .send({ openingBalance: 1000 })
    expect(patched.status).toBe(200)
    expect(patched.body.financialAccount.openingBalance).toBe(1000)
  })
})
