import type { Prisma, PurchaseRequest, PurchaseRequestStatus as DbStatus } from "@prisma/client"
import { prisma } from "../db/prisma"
import { checkVariance } from "../domain/variance"
import {
  applyTransition,
  canTransition,
  type FsmEvent,
  type PurchaseRequestStatus,
} from "../domain/purchase-fsm"
import { HttpError } from "../utils/http-error"
import { toCsv } from "../utils/csv"
import { formatYangon, formatYangonOrEmpty } from "../utils/datetime"
import {
  assertExportSize,
  descCursorWhere,
  parsePageQuery,
  slicePage,
} from "../utils/pagination"
import { publicAvatarUrl } from "../utils/public-user"
import { receiptDownloadName } from "../utils/receipt-download-name"
import { notifyRole, notifyUsers } from "./notifications.service"
import { deleteReceiptFile, openReceiptStream, saveReceiptFile } from "./receipt-storage"

const STATUSES: PurchaseRequestStatus[] = [
  "SUBMITTED",
  "PENDING_MANAGER",
  "PENDING_BOSS",
  "APPROVED_READY",
  "RECEIPT_LOGGED",
  "VARIANCE_REVIEW",
  "MANUAL_REVIEW",
  "CLOSED",
]

const submitterSelect = { id: true, name: true, role: true } as const

type ReceiptRow = {
  id: string
  storedName: string
  mimeType: string
  sortOrder: number
  downloadName: string
}

const requestInclude = {
  submitter: { select: submitterSelect },
  receipts: { orderBy: { sortOrder: "asc" as const } },
}

type RequestWithSubmitter = PurchaseRequest & {
  submitter: { id: string; name: string; role: string }
  receipts: ReceiptRow[]
}

type EventWithActor = {
  id: string
  event: string
  fromStatus: DbStatus
  toStatus: DbStatus
  note: string | null
  createdAt: Date
  actorId: string | null
  actor: { name: string; role: string; avatarUrl: string | null } | null
}

export type PurchaseRequestFilters = {
  status?: string
  submitterId?: string
  createdFrom?: string
  createdTo?: string
  updatedFrom?: string
  updatedTo?: string
  closedFrom?: string
  closedTo?: string
}

function applyFsm(from: PurchaseRequestStatus, event: FsmEvent): PurchaseRequestStatus {
  if (!canTransition(from, event)) {
    throw new HttpError(409, "ILLEGAL_TRANSITION")
  }
  return applyTransition(from, event)
}

function isStatus(value: string): value is PurchaseRequestStatus {
  return STATUSES.includes(value as PurchaseRequestStatus)
}

function publicReceipt(requestId: string, receipt: ReceiptRow) {
  return {
    id: receipt.id,
    url: `/api/v1/purchase-requests/${requestId}/receipts/${receipt.id}/file`,
    mimeType: receipt.mimeType,
    downloadName: receipt.downloadName,
    sortOrder: receipt.sortOrder,
  }
}

function toPublicPurchaseRequest(
  row: RequestWithSubmitter,
  events?: EventWithActor[],
) {
  return {
    id: row.id,
    submitterId: row.submitterId,
    submitterName: row.submitter.name,
    title: row.title,
    description: row.description,
    budgetAmount: Number(row.budgetAmount),
    amount: row.amount === null ? null : Number(row.amount),
    currency: row.currency,
    receipts: row.receipts.map((item) => publicReceipt(row.id, item)),
    status: row.status,
    reviewerNote: row.reviewerNote,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    closedAt: row.closedAt ? row.closedAt.toISOString() : null,
    ...(events
      ? {
          events: events.map((item) => ({
            id: item.id,
            event: item.event,
            fromStatus: item.fromStatus,
            toStatus: item.toStatus,
            note: item.note,
            createdAt: item.createdAt.toISOString(),
            actorId: item.actorId,
            actorName: item.actor?.name ?? "System",
            actorRole: item.actor?.role ?? "SYSTEM",
            actorAvatarUrl: publicAvatarUrl(item.actorId, item.actor?.avatarUrl),
          })),
        }
      : {}),
  }
}

function buildWhere(filters: PurchaseRequestFilters): Prisma.PurchaseRequestWhereInput {
  const where: Prisma.PurchaseRequestWhereInput = {}
  if (filters.status) {
    if (!isStatus(filters.status)) {
      throw new HttpError(422, "VALIDATION_ERROR", [
        { path: "status", msg: "Invalid status" },
      ])
    }
    where.status = filters.status
  }
  if (filters.submitterId) {
    where.submitterId = filters.submitterId
  }
  if (filters.createdFrom || filters.createdTo) {
    where.createdAt = {
      ...(filters.createdFrom ? { gte: new Date(filters.createdFrom) } : {}),
      ...(filters.createdTo ? { lte: new Date(filters.createdTo) } : {}),
    }
  }
  if (filters.updatedFrom || filters.updatedTo) {
    where.updatedAt = {
      ...(filters.updatedFrom ? { gte: new Date(filters.updatedFrom) } : {}),
      ...(filters.updatedTo ? { lte: new Date(filters.updatedTo) } : {}),
    }
  }
  if (filters.closedFrom || filters.closedTo) {
    where.closedAt = {
      ...(filters.closedFrom ? { gte: new Date(filters.closedFrom) } : {}),
      ...(filters.closedTo ? { lte: new Date(filters.closedTo) } : {}),
    }
  }
  return where
}

async function loadRequest(id: string): Promise<RequestWithSubmitter> {
  const row = await prisma.purchaseRequest.findUnique({
    where: { id },
    include: requestInclude,
  })
  if (!row) {
    throw new HttpError(404, "NOT_FOUND")
  }
  return row
}

async function recordTransition(
  tx: Prisma.TransactionClient,
  input: {
    request: PurchaseRequest
    event: FsmEvent
    actorId: string | null
    note?: string | null
    extraData?: Prisma.PurchaseRequestUpdateManyMutationInput
  },
): Promise<PurchaseRequest> {
  const from = input.request.status as PurchaseRequestStatus
  const to = applyFsm(from, input.event)
  const closedAt =
    to === "CLOSED" && !input.request.closedAt
      ? new Date()
      : input.request.closedAt
  const result = await tx.purchaseRequest.updateMany({
    where: { id: input.request.id, status: from },
    data: {
      status: to,
      ...(input.note !== undefined ? { reviewerNote: input.note } : {}),
      ...(to === "CLOSED" ? { closedAt } : {}),
      ...input.extraData,
    },
  })
  if (result.count !== 1) {
    throw new HttpError(409, "ILLEGAL_TRANSITION")
  }
  const updated = await tx.purchaseRequest.findUnique({
    where: { id: input.request.id },
  })
  if (!updated) {
    throw new HttpError(404, "NOT_FOUND")
  }
  await tx.purchaseRequestEvent.create({
    data: {
      purchaseRequestId: input.request.id,
      actorId: input.actorId,
      event: input.event,
      fromStatus: from,
      toStatus: to,
      note: input.note ?? null,
    },
  })
  return updated
}

async function afterStatusNotifications(
  tx: Prisma.TransactionClient,
  request: PurchaseRequest,
  event: FsmEvent,
): Promise<void> {
  if (event === "MANAGER_REJECT" || event === "BOSS_REJECT") {
    await notifyUsers(tx, {
      userIds: [request.submitterId],
      type: "RESUBMIT_REQUIRED",
      purchaseRequestId: request.id,
      title: "Resubmit required",
      body: `Your purchase request "${request.title}" was rejected. Please edit and resubmit.`,
    })
    return
  }
  if (request.status === "PENDING_MANAGER") {
    await notifyRole(tx, "MANAGER", {
      type: "ACTION_REQUIRED",
      purchaseRequestId: request.id,
      title: "Manager review required",
      body: `Purchase request "${request.title}" is waiting for Manager review.`,
    })
  }
  if (request.status === "PENDING_BOSS") {
    await notifyRole(tx, "BOSS", {
      type: "ACTION_REQUIRED",
      purchaseRequestId: request.id,
      title: "Boss review required",
      body: `Purchase request "${request.title}" is waiting for Boss review.`,
    })
  }
  if (request.status === "APPROVED_READY") {
    await notifyUsers(tx, {
      userIds: [request.submitterId],
      type: "ACTION_REQUIRED",
      purchaseRequestId: request.id,
      title: "Ready to buy",
      body: `Purchase request "${request.title}" is approved. Log the receipt when purchased.`,
    })
  }
  if (request.status === "MANUAL_REVIEW") {
    await notifyRole(tx, "MANAGER", {
      type: "ACTION_REQUIRED",
      purchaseRequestId: request.id,
      title: "Manual review required",
      body: `Purchase request "${request.title}" is over budget and needs a close note.`,
    })
  }
}

function actionableWhere(actor: { userId: string; role: string }): Prisma.PurchaseRequestWhereInput | null {
  if (actor.role === "BUYER") {
    return {
      submitterId: actor.userId,
      status: { in: ["SUBMITTED", "APPROVED_READY"] },
    }
  }
  if (actor.role === "MANAGER") {
    return { status: { in: ["PENDING_MANAGER", "MANUAL_REVIEW"] } }
  }
  if (actor.role === "BOSS") {
    return { status: "PENDING_BOSS" }
  }
  return null
}

export async function listPurchaseRequests(
  filters: PurchaseRequestFilters,
  actor: { userId: string; role: string },
  pageInput: { limit?: unknown; cursor?: unknown } = {},
) {
  const { limit, cursor } = parsePageQuery(pageInput)
  const where: Prisma.PurchaseRequestWhereInput = {
    AND: [buildWhere(filters), descCursorWhere(cursor)],
  }
  const roleWhere = actionableWhere(actor)
  const [rows, actionableCount] = await Promise.all([
    prisma.purchaseRequest.findMany({
      where,
      include: requestInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit + 1,
    }),
    roleWhere ? prisma.purchaseRequest.count({ where: roleWhere }) : Promise.resolve(0),
  ])
  const { items, nextCursor } = slicePage(rows, limit)
  return {
    items: items.map((row) => toPublicPurchaseRequest(row)),
    nextCursor,
    actionableCount,
  }
}

export async function exportPurchaseRequestsCsv(filters: PurchaseRequestFilters): Promise<string> {
  const where = buildWhere(filters)
  const count = await prisma.purchaseRequest.count({ where })
  assertExportSize(count)
  const rows = await prisma.purchaseRequest.findMany({
    where,
    include: requestInclude,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  })
  const items = rows.map((row) => toPublicPurchaseRequest(row))
  return toCsv(
    [
      "id",
      "title",
      "status",
      "submitterName",
      "budgetAmountMMK",
      "amountMMK",
      "currency",
      "createdAt",
      "updatedAt",
      "closedAt",
    ],
    items.map((item) => [
      item.id,
      item.title,
      item.status,
      item.submitterName,
      item.budgetAmount,
      item.amount ?? "",
      item.currency,
      formatYangon(item.createdAt),
      formatYangon(item.updatedAt),
      formatYangonOrEmpty(item.closedAt),
    ]),
  )
}

export async function getPurchaseRequest(id: string) {
  const row = await prisma.purchaseRequest.findUnique({
    where: { id },
    include: {
      ...requestInclude,
      events: {
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        include: { actor: { select: { name: true, role: true, avatarUrl: true } } },
      },
    },
  })
  if (!row) {
    throw new HttpError(404, "NOT_FOUND")
  }
  return { purchaseRequest: toPublicPurchaseRequest(row, row.events) }
}

export async function createPurchaseRequest(
  actor: { userId: string; role: string },
  input: {
    title: string
    description?: string | null
    budgetAmount: number
    currency?: string
    submit?: boolean
  },
) {
  if (actor.role !== "BUYER") {
    throw new HttpError(403, "FORBIDDEN")
  }
  const created = await prisma.$transaction(async (tx) => {
    let row = await tx.purchaseRequest.create({
      data: {
        submitterId: actor.userId,
        title: input.title,
        description: input.description ?? null,
        budgetAmount: input.budgetAmount,
        currency: input.currency ?? "MMK",
        status: "SUBMITTED",
      },
    })
    if (input.submit) {
      row = await recordTransition(tx, {
        request: row,
        event: "SUBMIT",
        actorId: actor.userId,
      })
      await afterStatusNotifications(tx, row, "SUBMIT")
    }
    return row
  })
  const loaded = await loadRequest(created.id)
  return { purchaseRequest: toPublicPurchaseRequest(loaded) }
}

export async function patchPurchaseRequest(
  actor: { userId: string; role: string },
  id: string,
  input: {
    title?: string
    description?: string | null
    budgetAmount?: number
    currency?: string
  },
) {
  const row = await loadRequest(id)
  if (actor.role !== "BUYER" || row.submitterId !== actor.userId) {
    throw new HttpError(403, "FORBIDDEN")
  }
  if (row.status !== "SUBMITTED") {
    throw new HttpError(409, "ILLEGAL_TRANSITION")
  }
  const result = await prisma.purchaseRequest.updateMany({
    where: { id, submitterId: actor.userId, status: "SUBMITTED" },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.budgetAmount !== undefined ? { budgetAmount: input.budgetAmount } : {}),
      ...(input.currency !== undefined ? { currency: input.currency } : {}),
    },
  })
  if (result.count !== 1) {
    throw new HttpError(409, "ILLEGAL_TRANSITION")
  }
  const updated = await loadRequest(id)
  return { purchaseRequest: toPublicPurchaseRequest(updated) }
}

export async function submitPurchaseRequest(
  actor: { userId: string; role: string },
  id: string,
) {
  const row = await loadRequest(id)
  if (actor.role !== "BUYER" || row.submitterId !== actor.userId) {
    throw new HttpError(403, "FORBIDDEN")
  }
  if (!row.title || Number(row.budgetAmount) < 0) {
    throw new HttpError(422, "VALIDATION_ERROR")
  }
  const updated = await prisma.$transaction(async (tx) => {
    const next = await recordTransition(tx, {
      request: row,
      event: "SUBMIT",
      actorId: actor.userId,
    })
    await afterStatusNotifications(tx, next, "SUBMIT")
    return next
  })
  const loaded = await loadRequest(updated.id)
  return { purchaseRequest: toPublicPurchaseRequest(loaded) }
}

export async function managerReview(
  actor: { userId: string; role: string },
  id: string,
  input: { decision: "APPROVE" | "REJECT"; note?: string | null },
) {
  if (actor.role !== "MANAGER") {
    throw new HttpError(403, "FORBIDDEN")
  }
  const row = await loadRequest(id)
  const event: FsmEvent =
    input.decision === "APPROVE" ? "MANAGER_APPROVE" : "MANAGER_REJECT"
  const updated = await prisma.$transaction(async (tx) => {
    const next = await recordTransition(tx, {
      request: row,
      event,
      actorId: actor.userId,
      note: input.note ?? null,
    })
    await afterStatusNotifications(tx, next, event)
    return next
  })
  const loaded = await loadRequest(updated.id)
  return { purchaseRequest: toPublicPurchaseRequest(loaded) }
}

export async function bossReview(
  actor: { userId: string; role: string },
  id: string,
  input: { decision: "APPROVE" | "REJECT"; note?: string | null },
) {
  if (actor.role !== "BOSS") {
    throw new HttpError(403, "FORBIDDEN")
  }
  const row = await loadRequest(id)
  const event: FsmEvent =
    input.decision === "APPROVE" ? "BOSS_APPROVE" : "BOSS_REJECT"
  const updated = await prisma.$transaction(async (tx) => {
    const next = await recordTransition(tx, {
      request: row,
      event,
      actorId: actor.userId,
      note: input.note ?? null,
    })
    await afterStatusNotifications(tx, next, event)
    return next
  })
  const loaded = await loadRequest(updated.id)
  return { purchaseRequest: toPublicPurchaseRequest(loaded) }
}

export async function logReceipt(
  actor: { userId: string; role: string },
  id: string,
  input: { amount: number; files: Express.Multer.File[] },
) {
  const row = await loadRequest(id)
  if (actor.role !== "BUYER" || row.submitterId !== actor.userId) {
    throw new HttpError(403, "FORBIDDEN")
  }
  if (!canTransition(row.status as PurchaseRequestStatus, "LOG_RECEIPT")) {
    throw new HttpError(409, "ILLEGAL_TRANSITION")
  }

  let varianceEvent: FsmEvent
  try {
    const result = checkVariance({
      budgetAmount: Number(row.budgetAmount),
      amount: input.amount,
    })
    varianceEvent = result === "WITHIN_BUDGET" ? "VARIANCE_WITHIN" : "VARIANCE_OVER"
  } catch {
    throw new HttpError(422, "VALIDATION_ERROR")
  }

  const stored: {
    storedName: string
    mimeType: string
    sortOrder: number
    downloadName: string
  }[] = []
  try {
    for (const [index, file] of input.files.entries()) {
      const sortOrder = index + 1
      stored.push({
        storedName: await saveReceiptFile(file),
        mimeType: file.mimetype,
        sortOrder,
        downloadName: receiptDownloadName({
          title: row.title,
          purchaseRequestId: row.id,
          sortOrder,
          mimeType: file.mimetype,
        }),
      })
    }
    const updated = await prisma.$transaction(async (tx) => {
      let current = await recordTransition(tx, {
        request: row,
        event: "LOG_RECEIPT",
        actorId: actor.userId,
        extraData: {
          amount: input.amount,
        },
      })
      await tx.receipt.createMany({
        data: stored.map((item) => ({
          purchaseRequestId: row.id,
          storedName: item.storedName,
          mimeType: item.mimeType,
          sortOrder: item.sortOrder,
          downloadName: item.downloadName,
        })),
      })
      current = await recordTransition(tx, {
        request: current,
        event: "RUN_VARIANCE",
        actorId: actor.userId,
      })
      current = await recordTransition(tx, {
        request: current,
        event: varianceEvent,
        actorId: actor.userId,
      })
      await afterStatusNotifications(tx, current, varianceEvent)
      return current
    })
    const loaded = await loadRequest(updated.id)
    return { purchaseRequest: toPublicPurchaseRequest(loaded) }
  } catch (error) {
    await Promise.all(
      stored.map(async (item) => {
        try {
          await deleteReceiptFile(item.storedName)
        } catch (cleanupError) {
          console.error("Failed to roll back receipt upload", cleanupError)
        }
      }),
    )
    throw error
  }
}

export async function streamReceiptFile(
  id: string,
  receiptId: string,
): Promise<{
  stream: Awaited<ReturnType<typeof openReceiptStream>>
  mimeType: string
  downloadName: string
}> {
  const row = await loadRequest(id)
  const receipt = row.receipts.find((item) => item.id === receiptId)
  if (!receipt) {
    throw new HttpError(404, "NOT_FOUND")
  }
  return {
    stream: await openReceiptStream(receipt.storedName),
    mimeType: receipt.mimeType,
    downloadName: receipt.downloadName,
  }
}

export async function manualReview(
  actor: { userId: string; role: string },
  id: string,
  input: { note: string },
) {
  if (actor.role !== "MANAGER") {
    throw new HttpError(403, "FORBIDDEN")
  }
  const row = await loadRequest(id)
  const updated = await prisma.$transaction(async (tx) => {
    const next = await recordTransition(tx, {
      request: row,
      event: "MANUAL_CLOSE",
      actorId: actor.userId,
      note: input.note,
    })
    await afterStatusNotifications(tx, next, "MANUAL_CLOSE")
    return next
  })
  const loaded = await loadRequest(updated.id)
  return { purchaseRequest: toPublicPurchaseRequest(loaded) }
}

export async function listQueue(
  name: "manager" | "boss" | "buyer" | "manual",
  actor: { userId: string; role: string },
  pageInput: { limit?: unknown; cursor?: unknown } = {},
) {
  if (name === "manager") {
    return listPurchaseRequests({ status: "PENDING_MANAGER" }, actor, pageInput)
  }
  if (name === "boss") {
    return listPurchaseRequests({ status: "PENDING_BOSS" }, actor, pageInput)
  }
  if (name === "manual") {
    return listPurchaseRequests({ status: "MANUAL_REVIEW" }, actor, pageInput)
  }
  return listPurchaseRequests(
    {
      status: "APPROVED_READY",
      submitterId: actor.userId,
    },
    actor,
    pageInput,
  )
}
