-- Over-budget stays in VARIANCE_REVIEW until Boss and Finance Manager both acknowledge.
CREATE TYPE "VarianceResult" AS ENUM ('WITHIN_BUDGET', 'OVER_BUDGET');

ALTER TABLE "PurchaseRequest" ADD COLUMN "varianceResult" "VarianceResult",
ADD COLUMN "bossVarianceAcknowledgedAt" TIMESTAMP(3),
ADD COLUMN "bossVarianceNote" TEXT,
ADD COLUMN "financeVarianceAcknowledgedAt" TIMESTAMP(3),
ADD COLUMN "financeVarianceNote" TEXT;
