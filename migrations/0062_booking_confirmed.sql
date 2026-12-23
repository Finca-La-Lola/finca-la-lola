-- What was agreed when a booking was confirmed. details and payments are JSON; payment amounts include IVA.
ALTER TABLE bookings ADD COLUMN details TEXT;
ALTER TABLE bookings ADD COLUMN payments TEXT;
ALTER TABLE bookings ADD COLUMN confirmed_at TEXT;
