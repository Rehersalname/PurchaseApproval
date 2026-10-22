import type { Prisma, PurchaseRequest, PurchaseRequestStatus as DbStatus } from "@prisma/client"
import { prisma } from "../db/prisma"
import { checkVariance } from "../domain/variance"
import { displayStatus } from "../domain/display-status"
import {
  applyTransition,
  canTransition,
  type FsmEvent,
  type PurchaseRequestStatus,
} from "../domain/purchase-fsm"
import { HttpError } from "../utils/http-error"
import { toCsv } from "../utils/csv"
import { formatYangon, formatYangonOrEmpty } from "../utils/datetime"
import { formatRequestNumber, yangonDateKey } from "../utils/request-number"
import {
  assertExportSize,
  descCursorWhere,
  parsePageQuery,
  slicePage,
} from "../utils/pagination"
import { publicAvatarUrl } from "../utils/public-user"
import { receiptDownloadName, proposalDownloadName } from "../utils/receipt-download-name"
import { notifyRole, notifyUsers } from "./notifications.service"
import { deleteReceiptFile, openReceiptStream, saveReceiptFile } from "./receipt-storage"
import { deleteStoredFile, openStoredFileStream, saveStoredFile } from "./file-store"

const STATUSES: PurchaseRequestStatus[] = [
  "SUBMITTED",
  "PENDING_BOSS",
  "PENDING_FINANCE",
  "APPROVED_READY",
  "RECEIPT_LOGGED",
  "VARIANCE_REVIEW",
  "CLOSED",
  "WITHDRAWN",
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
  outlet: { select: { id: true, name: true } },
  receipts: { orderBy: { sortOrder: "asc" as const } },
  proposalPhotos: { orderBy: { sortOrder: "asc" as const } },
  events: {
    orderBy: [{ createdAt: "asc" as const }, { id: "asc" as const }],
    select: { event: true },
  },
}

type RequestWithSubmitter = PurchaseRequest & {
  submitter: { id: string; name: string; role: string }
  outlet: { id: string; name: string }
  receipts: ReceiptRow[]
  proposalPhotos: ReceiptRow[]
  events: { event: string }[]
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

async function requireActiveOutlet(outletId: string) {
  const outlet = await prisma.outlet.findUnique({ where: { id: outletId } })
  if (!outlet || !outlet.isActive) {
    throw new HttpError(422, "VALIDATION_ERROR", [
      { path: "outletId", msg: "Choose an outlet" },
    ])
  }
  return outlet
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

function publicProposalPhoto(requestId: string, photo: ReceiptRow) {
  return {
    id: photo.id,
    url: `/api/v1/purchase-requests/${requestId}/proposal-photos/${photo.id}/file`,
    mimeType: photo.mimeType,
    downloadName: photo.downloadName,
    sortOrder: photo.sortOrder,
  }
}

function toPublicPurchaseRequest(
  row: RequestWithSubmitter,
  events?: EventWithActor[],
) {
  return {
    id: row.id,
    requestNumber: row.requestNumber,
    submitterId: row.submitterId,
    submitterName: row.submitter.name,
    outletId: row.outletId,
    outletName: row.outlet.name,
    title: row.title,
    description: row.description,
    budgetAmount: Number(row.budgetAmount),
    amount: row.amount === null ? null : Number(row.amount),
    currency: row.currency,
    receipts: row.receipts.map((item) => publicReceipt(row.id, item)),
    proposalPhotos: row.proposalPhotos.map((item) => publicProposalPhoto(row.id, item)),
    status: row.status,
    displayStatus: displayStatus({
      status: row.status,
      varianceResult: row.varianceResult,
      bossVarianceAcknowledgedAt: row.bossVarianceAcknowledgedAt,
      financeVarianceAcknowledgedAt: row.financeVarianceAcknowledgedAt,
      events: events ?? row.events,
    }),
    varianceResult: row.varianceResult,
    bossVarianceAcknowledgedAt: row.bossVarianceAcknowledgedAt
      ? row.bossVarianceAcknowledgedAt.toISOString()
      : null,
    bossVarianceNote: row.bossVarianceNote,
    financeVarianceAcknowledgedAt: row.financeVarianceAcknowledgedAt
      ? row.financeVarianceAcknowledgedAt.toISOString()
      : null,
    financeVarianceNote: row.financeVarianceNote,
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
    (to === "CLOSED" || to === "WITHDRAWN") && !input.request.closedAt
      ? new Date()
      : input.request.closedAt
  const result = await tx.purchaseRequest.updateMany({
    where: { id: input.request.id, status: from },
    data: {
      status: to,
      ...(input.note !== undefined ? { reviewerNote: input.note } : {}),
      ...(to === "CLOSED" || to === "WITHDRAWN" ? { closedAt } : {}),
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

async function nextRequestNumber(tx: Prisma.TransactionClient, createdAt: Date): Promise<string> {
  const dateKey = yangonDateKey(createdAt)
  const rows = await tx.$queryRaw<Array<{ last: number }>>`
    INSERT INTO "PurchaseNumberCounter" ("dateKey", "last")
    VALUES (${dateKey}, 1)
    ON CONFLICT ("dateKey") DO UPDATE
    SET "last" = "PurchaseNumberCounter"."last" + 1
    RETURNING "last"
  `
  const last = Number(rows[0]?.last)
  if (!Number.isInteger(last) || last < 1) {
    throw new HttpError(500, "INTERNAL_ERROR")
  }
  return formatRequestNumber(dateKey, last)
}

function requestLabel(request: { requestNumber: string; title: string }): string {
  return `${request.requestNumber} "${request.title}"`
}

async function afterStatusNotifications(
  tx: Prisma.TransactionClient,
  request: PurchaseRequest,
  event: FsmEvent,
): Promise<void> {
  if (event === "BOSS_REJECT" || event === "FINANCE_REJECT") {
    await notifyUsers(tx, {
      userIds: [request.submitterId],
      type: "RESUBMIT_REQUIRED",
      purchaseRequestId: request.id,
      title: "Resubmit required",
      body: `Your purchase request ${requestLabel(request)} was rejected. Please edit and resubmit.`,
    })
    return
  }
  if (event === "PURCHASING_REFUSE") {
    await notifyUsers(tx, {
      userIds: [request.submitterId],
      type: "RESUBMIT_REQUIRED",
      purchaseRequestId: request.id,
      title: "Resubmit required",
      body: `Purchasing cannot buy ${requestLabel(request)} within the approved budget. Please revise and resubmit.`,
    })
    return
  }
  if (event === "VARIANCE_OVER") {
    await notifyRole(tx, "BOSS", {
      type: "ACTION_REQUIRED",
      purchaseRequestId: request.id,
      title: "Over-budget acknowledgment required",
      body: `Purchase request ${requestLabel(request)} is over budget. Please acknowledge.`,
    })
    await notifyRole(tx, "FINANCE_MANAGER", {
      type: "ACTION_REQUIRED",
      purchaseRequestId: request.id,
      title: "Over-budget acknowledgment required",
      body: `Purchase request ${requestLabel(request)} is over budget. Please acknowledge.`,
    })
    return
  }
  if (request.status === "PENDING_BOSS") {
    await notifyRole(tx, "BOSS", {
      type: "ACTION_REQUIRED",
      purchaseRequestId: request.id,
      title: "Boss review required",
      body: `Purchase request ${requestLabel(request)} is waiting for Boss review.`,
    })
  }
  if (request.status === "PENDING_FINANCE") {
    await notifyRole(tx, "FINANCE_MANAGER", {
      type: "ACTION_REQUIRED",
      purchaseRequestId: request.id,
      title: "Finance review required",
      body: `Purchase request ${requestLabel(request)} is waiting for Finance Manager review.`,
    })
  }
  if (request.status === "APPROVED_READY") {
    await notifyRole(tx, "PURCHASING", {
      type: "ACTION_REQUIRED",
      purchaseRequestId: request.id,
      title: "Ready to buy",
      body: `Purchase request ${requestLabel(request)} is approved. Log the receipt when purchased.`,
    })
  }
}

function actionableWhere(actor: { userId: string; role: string }): Prisma.PurchaseRequestWhereInput | null {
  if (actor.role === "OPERATION_MANAGER") {
    return { submitterId: actor.userId, status: "SUBMITTED" }
  }
  if (actor.role === "BOSS") {
    return {
      OR: [
        { status: "PENDING_BOSS" },
        {
          status: "VARIANCE_REVIEW",
          varianceResult: "OVER_BUDGET",
          bossVarianceAcknowledgedAt: null,
        },
      ],
    }
  }
  if (actor.role === "FINANCE_MANAGER") {
    return {
      OR: [
        { status: "PENDING_FINANCE" },
        {
          status: "VARIANCE_REVIEW",
          varianceResult: "OVER_BUDGET",
          financeVarianceAcknowledgedAt: null,
        },
      ],
    }
  }
  if (actor.role === "PURCHASING") {
    return { status: "APPROVED_READY" }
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
      "requestNumber",
      "title",
      "status",
      "submitterName",
      "outletName",
      "budgetAmountMMK",
      "amountMMK",
      "currency",
      "createdAt",
      "updatedAt",
      "closedAt",
    ],
    items.map((item) => [
      item.id,
      item.requestNumber,
      item.title,
      item.displayStatus,
      item.submitterName,
      item.outletName,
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
    outletId: string
    submit?: boolean
  },
) {
  if (actor.role !== "OPERATION_MANAGER") {
    throw new HttpError(403, "FORBIDDEN")
  }
  await requireActiveOutlet(input.outletId)
  const createdAt = new Date()
  const created = await prisma.$transaction(async (tx) => {
    const requestNumber = await nextRequestNumber(tx, createdAt)
    let row = await tx.purchaseRequest.create({
      data: {
        requestNumber,
        submitterId: actor.userId,
        outletId: input.outletId,
        title: input.title,
        description: input.description ?? null,
        budgetAmount: input.budgetAmount,
        currency: input.currency ?? "MMK",
        status: "SUBMITTED",
        createdAt,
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
    outletId?: string
  },
) {
  const row = await loadRequest(id)
  if (actor.role !== "OPERATION_MANAGER" || row.submitterId !== actor.userId) {
    throw new HttpError(403, "FORBIDDEN")
  }
  if (row.status !== "SUBMITTED") {
    throw new HttpError(409, "ILLEGAL_TRANSITION")
  }
  if (input.outletId) {
    await requireActiveOutlet(input.outletId)
  }
  const result = await prisma.purchaseRequest.updateMany({
    where: { id, submitterId: actor.userId, status: "SUBMITTED" },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.budgetAmount !== undefined ? { budgetAmount: input.budgetAmount } : {}),
      ...(input.currency !== undefined ? { currency: input.currency } : {}),
      ...(input.outletId !== undefined ? { outletId: input.outletId } : {}),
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
  if (actor.role !== "OPERATION_MANAGER" || row.submitterId !== actor.userId) {
    throw new HttpError(403, "FORBIDDEN")
  }
  if (!row.title || Number(row.budgetAmount) < 0 || !row.outletId) {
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

export async function withdrawPurchaseRequest(
  actor: { userId: string; role: string },
  id: string,
) {
  const row = await loadRequest(id)
  if (actor.role !== "OPERATION_MANAGER" || row.submitterId !== actor.userId) {
    throw new HttpError(403, "FORBIDDEN")
  }
  if (row.status !== "SUBMITTED") {
    throw new HttpError(409, "ILLEGAL_TRANSITION")
  }
  const hasSubmit = row.events.some((item) => item.event === "SUBMIT")
  if (!hasSubmit) {
    throw new HttpError(409, "ILLEGAL_TRANSITION")
  }
  const updated = await prisma.$transaction(async (tx) => {
    return recordTransition(tx, {
      request: row,
      event: "WITHDRAW",
      actorId: actor.userId,
    })
  })
  const loaded = await loadRequest(updated.id)
  return { purchaseRequest: toPublicPurchaseRequest(loaded) }
}

export async function financeReview(
  actor: { userId: string; role: string },
  id: string,
  input: { decision: "APPROVE" | "REJECT"; note?: string | null },
) {
  if (actor.role !== "FINANCE_MANAGER") {
    throw new HttpError(403, "FORBIDDEN")
  }
  const row = await loadRequest(id)
  const event: FsmEvent =
    input.decision === "APPROVE" ? "FINANCE_APPROVE" : "FINANCE_REJECT"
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

export async function purchasingRefuse(
  actor: { userId: string; role: string },
  id: string,
  input: { note: string },
) {
  if (actor.role !== "PURCHASING") {
    throw new HttpError(403, "FORBIDDEN")
  }
  const row = await loadRequest(id)
  const updated = await prisma.$transaction(async (tx) => {
    const next = await recordTransition(tx, {
      request: row,
      event: "PURCHASING_REFUSE",
      actorId: actor.userId,
      note: input.note,
    })
    await afterStatusNotifications(tx, next, "PURCHASING_REFUSE")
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
  if (actor.role !== "PURCHASING") {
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
        extraData:
          varianceEvent === "VARIANCE_WITHIN"
            ? { varianceResult: "WITHIN_BUDGET" }
            : { varianceResult: "OVER_BUDGET" },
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

export async function varianceAcknowledge(
  actor: { userId: string; role: string },
  id: string,
  input: { note: string },
) {
  if (actor.role !== "BOSS" && actor.role !== "FINANCE_MANAGER") {
    throw new HttpError(403, "FORBIDDEN")
  }
  const row = await loadRequest(id)
  if (row.status !== "VARIANCE_REVIEW" || row.varianceResult !== "OVER_BUDGET") {
    throw new HttpError(409, "ILLEGAL_TRANSITION")
  }
  const isBoss = actor.role === "BOSS"
  if (isBoss && row.bossVarianceAcknowledgedAt) {
    throw new HttpError(409, "ILLEGAL_TRANSITION")
  }
  if (!isBoss && row.financeVarianceAcknowledgedAt) {
    throw new HttpError(409, "ILLEGAL_TRANSITION")
  }

  const ackEvent: FsmEvent = isBoss ? "BOSS_VARIANCE_ACK" : "FINANCE_VARIANCE_ACK"
  const now = new Date()
  const updated = await prisma.$transaction(async (tx) => {
    let current = await recordTransition(tx, {
      request: row,
      event: ackEvent,
      actorId: actor.userId,
      note: input.note,
      extraData: isBoss
        ? {
            bossVarianceAcknowledgedAt: now,
            bossVarianceNote: input.note,
          }
        : {
            financeVarianceAcknowledgedAt: now,
            financeVarianceNote: input.note,
          },
    })
    const bossDone = Boolean(current.bossVarianceAcknowledgedAt)
    const financeDone = Boolean(current.financeVarianceAcknowledgedAt)
    if (bossDone && financeDone) {
      current = await recordTransition(tx, {
        request: current,
        event: "VARIANCE_ACK_COMPLETE",
        actorId: actor.userId,
        note: input.note,
      })
    }
    return current
  })
  const loaded = await loadRequest(updated.id)
  return { purchaseRequest: toPublicPurchaseRequest(loaded) }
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

export async function replaceProposalPhotos(
  actor: { userId: string; role: string },
  id: string,
  files: Express.Multer.File[],
) {
  const row = await loadRequest(id)
  if (actor.role !== "OPERATION_MANAGER" || row.submitterId !== actor.userId) {
    throw new HttpError(403, "FORBIDDEN")
  }
  if (row.status !== "SUBMITTED") {
    throw new HttpError(409, "ILLEGAL_TRANSITION")
  }

  const previous = row.proposalPhotos
  const stored: {
    storedName: string
    mimeType: string
    sortOrder: number
    downloadName: string
  }[] = []
  try {
    for (const [index, file] of files.entries()) {
      const sortOrder = index + 1
      stored.push({
        storedName: await saveStoredFile("proposal", file),
        mimeType: file.mimetype,
        sortOrder,
        downloadName: proposalDownloadName({
          title: row.title,
          purchaseRequestId: row.id,
          sortOrder,
          mimeType: file.mimetype,
        }),
      })
    }
    await prisma.$transaction(async (tx) => {
      const current = await tx.purchaseRequest.findUnique({ where: { id: row.id } })
      if (!current || current.status !== "SUBMITTED") {
        throw new HttpError(409, "ILLEGAL_TRANSITION")
      }
      await tx.proposalPhoto.deleteMany({ where: { purchaseRequestId: row.id } })
      await tx.proposalPhoto.createMany({
        data: stored.map((item) => ({
          purchaseRequestId: row.id,
          storedName: item.storedName,
          mimeType: item.mimeType,
          sortOrder: item.sortOrder,
          downloadName: item.downloadName,
        })),
      })
    })
    await Promise.all(
      previous.map(async (item) => {
        try {
          await deleteStoredFile("proposal", item.storedName)
        } catch (cleanupError) {
          console.error("Failed to remove replaced proposal photo", cleanupError)
        }
      }),
    )
    const loaded = await loadRequest(id)
    return { purchaseRequest: toPublicPurchaseRequest(loaded) }
  } catch (error) {
    await Promise.all(
      stored.map(async (item) => {
        try {
          await deleteStoredFile("proposal", item.storedName)
        } catch (cleanupError) {
          console.error("Failed to roll back proposal photo upload", cleanupError)
        }
      }),
    )
    throw error
  }
}

export async function streamProposalPhotoFile(
  id: string,
  photoId: string,
): Promise<{
  stream: Awaited<ReturnType<typeof openStoredFileStream>>
  mimeType: string
  downloadName: string
}> {
  const row = await loadRequest(id)
  const photo = row.proposalPhotos.find((item) => item.id === photoId)
  if (!photo) {
    throw new HttpError(404, "NOT_FOUND")
  }
  return {
    stream: await openStoredFileStream("proposal", photo.storedName),
    mimeType: photo.mimeType,
    downloadName: photo.downloadName,
  }
}

export async function listQueue(
  name: "finance" | "boss" | "purchasing" | "operations",
  actor: { userId: string; role: string },
  pageInput: { limit?: unknown; cursor?: unknown } = {},
) {
  if (name === "finance") {
    return listPurchaseRequests({ status: "PENDING_FINANCE" }, actor, pageInput)
  }
  if (name === "boss") {
    return listPurchaseRequests({ status: "PENDING_BOSS" }, actor, pageInput)
  }
  if (name === "operations") {
    return listPurchaseRequests(
      { status: "SUBMITTED", submitterId: actor.userId },
      actor,
      pageInput,
    )
  }
  return listPurchaseRequests({ status: "APPROVED_READY" }, actor, pageInput)
}
