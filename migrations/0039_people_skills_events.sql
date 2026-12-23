-- 23 Dec: People organised for planning events and marketing.
-- Relationship (roles), what they can do (skills), area, Instagram, website, rates, groups they belong to,
-- and a list of the events each person took part in.
ALTER TABLE people ADD COLUMN skills TEXT;
ALTER TABLE people ADD COLUMN area TEXT;
ALTER TABLE people ADD COLUMN instagram TEXT;
ALTER TABLE people ADD COLUMN website TEXT;
ALTER TABLE people ADD COLUMN rates TEXT;
ALTER TABLE people ADD COLUMN member_of TEXT;
CREATE TABLE IF NOT EXISTS person_events (
  id INTEGER PRIMARY KEY,
  person_id INTEGER NOT NULL,
  event_name TEXT NOT NULL,
  year TEXT,
  part TEXT,
  notes TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS person_events_person ON person_events(person_id);
CREATE INDEX IF NOT EXISTS person_events_name ON person_events(event_name);
-- Old roles to the new relationships: teacher, artist and co-creator become collaborator; partner becomes promoter; local is now an area.
UPDATE people SET roles = replace(replace(replace(replace(roles, 'co_creator', 'collaborator'), 'teacher', 'collaborator'), 'artist', 'collaborator'), 'partner', 'promoter') WHERE roles IS NOT NULL;
UPDATE people SET area = 'Local' WHERE (',' || replace(COALESCE(roles,''), ' ', '') || ',') LIKE '%,local,%';
UPDATE people SET roles = trim(replace(replace(replace(',' || replace(roles, ' ', '') || ',', ',local,', ','), ',,', ','), ',', ', '), ', ') WHERE roles IS NOT NULL;
