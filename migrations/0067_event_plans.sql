-- 24 Dec: a full plan for each event, and one for what a series shares. Kept apart from events, so nothing in it can reach the website or the Sunday copy.
CREATE TABLE event_plans (
  key TEXT PRIMARY KEY,                     -- the event's id, or 'series:' and the series name
  data TEXT NOT NULL,                       -- JSON, see clean() in event-plans.js
  before TEXT,                              -- as it was before the last save, for Undo
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
