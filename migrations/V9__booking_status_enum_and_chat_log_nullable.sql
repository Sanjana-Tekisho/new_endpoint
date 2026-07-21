-- Fix 1: booking.status boolean → varchar enum
ALTER TABLE booking
  ADD COLUMN status_new VARCHAR(15) NOT NULL DEFAULT 'pending';

UPDATE booking
  SET status_new = CASE WHEN status = true THEN 'confirmed' ELSE 'cancelled' END;

ALTER TABLE booking DROP COLUMN status;
ALTER TABLE booking RENAME COLUMN status_new TO status;

-- Fix 2: chat_log.booking_id NOT NULL → nullable; add enquiry_id
ALTER TABLE chat_log
  ALTER COLUMN booking_id DROP NOT NULL;

ALTER TABLE chat_log
  ADD COLUMN IF NOT EXISTS enquiry_id UUID REFERENCES enquiry(id);
