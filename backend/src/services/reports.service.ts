import { prisma } from "../db/prisma"
import { checkVariance } from "../domain/variance"
import { displayStatus } from "../domain/display-status"
import { reportSnapshot } from "../domain/report-snapshot"
import { toCsv } from "../utils/csv"
import { formatYangon } from "../utils/datetime"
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

function terminalInPeriodWhere(from: Date, to: Date) {
  return {
    status: { in: ["CLOSED" as const, "WITHDRAWN" as const] },
    closedAt: {
      gte: from,
      lte: to,
    },
  }
}

export async function getReports(from: string, to: string) {
  const period = assertReportPeriod(from, to)
  const closedWhere = closedAtWhere(period.from, period.to)
  const terminalWhere = terminalInPeriodWhere(period.from, period.to)
  const snapshotWhere = {
    OR: [
      { status: { notIn: ["CLOSED" as const, "WITHDRAWN" as const] } },
      terminalWhere,
    ],
  }
  const snapshotCount = await prisma.purchaseRequest.count({ where: snapshotWhere })
  assertExportSize(snapshotCount)
  const closedCount = await prisma.purchaseRequest.count({ where: closedWhere })
  assertExportSize(closedCount)

  const items = await prisma.purchaseRequest.findMany({
    where: snapshotWhere,
    include: {
      submitter: { select: { name: true } },
      outlet: { select: { name: true } },
      events: { orderBy: { createdAt: "asc" }, select: { event: true } },
    },
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
  })

  const closedRows = items.filter((request) => request.status === "CLOSED")
  const rows = items.map((request) => {
    const budgetAmount = Number(request.budgetAmount)
    const amount = request.amount === null ? null : Number(request.amount)
    const variance =
      request.status === "CLOSED" && amount !== null
        ? request.varianceResult === "OVER_BUDGET" ||
          request.varianceResult === "WITHIN_BUDGET"
          ? request.varianceResult
          : checkVariance({ budgetAmount, amount })
        : null
    const snapshot = reportSnapshot(request.status, request.events)
    return {
      id: request.id,
      requestNumber: request.requestNumber,
      title: request.title,
      outletName: request.outlet.name,
      submitterName: request.submitter.name,
      status: request.status,
      displayStatus: displayStatus({
        status: request.status,
        varianceResult: request.varianceResult,
        bossVarianceAcknowledgedAt: request.bossVarianceAcknowledgedAt,
        financeVarianceAcknowledgedAt: request.financeVarianceAcknowledgedAt,
        events: request.events,
      }),
      operationManager: snapshot.operationManager,
      boss: snapshot.boss,
      finance: snapshot.finance,
      purchasing: snapshot.purchasing,
      budgetAmount,
      amount,
      varianceAmount: amount === null ? null : amount - budgetAmount,
      withinBudget: variance === "WITHIN_BUDGET" ? true : variance === "OVER_BUDGET" ? false : null,
      currency: request.currency,
      createdAt: request.createdAt.toISOString(),
      closedAt: request.closedAt?.toISOString() ?? null,
    }
  })

  const closedWithAmount = rows.filter(
    (row) => row.status === "CLOSED" && row.amount !== null,
  )
  const totalActual = closedWithAmount.reduce((sum, row) => sum + (row.amount ?? 0), 0)
  const totalBudget = closedRows.reduce((sum, row) => sum + Number(row.budgetAmount), 0)
  const overBudgetCount = closedWithAmount.filter((row) => row.withinBudget === false).length
  const withinBudgetCount = closedWithAmount.filter((row) => row.withinBudget === true).length
  const ongoingCount = await prisma.purchaseRequest.count({
    where: { status: { notIn: ["CLOSED", "WITHDRAWN"] } },
  })
  return {
    items: rows,
    totals: {
      count: closedRows.length,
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
      "number",
      "date",
      "description",
      "outlet",
      "operationManager",
      "boss",
      "financeManager",
      "purchasing",
      "status",
    ],
    items.map((item) => [
      item.requestNumber,
      formatYangon(item.createdAt),
      item.title,
      item.outletName,
      item.operationManager,
      item.boss ?? "",
      item.finance ?? "",
      item.purchasing ?? "",
      item.displayStatus,
    ]),
  )
}
