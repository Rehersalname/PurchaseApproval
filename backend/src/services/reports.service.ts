import { prisma } from "../db/prisma"
import { checkVariance } from "../domain/variance"
import { toCsv } from "../utils/csv"
import { formatYangon, formatYangonOrEmpty } from "../utils/datetime"
import { assertExportSize, assertReportPeriod } from "../utils/pagination"

function closedAtWhere(from: Date, to: Date) {
  return {
    status: "CLOSED" as const,
    closedAt: {
      gte: from,
      lte: to,
    },
  }
}

export async function getReports(from: string, to: string) {
  const period = assertReportPeriod(from, to)
  const where = closedAtWhere(period.from, period.to)
  const count = await prisma.purchaseRequest.count({ where })
  assertExportSize(count)
  const items = await prisma.purchaseRequest.findMany({
    where,
    include: { submitter: { select: { name: true } } },
    orderBy: [{ closedAt: "desc" }, { id: "desc" }],
  })
  const rows = items.map((request) => {
    const budgetAmount = Number(request.budgetAmount)
    const amount = Number(request.amount ?? 0)
    const variance = checkVariance({ budgetAmount, amount })
    return {
      id: request.id,
      title: request.title,
      submitterName: request.submitter.name,
      budgetAmount,
      amount,
      varianceAmount: amount - budgetAmount,
      withinBudget: variance === "WITHIN_BUDGET",
      currency: request.currency,
      closedAt: request.closedAt?.toISOString() ?? null,
    }
  })
  const totalActual = rows.reduce((sum, row) => sum + row.amount, 0)
  const totalBudget = rows.reduce((sum, row) => sum + row.budgetAmount, 0)
  const overBudgetCount = rows.filter((row) => !row.withinBudget).length
  const withinBudgetCount = rows.filter((row) => row.withinBudget).length
  const ongoingCount = await prisma.purchaseRequest.count({
    where: { status: { not: "CLOSED" } },
  })
  return {
    items: rows,
    totals: {
      count: rows.length,
      totalActual,
      totalBudget,
      overBudgetCount,
      withinBudgetCount,
      ongoingCount,
    },
  }
}

export async function exportReportsCsv(from: string, to: string): Promise<string> {
  const { items } = await getReports(from, to)
  return toCsv(
    [
      "id",
      "title",
      "submitterName",
      "budgetAmountMMK",
      "amountMMK",
      "varianceAmountMMK",
      "withinBudget",
      "currency",
      "closedAt",
    ],
    items.map((item) => [
      item.id,
      item.title,
      item.submitterName,
      item.budgetAmount,
      item.amount,
      item.varianceAmount,
      item.withinBudget ? "yes" : "no",
      item.currency,
      formatYangonOrEmpty(item.closedAt) || (item.closedAt ? formatYangon(item.closedAt) : ""),
    ]),
  )
}
