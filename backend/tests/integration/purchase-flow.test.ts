import request from "supertest"
import { createApp } from "../../src/app"
import { prisma } from "../../src/db/prisma"
import { createTestUser } from "../helpers/users"

const app = createApp()

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9])

async function createSubmitted(buyerToken: string, budgetAmount = 100, submit = true) {
  const response = await request(app)
    .post("/api/v1/purchase-requests")
    .set("Authorization", `Bearer ${buyerToken}`)
    .send({
      title: "Office chairs",
      budgetAmount,
      currency: "MMK",
      submit,
    })
  expect(response.status).toBe(201)
  return response.body.purchaseRequest as { id: string; status: string }
}

async function approveManager(id: string, managerToken: string) {
  const response = await request(app)
    .post(`/api/v1/purchase-requests/${id}/manager-review`)
    .set("Authorization", `Bearer ${managerToken}`)
    .send({ decision: "APPROVE" })
  expect(response.status).toBe(200)
  return response.body.purchaseRequest
}

async function approveBoss(id: string, bossToken: string) {
  const response = await request(app)
    .post(`/api/v1/purchase-requests/${id}/boss-review`)
    .set("Authorization", `Bearer ${bossToken}`)
    .send({ decision: "APPROVE" })
  expect(response.status).toBe(200)
  return response.body.purchaseRequest
}

async function readyToBuy(buyerToken: string, managerToken: string, bossToken: string, budgetAmount = 100) {
  const created = await createSubmitted(buyerToken, budgetAmount, true)
  expect(created.status).toBe("PENDING_MANAGER")
  const afterManager = await approveManager(created.id, managerToken)
  expect(afterManager.status).toBe("PENDING_BOSS")
  const afterBoss = await approveBoss(created.id, bossToken)
  expect(afterBoss.status).toBe("APPROVED_READY")
  return created.id
}

describe("purchase flow", () => {
  it("closes within budget after receipt + variance", async () => {
    const buyer = await createTestUser("BUYER")
    const manager = await createTestUser("MANAGER")
    const boss = await createTestUser("BOSS")
    const id = await readyToBuy(buyer.accessToken, manager.accessToken, boss.accessToken)

    const receipt = await request(app)
      .post(`/api/v1/purchase-requests/${id}/receipt`)
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .field("amount", "80")
      .attach("receipt", jpeg, { filename: "r.jpg", contentType: "image/jpeg" })

    expect(receipt.status).toBe(200)
    expect(receipt.body.purchaseRequest.status).toBe("CLOSED")
    expect(receipt.body.purchaseRequest.amount).toBe(80)
    expect(receipt.body.purchaseRequest.receipts).toHaveLength(1)
    expect(receipt.body.purchaseRequest.receipts[0]).toMatchObject({
      mimeType: "image/jpeg",
      downloadName: "Office_chairs_001.jpg",
      sortOrder: 1,
    })
    expect(receipt.body.purchaseRequest.receipts[0].url).toBe(
      `/api/v1/purchase-requests/${id}/receipts/${receipt.body.purchaseRequest.receipts[0].id}/file`,
    )
    expect(receipt.body.purchaseRequest.receiptUrl).toBeUndefined()

    const fileUrl = receipt.body.purchaseRequest.receipts[0].url as string
    const unauthenticatedFile = await request(app).get(fileUrl)
    expect(unauthenticatedFile.status).toBe(401)

    const receiptFile = await request(app)
      .get(fileUrl)
      .set("Authorization", `Bearer ${manager.accessToken}`)
    expect(receiptFile.status).toBe(200)
    expect(receiptFile.headers["content-type"]).toMatch(/image\/jpeg/)
    expect(receiptFile.headers["content-disposition"]).toContain("Office_chairs_001.jpg")

    const detail = await request(app)
      .get(`/api/v1/purchase-requests/${id}`)
      .set("Authorization", `Bearer ${manager.accessToken}`)
    expect(detail.status).toBe(200)
    expect(detail.body.purchaseRequest.events.map((event: { event: string }) => event.event)).toEqual([
      "SUBMIT",
      "MANAGER_APPROVE",
      "BOSS_APPROVE",
      "LOG_RECEIPT",
      "RUN_VARIANCE",
      "VARIANCE_WITHIN",
    ])

    expect(detail.body.purchaseRequest.amount).toBe(80)
    expect(detail.body.purchaseRequest.status).toBe("CLOSED")
  })

  it("routes over budget to MANUAL_REVIEW then Manager close to CLOSED", async () => {
    const buyer = await createTestUser("BUYER")
    const manager = await createTestUser("MANAGER")
    const boss = await createTestUser("BOSS")
    const id = await readyToBuy(buyer.accessToken, manager.accessToken, boss.accessToken)

    const receipt = await request(app)
      .post(`/api/v1/purchase-requests/${id}/receipt`)
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .field("amount", "150")
      .attach("receipt", jpeg, { filename: "r.jpg", contentType: "image/jpeg" })

    expect(receipt.status).toBe(200)
    expect(receipt.body.purchaseRequest.status).toBe("MANUAL_REVIEW")

    const close = await request(app)
      .post(`/api/v1/purchase-requests/${id}/manual-review`)
      .set("Authorization", `Bearer ${manager.accessToken}`)
      .send({ note: "Approved overage" })
    expect(close.status).toBe(200)
    expect(close.body.purchaseRequest.status).toBe("CLOSED")
    expect(close.body.purchaseRequest.amount).toBe(150)
  })

  it("requires a note before closing MANUAL_REVIEW", async () => {
    const buyer = await createTestUser("BUYER")
    const manager = await createTestUser("MANAGER")
    const boss = await createTestUser("BOSS")
    const id = await readyToBuy(buyer.accessToken, manager.accessToken, boss.accessToken)

    await request(app)
      .post(`/api/v1/purchase-requests/${id}/receipt`)
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .field("amount", "150")
      .attach("receipt", jpeg, { filename: "r.jpg", contentType: "image/jpeg" })

    const close = await request(app)
      .post(`/api/v1/purchase-requests/${id}/manual-review`)
      .set("Authorization", `Bearer ${manager.accessToken}`)
      .send({ note: "   " })
    expect(close.status).toBe(422)
    expect(close.body.error.code).toBe("VALIDATION_ERROR")

    const stored = await prisma.purchaseRequest.findUniqueOrThrow({ where: { id } })
    expect(stored.status).toBe("MANUAL_REVIEW")
  })

  it("rejects back to SUBMITTED and notifies the Buyer", async () => {
    const buyer = await createTestUser("BUYER")
    const manager = await createTestUser("MANAGER")
    const created = await createSubmitted(buyer.accessToken, 100, true)

    const rejected = await request(app)
      .post(`/api/v1/purchase-requests/${created.id}/manager-review`)
      .set("Authorization", `Bearer ${manager.accessToken}`)
      .send({ decision: "REJECT", note: "Need a cheaper option" })
    expect(rejected.status).toBe(200)
    expect(rejected.body.purchaseRequest.status).toBe("SUBMITTED")

    const notes = await request(app)
      .get("/api/v1/notifications")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
    const resubmitNote = notes.body.items.find(
      (item: { type: string }) => item.type === "RESUBMIT_REQUIRED",
    )
    expect(resubmitNote).toMatchObject({ type: "RESUBMIT_REQUIRED", needsAction: true })

    await request(app)
      .patch(`/api/v1/purchase-requests/${created.id}`)
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .send({ budgetAmount: 50 })

    const resubmit = await request(app)
      .post(`/api/v1/purchase-requests/${created.id}/submit`)
      .set("Authorization", `Bearer ${buyer.accessToken}`)
    expect(resubmit.status).toBe(200)
    expect(resubmit.body.purchaseRequest.status).toBe("PENDING_MANAGER")

    const afterSubmit = await request(app)
      .get("/api/v1/notifications")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
    expect(
      afterSubmit.body.items.find(
        (item: { type: string }) => item.type === "RESUBMIT_REQUIRED",
      )?.needsAction,
    ).toBe(false)
  })

  it("restarts at Manager review after a Boss rejection", async () => {
    const buyer = await createTestUser("BUYER")
    const manager = await createTestUser("MANAGER")
    const boss = await createTestUser("BOSS")
    const created = await createSubmitted(buyer.accessToken, 100, true)
    await approveManager(created.id, manager.accessToken)

    const rejected = await request(app)
      .post(`/api/v1/purchase-requests/${created.id}/boss-review`)
      .set("Authorization", `Bearer ${boss.accessToken}`)
      .send({ decision: "REJECT", note: "Choose another vendor" })
    expect(rejected.status).toBe(200)
    expect(rejected.body.purchaseRequest.status).toBe("SUBMITTED")

    const resubmit = await request(app)
      .post(`/api/v1/purchase-requests/${created.id}/submit`)
      .set("Authorization", `Bearer ${buyer.accessToken}`)
    expect(resubmit.status).toBe(200)
    expect(resubmit.body.purchaseRequest.status).toBe("PENDING_MANAGER")

    const notifications = await request(app)
      .get("/api/v1/notifications")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
    expect(
      notifications.body.items.some(
        (item: { type: string; purchaseRequestId: string }) =>
          item.type === "RESUBMIT_REQUIRED" &&
          item.purchaseRequestId === created.id,
      ),
    ).toBe(true)
  })

  it("rejects receipt logging by a Buyer who does not own the request", async () => {
    const owner = await createTestUser("BUYER")
    const otherBuyer = await createTestUser("BUYER")
    const manager = await createTestUser("MANAGER")
    const boss = await createTestUser("BOSS")
    const id = await readyToBuy(
      owner.accessToken,
      manager.accessToken,
      boss.accessToken,
    )

    const response = await request(app)
      .post(`/api/v1/purchase-requests/${id}/receipt`)
      .set("Authorization", `Bearer ${otherBuyer.accessToken}`)
      .field("amount", "80")
      .attach("receipt", jpeg, { filename: "r.jpg", contentType: "image/jpeg" })

    expect(response.status).toBe(403)
    expect(response.body.error.code).toBe("FORBIDDEN")
    const stored = await prisma.purchaseRequest.findUniqueOrThrow({
      where: { id },
    })
    expect(stored.status).toBe("APPROVED_READY")
    expect(stored.amount).toBeNull()
  })

  it("returns 409 ILLEGAL_TRANSITION for a wrong-status approve", async () => {
    const buyer = await createTestUser("BUYER")
    const manager = await createTestUser("MANAGER")
    const created = await createSubmitted(buyer.accessToken, 100, false)
    expect(created.status).toBe("SUBMITTED")

    const response = await request(app)
      .post(`/api/v1/purchase-requests/${created.id}/manager-review`)
      .set("Authorization", `Bearer ${manager.accessToken}`)
      .send({ decision: "APPROVE" })
    expect(response.status).toBe(409)
    expect(response.body.error.code).toBe("ILLEGAL_TRANSITION")
  })

  it("returns 422 when the receipt file is missing or not an image", async () => {
    const buyer = await createTestUser("BUYER")
    const manager = await createTestUser("MANAGER")
    const boss = await createTestUser("BOSS")
    const id = await readyToBuy(buyer.accessToken, manager.accessToken, boss.accessToken)

    const missing = await request(app)
      .post(`/api/v1/purchase-requests/${id}/receipt`)
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .field("amount", "80")
    expect(missing.status).toBe(422)
    expect(missing.body.error.code).toBe("VALIDATION_ERROR")

    const plain = await request(app)
      .post(`/api/v1/purchase-requests/${id}/receipt`)
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .field("amount", "80")
      .attach("receipt", Buffer.from("hello"), {
        filename: "notes.txt",
        contentType: "text/plain",
      })
    expect(plain.status).toBe(422)
    expect(plain.body.error.code).toBe("VALIDATION_ERROR")

    const spoofed = await request(app)
      .post(`/api/v1/purchase-requests/${id}/receipt`)
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .field("amount", "80")
      .attach("receipt", Buffer.from("hello"), {
        filename: "fake.jpg",
        contentType: "image/jpeg",
      })
    expect(spoofed.status).toBe(422)
    expect(spoofed.body.error.code).toBe("VALIDATION_ERROR")

    const oversized = await request(app)
      .post(`/api/v1/purchase-requests/${id}/receipt`)
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .field("amount", "80")
      .attach("receipt", Buffer.alloc(5 * 1024 * 1024 + 1), {
        filename: "large.jpg",
        contentType: "image/jpeg",
      })
    expect(oversized.status).toBe(422)
    expect(oversized.body.error.code).toBe("VALIDATION_ERROR")

    const tooMany = await request(app)
      .post(`/api/v1/purchase-requests/${id}/receipt`)
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .field("amount", "80")
      .attach("receipt", jpeg, { filename: "1.jpg", contentType: "image/jpeg" })
      .attach("receipt", jpeg, { filename: "2.jpg", contentType: "image/jpeg" })
      .attach("receipt", jpeg, { filename: "3.jpg", contentType: "image/jpeg" })
      .attach("receipt", jpeg, { filename: "4.jpg", contentType: "image/jpeg" })
      .attach("receipt", jpeg, { filename: "5.jpg", contentType: "image/jpeg" })
      .attach("receipt", jpeg, { filename: "6.jpg", contentType: "image/jpeg" })
    expect(tooMany.status).toBe(422)
    expect(tooMany.body.error.code).toBe("VALIDATION_ERROR")
  })

  it("stores several receipt photos with title-based download names", async () => {
    const buyer = await createTestUser("BUYER")
    const manager = await createTestUser("MANAGER")
    const boss = await createTestUser("BOSS")
    const id = await readyToBuy(buyer.accessToken, manager.accessToken, boss.accessToken)

    const receipt = await request(app)
      .post(`/api/v1/purchase-requests/${id}/receipt`)
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .field("amount", "80")
      .attach("receipt", jpeg, { filename: "device-a.jpg", contentType: "image/jpeg" })
      .attach("receipt", jpeg, { filename: "device-b.jpg", contentType: "image/jpeg" })

    expect(receipt.status).toBe(200)
    expect(receipt.body.purchaseRequest.receipts).toHaveLength(2)
    expect(receipt.body.purchaseRequest.receipts.map((item: { downloadName: string }) => item.downloadName)).toEqual([
      "Office_chairs_001.jpg",
      "Office_chairs_002.jpg",
    ])
    expect(
      receipt.body.purchaseRequest.receipts.every(
        (item: { url: string }) => !item.url.includes("device"),
      ),
    ).toBe(true)

    const second = await request(app)
      .get(receipt.body.purchaseRequest.receipts[1].url)
      .set("Authorization", `Bearer ${manager.accessToken}`)
    expect(second.status).toBe(200)
    expect(second.headers["content-disposition"]).toContain("Office_chairs_002.jpg")
  })

  it("lets only one of two concurrent Manager approvals succeed", async () => {
    const buyer = await createTestUser("BUYER")
    const manager = await createTestUser("MANAGER")
    const created = await createSubmitted(buyer.accessToken, 100, true)

    const [first, second] = await Promise.all([
      request(app)
        .post(`/api/v1/purchase-requests/${created.id}/manager-review`)
        .set("Authorization", `Bearer ${manager.accessToken}`)
        .send({ decision: "APPROVE" }),
      request(app)
        .post(`/api/v1/purchase-requests/${created.id}/manager-review`)
        .set("Authorization", `Bearer ${manager.accessToken}`)
        .send({ decision: "APPROVE" }),
    ])

    const statuses = [first.status, second.status].sort()
    expect(statuses).toEqual([200, 409])
    const winner = first.status === 200 ? first : second
    expect(winner.body.purchaseRequest.status).toBe("PENDING_BOSS")
    expect(
      [first, second].find((item) => item.status === 409)?.body.error.code,
    ).toBe("ILLEGAL_TRANSITION")

    const events = await prisma.purchaseRequestEvent.findMany({
      where: { purchaseRequestId: created.id, event: "MANAGER_APPROVE" },
    })
    expect(events).toHaveLength(1)
  })

  it("lets only one of two concurrent receipts close the request once", async () => {
    const buyer = await createTestUser("BUYER")
    const manager = await createTestUser("MANAGER")
    const boss = await createTestUser("BOSS")
    const id = await readyToBuy(buyer.accessToken, manager.accessToken, boss.accessToken)

    const [first, second] = await Promise.all([
      request(app)
        .post(`/api/v1/purchase-requests/${id}/receipt`)
        .set("Authorization", `Bearer ${buyer.accessToken}`)
        .field("amount", "80")
        .attach("receipt", jpeg, { filename: "a.jpg", contentType: "image/jpeg" }),
      request(app)
        .post(`/api/v1/purchase-requests/${id}/receipt`)
        .set("Authorization", `Bearer ${buyer.accessToken}`)
        .field("amount", "90")
        .attach("receipt", jpeg, { filename: "b.jpg", contentType: "image/jpeg" }),
    ])

    const statuses = [first.status, second.status].sort()
    expect(statuses).toEqual([200, 409])
    const winner = first.status === 200 ? first : second
    expect(winner.body.purchaseRequest.status).toBe("CLOSED")

    const logEvents = await prisma.purchaseRequestEvent.findMany({
      where: { purchaseRequestId: id, event: "LOG_RECEIPT" },
    })
    expect(logEvents).toHaveLength(1)
  })

  it("does not apply both approve and reject when they race", async () => {
    const buyer = await createTestUser("BUYER")
    const manager = await createTestUser("MANAGER")
    const created = await createSubmitted(buyer.accessToken, 100, true)

    const [approve, reject] = await Promise.all([
      request(app)
        .post(`/api/v1/purchase-requests/${created.id}/manager-review`)
        .set("Authorization", `Bearer ${manager.accessToken}`)
        .send({ decision: "APPROVE" }),
      request(app)
        .post(`/api/v1/purchase-requests/${created.id}/manager-review`)
        .set("Authorization", `Bearer ${manager.accessToken}`)
        .send({ decision: "REJECT", note: "Too expensive" }),
    ])

    const statuses = [approve.status, reject.status].sort()
    expect(statuses).toEqual([200, 409])

    const row = await prisma.purchaseRequest.findUniqueOrThrow({
      where: { id: created.id },
    })
    expect(["PENDING_BOSS", "SUBMITTED"]).toContain(row.status)

    const reviewEvents = await prisma.purchaseRequestEvent.findMany({
      where: {
        purchaseRequestId: created.id,
        event: { in: ["MANAGER_APPROVE", "MANAGER_REJECT"] },
      },
    })
    expect(reviewEvents).toHaveLength(1)
  })
})
