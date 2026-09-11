import type { Role } from "@prisma/client"
import { prisma } from "../db/prisma"
import { HttpError } from "../utils/http-error"
import { hashPassword } from "../utils/password"
import { toPublicUser } from "../utils/public-user"
import { deleteAvatarFile, openAvatarStream, saveAvatarFile } from "./avatar-storage"

export async function listUsers() {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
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
  return {
    items: users.map((user) => ({
      ...toPublicUser(user),
      createdAt: user.createdAt.toISOString(),
    })),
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
  const target = await prisma.user.findUnique({ where: { id } })
  if (!target) {
    throw new HttpError(404, "NOT_FOUND")
  }

  if (input.role !== undefined && actorId === id) {
    throw new HttpError(403, "FORBIDDEN")
  }
  if (input.isActive === false && actorId === id) {
    throw new HttpError(403, "FORBIDDEN")
  }

  if (input.isActive === false && target.role === "ADMIN" && target.isActive) {
    const activeAdmins = await prisma.user.count({
      where: { role: "ADMIN", isActive: true },
    })
    if (activeAdmins <= 1) {
      throw new HttpError(409, "LAST_ADMIN")
    }
  }

  const user = await prisma.user.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.role !== undefined ? { role: input.role } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
  })
  return { user: toPublicUser(user) }
}

export async function uploadOwnAvatar(userId: string, file: Express.Multer.File) {
  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user) {
    throw new HttpError(401, "UNAUTHORIZED")
  }

  const storedName = await saveAvatarFile(file)
  try {
    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        avatarUrl: storedName,
        avatarMimeType: file.mimetype,
        avatarOriginalName: file.originalname,
      },
    })
    if (user.avatarUrl && user.avatarUrl !== storedName) {
      await deleteAvatarFile(user.avatarUrl)
    }
    return { user: toPublicUser(updated) }
  } catch (error) {
    await deleteAvatarFile(storedName)
    throw error
  }
}

export async function deleteOwnAvatar(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user) {
    throw new HttpError(401, "UNAUTHORIZED")
  }
  if (user.avatarUrl) {
    await deleteAvatarFile(user.avatarUrl)
  }
  await prisma.user.update({
    where: { id: userId },
    data: {
      avatarUrl: null,
      avatarMimeType: null,
      avatarOriginalName: null,
    },
  })
}

export async function streamAvatarFile(id: string): Promise<{
  stream: ReturnType<typeof openAvatarStream>
  mimeType: string
  originalName: string
}> {
  const user = await prisma.user.findUnique({ where: { id } })
  if (!user?.avatarUrl || !user.avatarMimeType) {
    throw new HttpError(404, "NOT_FOUND")
  }
  return {
    stream: openAvatarStream(user.avatarUrl),
    mimeType: user.avatarMimeType,
    originalName: user.avatarOriginalName ?? "avatar",
  }
}
