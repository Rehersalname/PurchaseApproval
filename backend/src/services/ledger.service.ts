import type { Prisma } from "@prisma/client"
import { prisma } from "../db/prisma"
import { HttpError } from "../utils/http-error"

export async function postCloseToLedger(
  tx: Prisma.TransactionClient,
  purchaseRequest: {
    id: string
    title: string
    amount: Prisma.Decimal | null
    closedAt: Date | null
  },
): Promise<void> {
  const existing = await tx.ledgerEntry.findUnique({
    where: { purchaseRequestId: purchaseRequest.id },
  })
  if (existing) {
    return
  }
  if (purchaseRequest.amount === null) {
    throw new HttpError(500, "INTERNAL_ERROR")
  }

  const cash = await tx.financialAccount.findFirst({
    where: { isDefaultCash: true },
  })
  const expense = await tx.financialAccount.findFirst({
    where: { kind: "EXPENSE" },
  })
  if (!cash || !expense) {
    throw new HttpError(500, "INTERNAL_ERROR")
  }

  await tx.ledgerEntry.create({
    data: {
      purchaseRequestId: purchaseRequest.id,
      debitAccountId: expense.id,
      creditAccountId: cash.id,
      amount: purchaseRequest.amount,
      occurredAt: purchaseRequest.closedAt ?? new Date(),
      description: `Purchase ${purchaseRequest.title}`,
    },
  })
}

export async function ensureDefaultAccounts(): Promise<void> {
  const count = await prisma.financialAccount.count()
  if (count > 0) {
    return
  }
  await prisma.financialAccount.createMany({
    data: [
      { name: "Cash", kind: "CASH", isDefaultCash: true, openingBalance: 0 },
      {
        name: "Cash Equivalents",
        kind: "CASH_EQUIVALENT",
        isDefaultCash: false,
        openingBalance: 0,
      },
      {
        name: "Purchases",
        kind: "EXPENSE",
        isDefaultCash: false,
        openingBalance: 0,
      },
    ],
  })
}
