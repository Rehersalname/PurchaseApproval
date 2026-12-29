import { prisma, disconnectPrisma } from "../src/db/prisma"

beforeEach(async () => {
  await prisma.purchaseRequestEvent.deleteMany()
  await prisma.notification.deleteMany()
  await prisma.receipt.deleteMany()
  await prisma.proposalPhoto.deleteMany()
  await prisma.purchaseRequest.deleteMany()
  await prisma.outlet.deleteMany()
  await prisma.user.deleteMany()
})

afterAll(async () => {
  await disconnectPrisma()
})
