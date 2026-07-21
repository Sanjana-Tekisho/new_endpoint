-- V9: Add override_type and reason columns to availability
-- Completes the partial leave/unavailability override support (SOW gap).
-- The isAvailable=false flag was already the override mechanism; these two
-- nullable columns let callers record WHY a slot is blocked without a
-- separate table.

ALTER TABLE "availability"
  ADD COLUMN IF NOT EXISTS "override_type" VARCHAR(20)
    CHECK (override_type IN ('leave','training','personal','admin','other')),
  ADD COLUMN IF NOT EXISTS "reason" VARCHAR(500);
