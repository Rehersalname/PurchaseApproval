import type { Prisma, Role } from "@prisma/client"
import {
  latestNotificationIds,
  notificationKey,
  notificationNeedsAction,
} from "../domain/notification-needs-action"
import { prisma } from "../db/prisma"
import { HttpError } from "../utils/http-error"
import {
  descCursorWhere,
  parsePageQuery,
  slicePage,
} from "../utils/pagination"

export type NotificationType = "RESUBMIT_REQUIRED" | "ACTION_REQUIRED"

export async function notifyUsers(
  tx: Prisma.TransactionClient,
  input: {
    userIds: string[]
    type: NotificationType
    purchaseRequestId: string
    title: string
    body: string
  },
): Promise<void> {
  if (input.userIds.length === 0) {
    return
  }
  await tx.notification.createMany({
    data: input.userIds.map((userId) => ({
      userId,
      type: input.type,
      purchaseRequestId: input.purchaseRequestId,
      title: input.title,
      body: input.body,
    })),
  })
}

export async function notifyRole(
  tx: Prisma.TransactionClient,
  role: Role,
  input: Omit<{ type: NotificationType; purchaseRequestId: string; title: string; body: string }, never> & {
    type: NotificationType
    purchaseRequestId: string
    title: string
    body: string
  },
): Promise<void> {
  const users = await tx.user.findMany({
    where: { role, isActive: true },
    select: { id: true },
  })
  await notifyUsers(tx, {
    ...input,
    userIds: users.map((user) => user.id),
  })
}

function needsActionWhere(userId: string, role: Role): Prisma.NotificationWhereInput {
  const branches: Prisma.NotificationWhereInput[] = [
    {
      type: "RESUBMIT_REQUIRED",
      purchaseRequest: { status: "SUBMITTED", submitterId: userId },
    },
  ]
  if (role === "BOSS") {
    branches.push({
      type: "ACTION_REQUIRED",
      purchaseRequest: { status: "PENDING_BOSS" },
    })
    branches.push({
      type: "ACTION_REQUIRED",
      purchaseRequest: {
        status: "VARIANCE_REVIEW",
        varianceResult: "OVER_BUDGET",
        bossVarianceAcknowledgedAt: null,
      },
    })
  }
  if (role === "FINANCE_MANAGER") {
    branches.push({
      type: "ACTION_REQUIRED",
      purchaseRequest: { status: "PENDING_FINANCE" },
    })
    branches.push({
      type: "ACTION_REQUIRED",
      purchaseRequest: {
        status: "VARIANCE_REVIEW",
        varianceResult: "OVER_BUDGET",
        financeVarianceAcknowledgedAt: null,
      },
    })
  }
  if (role === "PURCHASING") {
    branches.push({
      type: "ACTION_REQUIRED",
      purchaseRequest: { status: "APPROVED_READY" },
    })
  }
  return { userId, OR: branches }
}

export async function listMyNotifications(
  userId: string,
  role: Role,
  pageInput: { limit?: unknown; cursor?: unknown } = {},
) {
  const { limit, cursor } = parsePageQuery(pageInput)
  const [rows, actionableGroups] = await Promise.all([
    prisma.notification.findMany({
      where: {
        AND: [{ userId }, descCursorWhere(cursor)],
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      include: {
        purchaseRequest: {
          select: {
            status: true,
            submitterId: true,
            varianceResult: true,
            bossVarianceAcknowledgedAt: true,
            financeVarianceAcknowledgedAt: true,
          },
        },
      },
    }),
    prisma.notification.groupBy({
      by: ["type", "purchaseRequestId"],
      where: needsActionWhere(userId, role),
    }),
  ])
  const { items, nextCursor } = slicePage(rows, limit)
  const requestIds = [
    ...new Set(items.map((item) => item.purchaseRequestId).filter((id): id is string => Boolean(id))),
  ]
  const siblings =
    requestIds.length === 0
      ? []
      : await prisma.notification.findMany({
          where: { userId, purchaseRequestId: { in: requestIds } },
          select: { id: true, type: true, purchaseRequestId: true, createdAt: true },
        })
  const latestIds = latestNotificationIds(siblings)
  return {
    items: items.map((item) => ({
      id: item.id,
      type: item.type,
      purchaseRequestId: item.purchaseRequestId,
      title: item.title,
      body: item.body,
      readAt: item.readAt ? item.readAt.toISOString() : null,
      createdAt: item.createdAt.toISOString(),
      needsAction: notificationNeedsAction({
        type: item.type,
        request: item.purchaseRequest,
        user: { id: userId, role },
        id: item.id,
        latestId: latestIds.get(notificationKey(item.type, item.purchaseRequestId)),
      }),
    })),
    nextCursor,
    needsActionCount: actionableGroups.length,
  }
}

export async function markNotificationRead(userId: string, id: string) {
  const existing = await prisma.notification.findFirst({
    where: { id, userId },
  })
  if (!existing) {
    throw new HttpError(404, "NOT_FOUND")
  }
  const item = await prisma.notification.update({
    where: { id },
    data: { readAt: existing.readAt ?? new Date() },
  })
  return {
    notification: {
      id: item.id,
      type: item.type,
      purchaseRequestId: item.purchaseRequestId,
      title: item.title,
      body: item.body,
      readAt: item.readAt ? item.readAt.toISOString() : null,
      createdAt: item.createdAt.toISOString(),
    },
  }
}
