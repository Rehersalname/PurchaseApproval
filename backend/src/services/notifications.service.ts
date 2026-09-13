import type { Prisma, Role } from "@prisma/client"
import { notificationNeedsAction } from "../domain/notification-needs-action"
import { prisma } from "../db/prisma"
import { HttpError } from "../utils/http-error"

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

export async function listMyNotifications(userId: string, role: Role) {
  const items = await prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: {
      purchaseRequest: {
        select: { status: true, submitterId: true },
      },
    },
  })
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
      }),
    })),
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
