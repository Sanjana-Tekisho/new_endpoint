-- V5: Consultation Service master data
-- Org-level configuration for types of consultations offered (SOW §6.3).
-- Each record defines what a patient can book: name, duration, appointment type,
-- and optional department linkage.

CREATE TABLE IF NOT EXISTS "consultation_service" (
	"id"               UUID         NOT NULL,
	"organisation_id"  UUID         NOT NULL,
	"department_id"    UUID,
	"name"             VARCHAR(100) NOT NULL,
	"description"      VARCHAR(4000),
	"duration_minutes" INTEGER      NOT NULL,
	"appointment_type" VARCHAR(10)  NOT NULL DEFAULT 'both'
	                                CHECK(appointment_type IN ('online','in_person','both')),
	"is_active"        BOOLEAN      NOT NULL DEFAULT TRUE,
	"created_at"       TIMESTAMPTZ  NOT NULL,
	"created_by"       UUID         NOT NULL,
	"updated_at"       TIMESTAMPTZ,
	"updated_by"       UUID,
	PRIMARY KEY ("id"),
	CONSTRAINT chk_duration_positive CHECK (duration_minutes > 0)
);




-- ─── Foreign keys ─────────────────────────────────────────────────────────────

ALTER TABLE "consultation_service"
ADD FOREIGN KEY ("organisation_id") REFERENCES "organisation"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;

-- department_id is nullable — some services span multiple departments
ALTER TABLE "consultation_service"
ADD FOREIGN KEY ("department_id") REFERENCES "department"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;




-- ─── Row-Level Security ────────────────────────────────────────────────────────

ALTER TABLE "consultation_service" ENABLE ROW LEVEL SECURITY;

CREATE POLICY org_isolation ON "consultation_service"
  USING      (organisation_id = current_org_id())
  WITH CHECK (organisation_id = current_org_id());
