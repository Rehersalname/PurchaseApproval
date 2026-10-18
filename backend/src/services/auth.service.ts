import { prisma } from "../db/prisma"
import { HttpError } from "../utils/http-error"
import { verifyPassword } from "../utils/password"
import { signAccessToken } from "../utils/jwt"
import { toPublicUser } from "../utils/public-user"

export async function login(input: { email: string; password: string }) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
  })
  if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
    throw new HttpError(401, "INVALID_CREDENTIALS")
  }
  if (!user.isActive) {
    throw new HttpError(401, "ACCOUNT_DISABLED")
  }
  const accessToken = signAccessToken({ sub: user.id, role: user.role })
  return { user: toPublicUser(user), accessToken }
}

export async function getMe(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user) {
    throw new HttpError(401, "UNAUTHORIZED")
  }
  if (!user.isActive) {
    throw new HttpError(401, "ACCOUNT_DISABLED")
  }
  return { user: toPublicUser(user) }
}

export async function assertActiveUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { isActive: true, role: true },
  })
  if (!user) {
    throw new HttpError(401, "UNAUTHORIZED")
  }
  if (!user.isActive) {
    throw new HttpError(401, "ACCOUNT_DISABLED")
  }
  return user.role
}
