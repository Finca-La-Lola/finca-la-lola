-- Newsletters written in Backstage. Backstage doesn't send them. sections is JSON: [{ title, text, photo, link, link_text }].
CREATE TABLE newsletters (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',      -- draft, ready, sent
  lang TEXT NOT NULL DEFAULT 'en',
  audience TEXT NOT NULL DEFAULT 'all',      -- all, or one relationship from People
  send_on TEXT,
  subject TEXT,
  preview TEXT,
  intro TEXT,
  sections TEXT,
  sign_off TEXT,
  sent_on TEXT,
  sent_count INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
