-- 24 Dec: our own count of the public website. Totals only: one row for each day, hour, page, language, source and tag.
-- Nothing about the visitor is kept: no IP address, browser details, visitor id or full address of where they came from.
CREATE TABLE site_visits (
  day TEXT NOT NULL,                        -- Madrid time
  hour INTEGER NOT NULL,
  page TEXT NOT NULL,                       -- a page's short name, such as retreats
  lang TEXT NOT NULL DEFAULT 'en',
  source TEXT NOT NULL DEFAULT '',          -- listing:3, google_ads, meta_ads, search, social, email, direct, site:example.com, or empty when they were already on our site
  campaign TEXT NOT NULL DEFAULT '',        -- a tag from Marketing > Plan
  post TEXT NOT NULL DEFAULT '',            -- post-12, from Social Media
  views INTEGER NOT NULL DEFAULT 0,
  visits INTEGER NOT NULL DEFAULT 0,        -- views that didn't come from another page of ours
  PRIMARY KEY (day, hour, page, lang, source, campaign, post)
) WITHOUT ROWID;
