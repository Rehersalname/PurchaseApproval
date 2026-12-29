-- Rename the system variance status. Historical init migration stays as-is.
ALTER TYPE "PurchaseRequestStatus" RENAME VALUE 'FINANCE_REVIEW' TO 'VARIANCE_REVIEW';
