CREATE TABLE IF NOT EXISTS "user" (
	"id" UUID NOT NULL,
	"first_name" VARCHAR(25) NOT NULL,
	"last_name" VARCHAR(25),
	"country_code" VARCHAR(5) NOT NULL,
	"phone_number" VARCHAR(15),
	"email" VARCHAR(100),
	"address_line1" VARCHAR(255),
	"address_line2" VARCHAR(255),
	"created_at" TIMESTAMPTZ NOT NULL,
	"created_by" UUID NOT NULL,
	"is_active" BOOLEAN,
	"pin_code" VARCHAR(255),
	PRIMARY KEY("id")
);




CREATE TABLE IF NOT EXISTS "role" (
	"id" UUID NOT NULL,
	"name" VARCHAR(25),
	"created_at" TIMESTAMPTZ NOT NULL,
	"created_by" UUID NOT NULL,
	"updated_at" TIMESTAMPTZ,
	"updated_by" UUID,
	"is_active" BOOLEAN,
	PRIMARY KEY("id")
);




CREATE TABLE IF NOT EXISTS "permission" (
	"id" UUID NOT NULL,
	"feature" VARCHAR(100) NOT NULL,
	"operation" VARCHAR(10) CHECK(operation in('write','read')),
	"created_by" UUID NOT NULL,
	"created_at" TIMESTAMPTZ NOT NULL,
	PRIMARY KEY("id")
);




CREATE TABLE IF NOT EXISTS "role_permission" (
	"id" UUID NOT NULL,
	"permission_id" UUID NOT NULL,
	"user_role_id" UUID NOT NULL,
	"created_at" TIMESTAMPTZ NOT NULL,
	"created_by" UUID NOT NULL,
	"updated_at" TIMESTAMPTZ,
	"updated_by" UUID,
	"is_active" BOOLEAN NOT NULL,
	PRIMARY KEY("id")
);




CREATE TABLE IF NOT EXISTS "user_role" (
	"id" UUID NOT NULL,
	"user_id" UUID NOT NULL,
	"role_id" UUID NOT NULL,
	"organisation_id" UUID NOT NULL,
	"created_at" TIMESTAMPTZ NOT NULL,
	"created_by" UUID NOT NULL,
	"updated_at" TIMESTAMPTZ,
	"updated_by" UUID,
	"is_active" BOOLEAN NOT NULL,
	PRIMARY KEY("id")
);




CREATE TABLE IF NOT EXISTS "organisation" (
	"id" UUID NOT NULL,
	"tenant_id" UUID NOT NULL,
	"name" VARCHAR(25) NOT NULL,
	"city" VARCHAR(255) NOT NULL,
	"state" VARCHAR(255) NOT NULL,
	"country" VARCHAR(255) NOT NULL,
	"email" VARCHAR(100) NOT NULL,
	"phone_number" VARCHAR(15) NOT NULL,
	"pin_code" VARCHAR(255) NOT NULL,
	"branding" JSONB NOT NULL,
	"description" VARCHAR(4000),
	"display_name" VARCHAR(50) NOT NULL,
	"is_active" BOOLEAN NOT NULL,
	"created_at" TIMESTAMPTZ NOT NULL,
	"created_by" UUID NOT NULL,
	"updated_by" UUID,
	"updated_at" TIMESTAMPTZ,
	PRIMARY KEY("id")
);




CREATE TABLE IF NOT EXISTS "department" (
	"id" UUID NOT NULL,
	"name" VARCHAR(15) NOT NULL,
	"is_active" BOOLEAN NOT NULL,
	"created_at" TIMESTAMPTZ NOT NULL,
	"created_by" UUID NOT NULL,
	"updated_at" TIMESTAMPTZ,
	"updated_by" UUID,
	PRIMARY KEY("id")
);




CREATE TABLE IF NOT EXISTS "doctor" (
	"id" UUID NOT NULL,
	"user_id" UUID NOT NULL,
	"qualification" JSONB,
	"description" VARCHAR(4000),
	"is_active" BOOLEAN NOT NULL,
	"created_at" TIMESTAMPTZ NOT NULL,
	"created_by" UUID NOT NULL,
	"updated_at" TIMESTAMPTZ,
	"updated_by" UUID,
	PRIMARY KEY("id")
);




CREATE TABLE IF NOT EXISTS "doctor_department" (
	"id" UUID NOT NULL,
	"department_id" UUID NOT NULL,
	"doctor_id" UUID NOT NULL,
	"organisation_id" UUID NOT NULL,
	"is_active" BOOLEAN NOT NULL,
	"created_at" TIMESTAMPTZ NOT NULL,
	"created_by" UUID NOT NULL,
	"updated_at" TIMESTAMPTZ,
	"updated_by" UUID,
	PRIMARY KEY("id")
);




CREATE TABLE IF NOT EXISTS "patient" (
	"id" UUID NOT NULL,
	"user_id" UUID NOT NULL,
	"organisation_id" UUID NOT NULL,
	"name" VARCHAR(100) NOT NULL,
	"email" VARCHAR(100) NOT NULL,
	"phone_number" VARCHAR(15) NOT NULL,
	"dob" DATE NOT NULL,
	"gender" VARCHAR(255) NOT NULL CHECK(gender in('male','female','other')),
	"last_visited" DATE NOT NULL,
	"created_at" TIMESTAMPTZ NOT NULL,
	"created_by" UUID NOT NULL,
	"updated_at" TIMESTAMPTZ,
	"updated_by" UUID,
	PRIMARY KEY("id")
);




CREATE TABLE IF NOT EXISTS "booking" (
	"id" UUID NOT NULL,
	"patient_id" UUID NOT NULL,
	"availability_id" UUID NOT NULL,
	"source" VARCHAR(10) NOT NULL CHECK(source in('voice_agent','whatsapp','chatbot','web','walk_in')),
	"status" BOOLEAN NOT NULL,
	"is_visited" BOOLEAN NOT NULL,
	"concern" VARCHAR(255),
	"remarks" VARCHAR(500),
	"created_at" TIMESTAMPTZ NOT NULL,
	"created_by" UUID NOT NULL,
	"updated_at" TIMESTAMPTZ,
	"updated_by" UUID,
	PRIMARY KEY("id")
);




CREATE TABLE IF NOT EXISTS "availability" (
	"id" UUID NOT NULL,
	"doctor_department_id" UUID NOT NULL,
	"date" DATE NOT NULL,
	"start_time" TIME NOT NULL,
	"end_time" TIME NOT NULL,
	"is_available" BOOLEAN NOT NULL,
	"created_at" TIMESTAMPTZ NOT NULL,
	"created_by" UUID NOT NULL,
	"updated_at" TIMESTAMPTZ,
	"updated_by" UUID,
	PRIMARY KEY("id")
);




CREATE TABLE IF NOT EXISTS "chat_log" (
	"id" UUID NOT NULL,
	"booking_id" UUID NOT NULL,
	"provider_type" VARCHAR(15) NOT NULL,
	"booking_type" VARCHAR(10) NOT NULL CHECK(booking_type in('booking','enquiry')),
	"source" VARCHAR(10) NOT NULL CHECK(source in('voice_agent','whatsapp','chatbot','web','walk_in')),
	"message_content" JSONB NOT NULL,
	"message_status" VARCHAR(20) NOT NULL CHECK(message_status IN('sent','failed','pending','answered','not-answered','rejected')),
	"message_type" VARCHAR(10) NOT NULL CHECK(message_type in ('inbound','outbound')),
	"created_at" TIMESTAMPTZ,
	"created_by" UUID,
	PRIMARY KEY("id")
);




CREATE TABLE IF NOT EXISTS "audit_header" (
	"id" UUID NOT NULL,
	"organisation_id" UUID NOT NULL,
	"table_name" VARCHAR(25) NOT NULL,
	"created_at" TIMESTAMPTZ NOT NULL,
	"created_by" UUID NOT NULL,
	PRIMARY KEY("id")
);




CREATE TABLE IF NOT EXISTS "audit_detail" (
	"id" UUID NOT NULL,
	"audit_header_id" UUID NOT NULL,
	"column_name" VARCHAR(25) NOT NULL,
	"previous_value" VARCHAR(25) NOT NULL,
	"new_value" VARCHAR(25) NOT NULL,
	"created_at" TIMESTAMPTZ NOT NULL,
	"created_by" UUID NOT NULL,
	PRIMARY KEY("id")
);




CREATE TABLE IF NOT EXISTS "enquiry" (
	"id" UUID NOT NULL,
	"patient_id" UUID,
	"source" VARCHAR(10) NOT NULL CHECK(source in('voice_agent','whatsapp','chatbot','web','walk_in')),
	"concern" VARCHAR(255),
	"remarks" VARCHAR(500),
	"created_at" TIMESTAMPTZ NOT NULL,
	"created_by" UUID NOT NULL,
	PRIMARY KEY("id")
);




CREATE TABLE IF NOT EXISTS "template" (
	"id" UUID NOT NULL,
	"organisation_id" UUID,
	"name" VARCHAR(25) NOT NULL,
	"category" VARCHAR(255) NOT NULL,
	"template_id" VARCHAR(255) NOT NULL,
	"status" VARCHAR(15) NOT NULL CHECK(status in ('approved','pending','rejected','received','paused','disabled','unsubmitted')),
	"variables" JSONB NOT NULL,
	"body" VARCHAR(255) NOT NULL,
	"created_at" TIMESTAMPTZ NOT NULL,
	"created_by" UUID NOT NULL,
	"updated_at" TIMESTAMPTZ,
	"updated_by" UUID,
	PRIMARY KEY("id")
);



-- user_role → role, user, organisation
ALTER TABLE "user_role"
ADD FOREIGN KEY("role_id") REFERENCES "role"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;
ALTER TABLE "user_role"
ADD FOREIGN KEY("user_id") REFERENCES "user"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;
ALTER TABLE "user_role"
ADD FOREIGN KEY("organisation_id") REFERENCES "organisation"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;

-- role_permission → role_permission, permission
ALTER TABLE "role_permission"
ADD FOREIGN KEY("user_role_id") REFERENCES "user_role"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;
ALTER TABLE "role_permission"
ADD FOREIGN KEY("permission_id") REFERENCES "permission"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;

-- doctor → user
ALTER TABLE "doctor"
ADD FOREIGN KEY("user_id") REFERENCES "user"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;

-- doctor_department → doctor, department, organisation
ALTER TABLE "doctor_department"
ADD FOREIGN KEY("department_id") REFERENCES "department"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;
ALTER TABLE "doctor_department"
ADD FOREIGN KEY("doctor_id") REFERENCES "doctor"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;
ALTER TABLE "doctor_department"
ADD FOREIGN KEY("organisation_id") REFERENCES "organisation"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;

-- patient → user, organisation
ALTER TABLE "patient"
ADD FOREIGN KEY("user_id") REFERENCES "user"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;
ALTER TABLE "patient"
ADD FOREIGN KEY("organisation_id") REFERENCES "organisation"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;

-- availability → doctor_department
ALTER TABLE "availability"
ADD FOREIGN KEY("doctor_department_id") REFERENCES "doctor_department"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;

-- booking → patient, availability
ALTER TABLE "booking"
ADD FOREIGN KEY("patient_id") REFERENCES "patient"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;
ALTER TABLE "booking"
ADD FOREIGN KEY("availability_id") REFERENCES "availability"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;

-- chat_log → booking
ALTER TABLE "chat_log"
ADD FOREIGN KEY("booking_id") REFERENCES "booking"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;

-- audit_detail → audit_header; audit_header → organisation
ALTER TABLE "audit_header"
ADD FOREIGN KEY("organisation_id") REFERENCES "organisation"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;
ALTER TABLE "audit_detail"
ADD FOREIGN KEY("audit_header_id") REFERENCES "audit_header"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;

-- enquiry → patient (nullable — walk-in enquiries have no patient record)
ALTER TABLE "enquiry"
ADD FOREIGN KEY("patient_id") REFERENCES "patient"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;

-- template → organisation (nullable — NULL = global template)
ALTER TABLE "template"
ADD FOREIGN KEY("organisation_id") REFERENCES "organisation"("id")
ON UPDATE NO ACTION ON DELETE NO ACTION;




-- ─── Row-Level Security ────────────────────────────────────────────────────────
-- Application sets: SET SESSION app.current_organisation_id = '<org_uuid>'
-- at the start of every authenticated request (in the JWT guard / middleware).
--
-- Tables with a direct organisation_id column get a simple equality check.
-- Child tables (no organisation_id) traverse to their nearest org-owning parent.
-- role, permission, role_permission, department are global lookup tables — no RLS.
-- audit_header / audit_detail have no org linkage; add organisation_id before
-- enabling RLS on them (tracked as a schema gap — see review notes).

-- ─── Helper ───────────────────────────────────────────────────────────────────
-- Returns NULL (not an error) when app.current_organisation_id is not set.
-- NULL = current_setting() is unset → all comparisons evaluate false → zero rows.

CREATE OR REPLACE FUNCTION current_org_id() RETURNS uuid
  LANGUAGE sql STABLE SECURITY INVOKER AS $$
    SELECT nullif(current_setting('app.current_organisation_id', true), '')::uuid
  $$;

-- ─── Enable RLS ───────────────────────────────────────────────────────────────

ALTER TABLE "organisation"      ENABLE ROW LEVEL SECURITY;
ALTER TABLE "user"              ENABLE ROW LEVEL SECURITY;
ALTER TABLE "user_role"         ENABLE ROW LEVEL SECURITY;
ALTER TABLE "doctor"            ENABLE ROW LEVEL SECURITY;
ALTER TABLE "doctor_department" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "patient"           ENABLE ROW LEVEL SECURITY;
ALTER TABLE "availability"      ENABLE ROW LEVEL SECURITY;
ALTER TABLE "booking"           ENABLE ROW LEVEL SECURITY;
ALTER TABLE "chat_log"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "enquiry"           ENABLE ROW LEVEL SECURITY;
ALTER TABLE "template"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "audit_header"      ENABLE ROW LEVEL SECURITY;
ALTER TABLE "audit_detail"      ENABLE ROW LEVEL SECURITY;

-- ─── Policies: direct organisation_id tables ──────────────────────────────────

-- organisation: tenant root — only the owning org sees its own row
CREATE POLICY org_isolation ON "organisation"
  USING      (id = current_org_id())
  WITH CHECK (id = current_org_id());

-- user_role: has organisation_id directly
CREATE POLICY org_isolation ON "user_role"
  USING      (organisation_id = current_org_id())
  WITH CHECK (organisation_id = current_org_id());

-- doctor_department: has organisation_id directly
CREATE POLICY org_isolation ON "doctor_department"
  USING      (organisation_id = current_org_id())
  WITH CHECK (organisation_id = current_org_id());

-- patient: has organisation_id directly
CREATE POLICY org_isolation ON "patient"
  USING      (organisation_id = current_org_id())
  WITH CHECK (organisation_id = current_org_id());

-- ─── Policies: child tables (traverse to org parent) ──────────────────────────

-- user: no organisation_id column — belong to an org via user_role
CREATE POLICY org_isolation ON "user"
  USING (
    id IN (
      SELECT user_id FROM user_role
      WHERE organisation_id = current_org_id() AND is_active = true
    )
  )
  WITH CHECK (
    id IN (
      SELECT user_id FROM user_role
      WHERE organisation_id = current_org_id() AND is_active = true
    )
  );

-- doctor: no organisation_id — linked via user_id → user_role
CREATE POLICY org_isolation ON "doctor"
  USING (
    user_id IN (
      SELECT user_id FROM user_role
      WHERE organisation_id = current_org_id() AND is_active = true
    )
  )
  WITH CHECK (
    user_id IN (
      SELECT user_id FROM user_role
      WHERE organisation_id = current_org_id() AND is_active = true
    )
  );

-- availability: no organisation_id — linked via doctor_department
CREATE POLICY org_isolation ON "availability"
  USING (
    doctor_department_id IN (
      SELECT id FROM doctor_department WHERE organisation_id = current_org_id()
    )
  )
  WITH CHECK (
    doctor_department_id IN (
      SELECT id FROM doctor_department WHERE organisation_id = current_org_id()
    )
  );

-- booking: no organisation_id — linked via patient
CREATE POLICY org_isolation ON "booking"
  USING (
    patient_id IN (
      SELECT id FROM patient WHERE organisation_id = current_org_id()
    )
  )
  WITH CHECK (
    patient_id IN (
      SELECT id FROM patient WHERE organisation_id = current_org_id()
    )
  );

-- chat_log: two hops — booking → patient → organisation_id
CREATE POLICY org_isolation ON "chat_log"
  USING (
    booking_id IN (
      SELECT id FROM booking
      WHERE patient_id IN (
        SELECT id FROM patient WHERE organisation_id = current_org_id()
      )
    )
  )
  WITH CHECK (
    booking_id IN (
      SELECT id FROM booking
      WHERE patient_id IN (
        SELECT id FROM patient WHERE organisation_id = current_org_id()
      )
    )
  );

-- enquiry: patient_id is nullable (anonymous / walk-in enquiries have no patient record)
-- NULL patient_id rows are visible to all orgs — tighten once org_id is added.
CREATE POLICY org_isolation ON "enquiry"
  USING (
    patient_id IS NULL OR
    patient_id IN (
      SELECT id FROM patient WHERE organisation_id = current_org_id()
    )
  )
  WITH CHECK (
    patient_id IS NULL OR
    patient_id IN (
      SELECT id FROM patient WHERE organisation_id = current_org_id()
    )
  );

-- template: organisation_id is nullable — NULL means a global/shared template
-- visible to every org (e.g. platform-level WhatsApp templates).
CREATE POLICY org_isolation ON "template"
  USING (
    organisation_id IS NULL OR organisation_id = current_org_id()
  )
  WITH CHECK (
    organisation_id IS NULL OR organisation_id = current_org_id()
  );

-- audit_header: now has organisation_id directly (added in this migration)
CREATE POLICY org_isolation ON "audit_header"
  USING      (organisation_id = current_org_id())
  WITH CHECK (organisation_id = current_org_id());

-- audit_detail: traverse via audit_header
CREATE POLICY org_isolation ON "audit_detail"
  USING (
    audit_header_id IN (
      SELECT id FROM audit_header WHERE organisation_id = current_org_id()
    )
  )
  WITH CHECK (
    audit_header_id IN (
      SELECT id FROM audit_header WHERE organisation_id = current_org_id()
    )
  );