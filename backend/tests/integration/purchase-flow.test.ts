import request from "supertest"
import { createApp } from "../../src/app"
import { prisma } from "../../src/db/prisma"
import { createTestUser } from "../helpers/users"
import { createTestOutlet } from "../helpers/outlets"

const app = createApp()

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9])

async function createSubmitted(token: string, budgetAmount = 100, submit = true) {
  const outlet = await createTestOutlet()
  const response = await request(app)
    .post("/api/v1/purchase-requests")
    .set("Authorization", `Bearer ${token}`)
    .send({
      title: "Office chairs",
      budgetAmount,
      currency: "MMK",
      submit,
      outletId: outlet.id,
    })
  expect(response.status).toBe(201)
  return response.body.purchaseRequest as { id: string; status: string }
}

async function approveBoss(id: string, token: string) {
  const response = await request(app)
    .post(`/api/v1/purchase-requests/${id}/boss-review`)
    .set("Authorization", `Bearer ${token}`)
    .send({ decision: "APPROVE" })
  expect(response.status).toBe(200)
  return response.body.purchaseRequest
}

async function approveFinance(id: string, token: string) {
  const response = await request(app)
    .post(`/api/v1/purchase-requests/${id}/finance-review`)
    .set("Authorization", `Bearer ${token}`)
    .send({ decision: "APPROVE" })
  expect(response.status).toBe(200)
  return response.body.purchaseRequest
}

async function readyToBuy(
  operationsToken: string,
  bossToken: string,
  financeToken: string,
  budgetAmount = 100,
) {
  const created = await createSubmitted(operationsToken, budgetAmount, true)
  expect(created.status).toBe("PENDING_BOSS")
  const afterBoss = await approveBoss(created.id, bossToken)
  expect(afterBoss.status).toBe("PENDING_FINANCE")
  const afterFinance = await approveFinance(created.id, financeToken)
  expect(afterFinance.status).toBe("APPROVED_READY")
  return created.id
}

describe("purchase flow", () => {
  it("closes within budget after receipt + variance", async () => {
    const operations = await createTestUser("OPERATION_MANAGER")
    const boss = await createTestUser("BOSS")
    const finance = await createTestUser("FINANCE_MANAGER")
    const purchasing = await createTestUser("PURCHASING")
    const id = await readyToBuy(
      operations.accessToken,
      boss.accessToken,
      finance.accessToken,
    )

    const receipt = await request(app)
      .post(`/api/v1/purchase-requests/${id}/receipt`)
      .set("Authorization", `Bearer ${purchasing.accessToken}`)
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
      .set("Authorization", `Bearer ${finance.accessToken}`)
    expect(receiptFile.status).toBe(200)
    expect(receiptFile.headers["content-type"]).toMatch(/image\/jpeg/)
    expect(receiptFile.headers["content-disposition"]).toContain("Office_chairs_001.jpg")

    const detail = await request(app)
      .get(`/api/v1/purchase-requests/${id}`)
      .set("Authorization", `Bearer ${finance.accessToken}`)
    expect(detail.status).toBe(200)
    expect(detail.body.purchaseRequest.events.map((event: { event: string }) => event.event)).toEqual([
      "SUBMIT",
      "BOSS_APPROVE",
      "FINANCE_APPROVE",
      "LOG_RECEIPT",
      "RUN_VARIANCE",
      "VARIANCE_WITHIN",
    ])

    expect(detail.body.purchaseRequest.amount).toBe(80)
    expect(detail.body.purchaseRequest.status).toBe("CLOSED")
    expect(detail.body.purchaseRequest.outletName).toBeTruthy()
    expect(detail.body.purchaseRequest.outletId).toBeTruthy()
  })

  it("keeps over-budget receipts until Boss and Finance Manager both acknowledge", async () => {
    const operations = await createTestUser("OPERATION_MANAGER")
    const boss = await createTestUser("BOSS")
    const finance = await createTestUser("FINANCE_MANAGER")
    const purchasing = await createTestUser("PURCHASING")
    const id = await readyToBuy(
      operations.accessToken,
      boss.accessToken,
      finance.accessToken,
    )

    const receipt = await request(app)
      .post(`/api/v1/purchase-requests/${id}/receipt`)
      .set("Authorization", `Bearer ${purchasing.accessToken}`)
      .field("amount", "150")
      .attach("receipt", jpeg, { filename: "r.jpg", contentType: "image/jpeg" })

    expect(receipt.status).toBe(200)
    expect(receipt.body.purchaseRequest.status).toBe("VARIANCE_REVIEW")
    expect(receipt.body.purchaseRequest.amount).toBe(150)
    expect(receipt.body.purchaseRequest.receipts).toHaveLength(1)
    expect(receipt.body.purchaseRequest.displayStatus).toBe("VARIANCE_REVIEW")
    expect(receipt.body.purchaseRequest.varianceResult).toBe("OVER_BUDGET")

    const bossNotes = await request(app)
      .get("/api/v1/notifications")
      .set("Authorization", `Bearer ${boss.accessToken}`)
    expect(
      bossNotes.body.items.some(
        (item: { type: string; needsAction: boolean }) =>
          item.type === "ACTION_REQUIRED" && item.needsAction,
      ),
    ).toBe(true)

    const bossAck = await request(app)
      .post(`/api/v1/purchase-requests/${id}/variance-acknowledge`)
      .set("Authorization", `Bearer ${boss.accessToken}`)
      .send({ note: "Noted overspend" })
    expect(bossAck.status).toBe(200)
    expect(bossAck.body.purchaseRequest.status).toBe("VARIANCE_REVIEW")
    expect(bossAck.body.purchaseRequest.displayStatus).toBe("BOSS_ACKNOWLEDGED")

    const financeAck = await request(app)
      .post(`/api/v1/purchase-requests/${id}/variance-acknowledge`)
      .set("Authorization", `Bearer ${finance.accessToken}`)
      .send({ note: "Finance notes the gap" })
    expect(financeAck.status).toBe(200)
    expect(financeAck.body.purchaseRequest.status).toBe("CLOSED")
    expect(financeAck.body.purchaseRequest.amount).toBe(150)
    expect(financeAck.body.purchaseRequest.receipts).toHaveLength(1)

    const duplicate = await request(app)
      .post(`/api/v1/purchase-requests/${id}/variance-acknowledge`)
      .set("Authorization", `Bearer ${boss.accessToken}`)
      .send({ note: "Again" })
    expect(duplicate.status).toBe(409)
  })

  it("rejects back to SUBMITTED and notifies the Operation Manager", async () => {
    const operations = await createTestUser("OPERATION_MANAGER")
    const boss = await createTestUser("BOSS")
    const created = await createSubmitted(operations.accessToken, 100, true)

    const rejected = await request(app)
      .post(`/api/v1/purchase-requests/${created.id}/boss-review`)
      .set("Authorization", `Bearer ${boss.accessToken}`)
      .send({ decision: "REJECT", note: "Need a cheaper option" })
    expect(rejected.status).toBe(200)
    expect(rejected.body.purchaseRequest.status).toBe("SUBMITTED")

    const notes = await request(app)
      .get("/api/v1/notifications")
      .set("Authorization", `Bearer ${operations.accessToken}`)
    const resubmitNote = notes.body.items.find(
      (item: { type: string }) => item.type === "RESUBMIT_REQUIRED",
    )
    expect(resubmitNote).toMatchObject({ type: "RESUBMIT_REQUIRED", needsAction: true })

    await request(app)
      .patch(`/api/v1/purchase-requests/${created.id}`)
      .set("Authorization", `Bearer ${operations.accessToken}`)
      .send({ budgetAmount: 50 })

    const resubmit = await request(app)
      .post(`/api/v1/purchase-requests/${created.id}/submit`)
      .set("Authorization", `Bearer ${operations.accessToken}`)
    expect(resubmit.status).toBe(200)
    expect(resubmit.body.purchaseRequest.status).toBe("PENDING_BOSS")

    const afterSubmit = await request(app)
      .get("/api/v1/notifications")
      .set("Authorization", `Bearer ${operations.accessToken}`)
    expect(
      afterSubmit.body.items.find(
        (item: { type: string }) => item.type === "RESUBMIT_REQUIRED",
      )?.needsAction,
    ).toBe(false)
  })

  it("restarts at Boss after a Finance rejection", async () => {
    const operations = await createTestUser("OPERATION_MANAGER")
    const boss = await createTestUser("BOSS")
    const finance = await createTestUser("FINANCE_MANAGER")
    const created = await createSubmitted(operations.accessToken, 100, true)
    await approveBoss(created.id, boss.accessToken)

    const rejected = await request(app)
      .post(`/api/v1/purchase-requests/${created.id}/finance-review`)
      .set("Authorization", `Bearer ${finance.accessToken}`)
      .send({ decision: "REJECT", note: "Choose another vendor" })
    expect(rejected.status).toBe(200)
    expect(rejected.body.purchaseRequest.status).toBe("SUBMITTED")

    const resubmit = await request(app)
      .post(`/api/v1/purchase-requests/${created.id}/submit`)
      .set("Authorization", `Bearer ${operations.accessToken}`)
    expect(resubmit.status).toBe(200)
    expect(resubmit.body.purchaseRequest.status).toBe("PENDING_BOSS")

    const notifications = await request(app)
      .get("/api/v1/notifications")
      .set("Authorization", `Bearer ${operations.accessToken}`)
    expect(
      notifications.body.items.some(
        (item: { type: string; purchaseRequestId: string }) =>
          item.type === "RESUBMIT_REQUIRED" &&
          item.purchaseRequestId === created.id,
      ),
    ).toBe(true)
  })

  it("lets Operation Manager withdraw after reject instead of revising", async () => {
    const operations = await createTestUser("OPERATION_MANAGER")
    const boss = await createTestUser("BOSS")
    const created = await createSubmitted(operations.accessToken, 100, true)
    await request(app)
      .post(`/api/v1/purchase-requests/${created.id}/boss-review`)
      .set("Authorization", `Bearer ${boss.accessToken}`)
      .send({ decision: "REJECT", note: "Not needed" })

    const detail = await request(app)
      .get(`/api/v1/purchase-requests/${created.id}`)
      .set("Authorization", `Bearer ${operations.accessToken}`)
    expect(detail.body.purchaseRequest.displayStatus).toBe("NEEDS_REVISE")

    const withdrawn = await request(app)
      .post(`/api/v1/purchase-requests/${created.id}/withdraw`)
      .set("Authorization", `Bearer ${operations.accessToken}`)
    expect(withdrawn.status).toBe(200)
    expect(withdrawn.body.purchaseRequest.status).toBe("WITHDRAWN")
    expect(withdrawn.body.purchaseRequest.displayStatus).toBe("WITHDRAWN")
    expect(withdrawn.body.purchaseRequest.closedAt).toBeTruthy()

    const again = await request(app)
      .post(`/api/v1/purchase-requests/${created.id}/withdraw`)
      .set("Authorization", `Bearer ${operations.accessToken}`)
    expect(again.status).toBe(409)

    const draft = await createSubmitted(operations.accessToken, 40, false)
    const draftWithdraw = await request(app)
      .post(`/api/v1/purchase-requests/${draft.id}/withdraw`)
      .set("Authorization", `Bearer ${operations.accessToken}`)
    expect(draftWithdraw.status).toBe(409)
  })

  it("lets Purchasing refuse to buy when the budget is not enough", async () => {
    const operations = await createTestUser("OPERATION_MANAGER")
    const boss = await createTestUser("BOSS")
    const finance = await createTestUser("FINANCE_MANAGER")
    const purchasing = await createTestUser("PURCHASING")
    const id = await readyToBuy(
      operations.accessToken,
      boss.accessToken,
      finance.accessToken,
    )

    const missingNote = await request(app)
      .post(`/api/v1/purchase-requests/${id}/refuse`)
      .set("Authorization", `Bearer ${purchasing.accessToken}`)
      .send({})
    expect(missingNote.status).toBe(422)

    const refused = await request(app)
      .post(`/api/v1/purchase-requests/${id}/refuse`)
      .set("Authorization", `Bearer ${purchasing.accessToken}`)
      .send({ note: "Vendor quote is 150 MMK; approved budget is not enough" })
    expect(refused.status).toBe(200)
    expect(refused.body.purchaseRequest.status).toBe("SUBMITTED")
    expect(refused.body.purchaseRequest.reviewerNote).toBe(
      "Vendor quote is 150 MMK; approved budget is not enough",
    )
    expect(refused.body.purchaseRequest.amount).toBeNull()

    const notes = await request(app)
      .get("/api/v1/notifications")
      .set("Authorization", `Bearer ${operations.accessToken}`)
    expect(
      notes.body.items.some(
        (item: { type: string; purchaseRequestId: string; needsAction: boolean }) =>
          item.type === "RESUBMIT_REQUIRED" &&
          item.purchaseRequestId === id &&
          item.needsAction === true,
      ),
    ).toBe(true)

    const resubmit = await request(app)
      .post(`/api/v1/purchase-requests/${id}/submit`)
      .set("Authorization", `Bearer ${operations.accessToken}`)
    expect(resubmit.status).toBe(200)
    expect(resubmit.body.purchaseRequest.status).toBe("PENDING_BOSS")
  })

  it("rejects receipt logging by a role that is not Purchasing", async () => {
    const owner = await createTestUser("OPERATION_MANAGER")
    const otherOperations = await createTestUser("OPERATION_MANAGER")
    const boss = await createTestUser("BOSS")
    const finance = await createTestUser("FINANCE_MANAGER")
    const id = await readyToBuy(
      owner.accessToken,
      boss.accessToken,
      finance.accessToken,
    )

    const response = await request(app)
      .post(`/api/v1/purchase-requests/${id}/receipt`)
      .set("Authorization", `Bearer ${otherOperations.accessToken}`)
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
    const operations = await createTestUser("OPERATION_MANAGER")
    const boss = await createTestUser("BOSS")
    const created = await createSubmitted(operations.accessToken, 100, false)
    expect(created.status).toBe("SUBMITTED")

    const response = await request(app)
      .post(`/api/v1/purchase-requests/${created.id}/boss-review`)
      .set("Authorization", `Bearer ${boss.accessToken}`)
      .send({ decision: "APPROVE" })
    expect(response.status).toBe(409)
    expect(response.body.error.code).toBe("ILLEGAL_TRANSITION")
  })

  it("returns 422 when the receipt file is missing or not an image", async () => {
    const operations = await createTestUser("OPERATION_MANAGER")
    const boss = await createTestUser("BOSS")
    const finance = await createTestUser("FINANCE_MANAGER")
    const purchasing = await createTestUser("PURCHASING")
    const id = await readyToBuy(
      operations.accessToken,
      boss.accessToken,
      finance.accessToken,
    )

    const missing = await request(app)
      .post(`/api/v1/purchase-requests/${id}/receipt`)
      .set("Authorization", `Bearer ${purchasing.accessToken}`)
      .field("amount", "80")
    expect(missing.status).toBe(422)
    expect(missing.body.error.code).toBe("VALIDATION_ERROR")

    const plain = await request(app)
      .post(`/api/v1/purchase-requests/${id}/receipt`)
      .set("Authorization", `Bearer ${purchasing.accessToken}`)
      .field("amount", "80")
      .attach("receipt", Buffer.from("hello"), {
        filename: "notes.txt",
        contentType: "text/plain",
      })
    expect(plain.status).toBe(422)
    expect(plain.body.error.code).toBe("VALIDATION_ERROR")

    const spoofed = await request(app)
      .post(`/api/v1/purchase-requests/${id}/receipt`)
      .set("Authorization", `Bearer ${purchasing.accessToken}`)
      .field("amount", "80")
      .attach("receipt", Buffer.from("hello"), {
        filename: "fake.jpg",
        contentType: "image/jpeg",
      })
    expect(spoofed.status).toBe(422)
    expect(spoofed.body.error.code).toBe("VALIDATION_ERROR")

    const oversized = await request(app)
      .post(`/api/v1/purchase-requests/${id}/receipt`)
      .set("Authorization", `Bearer ${purchasing.accessToken}`)
      .field("amount", "80")
      .attach("receipt", Buffer.alloc(5 * 1024 * 1024 + 1), {
        filename: "large.jpg",
        contentType: "image/jpeg",
      })
    expect(oversized.status).toBe(422)
    expect(oversized.body.error.code).toBe("VALIDATION_ERROR")

    const tooMany = await request(app)
      .post(`/api/v1/purchase-requests/${id}/receipt`)
      .set("Authorization", `Bearer ${purchasing.accessToken}`)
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
    const operations = await createTestUser("OPERATION_MANAGER")
    const boss = await createTestUser("BOSS")
    const finance = await createTestUser("FINANCE_MANAGER")
    const purchasing = await createTestUser("PURCHASING")
    const id = await readyToBuy(
      operations.accessToken,
      boss.accessToken,
      finance.accessToken,
    )

    const receipt = await request(app)
      .post(`/api/v1/purchase-requests/${id}/receipt`)
      .set("Authorization", `Bearer ${purchasing.accessToken}`)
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
      .set("Authorization", `Bearer ${finance.accessToken}`)
    expect(second.status).toBe(200)
    expect(second.headers["content-disposition"]).toContain("Office_chairs_002.jpg")
  })

  it("lets only one of two concurrent Boss approvals succeed", async () => {
    const operations = await createTestUser("OPERATION_MANAGER")
    const boss = await createTestUser("BOSS")
    const created = await createSubmitted(operations.accessToken, 100, true)

    const [first, second] = await Promise.all([
      request(app)
        .post(`/api/v1/purchase-requests/${created.id}/boss-review`)
        .set("Authorization", `Bearer ${boss.accessToken}`)
        .send({ decision: "APPROVE" }),
      request(app)
        .post(`/api/v1/purchase-requests/${created.id}/boss-review`)
        .set("Authorization", `Bearer ${boss.accessToken}`)
        .send({ decision: "APPROVE" }),
    ])

    const statuses = [first.status, second.status].sort()
    expect(statuses).toEqual([200, 409])
    const winner = first.status === 200 ? first : second
    expect(winner.body.purchaseRequest.status).toBe("PENDING_FINANCE")
    expect(
      [first, second].find((item) => item.status === 409)?.body.error.code,
    ).toBe("ILLEGAL_TRANSITION")

    const events = await prisma.purchaseRequestEvent.findMany({
      where: { purchaseRequestId: created.id, event: "BOSS_APPROVE" },
    })
    expect(events).toHaveLength(1)
  })

  it("lets only one of two concurrent receipts close the request once", async () => {
    const operations = await createTestUser("OPERATION_MANAGER")
    const boss = await createTestUser("BOSS")
    const finance = await createTestUser("FINANCE_MANAGER")
    const purchasing = await createTestUser("PURCHASING")
    const id = await readyToBuy(
      operations.accessToken,
      boss.accessToken,
      finance.accessToken,
    )

    const [first, second] = await Promise.all([
      request(app)
        .post(`/api/v1/purchase-requests/${id}/receipt`)
        .set("Authorization", `Bearer ${purchasing.accessToken}`)
        .field("amount", "80")
        .attach("receipt", jpeg, { filename: "a.jpg", contentType: "image/jpeg" }),
      request(app)
        .post(`/api/v1/purchase-requests/${id}/receipt`)
        .set("Authorization", `Bearer ${purchasing.accessToken}`)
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
    const operations = await createTestUser("OPERATION_MANAGER")
    const boss = await createTestUser("BOSS")
    const created = await createSubmitted(operations.accessToken, 100, true)

    const [approve, reject] = await Promise.all([
      request(app)
        .post(`/api/v1/purchase-requests/${created.id}/boss-review`)
        .set("Authorization", `Bearer ${boss.accessToken}`)
        .send({ decision: "APPROVE" }),
      request(app)
        .post(`/api/v1/purchase-requests/${created.id}/boss-review`)
        .set("Authorization", `Bearer ${boss.accessToken}`)
        .send({ decision: "REJECT", note: "Too expensive" }),
    ])

    const statuses = [approve.status, reject.status].sort()
    expect(statuses).toEqual([200, 409])

    const row = await prisma.purchaseRequest.findUniqueOrThrow({
      where: { id: created.id },
    })
    expect(["PENDING_FINANCE", "SUBMITTED"]).toContain(row.status)

    const reviewEvents = await prisma.purchaseRequestEvent.findMany({
      where: {
        purchaseRequestId: created.id,
        event: { in: ["BOSS_APPROVE", "BOSS_REJECT"] },
      },
    })
    expect(reviewEvents).toHaveLength(1)
  })

  it("lists active outlets and requires outletId on create", async () => {
    const operations = await createTestUser("OPERATION_MANAGER")
    const outlet = await createTestOutlet("Main Shop")
    const listed = await request(app)
      .get("/api/v1/outlets")
      .set("Authorization", `Bearer ${operations.accessToken}`)
    expect(listed.status).toBe(200)
    expect(listed.body.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: outlet.id, name: "Main Shop", isActive: true }),
      ]),
    )

    const missing = await request(app)
      .post("/api/v1/purchase-requests")
      .set("Authorization", `Bearer ${operations.accessToken}`)
      .send({ title: "Rice Cooker", budgetAmount: 100, submit: true })
    expect(missing.status).toBe(422)
  })

  it("lets Operation Manager attach proposal photos that stay after over-budget", async () => {
    const operations = await createTestUser("OPERATION_MANAGER")
    const boss = await createTestUser("BOSS")
    const finance = await createTestUser("FINANCE_MANAGER")
    const purchasing = await createTestUser("PURCHASING")
    const created = await createSubmitted(operations.accessToken, 100, false)
    expect(created.status).toBe("SUBMITTED")

    const empty = await request(app)
      .post(`/api/v1/purchase-requests/${created.id}/proposal-photos`)
      .set("Authorization", `Bearer ${operations.accessToken}`)
    expect(empty.status).toBe(422)

    const forbidden = await request(app)
      .post(`/api/v1/purchase-requests/${created.id}/proposal-photos`)
      .set("Authorization", `Bearer ${purchasing.accessToken}`)
      .attach("photo", jpeg, { filename: "q.jpg", contentType: "image/jpeg" })
    expect(forbidden.status).toBe(403)

    const uploaded = await request(app)
      .post(`/api/v1/purchase-requests/${created.id}/proposal-photos`)
      .set("Authorization", `Bearer ${operations.accessToken}`)
      .attach("photo", jpeg, { filename: "q.jpg", contentType: "image/jpeg" })
    expect(uploaded.status).toBe(200)
    expect(uploaded.body.purchaseRequest.proposalPhotos).toHaveLength(1)
    const photoUrl = uploaded.body.purchaseRequest.proposalPhotos[0].url as string
    expect(photoUrl).toMatch(/\/proposal-photos\/.+\/file$/)

    const unauthenticated = await request(app).get(photoUrl)
    expect(unauthenticated.status).toBe(401)

    const file = await request(app)
      .get(photoUrl)
      .set("Authorization", `Bearer ${boss.accessToken}`)
    expect(file.status).toBe(200)
    expect(file.headers["content-type"]).toMatch(/image\/jpeg/)

    const submitted = await request(app)
      .post(`/api/v1/purchase-requests/${created.id}/submit`)
      .set("Authorization", `Bearer ${operations.accessToken}`)
    expect(submitted.status).toBe(200)
    await approveBoss(created.id, boss.accessToken)
    await approveFinance(created.id, finance.accessToken)

    const over = await request(app)
      .post(`/api/v1/purchase-requests/${created.id}/receipt`)
      .set("Authorization", `Bearer ${purchasing.accessToken}`)
      .field("amount", "150")
      .attach("receipt", jpeg, { filename: "r.jpg", contentType: "image/jpeg" })
    expect(over.status).toBe(200)
    expect(over.body.purchaseRequest.status).toBe("VARIANCE_REVIEW")
    expect(over.body.purchaseRequest.receipts).toHaveLength(1)
    expect(over.body.purchaseRequest.proposalPhotos).toHaveLength(1)
  })
})
