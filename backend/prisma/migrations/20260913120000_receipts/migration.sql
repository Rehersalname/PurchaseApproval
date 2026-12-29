-- CreateTable
CREATE TABLE "Receipt" (
    "id" TEXT NOT NULL,
    "purchaseRequestId" TEXT NOT NULL,
    "storedName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "downloadName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Receipt_pkey" PRIMARY KEY ("id")
);

-- Migrate existing single-receipt columns
INSERT INTO "Receipt" ("id", "purchaseRequestId", "storedName", "mimeType", "sortOrder", "downloadName", "createdAt")
SELECT
    'rcp_' || "id",
    "id",
    "receiptUrl",
    COALESCE("receiptMimeType", 'image/jpeg'),
    1,
    'receipt_' || "id" || '_001.jpg',
    CURRENT_TIMESTAMP
FROM "PurchaseRequest"
WHERE "receiptUrl" IS NOT NULL;

-- AlterTable
ALTER TABLE "PurchaseRequest" DROP COLUMN "receiptUrl",
DROP COLUMN "receiptMimeType",
DROP COLUMN "receiptOriginalName";

-- CreateIndex
CREATE UNIQUE INDEX "Receipt_purchaseRequestId_sortOrder_key" ON "Receipt"("purchaseRequestId", "sortOrder");

-- CreateIndex
CREATE INDEX "Receipt_purchaseRequestId_idx" ON "Receipt"("purchaseRequestId");

-- AddForeignKey
ALTER TABLE "Receipt" ADD CONSTRAINT "Receipt_purchaseRequestId_fkey" FOREIGN KEY ("purchaseRequestId") REFERENCES "PurchaseRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
