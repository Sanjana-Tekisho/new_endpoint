CREATE TABLE IF NOT EXISTS organisation_department (
  id              UUID PRIMARY KEY,
  organisation_id UUID NOT NULL REFERENCES organisation(id),
  department_id   UUID NOT NULL REFERENCES department(id),
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL,
  created_by      UUID NOT NULL,
  updated_at      TIMESTAMPTZ,
  updated_by      UUID,
  UNIQUE (organisation_id, department_id)
);
