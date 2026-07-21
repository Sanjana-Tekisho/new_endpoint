-- Prevent double-booking: only one active booking per availability slot.
-- Cancelled, no-show, and rescheduled bookings are excluded so the slot can be re-booked.
CREATE UNIQUE INDEX IF NOT EXISTS booking_availability_active_uidx
  ON booking (availability_id)
  WHERE status NOT IN ('cancelled', 'no_show', 'rescheduled');
