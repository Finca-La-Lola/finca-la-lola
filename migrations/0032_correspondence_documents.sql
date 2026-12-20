-- 20 Dec: the full correspondence on each enquiry, attachments and documents (proposals, contracts, invoices).
CREATE TABLE messages (
  id INTEGER PRIMARY KEY,
  person_id INTEGER,
  enquiry_id INTEGER,
  review_item_id INTEGER,
  thread_key TEXT,
  direction TEXT,             -- in (to us), out (from us)
  sent_at TEXT,
  from_name TEXT,
  from_email TEXT,
  to_emails TEXT,
  subject TEXT,
  body TEXT,
  source TEXT,                -- website form, inbox sweep, forwarded, added by hand
  source_ref TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX messages_enquiry ON messages (enquiry_id);
CREATE INDEX messages_person ON messages (person_id);
CREATE INDEX messages_thread ON messages (thread_key);
CREATE INDEX messages_review ON messages (review_item_id);

CREATE TABLE files (
  id INTEGER PRIMARY KEY,
  person_id INTEGER,
  enquiry_id INTEGER,
  message_id INTEGER,
  review_item_id INTEGER,
  kind TEXT NOT NULL DEFAULT 'attachment',   -- proposal, contract, invoice, attachment, other
  title TEXT,
  filename TEXT,
  r2_key TEXT,                -- in the private/ folder; never served on the public site
  url TEXT,                   -- or a link (e.g. a proposal page)
  mime TEXT,
  size INTEGER,
  version TEXT,
  sent_on TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX files_enquiry ON files (enquiry_id);
CREATE INDEX files_person ON files (person_id);
CREATE INDEX files_review ON files (review_item_id);

ALTER TABLE review_items ADD COLUMN thread_key TEXT;

-- The messages already sent through the website form become the first email of their enquiry.
INSERT INTO messages (person_id, enquiry_id, thread_key, direction, sent_at, from_name, from_email, subject, body, source)
  SELECT person_id, id, 'enquiry-' || id, 'in', created_at, name, email, COALESCE(topic, 'Website enquiry'), message, COALESCE(source, 'website form')
  FROM enquiries WHERE COALESCE(message, '') <> '';
