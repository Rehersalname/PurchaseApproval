import { prisma, disconnectPrisma } from "../src/db/prisma"
import { ensureDefaultAccounts } from "../src/services/ledger.service"

beforeEach(async () => {
  await prisma.ledgerEntry.deleteMany()
  await prisma.purchaseRequestEvent.deleteMany()
  await prisma.notification.deleteMany()
  await prisma.purchaseRequest.deleteMany()
  await prisma.user.deleteMany()
  await prisma.financialAccount.deleteMany()
  await ensureDefaultAccounts()
})

afterAll(async () => {
  await disconnectPrisma()
})
