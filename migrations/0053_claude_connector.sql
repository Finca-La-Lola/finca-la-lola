-- The private connector that lets Claude read parts of Backstage. Only hashes of its keys are kept, never the keys.
CREATE TABLE claude_grants (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL,                 -- who pressed Allow, from the Backstage sign-in
  resource TEXT NOT NULL,              -- the connector address it was given for
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_used_at TEXT,
  ended_at TEXT                        -- set when it is switched off; its keys stop working at once
);
CREATE TABLE claude_keys (
  hash TEXT PRIMARY KEY,               -- SHA-256 of the key
  grant_id INTEGER NOT NULL,
  kind TEXT NOT NULL,                  -- code, access, refresh
  detail TEXT,                         -- for a code: JSON of what it was asked for
  expires_at INTEGER NOT NULL,         -- seconds since 1970
  used_at INTEGER
);
CREATE INDEX claude_keys_grant ON claude_keys (grant_id);
