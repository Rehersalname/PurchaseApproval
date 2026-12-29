import type { Router } from "express"
import request from "supertest"
import { createApp } from "../../src/app"
import { authRouter } from "../../src/routes/v1/auth.routes"
import { reportsRouter } from "../../src/routes/v1/reports.routes"
import { notificationsRouter } from "../../src/routes/v1/notifications.routes"
import { outletsRouter } from "../../src/routes/v1/outlets.routes"
import { purchaseRequestsRouter } from "../../src/routes/v1/purchase-requests.routes"
import { queuesRouter } from "../../src/routes/v1/queues.routes"
import { usersRouter } from "../../src/routes/v1/users.routes"
import { createTestUser } from "../helpers/users"

const app = createApp()

type Layer = {
  route?: {
    path: string
    methods: Record<string, boolean>
    stack: Array<{ handle: { isPublic?: boolean; isAuthenticate?: boolean; isAuthorize?: boolean } }>
  }
}

function auditRouter(router: Router, label: string, publicPaths: string[] = []) {
  const stack = (router as unknown as { stack: Layer[] }).stack
  const routes = stack.filter((layer) => layer.route)
  expect(routes.length).toBeGreaterThan(0)
  for (const layer of routes) {
    const route = layer.route
    if (!route) continue
    const path = route.path
    const handles = route.stack.map((item) => item.handle)
    const isPublic = handles.some((handle) => handle.isPublic)
    const hasAuthenticate = handles.some((handle) => handle.isAuthenticate)
    const hasAuthorize = handles.some((handle) => handle.isAuthorize)
    if (publicPaths.includes(path) || isPublic) {
      expect(`${label} ${path} public`).toBe(`${label} ${path} public`)
      continue
    }
    expect({
      label,
      path,
      hasAuthenticate,
      hasAuthorize,
    }).toEqual({
      label,
      path,
      hasAuthenticate: true,
      hasAuthorize: true,
    })
  }
}

describe("RBAC", () => {
  it("audits that every v1 route is public or authenticate+authorize", () => {
    auditRouter(authRouter, "auth", ["/login"])
    auditRouter(usersRouter, "users")
    auditRouter(outletsRouter, "outlets")
    auditRouter(purchaseRequestsRouter, "purchase-requests")
    auditRouter(queuesRouter, "queues")
    auditRouter(notificationsRouter, "notifications")
    auditRouter(reportsRouter, "reports")
  })

  it("returns 401 for the manager queue without a token", async () => {
    const response = await request(app).get("/api/v1/queues/finance")
    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe("UNAUTHORIZED")
  })

  it("returns 403 when Operation Manager hits the finance queue", async () => {
    const operations = await createTestUser("OPERATION_MANAGER")
    const response = await request(app)
      .get("/api/v1/queues/finance")
      .set("Authorization", `Bearer ${operations.accessToken}`)
    expect(response.status).toBe(403)
    expect(response.body.error.code).toBe("FORBIDDEN")
  })

  it("returns 200 { items } for Finance Manager on /queues/finance", async () => {
    const finance = await createTestUser("FINANCE_MANAGER")
    const response = await request(app)
      .get("/api/v1/queues/finance")
      .set("Authorization", `Bearer ${finance.accessToken}`)
    expect(response.status).toBe(200)
    expect(response.body.items).toEqual([])
  })

  it("returns 200 for Purchasing on /queues/purchasing", async () => {
    const purchasing = await createTestUser("PURCHASING")
    const response = await request(app)
      .get("/api/v1/queues/purchasing")
      .set("Authorization", `Bearer ${purchasing.accessToken}`)
    expect(response.status).toBe(200)
    expect(response.body.items).toEqual([])
  })

  it("returns 403 when Operation Manager calls finance-review", async () => {
    const operations = await createTestUser("OPERATION_MANAGER")
    const response = await request(app)
      .post("/api/v1/purchase-requests/any-id/finance-review")
      .set("Authorization", `Bearer ${operations.accessToken}`)
      .send({ decision: "APPROVE" })
    expect(response.status).toBe(403)
  })

  it("returns 403 when an Admin calls finance-review", async () => {
    const admin = await createTestUser("ADMIN")
    const response = await request(app)
      .post("/api/v1/purchase-requests/any-id/finance-review")
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({ decision: "APPROVE" })
    expect(response.status).toBe(403)
  })

  it("returns 403 when an Admin calls boss-review", async () => {
    const admin = await createTestUser("ADMIN")
    const response = await request(app)
      .post("/api/v1/purchase-requests/any-id/boss-review")
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({ decision: "APPROVE" })
    expect(response.status).toBe(403)
  })

  it("returns 403 when Operation Manager calls refuse", async () => {
    const operations = await createTestUser("OPERATION_MANAGER")
    const response = await request(app)
      .post("/api/v1/purchase-requests/any-id/refuse")
      .set("Authorization", `Bearer ${operations.accessToken}`)
      .send({ note: "Budget is short" })
    expect(response.status).toBe(403)
  })

  it("lets any authenticated role list purchase requests", async () => {
    const admin = await createTestUser("ADMIN")
    const response = await request(app)
      .get("/api/v1/purchase-requests")
      .set("Authorization", `Bearer ${admin.accessToken}`)
    expect(response.status).toBe(200)
    expect(response.body.items).toEqual([])
  })
})
