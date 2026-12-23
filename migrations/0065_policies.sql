-- 23 Dec: Admin > Policies & terms. Jordan: "Would be good to have a place to manage policies and terms under Admin tab."
CREATE TABLE policies (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  used_for TEXT,
  status TEXT NOT NULL DEFAULT 'draft',      -- to_write, draft, live, old
  body TEXT, body_es TEXT,
  link TEXT, notes TEXT,
  review_on TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE policy_versions (               -- the words as they were before each change
  id INTEGER PRIMARY KEY,
  policy_id INTEGER NOT NULL,
  version INTEGER NOT NULL,
  status TEXT, body TEXT, body_es TEXT,
  saved_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX policy_versions_policy ON policy_versions (policy_id);
INSERT INTO policies (title, used_for, status, link, notes) VALUES
  ('Privacy policy', 'The website and every form on it', 'draft', 'https://claude.ai/artifact/LNjaoUCrTNhLb2Lt96CQLz', 'Drafted 23 December. Not checked yet, so it isn’t in use. Pablo or a data protection adviser should read it before the new website goes live. It needs a Spanish version.'),
  ('Legal notice', 'The website footer', 'to_write', NULL, 'Needs the company name, address, email, tax number and register details.'),
  ('Booking terms', 'Room stays booked on the website', 'to_write', NULL, NULL);
