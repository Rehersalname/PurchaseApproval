import { prisma } from "../db/prisma"
import { checkFinanceVariance } from "../domain/finance-variance"
import { toCsv } from "../utils/csv"
import { formatYangon, formatYangonOrEmpty } from "../utils/datetime"

function closedAtWhere(from?: string, to?: string) {
  return {
    status: "CLOSED" as const,
    ...((from || to) && {
      closedAt: {
        ...(from ? { gte: new Date(from) } : {}),
        ...(to ? { lte: new Date(to) } : {}),
      },
    }),
  }
}

export async function getFinanceReports(from?: string, to?: string) {
  const items = await prisma.purchaseRequest.findMany({
    where: closedAtWhere(from, to),
    include: { submitter: { select: { name: true } } },
    orderBy: { closedAt: "desc" },
  })
  const rows = items.map((request) => {
    const budgetAmount = Number(request.budgetAmount)
    const amount = Number(request.amount ?? 0)
    const variance = checkFinanceVariance({ budgetAmount, amount })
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

export async function exportFinanceReportsCsv(from?: string, to?: string): Promise<string> {
  const { items } = await getFinanceReports(from, to)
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
