import { prisma } from "../db/prisma"

export async function listOutlets() {
  const items = await prisma.outlet.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true, isActive: true },
  })
  return { items }
}
