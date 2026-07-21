-- V7: Location break hours
-- Recurring intra-day break windows for a clinic location (e.g. lunch 12:00–13:00).
-- Multiple breaks per day are supported. Soft-deleted via is_active.

CREATE TABLE IF NOT EXISTS "location_break_hours" (
	"id"              UUID         NOT NULL,
	"organisation_id" UUID         NOT NULL,
	"day_of_week"     VARCHAR(3)   NOT NULL
	                               CHECK (day_of_week IN ('MON','TUE','WED','THU','FRI','SAT','SUN')),
	"starts_at"       TIME         NOT NULL,
	"ends_at"         TIME         NOT NULL,
	"label"           VARCHAR(100),
	"is_active"       BOOLEAN      NOT NULL DEFAULT TRUE,
	"created_at"      TIMESTAMPTZ  NOT NULL,
	"created_by"      UUID         NOT NULL,
	"updated_at"      TIMESTAMPTZ,
	"updated_by"      UUID,
	PRIMARY KEY ("id"),
	CONSTRAINT chk_break_time_order CHECK (starts_at < ends_at)
);




-- ─── Foreign key ──────────────────────────────────────────────────────────────

ALTER TABLE "location_break_hours"
ADD FOREIGN KEY ("organisation_id") REFERENCES "organisation"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;




-- ─── Index for look-up by location + day ──────────────────────────────────────

CREATE INDEX idx_location_break_hours_org_day
  ON "location_break_hours" ("organisation_id", "day_of_week")
  WHERE "is_active" = TRUE;




-- ─── Row-Level Security ────────────────────────────────────────────────────────

ALTER TABLE "location_break_hours" ENABLE ROW LEVEL SECURITY;

CREATE POLICY org_isolation ON "location_break_hours"
  USING      (organisation_id = current_org_id())
  WITH CHECK (organisation_id = current_org_id());
