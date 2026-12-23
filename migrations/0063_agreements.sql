-- Hire agreements made from a booking. data holds what is only in the agreement; once sent it holds a full copy.
CREATE TABLE agreements (
  id INTEGER PRIMARY KEY,
  booking_id INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL DEFAULT '{}',
  sent_on TEXT,
  signed_on TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX agreements_booking ON agreements (booking_id);
