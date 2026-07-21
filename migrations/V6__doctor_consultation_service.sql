-- V6: Doctor–Consultation Service mapping
-- Records which doctors offer which consultation services at a given organisation
-- (location). Soft-deleted via is_active rather than hard delete so audit trails
-- are preserved. The combination (doctor_id, consultation_service_id, organisation_id)
-- is logically unique for active rows — enforced at the application layer.

CREATE TABLE IF NOT EXISTS "doctor_consultation_service" (
	"id"                      UUID        NOT NULL,
	"doctor_id"               UUID        NOT NULL,
	"consultation_service_id" UUID        NOT NULL,
	"organisation_id"         UUID        NOT NULL,
	"is_active"               BOOLEAN     NOT NULL DEFAULT TRUE,
	"created_at"              TIMESTAMPTZ NOT NULL,
	"created_by"              UUID        NOT NULL,
	PRIMARY KEY ("id")
);




-- ─── Foreign keys ─────────────────────────────────────────────────────────────

ALTER TABLE "doctor_consultation_service"
ADD FOREIGN KEY ("doctor_id") REFERENCES "doctor"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE "doctor_consultation_service"
ADD FOREIGN KEY ("consultation_service_id") REFERENCES "consultation_service"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE "doctor_consultation_service"
ADD FOREIGN KEY ("organisation_id") REFERENCES "organisation"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;




-- ─── Index for common look-up patterns ────────────────────────────────────────

CREATE INDEX idx_dcs_service_org
  ON "doctor_consultation_service" ("consultation_service_id", "organisation_id")
  WHERE "is_active" = TRUE;

CREATE INDEX idx_dcs_doctor_org
  ON "doctor_consultation_service" ("doctor_id", "organisation_id")
  WHERE "is_active" = TRUE;




-- ─── Row-Level Security ────────────────────────────────────────────────────────

ALTER TABLE "doctor_consultation_service" ENABLE ROW LEVEL SECURITY;

CREATE POLICY org_isolation ON "doctor_consultation_service"
  USING      (organisation_id = current_org_id())
  WITH CHECK (organisation_id = current_org_id());
