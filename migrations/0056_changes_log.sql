-- Every change made by typing in the dashboard box, with the old and new values, so it can be undone.
CREATE TABLE changes (
  id INTEGER PRIMARY KEY,
  kind TEXT NOT NULL,
  record_id INTEGER NOT NULL,
  old_json TEXT NOT NULL,
  new_json TEXT NOT NULL,
  made_by TEXT,
  made_at TEXT DEFAULT (datetime('now')),
  undone_at TEXT
);
