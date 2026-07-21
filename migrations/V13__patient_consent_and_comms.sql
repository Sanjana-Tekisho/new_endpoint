CREATE TABLE IF NOT EXISTS patient_consent (
  id              UUID PRIMARY KEY,
  patient_id      UUID NOT NULL REFERENCES patient(id) ON DELETE CASCADE,
  organisation_id UUID NOT NULL REFERENCES organisation(id),
  consent_type    VARCHAR(30) NOT NULL,
  is_granted      BOOLEAN NOT NULL,
  granted_at      TIMESTAMPTZ,
  withdrawn_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL,
  created_by      UUID NOT NULL,
  updated_at      TIMESTAMPTZ,
  updated_by      UUID,
  UNIQUE (patient_id, organisation_id, consent_type)
);

CREATE TABLE IF NOT EXISTS patient_communication_preference (
  id              UUID PRIMARY KEY,
  patient_id      UUID NOT NULL REFERENCES patient(id) ON DELETE CASCADE,
  organisation_id UUID NOT NULL REFERENCES organisation(id),
  channel         VARCHAR(15) NOT NULL,
  is_enabled      BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL,
  updated_at      TIMESTAMPTZ,
  updated_by      UUID,
  UNIQUE (patient_id, organisation_id, channel)
);
