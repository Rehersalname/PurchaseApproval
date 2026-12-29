import type { Prisma, Role } from "@prisma/client"
import { prisma } from "../db/prisma"
import { withExclusive } from "../utils/async-lock"
import { HttpError } from "../utils/http-error"
import {
  ascCursorWhere,
  parsePageQuery,
  slicePage,
} from "../utils/pagination"
import { hashPassword, verifyPassword } from "../utils/password"
import { toPublicUser } from "../utils/public-user"
import { deleteAvatarFile, openAvatarStream, saveAvatarFile } from "./avatar-storage"

const LAST_ADMIN_LOCK_KEY = 87_201_401

async function assertNotRemovingLastActiveAdmin(
  tx: Prisma.TransactionClient,
  target: { role: Role; isActive: boolean },
) {
  if (target.role !== "ADMIN" || !target.isActive) {
    return
  }
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${LAST_ADMIN_LOCK_KEY})`
  const activeAdmins = await tx.user.count({
    where: { role: "ADMIN", isActive: true },
  })
  if (activeAdmins <= 1) {
    throw new HttpError(409, "LAST_ADMIN")
  }
}

function wouldRemoveActiveAdmin(
  target: { role: Role; isActive: boolean },
  input: { role?: Role; isActive?: boolean },
) {
  if (target.role !== "ADMIN" || !target.isActive) {
    return false
  }
  return input.isActive === false || (input.role !== undefined && input.role !== "ADMIN")
}

export async function listUsers(pageInput: { limit?: unknown; cursor?: unknown } = {}) {
  const { limit, cursor } = parsePageQuery(pageInput)
  const users = await prisma.user.findMany({
    where: ascCursorWhere(cursor),
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: limit + 1,
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      createdAt: true,
      avatarUrl: true,
    },
  })
  const { items, nextCursor } = slicePage(users, limit)
  return {
    items: items.map((user) => ({
      ...toPublicUser(user),
      createdAt: user.createdAt.toISOString(),
    })),
    nextCursor,
  }
}

export async function createUser(input: {
  name: string
  email: string
  password: string
  role: Role
}) {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
  })
  if (existing) {
    throw new HttpError(409, "EMAIL_TAKEN")
  }
  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash: await hashPassword(input.password),
      role: input.role,
    },
  })
  return { user: toPublicUser(user) }
}

export async function patchUser(
  actorId: string,
  id: string,
  input: { name?: string; role?: Role; isActive?: boolean },
) {
  const user = await prisma.$transaction(async (tx) => {
    const target = await tx.user.findUnique({ where: { id } })
    if (!target) {
      throw new HttpError(404, "NOT_FOUND")
    }

    if (input.role !== undefined && actorId === id) {
      throw new HttpError(403, "FORBIDDEN")
    }
    if (input.isActive === false && actorId === id) {
      throw new HttpError(403, "FORBIDDEN")
    }

    if (wouldRemoveActiveAdmin(target, input)) {
      await assertNotRemovingLastActiveAdmin(tx, target)
    }

    return tx.user.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.role !== undefined ? { role: input.role } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    })
  })
  return { user: toPublicUser(user) }
}

export async function deleteUser(actorId: string, id: string) {
  if (actorId === id) {
    throw new HttpError(403, "FORBIDDEN")
  }
  const avatarUrl = await prisma.$transaction(async (tx) => {
    const target = await tx.user.findUnique({ where: { id } })
    if (!target) {
      throw new HttpError(404, "NOT_FOUND")
    }
    await assertNotRemovingLastActiveAdmin(tx, target)
    const submittedCount = await tx.purchaseRequest.count({
      where: { submitterId: id },
    })
    const actedCount = await tx.purchaseRequestEvent.count({
      where: { actorId: id },
    })
    if (submittedCount > 0 || actedCount > 0) {
      throw new HttpError(409, "USER_HAS_HISTORY")
    }
    await tx.user.delete({ where: { id } })
    return target.avatarUrl
  })
  if (avatarUrl) {
    try {
      await deleteAvatarFile(avatarUrl)
    } catch (error) {
      console.error("Failed to delete avatar for removed user", error)
    }
  }
}

export async function changeOwnPassword(
  userId: string,
  input: { currentPassword: string; newPassword: string },
) {
  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user) {
    throw new HttpError(401, "UNAUTHORIZED")
  }
  if (!(await verifyPassword(input.currentPassword, user.passwordHash))) {
    throw new HttpError(401, "INVALID_CREDENTIALS")
  }
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(input.newPassword) },
  })
}

export async function resetUserPassword(actorId: string, id: string, password: string) {
  if (actorId === id) {
    throw new HttpError(403, "FORBIDDEN")
  }
  const target = await prisma.user.findUnique({ where: { id } })
  if (!target) {
    throw new HttpError(404, "NOT_FOUND")
  }
  await prisma.user.update({
    where: { id },
    data: { passwordHash: await hashPassword(password) },
  })
}

export async function uploadOwnAvatar(userId: string, file: Express.Multer.File) {
  return withExclusive(`avatar:${userId}`, async () => {
    const user = await prisma.user.findUnique({ where: { id: userId } })
    if (!user) {
      throw new HttpError(401, "UNAUTHORIZED")
    }

    const storedName = await saveAvatarFile(file)
    let committed = false
    try {
      const replaced = await prisma.user.updateMany({
        where: { id: userId, avatarUrl: user.avatarUrl },
        data: {
          avatarUrl: storedName,
          avatarMimeType: file.mimetype,
          avatarOriginalName: file.originalname,
        },
      })
      if (replaced.count === 0) {
        throw new HttpError(409, "CONFLICT")
      }
      committed = true
      if (user.avatarUrl && user.avatarUrl !== storedName) {
        try {
          await deleteAvatarFile(user.avatarUrl)
        } catch (error) {
          console.error("Failed to delete superseded avatar", error)
        }
      }
      const updated = await prisma.user.findUniqueOrThrow({ where: { id: userId } })
      return { user: toPublicUser(updated) }
    } catch (error) {
      if (!committed) {
        try {
          await deleteAvatarFile(storedName)
        } catch (cleanupError) {
          console.error("Failed to roll back avatar upload", cleanupError)
        }
      }
      throw error
    }
  })
}

export async function deleteOwnAvatar(userId: string) {
  return withExclusive(`avatar:${userId}`, async () => {
    const user = await prisma.user.findUnique({ where: { id: userId } })
    if (!user) {
      throw new HttpError(401, "UNAUTHORIZED")
    }
    if (!user.avatarUrl) {
      return
    }
    const cleared = await prisma.user.updateMany({
      where: { id: userId, avatarUrl: user.avatarUrl },
      data: {
        avatarUrl: null,
        avatarMimeType: null,
        avatarOriginalName: null,
      },
    })
    if (cleared.count === 0) {
      return
    }
    try {
      await deleteAvatarFile(user.avatarUrl)
    } catch (error) {
      console.error("Failed to delete removed avatar", error)
    }
  })
}

export async function streamAvatarFile(id: string): Promise<{
  stream: Awaited<ReturnType<typeof openAvatarStream>>
  mimeType: string
  originalName: string
}> {
  const user = await prisma.user.findUnique({ where: { id } })
  if (!user?.avatarUrl || !user.avatarMimeType) {
    throw new HttpError(404, "NOT_FOUND")
  }
  return {
    stream: await openAvatarStream(user.avatarUrl),
    mimeType: user.avatarMimeType,
    originalName: user.avatarOriginalName ?? "avatar",
  }
}
