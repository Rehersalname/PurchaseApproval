-- Testing data may be wiped. Rebuild role and status enums for the
-- Operation Manager → Boss → Finance Manager → Purchasing flowchart.
DELETE FROM "Notification";
DELETE FROM "PurchaseRequestEvent";
DELETE FROM "Receipt";
DELETE FROM "PurchaseRequest";

ALTER TABLE "User" ALTER COLUMN "role" DROP DEFAULT;

CREATE TYPE "Role_new" AS ENUM (
  'OPERATION_MANAGER',
  'BOSS',
  'FINANCE_MANAGER',
  'PURCHASING',
  'ADMIN'
);

ALTER TABLE "User" ALTER COLUMN "role" TYPE "Role_new" USING (
  CASE "role"::text
    WHEN 'BUYER' THEN 'OPERATION_MANAGER'
    WHEN 'MANAGER' THEN 'FINANCE_MANAGER'
    ELSE "role"::text
  END
)::"Role_new";

DROP TYPE "Role";
ALTER TYPE "Role_new" RENAME TO "Role";

ALTER TABLE "User" ALTER COLUMN "role" SET DEFAULT 'OPERATION_MANAGER';

CREATE TYPE "PurchaseRequestStatus_new" AS ENUM (
  'SUBMITTED',
  'PENDING_BOSS',
  'PENDING_FINANCE',
  'APPROVED_READY',
  'RECEIPT_LOGGED',
  'VARIANCE_REVIEW',
  'CLOSED'
);

ALTER TABLE "PurchaseRequest" ALTER COLUMN "status" DROP DEFAULT;

ALTER TABLE "PurchaseRequest" ALTER COLUMN "status" TYPE "PurchaseRequestStatus_new" USING (
  CASE "status"::text
    WHEN 'PENDING_MANAGER' THEN 'PENDING_BOSS'
    WHEN 'MANUAL_REVIEW' THEN 'SUBMITTED'
    ELSE "status"::text
  END
)::"PurchaseRequestStatus_new";

ALTER TABLE "PurchaseRequestEvent" ALTER COLUMN "fromStatus" TYPE "PurchaseRequestStatus_new" USING (
  CASE "fromStatus"::text
    WHEN 'PENDING_MANAGER' THEN 'PENDING_BOSS'
    WHEN 'MANUAL_REVIEW' THEN 'SUBMITTED'
    ELSE "fromStatus"::text
  END
)::"PurchaseRequestStatus_new";

ALTER TABLE "PurchaseRequestEvent" ALTER COLUMN "toStatus" TYPE "PurchaseRequestStatus_new" USING (
  CASE "toStatus"::text
    WHEN 'PENDING_MANAGER' THEN 'PENDING_BOSS'
    WHEN 'MANUAL_REVIEW' THEN 'SUBMITTED'
    ELSE "toStatus"::text
  END
)::"PurchaseRequestStatus_new";

DROP TYPE "PurchaseRequestStatus";
ALTER TYPE "PurchaseRequestStatus_new" RENAME TO "PurchaseRequestStatus";

ALTER TABLE "PurchaseRequest" ALTER COLUMN "status" SET DEFAULT 'SUBMITTED';
