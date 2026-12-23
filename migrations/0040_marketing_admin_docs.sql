-- 23 Dec: Marketing (listings and platforms, press and promotion), invoices on Money, and Admin documents.
ALTER TABLE listings ADD COLUMN kind TEXT NOT NULL DEFAULT 'listing';   -- listing (platforms that bring enquiries), press (press and promotion)
ALTER TABLE listings ADD COLUMN based_in TEXT;
ALTER TABLE listings ADD COLUMN specialty TEXT;
ALTER TABLE listings ADD COLUMN audience TEXT;                        -- size of audience, readership or database (best guess)
ALTER TABLE listings ADD COLUMN website TEXT;                         -- their own site (url is our listing on it)
ALTER TABLE listings ADD COLUMN contact TEXT;
ALTER TABLE messages ADD COLUMN listing_id INTEGER;
ALTER TABLE files ADD COLUMN listing_id INTEGER;
ALTER TABLE files ADD COLUMN money_id INTEGER;
ALTER TABLE files ADD COLUMN document_id INTEGER;
CREATE TABLE IF NOT EXISTS documents (
  id INTEGER PRIMARY KEY,
  category TEXT NOT NULL DEFAULT 'company',   -- company, visa, contracts, policies, licences, insurance, finance, other
  title TEXT NOT NULL,
  company TEXT,                               -- OR, OE, personal
  renews_on TEXT,
  link TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT
);
UPDATE listings SET status = 'to_try' WHERE status = 'not listed';
