import { prisma } from "../../src/db/prisma"

export async function createTestOutlet(name?: string) {
  return prisma.outlet.create({
    data: {
      name: name ?? `Shop ${Date.now()}-${Math.random()}`,
      isActive: true,
    },
  })
}
