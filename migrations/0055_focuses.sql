-- Key focuses on the dashboard, each with its own set of tasks. A task's pop-up has suggested steps and email copy.
CREATE TABLE focuses (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  goal TEXT,                               -- what finished looks like
  sort INTEGER NOT NULL DEFAULT 0,
  done INTEGER NOT NULL DEFAULT 0,
  list_key TEXT,                           -- fixed name from a loaded list
  loaded TEXT,                             -- what the list last said (JSON)
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX focuses_list_key ON focuses (list_key) WHERE list_key IS NOT NULL;
ALTER TABLE tasks ADD COLUMN focus_id INTEGER;             -- empty: shown under Other things
ALTER TABLE tasks ADD COLUMN urgent TEXT;                  -- '1' puts it in the urgent list whatever its date
ALTER TABLE tasks ADD COLUMN steps TEXT;                   -- suggested steps, one a line; "[x] " in front when ticked
ALTER TABLE tasks ADD COLUMN email_to TEXT;
ALTER TABLE tasks ADD COLUMN email_subject TEXT;
ALTER TABLE tasks ADD COLUMN email_body TEXT;              -- suggested copy, sent by Jordan from their own email
ALTER TABLE tasks ADD COLUMN done_on TEXT;
