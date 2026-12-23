-- 23 Dec: Marketing > Social Media. The same posts as the Plan, now with a real day, Spanish words and results.
ALTER TABLE marketing_posts ADD COLUMN post_on TEXT;        -- the day it goes up; week_on stays its Monday
ALTER TABLE marketing_posts ADD COLUMN caption_es TEXT;
ALTER TABLE marketing_posts ADD COLUMN idea_key TEXT;       -- where the idea came from: event-3, space-7, testimonial-2, idea-5
ALTER TABLE marketing_posts ADD COLUMN posted_on TEXT;
ALTER TABLE marketing_posts ADD COLUMN reached INTEGER;     -- typed in by hand
ALTER TABLE marketing_posts ADD COLUMN saves INTEGER;       -- saves and shares
ALTER TABLE marketing_posts ADD COLUMN task_id INTEGER;     -- the reminder to type in how it did
UPDATE marketing_posts SET post_on = date(week_on, '+' || CASE (SELECT count(*) FROM marketing_posts x WHERE x.week_on = marketing_posts.week_on AND x.id < marketing_posts.id) WHEN 0 THEN 1 WHEN 1 THEN 4 ELSE 3 END || ' days');
ALTER TABLE enquiries ADD COLUMN campaign_content TEXT;     -- post-12: the post whose link they came in on
CREATE TABLE social_edits (                                 -- one line for each use of the typing box, so it can be undone
  id INTEGER PRIMARY KEY,
  said TEXT NOT NULL,
  data TEXT NOT NULL,                                       -- JSON: posts before and after, and anything it couldn't do
  made_by TEXT,
  made_at TEXT NOT NULL DEFAULT (datetime('now')),
  undone_at TEXT
);
CREATE TABLE social_groups (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  url TEXT, area TEXT,
  lang TEXT NOT NULL DEFAULT 'en',
  good_for TEXT, rules TEXT,
  last_posted TEXT,
  status TEXT NOT NULL DEFAULT 'not_joined',                -- not_joined, asked, joined, left
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
