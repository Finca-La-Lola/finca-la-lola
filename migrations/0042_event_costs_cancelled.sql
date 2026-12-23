-- 23 Dec: costs and invoices can belong to an event; Sleeping Giants 2026 recorded as cancelled.
ALTER TABLE money ADD COLUMN event_id INTEGER;
INSERT INTO events (title_en, kind, status, date_note, summary_en, is_public)
  SELECT 'Sleeping Giants 2026', 'festival', 'cancelled', 'September 2026 (Autumn Equinox)', 'Planned for September 2026 and cancelled. Ticket buyers were refunded. The festival moves to 2027.', 0
  WHERE NOT EXISTS (SELECT 1 FROM events WHERE title_en = 'Sleeping Giants 2026');
