CREATE TABLE IF NOT EXISTS patient_verification (
  id           UUID PRIMARY KEY,
  patient_id   UUID NOT NULL REFERENCES patient(id) ON DELETE CASCADE,
  phone_number VARCHAR(15) NOT NULL,
  otp_hash     VARCHAR(64) NOT NULL,
  expires_at   TIMESTAMPTZ NOT NULL,
  verified_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS patient_verification_patient_idx ON patient_verification(patient_id);
