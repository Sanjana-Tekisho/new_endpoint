-- ─── RLS for tables added in V10–V16 (missed in original V3 policy sweep) ────

ALTER TABLE "organisation_department"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "patient_consent"                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE "patient_communication_preference" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "queue_entry"                      ENABLE ROW LEVEL SECURITY;
ALTER TABLE "notification_channel_config"      ENABLE ROW LEVEL SECURITY;
ALTER TABLE "notification_event_rule"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "patient_verification"             ENABLE ROW LEVEL SECURITY;

-- Tables with direct organisation_id column
CREATE POLICY org_isolation ON "organisation_department"
  USING      (organisation_id = current_org_id())
  WITH CHECK (organisation_id = current_org_id());

CREATE POLICY org_isolation ON "patient_consent"
  USING      (organisation_id = current_org_id())
  WITH CHECK (organisation_id = current_org_id());

CREATE POLICY org_isolation ON "patient_communication_preference"
  USING      (organisation_id = current_org_id())
  WITH CHECK (organisation_id = current_org_id());

CREATE POLICY org_isolation ON "queue_entry"
  USING      (organisation_id = current_org_id())
  WITH CHECK (organisation_id = current_org_id());

CREATE POLICY org_isolation ON "notification_channel_config"
  USING      (organisation_id = current_org_id())
  WITH CHECK (organisation_id = current_org_id());

CREATE POLICY org_isolation ON "notification_event_rule"
  USING      (organisation_id = current_org_id())
  WITH CHECK (organisation_id = current_org_id());

-- patient_verification: no organisation_id — traverse via patient
CREATE POLICY org_isolation ON "patient_verification"
  USING (
    patient_id IN (
      SELECT id FROM patient
      WHERE organisation_id = current_org_id()
    )
  )
  WITH CHECK (
    patient_id IN (
      SELECT id FROM patient
      WHERE organisation_id = current_org_id()
    )
  );
