-- CreateTable
CREATE TABLE "PurchaseNumberCounter" (
    "dateKey" TEXT NOT NULL,
    "last" INTEGER NOT NULL,

    CONSTRAINT "PurchaseNumberCounter_pkey" PRIMARY KEY ("dateKey")
);

-- AlterTable
ALTER TABLE "PurchaseRequest" ADD COLUMN "requestNumber" TEXT;

-- Backfill from createdAt stored as UTC, numbered per Asia/Yangon day.
WITH ranked AS (
    SELECT
        id,
        to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Yangon', 'YYMMDD') AS ymd,
        row_number() OVER (
            PARTITION BY to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Yangon', 'YYMMDD')
            ORDER BY "createdAt" ASC, id ASC
        ) AS seq
    FROM "PurchaseRequest"
)
UPDATE "PurchaseRequest" AS pr
SET "requestNumber" = 'N-' || ranked.ymd || '-' || lpad(ranked.seq::text, 4, '0')
FROM ranked
WHERE pr.id = ranked.id;

INSERT INTO "PurchaseNumberCounter" ("dateKey", "last")
SELECT
    to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Yangon', 'YYMMDD') AS "dateKey",
    COUNT(*)::int AS "last"
FROM "PurchaseRequest"
GROUP BY 1;

ALTER TABLE "PurchaseRequest" ALTER COLUMN "requestNumber" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "PurchaseRequest_requestNumber_key" ON "PurchaseRequest"("requestNumber");
