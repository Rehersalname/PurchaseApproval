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

  it("returns closed-request reports and CSV after a purchase closes", async () => {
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

    const reports = await request(app)
      .get("/api/v1/finance/reports")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
    expect(reports.status).toBe(200)
    expect(reports.body.items).toHaveLength(1)
    expect(reports.body.items[0]).toMatchObject({
      id,
      title: "Paper",
      amount: 40,
      budgetAmount: 100,
      withinBudget: true,
    })
    expect(reports.body.totals).toMatchObject({
      count: 1,
      totalActual: 40,
      totalBudget: 100,
      overBudgetCount: 0,
      withinBudgetCount: 1,
      ongoingCount: 0,
    })

    const reportCsv = await request(app)
      .get("/api/v1/finance/reports/export")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
    expect(reportCsv.status).toBe(200)
    expect(reportCsv.headers["content-disposition"]).toMatch(/finance-report.csv/)

    const summaryGone = await request(app)
      .get("/api/v1/finance/summary")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
    expect(summaryGone.status).toBe(404)

    const accountsGone = await request(app)
      .get("/api/v1/finance/accounts")
      .set("Authorization", `Bearer ${manager.accessToken}`)
    expect(accountsGone.status).toBe(404)
  })

  it("keeps closed-request reports readable to every authenticated role", async () => {
    const admin = await createTestUser("ADMIN")
    const authorization = `Bearer ${admin.accessToken}`

    const reports = await request(app)
      .get("/api/v1/finance/reports")
      .set("Authorization", authorization)
    expect(reports.status).toBe(200)
    expect(reports.body.items).toEqual([])
  })
})
