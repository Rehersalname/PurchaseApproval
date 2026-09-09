export type VarianceResult = "WITHIN_BUDGET" | "OVER_BUDGET"

export interface VarianceInput {
  budgetAmount: number
  amount: number
}

export function checkFinanceVariance(input: VarianceInput): VarianceResult {
  const budget = toCents(input.budgetAmount)
  const actual = toCents(input.amount)
  return actual <= budget ? "WITHIN_BUDGET" : "OVER_BUDGET"
}

function toCents(value: number): number {
  if (!Number.isFinite(value)) {
    throw new Error("INVALID_MONEY")
  }
  if (value < 0) {
    throw new Error("NEGATIVE_MONEY")
  }
  return Math.round(value * 100)
}
