-- Close PostgREST/anon access to Prisma tables. The Express API connects as
-- the table owner (or a superuser) and still bypasses RLS. Do not FORCE RLS
-- and do not add policies for anon or authenticated.
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PurchaseRequest" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Receipt" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PurchaseRequestEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Notification" ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  role_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated']
  LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      EXECUTE format('REVOKE ALL ON TABLE "User", "PurchaseRequest", "Receipt", "PurchaseRequestEvent", "Notification" FROM %I', role_name);
    END IF;
  END LOOP;
END $$;
