import request from "supertest"
import { createApp } from "../../src/app"
import { createTestUser } from "../helpers/users"
import { createTestOutlet } from "../helpers/outlets"

const app = createApp()
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9])

function reportPeriod() {
  const to = new Date()
  const from = new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000)
  return { from: from.toISOString(), to: to.toISOString() }
}

describe("reports", () => {
  it("requires auth for CSV export", async () => {
    const response = await request(app).get("/api/v1/reports/export")
    expect(response.status).toBe(401)
  })

  it("returns closed-request reports and CSV after a purchase closes", async () => {
    const operations = await createTestUser("OPERATION_MANAGER")
    const finance = await createTestUser("FINANCE_MANAGER")
    const boss = await createTestUser("BOSS")
    const purchasing = await createTestUser("PURCHASING")

    const outlet = await createTestOutlet()
    const created = await request(app)
      .post("/api/v1/purchase-requests")
      .set("Authorization", `Bearer ${operations.accessToken}`)
      .send({ title: "Paper", budgetAmount: 100, submit: true, outletId: outlet.id })
    const id = created.body.purchaseRequest.id as string

    await request(app)
      .post(`/api/v1/purchase-requests/${id}/boss-review`)
      .set("Authorization", `Bearer ${boss.accessToken}`)
      .send({ decision: "APPROVE" })
    await request(app)
      .post(`/api/v1/purchase-requests/${id}/finance-review`)
      .set("Authorization", `Bearer ${finance.accessToken}`)
      .send({ decision: "APPROVE" })
    await request(app)
      .post(`/api/v1/purchase-requests/${id}/receipt`)
      .set("Authorization", `Bearer ${purchasing.accessToken}`)
      .field("amount", "40")
      .attach("receipt", jpeg, { filename: "r.jpg", contentType: "image/jpeg" })

    const reports = await request(app)
      .get("/api/v1/reports")
      .query(reportPeriod())
      .set("Authorization", `Bearer ${operations.accessToken}`)
    expect(reports.status).toBe(200)
    expect(reports.body.items).toHaveLength(1)
    expect(reports.body.items[0]).toMatchObject({
      id,
      title: "Paper",
      amount: 40,
      budgetAmount: 100,
      withinBudget: true,
      operationManager: "SUBMITTED",
      boss: "APPROVED",
      finance: "APPROVED",
      purchasing: "LOGGED",
      status: "CLOSED",
    })
    expect(reports.body.items[0].outletName).toBeTruthy()
    expect(reports.body.items[0].createdAt).toBeTruthy()
    expect(reports.body.totals).toMatchObject({
      count: 1,
      totalActual: 40,
      totalBudget: 100,
      overBudgetCount: 0,
      withinBudgetCount: 1,
      ongoingCount: 0,
    })

    const reportCsv = await request(app)
      .get("/api/v1/reports/export")
      .query(reportPeriod())
      .set("Authorization", `Bearer ${operations.accessToken}`)
    expect(reportCsv.status).toBe(200)
    expect(reportCsv.headers["content-disposition"]).toMatch(/reports.csv/)
    expect(reportCsv.text.replace(/^\uFEFF/, "")).toMatch(/^number,date,description,outlet,/)

    const summaryGone = await request(app)
      .get("/api/v1/summary")
      .set("Authorization", `Bearer ${operations.accessToken}`)
    expect(summaryGone.status).toBe(404)

    const accountsGone = await request(app)
      .get("/api/v1/accounts")
      .set("Authorization", `Bearer ${finance.accessToken}`)
    expect(accountsGone.status).toBe(404)
  })

  it("keeps closed-request reports readable to every authenticated role", async () => {
    const admin = await createTestUser("ADMIN")
    const authorization = `Bearer ${admin.accessToken}`

    const reports = await request(app)
      .get("/api/v1/reports")
      .query(reportPeriod())
      .set("Authorization", authorization)
    expect(reports.status).toBe(200)
    expect(reports.body.items).toEqual([])
  })

  it("requires from and to and rejects a period longer than 366 days", async () => {
    const admin = await createTestUser("ADMIN")
    const authorization = `Bearer ${admin.accessToken}`

    const missing = await request(app)
      .get("/api/v1/reports")
      .set("Authorization", authorization)
    expect(missing.status).toBe(422)

    const tooLong = await request(app)
      .get("/api/v1/reports")
      .query({
        from: "2020-01-01T00:00:00.000Z",
        to: "2022-01-01T00:00:00.000Z",
      })
      .set("Authorization", authorization)
    expect(tooLong.status).toBe(422)
    expect(tooLong.body.error.code).toBe("PERIOD_TOO_LONG")
  })

  it("shows a snapshot row after Finance rejects", async () => {
    const operations = await createTestUser("OPERATION_MANAGER")
    const boss = await createTestUser("BOSS")
    const finance = await createTestUser("FINANCE_MANAGER")
    const outlet = await createTestOutlet()
    const created = await request(app)
      .post("/api/v1/purchase-requests")
      .set("Authorization", `Bearer ${operations.accessToken}`)
      .send({ title: "Rice Cooker", budgetAmount: 100, submit: true, outletId: outlet.id })
    const id = created.body.purchaseRequest.id as string
    await request(app)
      .post(`/api/v1/purchase-requests/${id}/boss-review`)
      .set("Authorization", `Bearer ${boss.accessToken}`)
      .send({ decision: "APPROVE" })
    await request(app)
      .post(`/api/v1/purchase-requests/${id}/finance-review`)
      .set("Authorization", `Bearer ${finance.accessToken}`)
      .send({ decision: "REJECT", note: "Over price" })

    const reports = await request(app)
      .get("/api/v1/reports")
      .query(reportPeriod())
      .set("Authorization", `Bearer ${operations.accessToken}`)
    expect(reports.status).toBe(200)
    expect(reports.body.items).toHaveLength(1)
    expect(reports.body.items[0]).toMatchObject({
      id,
      title: "Rice Cooker",
      operationManager: "REVISE",
      boss: "APPROVED",
      finance: "REJECTED",
      purchasing: null,
      status: "SUBMITTED",
    })
    expect(reports.body.totals.ongoingCount).toBe(1)
  })
})
