-- PurchaseNumberCounter was added after the first RLS migration.
-- Enable RLS and grant no policies, so PostgREST anon/authenticated cannot
-- read or write it. Prisma connects as the table owner and still bypasses RLS.
-- Do not FORCE ROW LEVEL SECURITY.

ALTER TABLE "PurchaseNumberCounter" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Outlet" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PurchaseRequest" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Receipt" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ProposalPhoto" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PurchaseRequestEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Notification" ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  role_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated']
  LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      EXECUTE format(
        'REVOKE ALL ON TABLE "PurchaseNumberCounter", "User", "Outlet", "PurchaseRequest", "Receipt", "ProposalPhoto", "PurchaseRequestEvent", "Notification" FROM %I',
        role_name
      );
    END IF;
  END LOOP;
END $$;
