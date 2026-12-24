-- A private page for one teacher and one event. The row with event_id 0 holds the words every page shares, one for each language.
CREATE TABLE teacher_proposals (
  id INTEGER PRIMARY KEY,
  event_id INTEGER NOT NULL,
  lang TEXT NOT NULL DEFAULT 'en',
  token TEXT NOT NULL UNIQUE,            -- the hard-to-guess part of the teacher's link
  shared INTEGER NOT NULL DEFAULT 0,     -- the link only opens when this is 1
  sent_on TEXT,                          -- once sent, the page is locked and keeps its own copy of the shared words
  data TEXT NOT NULL,
  before TEXT,                           -- for Undo
  answers TEXT,                          -- what the teacher wrote
  answered_at TEXT,
  seen_at TEXT,                          -- when Backstage last showed what they wrote
  opens INTEGER NOT NULL DEFAULT 0,
  opened_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT
);
CREATE INDEX teacher_proposals_event ON teacher_proposals (event_id, id);
