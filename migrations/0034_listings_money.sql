-- 22 Dec: Listings (every platform the Finca is listed on) and Money (a simple list of money in and out, by company).
CREATE TABLE listings (
  id INTEGER PRIMARY KEY,
  platform TEXT NOT NULL,
  url TEXT,
  status TEXT NOT NULL DEFAULT 'live',   -- live, expired, paused, applied, blocked, not listed
  renews_on TEXT,
  cost_eur REAL,
  cost_period TEXT,                      -- year, month, one-off, commission, free
  match_words TEXT,                      -- words that identify its enquiries, | separated
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
INSERT INTO listings (platform, status, renews_on, cost_period, match_words, notes) VALUES
 ('Venue Retreat', 'live', NULL, 'year', 'venue retreat|bvr', 'Partner since Aug 2025 (paid 1 Aug 2025). Most enquiries come from here. Renewal date and cost to check.'),
 ('RetreatHub', 'expired', '2026-12-21', 'year', 'retreathub|retreat hub', 'Live and on the home page from 4 Dec 2025. Expired 21 Dec 2026: decide whether to renew.'),
 ('The Retreat Company', 'expired', '2026-12-05', 'year', 'retreat company|theretreatcompany', 'Premium Page live from 5 Dec 2025. Expired 5 Dec 2026: decide whether to renew.'),
 ('BookRetreats', 'applied', NULL, 'commission', 'bookretreats', 'Sleeping Giants listing submitted Jul 2026. Price must include accommodation.'),
 ('RetreatsAndVenues', 'live', NULL, NULL, 'retreatsandvenues', 'Listing live Dec 2025.'),
 ('Retreat Connection', 'applied', NULL, 'commission', 'retreat connection', 'Agreed Dec 2026; Venue Partner Agreement sent 10 Dec 2026 with what they need for set-up.'),
 ('Naboo', 'live', NULL, 'commission', 'naboo', 'Corporate offsites. Partner space active Nov 2025.'),
 ('Offsite.com', 'applied', NULL, NULL, 'offsite.com', 'Company offsite marketplace; details shared Nov to Dec 2025.'),
 ('Booking.com', 'live', NULL, 'commission', 'booking.com', 'Whole-Finca rental, via Smoobu. Registration number warnings.'),
 ('Airbnb', 'blocked', NULL, 'commission', 'airbnb', 'Listing blocked (Mar 2026): needs a hospitality listing that allows events.'),
 ('Expedia / Vrbo', 'live', NULL, 'commission', 'expedia|vrbo', 'Warnings about the NRA tourist registration number.'),
 ('Ruralidays', 'applied', NULL, NULL, 'ruralidays', 'Signed up Jan 2026: check whether the listing is live.'),
 ('Rockitfish', 'applied', NULL, NULL, 'rockitfish', 'Asked to list the Finca, Dec 2025.');

CREATE TABLE money (
  id INTEGER PRIMARY KEY,
  on_date TEXT,
  direction TEXT NOT NULL DEFAULT 'out',  -- in, out
  amount_eur REAL NOT NULL,
  company TEXT,                           -- OE (Osiris Educational), OR (Osiris Retreats)
  category TEXT,
  description TEXT,
  booking_id INTEGER,
  organisation TEXT,
  paid INTEGER NOT NULL DEFAULT 1,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX money_date ON money (on_date);
