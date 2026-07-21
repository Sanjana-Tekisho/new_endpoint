CREATE TABLE IF NOT EXISTS queue_entry (
  id              UUID PRIMARY KEY,
  booking_id      UUID NOT NULL UNIQUE REFERENCES booking(id) ON DELETE CASCADE,
  organisation_id UUID NOT NULL REFERENCES organisation(id),
  queue_date      DATE NOT NULL,
  position        INT NOT NULL,
  status          VARCHAR(10) NOT NULL DEFAULT 'waiting',
  called_at       TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL,
  updated_at      TIMESTAMPTZ,
  updated_by      UUID
);

CREATE INDEX IF NOT EXISTS queue_entry_org_date_idx ON queue_entry(organisation_id, queue_date, position);
