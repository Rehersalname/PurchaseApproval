-- Shop list for Operation Manager. Backfill existing requests onto Main Shop.
CREATE TABLE "Outlet" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Outlet_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Outlet_name_key" ON "Outlet"("name");

INSERT INTO "Outlet" ("id", "name", "isActive", "createdAt", "updatedAt") VALUES
  ('outlet_main', 'Main Shop', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('outlet_downtown', 'Downtown', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('outlet_north', 'North Branch', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('outlet_south', 'South Branch', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

ALTER TABLE "PurchaseRequest" ADD COLUMN "outletId" TEXT;

UPDATE "PurchaseRequest" SET "outletId" = 'outlet_main' WHERE "outletId" IS NULL;

ALTER TABLE "PurchaseRequest" ALTER COLUMN "outletId" SET NOT NULL;

CREATE INDEX "PurchaseRequest_outletId_idx" ON "PurchaseRequest"("outletId");

ALTER TABLE "PurchaseRequest" ADD CONSTRAINT "PurchaseRequest_outletId_fkey"
  FOREIGN KEY ("outletId") REFERENCES "Outlet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Outlet" ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  role_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated']
  LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      EXECUTE format('REVOKE ALL ON TABLE "Outlet" FROM %I', role_name);
    END IF;
  END LOOP;
END $$;
