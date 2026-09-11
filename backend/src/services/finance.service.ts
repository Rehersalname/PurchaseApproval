import { prisma } from "../db/prisma"
import { checkFinanceVariance } from "../domain/finance-variance"
import { HttpError } from "../utils/http-error"
import { toCsv } from "../utils/csv"
import { formatYangon, formatYangonOrEmpty } from "../utils/datetime"

function accountBalance(
  openingBalance: number,
  accountId: string,
  entries: Array<{ debitAccountId: string; creditAccountId: string; amount: { toString(): string } }>,
): number {
  let delta = 0
  for (const entry of entries) {
    const amount = Number(entry.amount)
    if (entry.debitAccountId === accountId) {
      delta += amount
    }
    if (entry.creditAccountId === accountId) {
      delta -= amount
    }
  }
  return openingBalance + delta
}

export async function listAccounts() {
  const items = await prisma.financialAccount.findMany({
    orderBy: { createdAt: "asc" },
  })
  return {
    items: items.map((item) => ({
      id: item.id,
      name: item.name,
      kind: item.kind,
      isDefaultCash: item.isDefaultCash,
      openingBalance: Number(item.openingBalance),
    })),
  }
}

export async function patchAccount(id: string, input: { openingBalance: number }) {
  const existing = await prisma.financialAccount.findUnique({ where: { id } })
  if (!existing) {
    throw new HttpError(404, "NOT_FOUND")
  }
  const item = await prisma.financialAccount.update({
    where: { id },
    data: { openingBalance: input.openingBalance },
  })
  return {
    financialAccount: {
      id: item.id,
      name: item.name,
      kind: item.kind,
      isDefaultCash: item.isDefaultCash,
      openingBalance: Number(item.openingBalance),
    },
  }
}

export async function getFinanceSummary() {
  const [accounts, entries] = await Promise.all([
    prisma.financialAccount.findMany(),
    prisma.ledgerEntry.findMany(),
  ])
  const cash = accounts.find((account) => account.kind === "CASH" && account.isDefaultCash)
  const cashEq = accounts.find((account) => account.kind === "CASH_EQUIVALENT")
  const cashBalance = cash
    ? accountBalance(Number(cash.openingBalance), cash.id, entries)
    : 0
  const cashEquivalentsBalance = cashEq
    ? accountBalance(Number(cashEq.openingBalance), cashEq.id, entries)
    : 0
  return {
    cashBalance,
    cashEquivalentsBalance,
    combinedLiquidity: cashBalance + cashEquivalentsBalance,
  }
}

export async function listLedger() {
  const items = await prisma.ledgerEntry.findMany({
    orderBy: { occurredAt: "desc" },
    include: {
      debitAccount: true,
      creditAccount: true,
      purchaseRequest: { select: { title: true } },
    },
  })
  return {
    items: items.map((item) => ({
      id: item.id,
      purchaseRequestId: item.purchaseRequestId,
      title: item.purchaseRequest.title,
      debitAccount: item.debitAccount.name,
      creditAccount: item.creditAccount.name,
      amount: Number(item.amount),
      occurredAt: item.occurredAt.toISOString(),
      description: item.description,
    })),
  }
}

function ledgerOccurredWhere(from?: string, to?: string) {
  if (!from && !to) {
    return {}
  }
  return {
    occurredAt: {
      ...(from ? { gte: new Date(from) } : {}),
      ...(to ? { lte: new Date(to) } : {}),
    },
  }
}

export async function getFinanceReports(from?: string, to?: string) {
  const items = await prisma.ledgerEntry.findMany({
    where: ledgerOccurredWhere(from, to),
    include: {
      purchaseRequest: { include: { submitter: { select: { name: true } } } },
    },
    orderBy: { occurredAt: "desc" },
  })
  const rows = items.map((item) => {
    const request = item.purchaseRequest
    const budgetAmount = Number(request.budgetAmount)
    const amount = Number(item.amount)
    const variance = checkFinanceVariance({ budgetAmount, amount })
    const closedAt = request.closedAt ?? item.occurredAt
    return {
      id: request.id,
      title: request.title,
      submitterName: request.submitter.name,
      budgetAmount,
      amount,
      varianceAmount: amount - budgetAmount,
      withinBudget: variance === "WITHIN_BUDGET",
      currency: request.currency,
      closedAt: closedAt.toISOString(),
    }
  })
  const totalActual = rows.reduce((sum, row) => sum + row.amount, 0)
  const totalBudget = rows.reduce((sum, row) => sum + row.budgetAmount, 0)
  const overBudgetCount = rows.filter((row) => !row.withinBudget).length
  return {
    items: rows,
    totals: {
      count: rows.length,
      totalActual,
      totalBudget,
      overBudgetCount,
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
