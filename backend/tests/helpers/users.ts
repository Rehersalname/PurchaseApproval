import type { Role } from "@prisma/client"
import { prisma } from "../../src/db/prisma"
import { hashPassword } from "../../src/utils/password"
import { signAccessToken } from "../../src/utils/jwt"

export async function createTestUser(role: Role, email?: string) {
  const user = await prisma.user.create({
    data: {
      name: role,
      email: email ?? `${role.toLowerCase()}-${Date.now()}-${Math.random()}@test.local`,
      passwordHash: await hashPassword("Password123!"),
      role,
      isActive: true,
    },
  })
  const accessToken = signAccessToken({ sub: user.id, role: user.role })
  return { user, accessToken }
}
