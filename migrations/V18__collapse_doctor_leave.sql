-- V18: Collapse doctor_leave into availability overrides
-- Leave requests are now represented as grouped availability rows (is_available=false,
-- override_type='leave') sharing a leave_group_id, removing the need for a separate table.

ALTER TABLE "availability"
  ADD COLUMN IF NOT EXISTS "leave_group_id" UUID,
  ADD COLUMN IF NOT EXISTS "leave_type"     VARCHAR(20)
    CHECK (leave_type IN ('sick_leave','annual_leave','emergency','conference','other')),
  ADD COLUMN IF NOT EXISTS "leave_status"   VARCHAR(10)
    CHECK (leave_status IN ('pending','approved','rejected','cancelled')),
  ADD COLUMN IF NOT EXISTS "approved_by"    UUID,
  ADD COLUMN IF NOT EXISTS "approved_at"    TIMESTAMPTZ;

-- Fast lookup by leave group (approve/cancel operations update all rows in a group)
CREATE INDEX IF NOT EXISTS idx_availability_leave_group
  ON "availability" ("leave_group_id")
  WHERE leave_group_id IS NOT NULL;

DROP TABLE IF EXISTS "doctor_leave";
