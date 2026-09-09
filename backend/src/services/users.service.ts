import type { Role } from "@prisma/client"
import { prisma } from "../db/prisma"
import { HttpError } from "../utils/http-error"
import { hashPassword } from "../utils/password"
import { toPublicUser } from "../utils/public-user"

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
