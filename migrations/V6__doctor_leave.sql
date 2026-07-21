-- V8: Doctor leave / unavailability management
-- Dedicated leave records with type, date range, approval status, and audit trail.
-- Replaces the coarse isAvailable boolean on individual availability rows for
-- multi-day / full-day absence scenarios (SOW §6.x leave management gap).

CREATE TABLE IF NOT EXISTS "doctor_leave" (
	"id"              UUID         NOT NULL,
	"doctor_id"       UUID         NOT NULL,
	"organisation_id" UUID         NOT NULL,
	"start_date"      DATE         NOT NULL,
	"end_date"        DATE         NOT NULL,
	"leave_type"      VARCHAR(20)  NOT NULL
	                               CHECK (leave_type IN ('sick_leave','annual_leave','emergency','conference','other')),
	"reason"          VARCHAR(500),
	"status"          VARCHAR(10)  NOT NULL DEFAULT 'pending'
	                               CHECK (status IN ('pending','approved','rejected','cancelled')),
	"approved_by"     UUID,
	"approved_at"     TIMESTAMPTZ,
	"created_at"      TIMESTAMPTZ  NOT NULL,
	"created_by"      UUID         NOT NULL,
	"updated_at"      TIMESTAMPTZ,
	"updated_by"      UUID,
	PRIMARY KEY ("id"),
	CONSTRAINT chk_leave_date_order CHECK (start_date <= end_date)
);




-- ─── Foreign keys ─────────────────────────────────────────────────────────────

ALTER TABLE "doctor_leave"
ADD FOREIGN KEY ("doctor_id") REFERENCES "doctor"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE "doctor_leave"
ADD FOREIGN KEY ("organisation_id") REFERENCES "organisation"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;




-- ─── Indexes for common queries ────────────────────────────────────────────────

-- Look up all leave for a doctor in a date range (availability check)
CREATE INDEX idx_doctor_leave_doctor_dates
  ON "doctor_leave" ("doctor_id", "start_date", "end_date")
  WHERE "status" NOT IN ('rejected', 'cancelled');

-- Admin view: all pending leave for an organisation
CREATE INDEX idx_doctor_leave_org_status
  ON "doctor_leave" ("organisation_id", "status");




-- ─── Row-Level Security ────────────────────────────────────────────────────────

ALTER TABLE "doctor_leave" ENABLE ROW LEVEL SECURITY;

CREATE POLICY org_isolation ON "doctor_leave"
  USING      (organisation_id = current_org_id())
  WITH CHECK (organisation_id = current_org_id());
