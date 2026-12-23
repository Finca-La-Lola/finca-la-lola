-- 23 Dec: Marketing > Plan. Campaigns, a weekly calendar, posts, jobs (which are Tasks) and costs (which are Running Costs).
CREATE TABLE campaigns (
  id INTEGER PRIMARY KEY,
  year INTEGER NOT NULL,
  name TEXT NOT NULL,
  purpose TEXT,                              -- retreats, stays, events
  audience TEXT,
  offer TEXT,
  aim TEXT,
  starts_on TEXT,
  ends_on TEXT,
  status TEXT NOT NULL DEFAULT 'idea',       -- idea, planned, running, done
  tag TEXT,                                  -- the word in its links (utm_campaign), so its enquiries can be counted
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE marketing_plans (year INTEGER PRIMARY KEY, aim TEXT, notes TEXT);
CREATE TABLE marketing_weeks (week_on TEXT PRIMARY KEY, main_job TEXT, social_focus TEXT);   -- week_on is a Monday
CREATE TABLE marketing_posts (
  id INTEGER PRIMARY KEY,
  week_on TEXT NOT NULL,
  campaign_id INTEGER,
  idea TEXT,
  caption TEXT,
  photo TEXT,                                -- r2_key in the Photo library
  places TEXT,
  status TEXT NOT NULL DEFAULT 'draft',      -- draft, approved, posted
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX marketing_posts_week ON marketing_posts (week_on);
ALTER TABLE tasks ADD COLUMN area TEXT;            -- marketing, or empty
ALTER TABLE tasks ADD COLUMN campaign_id INTEGER;
ALTER TABLE tasks ADD COLUMN who TEXT;             -- who to contact or chase
ALTER TABLE enquiries ADD COLUMN campaign_id INTEGER;
ALTER TABLE enquiries ADD COLUMN campaign_tag TEXT;      -- as it came in the link
ALTER TABLE enquiries ADD COLUMN campaign_source TEXT;   -- google, meta, email
ALTER TABLE bookings ADD COLUMN campaign_id INTEGER;
ALTER TABLE money ADD COLUMN campaign_id INTEGER;
-- A campaign can have several costs in a year; a listing still has one.
DROP INDEX running_costs_source;
CREATE UNIQUE INDEX running_costs_source ON running_costs (year, source, source_id) WHERE source = 'listing';
