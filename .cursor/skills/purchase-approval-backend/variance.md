# Variance check

Isolate the variance check into a standalone, pure utility function and write comprehensive unit tests for both 'Within Budget' and 'Over Budget' scenarios.

## Function

File: `backend/src/domain/variance.ts`.

No Prisma, no HTTP, no `Date.now()`, no mutation of inputs.

```ts
export type VarianceResult = "WITHIN_BUDGET" | "OVER_BUDGET"

export interface VarianceInput {
  budgetAmount: number
  amount: number
}

export function checkVariance(input: VarianceInput): VarianceResult {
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
```

**Within Budget:** `amount <= budgetAmount` (equality is within).  
**Over Budget:** `amount > budgetAmount`. This only routes approval: within → `CLOSED`; over → stay `VARIANCE_REVIEW` (keep amount and receipts) until Boss and Finance Manager both Acknowledge → `CLOSED`. It does **not** post cash or a ledger. There is no Manager manual-close step and no Operation Manager restart for over-budget after receipt.

The receipt **service** is the only caller of `checkVariance`. Do not duplicate `if (actual > budget)` in the service. On over-budget, **keep** `amount` and `Receipt` rows; **keep** `ProposalPhoto` rows.

## Unit tests (`tests/unit/variance.test.ts`)

Do not mock anything. Do not import Prisma.

**Within Budget**

- `amount` strictly less than `budgetAmount` (e.g. 80 vs 100)
- equality (100 vs 100)
- both zero
- two-decimal money that is equal after cents rounding (10.1 vs 10.10)
- tiny under (99.995 vs 100.00) if rounding makes them equal — assert the cents rule explicitly

**Over Budget**

- strictly greater (100.01 vs 100)
- large over (500 vs 100)
- zero budget and positive amount (1 vs 0)
- 10.10 vs 10.1 only if cents differ; if they round equal, that case belongs in Within

**Invalid (throw `INVALID_MONEY` or `NEGATIVE_MONEY`)**

- `NaN`, `Infinity`, `-Infinity` on either field
- negative `budgetAmount` or `amount`

Do not treat these throws as HTTP; the service may wrap them as `422 VALIDATION_ERROR` if they somehow reach it. Validators should already reject negatives.

## Integration (service)

`tests/integration/purchase-flow.test.ts`: as `PURCHASING`, log a receipt under budget (multipart photo + `amount`) → status `CLOSED`; over budget → stay `VARIANCE_REVIEW` with receipts kept and `proposalPhotos` preserved; Boss then Finance (or reverse) `POST .../variance-acknowledge` → `CLOSED`. Missing file or `text/plain` → 422. Assert both numeric cases, not by spying (optional spy is allowed but not required).
