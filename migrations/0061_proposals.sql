-- A private page for one enquiry: photos, plan, price and payment dates. data is a copy, so a later price change doesn't alter one already sent.
CREATE TABLE proposals (
  id INTEGER PRIMARY KEY,
  enquiry_id INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  lang TEXT NOT NULL DEFAULT 'en',
  token TEXT NOT NULL UNIQUE,            -- the hard-to-guess part of the guest's link
  shared INTEGER NOT NULL DEFAULT 0,     -- the link only opens when this is 1
  status TEXT NOT NULL DEFAULT 'draft',  -- draft, sent (sent ones can't be changed)
  data TEXT NOT NULL,
  sent_on TEXT,
  opens INTEGER NOT NULL DEFAULT 0,
  opened_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT
);
CREATE INDEX proposals_enquiry ON proposals (enquiry_id, id);
