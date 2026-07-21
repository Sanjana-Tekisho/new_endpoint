CREATE TABLE IF NOT EXISTS slot_hold (
  id              UUID PRIMARY KEY,
  availability_id UUID        NOT NULL REFERENCES availability(id) ON DELETE CASCADE,
  organisation_id UUID        NOT NULL REFERENCES organisation(id),
  held_by_user_id UUID,
  expires_at      TIMESTAMPTZ NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS slot_hold_availability_expires_idx
  ON slot_hold (availability_id, expires_at);
