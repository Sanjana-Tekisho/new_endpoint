-- V4: Location operating hours and closure dates
-- Adds clinic-level weekly schedule and holiday/closure management.
-- Both tables are scoped to organisation_id and covered by RLS.

CREATE TABLE IF NOT EXISTS "location_operating_hours" (
	"id"              UUID         NOT NULL,
	"organisation_id" UUID         NOT NULL,
	"day_of_week"     VARCHAR(3)   NOT NULL CHECK(day_of_week IN ('MON','TUE','WED','THU','FRI','SAT','SUN')),
	"opens_at"        TIME         NOT NULL,
	"closes_at"       TIME         NOT NULL,
	"is_active"       BOOLEAN      NOT NULL DEFAULT TRUE,
	"created_at"      TIMESTAMPTZ  NOT NULL,
	"created_by"      UUID         NOT NULL,
	"updated_at"      TIMESTAMPTZ,
	"updated_by"      UUID,
	PRIMARY KEY ("id"),
	CONSTRAINT chk_operating_hours_order CHECK (opens_at < closes_at),
	CONSTRAINT uq_location_day UNIQUE (organisation_id, day_of_week)
);




CREATE TABLE IF NOT EXISTS "location_closure" (
	"id"              UUID         NOT NULL,
	"organisation_id" UUID         NOT NULL,
	"date"            DATE         NOT NULL,
	"reason"          VARCHAR(255),
	"closure_type"    VARCHAR(20)  NOT NULL DEFAULT 'scheduled'
	                               CHECK(closure_type IN ('public_holiday','emergency','scheduled')),
	"created_at"      TIMESTAMPTZ  NOT NULL,
	"created_by"      UUID         NOT NULL,
	PRIMARY KEY ("id")
);




-- ─── Foreign keys ─────────────────────────────────────────────────────────────

ALTER TABLE "location_operating_hours"
ADD FOREIGN KEY ("organisation_id") REFERENCES "organisation"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE "location_closure"
ADD FOREIGN KEY ("organisation_id") REFERENCES "organisation"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;




-- ─── Row-Level Security ────────────────────────────────────────────────────────

ALTER TABLE "location_operating_hours" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "location_closure"         ENABLE ROW LEVEL SECURITY;

CREATE POLICY org_isolation ON "location_operating_hours"
  USING      (organisation_id = current_org_id())
  WITH CHECK (organisation_id = current_org_id());

CREATE POLICY org_isolation ON "location_closure"
  USING      (organisation_id = current_org_id())
  WITH CHECK (organisation_id = current_org_id());
