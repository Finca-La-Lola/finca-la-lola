-- 22 Dec: Organisations (businesses people belong to) and Bookings (every stay, rental, retreat and event, with its money and status).
CREATE TABLE organisations (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT,              -- retreat business, platform, agency, supplier, venue, media, collective, other
  website TEXT,
  email TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX organisations_name ON organisations (lower(name));
INSERT INTO organisations (name) SELECT DISTINCT trim(organisation) FROM people WHERE COALESCE(trim(organisation), '') <> ''
  AND lower(trim(organisation)) NOT IN (SELECT lower(name) FROM organisations);

CREATE TABLE bookings (
  id INTEGER PRIMARY KEY,
  kind TEXT,              -- stay, rental, venue_hire, flexible_retreat, exclusive_hire, retreat, event, day_event, other
  title TEXT,
  person_id INTEGER,
  enquiry_id INTEGER,
  organisation TEXT,
  source TEXT,            -- Booking.com, Airbnb, Direct, Venue Retreat, RetreatHub, Ticket Tailor, Monsterticket
  ref TEXT,
  start_date TEXT,
  end_date TEXT,
  guests INTEGER,
  status TEXT NOT NULL DEFAULT 'confirmed',   -- provisional, confirmed, completed, cancelled
  value_eur REAL,         -- before IVA
  paid_eur REAL,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX bookings_start ON bookings (start_date);
CREATE INDEX bookings_person ON bookings (person_id);
