-- Enquiries table: a short name and Hot, Warm or Cold for each enquiry, and the chances of booking behind predicted income.
ALTER TABLE enquiries ADD COLUMN title TEXT;    -- short name, e.g. "Yoga retreat, May 2027". Empty: Backstage makes one from the tags, subject and dates
ALTER TABLE enquiries ADD COLUMN warmth TEXT;   -- hot, warm or cold. Empty: Backstage suggests Warm, or Cold after 60 quiet days
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT (datetime('now')));   -- small choices made in Backstage, as JSON
