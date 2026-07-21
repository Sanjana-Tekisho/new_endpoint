-- Self-referencing FK to support multi-branch organisations (child org → parent org)
ALTER TABLE organisation
  ADD COLUMN IF NOT EXISTS parent_id UUID REFERENCES organisation(id);
