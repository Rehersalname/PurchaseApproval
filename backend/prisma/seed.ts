import { hashPassword } from "../src/utils/password"
import { prisma, disconnectPrisma } from "../src/db/prisma"

const SEED_PASSWORD = "Password123!"

async function main() {
  const passwordHash = await hashPassword(SEED_PASSWORD)

  const users = [
    { name: "Admin", email: "admin@local.test", role: "ADMIN" as const },
    { name: "Boss", email: "boss@local.test", role: "BOSS" as const },
    {
      name: "Finance Manager",
      email: "manager@local.test",
      role: "MANAGER" as const,
    },
    { name: "Buyer", email: "buyer@local.test", role: "BUYER" as const },
  ]

  for (const user of users) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: { name: user.name, role: user.role, isActive: true, passwordHash },
      create: { ...user, passwordHash, isActive: true },
    })
  }
}

main()
  .then(async () => {
    await disconnectPrisma()
  })
  .catch(async (error) => {
    console.error(error)
    await disconnectPrisma()
    process.exit(1)
  })
