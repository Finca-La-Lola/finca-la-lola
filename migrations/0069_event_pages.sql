-- Teacher proposals in the new look. One page for an event, sent to one person or many. Each person has their own link and their own answers.
-- The first version's table, teacher_proposals, is no longer used.
CREATE TABLE event_pages (
  id INTEGER PRIMARY KEY,
  event_id INTEGER NOT NULL,
  lang TEXT NOT NULL DEFAULT 'en',
  data TEXT NOT NULL,       -- what Jordan is editing
  before TEXT,              -- for Undo
  live TEXT,                -- what people with a link see: a copy of data from the last time the page was made
  live_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT
);
CREATE INDEX event_pages_event ON event_pages (event_id, id);
CREATE TABLE event_page_links (
  id INTEGER PRIMARY KEY,
  page_id INTEGER NOT NULL,
  name TEXT,
  token TEXT NOT NULL UNIQUE,          -- the hard-to-guess part of the link
  shared INTEGER NOT NULL DEFAULT 0,   -- the link only opens when this is 1
  sent_on TEXT,
  answers TEXT, answered_at TEXT, seen_at TEXT,
  opens INTEGER NOT NULL DEFAULT 0, opened_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX event_page_links_page ON event_page_links (page_id, id);
CREATE TABLE event_page_versions (
  id INTEGER PRIMARY KEY,
  page_id INTEGER NOT NULL,
  data TEXT NOT NULL,
  made_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX event_page_versions_page ON event_page_versions (page_id, id);
