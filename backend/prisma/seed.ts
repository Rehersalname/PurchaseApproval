import { hashPassword } from "../src/utils/password"
import { prisma, disconnectPrisma } from "../src/db/prisma"

const SEED_PASSWORD = "Password123!"

async function main() {
  const passwordHash = await hashPassword(SEED_PASSWORD)

  await prisma.user.deleteMany({
    where: { email: { in: ["buyer@local.test", "manager@local.test"] } },
  })

  const users = [
    { name: "Admin", email: "admin@local.test", role: "ADMIN" as const },
    { name: "Boss", email: "boss@local.test", role: "BOSS" as const },
    {
      name: "Finance Manager",
      email: "finance@local.test",
      role: "FINANCE_MANAGER" as const,
    },
    {
      name: "Operation Manager",
      email: "operations@local.test",
      role: "OPERATION_MANAGER" as const,
    },
    {
      name: "Purchasing",
      email: "purchasing@local.test",
      role: "PURCHASING" as const,
    },
  ]

  for (const user of users) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: { name: user.name, role: user.role, isActive: true, passwordHash },
      create: { ...user, passwordHash, isActive: true },
    })
  }

  const outlets = ["Main Shop", "Downtown", "North Branch", "South Branch"]
  for (const name of outlets) {
    await prisma.outlet.upsert({
      where: { name },
      update: { isActive: true },
      create: { name, isActive: true },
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
