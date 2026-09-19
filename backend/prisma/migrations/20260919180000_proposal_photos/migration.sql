-- Optional quote / item photos on the Operation Manager proposal.
CREATE TABLE "ProposalPhoto" (
    "id" TEXT NOT NULL,
    "purchaseRequestId" TEXT NOT NULL,
    "storedName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "downloadName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProposalPhoto_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProposalPhoto_purchaseRequestId_sortOrder_key" ON "ProposalPhoto"("purchaseRequestId", "sortOrder");

CREATE INDEX "ProposalPhoto_purchaseRequestId_idx" ON "ProposalPhoto"("purchaseRequestId");

ALTER TABLE "ProposalPhoto" ADD CONSTRAINT "ProposalPhoto_purchaseRequestId_fkey"
  FOREIGN KEY ("purchaseRequestId") REFERENCES "PurchaseRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ProposalPhoto" ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  role_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated']
  LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      EXECUTE format('REVOKE ALL ON TABLE "ProposalPhoto" FROM %I', role_name);
    END IF;
  END LOOP;
END $$;
