-- 18 Dec: People (one record per person), richer Enquiries, a timeline per person, tasks, ideas,
-- and a "To review" queue: everything from the inbox sweep or forwarded emails waits there for Jordan's yes.

CREATE TABLE people (
  id INTEGER PRIMARY KEY,
  name TEXT,
  email TEXT,
  phone TEXT,
  organisation TEXT,
  country TEXT,
  lang TEXT,
  roles TEXT,                 -- comma list: guest, retreat_leader, teacher, supplier, partner, agency, press, local, friend
  interests TEXT,             -- comma list: holistic holidays, retreats, venue hire, festivals, day events, rental, parties
  source TEXT,                -- website form, friends sign-up, inbox sweep, forwarded email, added by hand
  consent_marketing INTEGER NOT NULL DEFAULT 0,
  consent_text TEXT,
  consent_at TEXT,
  notes TEXT,
  check_note TEXT,
  last_contact_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX people_email ON people (lower(email)) WHERE email IS NOT NULL AND email <> '';

ALTER TABLE enquiries ADD COLUMN person_id INTEGER;
ALTER TABLE enquiries ADD COLUMN stream TEXT;        -- venue_hire, flexible_retreat, exclusive_hire, holistic_holiday, stay, rental, event, day_event, other
ALTER TABLE enquiries ADD COLUMN value_eur REAL;
ALTER TABLE enquiries ADD COLUMN next_step TEXT;
ALTER TABLE enquiries ADD COLUMN next_step_on TEXT;
ALTER TABLE enquiries ADD COLUMN notes TEXT;
ALTER TABLE enquiries ADD COLUMN source_ref TEXT;    -- link to the original email, if any
ALTER TABLE enquiries ADD COLUMN received_on TEXT;   -- when it really came in (imported ones are older than created_at)

CREATE TABLE timeline (
  id INTEGER PRIMARY KEY,
  person_id INTEGER,
  enquiry_id INTEGER,
  kind TEXT,                  -- email, note, call, form, booking
  happened_at TEXT,
  summary TEXT,
  source_ref TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX timeline_person ON timeline (person_id);

CREATE TABLE tasks (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  due_on TEXT,
  person_id INTEGER,
  enquiry_id INTEGER,
  source_ref TEXT,
  done INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE ideas (
  id INTEGER PRIMARY KEY,
  kind TEXT,                  -- marketing, platform, partner, event, other
  text TEXT NOT NULL,
  source_ref TEXT,
  status TEXT NOT NULL DEFAULT 'open',   -- open, using, parked
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE review_items (
  id INTEGER PRIMARY KEY,
  source TEXT,                -- sweep, forwarded, added by hand
  received_at TEXT,
  from_name TEXT,
  from_email TEXT,
  subject TEXT,
  body TEXT,                  -- a short extract, not the whole email
  source_ref TEXT,
  category TEXT,              -- enquiry, person, open_loop, idea, platform, money_admin, ignore
  suggestion TEXT,            -- JSON: name, email, phone, organisation, roles, interests, stream, dates, people, summary, task, due_on
  status TEXT NOT NULL DEFAULT 'pending',  -- pending, approved, binned
  result TEXT,
  decided_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX review_status ON review_items (status);

-- Bring in everyone we already have
INSERT INTO people (name, email, lang, roles, source, consent_marketing, consent_text, consent_at, created_at, last_contact_at)
  SELECT name, lower(email), lang, 'friend', 'friends sign-up', 1, consent_text, created_at, created_at, created_at FROM friends;
INSERT INTO people (name, email, phone, lang, source, created_at, last_contact_at)
  SELECT e.name, lower(e.email), e.phone, e.lang, 'website form', min(e.created_at), max(e.created_at) FROM enquiries e
  WHERE e.email IS NOT NULL AND e.email <> '' AND NOT EXISTS (SELECT 1 FROM people p WHERE lower(p.email) = lower(e.email))
  GROUP BY lower(e.email);
UPDATE enquiries SET person_id = (SELECT p.id FROM people p WHERE lower(p.email) = lower(enquiries.email)), received_on = created_at
  WHERE person_id IS NULL;
UPDATE enquiries SET stream = CASE
    WHEN topic LIKE 'Event:%' OR topic LIKE 'An event%' THEN 'event'
    WHEN topic LIKE 'Hosting%' THEN 'venue_hire'
    WHEN topic LIKE 'Renting%' THEN 'rental'
    WHEN topic LIKE 'A stay%' THEN 'stay'
    ELSE 'other' END
  WHERE stream IS NULL;
INSERT INTO timeline (person_id, enquiry_id, kind, happened_at, summary)
  SELECT person_id, id, 'form', created_at, 'Enquiry from the website: ' || COALESCE(topic, '') FROM enquiries WHERE person_id IS NOT NULL;
