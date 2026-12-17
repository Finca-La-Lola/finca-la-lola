-- Finca La Lola: first tables. Public website content and Finca facts only.
-- Guest, payment and invoice data come later, in their own tables.

CREATE TABLE facts (            -- one-off facts: address, capacity, travel times
  key TEXT PRIMARY KEY,
  value_en TEXT, value_es TEXT,
  is_public INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE rooms (
  id INTEGER PRIMARY KEY,
  name_en TEXT NOT NULL, name_es TEXT,
  kind TEXT NOT NULL,           -- room, bell_tent, pitch, apartment
  beds TEXT, bathroom TEXT,     -- en-suite or shared
  sleeps INTEGER,
  price_night REAL, price_note TEXT,
  description_en TEXT, description_es TEXT,
  beds24_id TEXT,
  is_public INTEGER NOT NULL DEFAULT 0,
  sort INTEGER DEFAULT 0
);

CREATE TABLE spaces (
  id INTEGER PRIMARY KEY,
  name_en TEXT NOT NULL, name_es TEXT,
  size TEXT, capacity INTEGER,
  description_en TEXT, description_es TEXT,
  is_public INTEGER NOT NULL DEFAULT 0,
  sort INTEGER DEFAULT 0
);

CREATE TABLE events (
  id INTEGER PRIMARY KEY,
  title_en TEXT NOT NULL, title_es TEXT,
  kind TEXT NOT NULL,           -- festival, retreat, holistic_holiday, day_event, private
  starts_on TEXT, ends_on TEXT, date_note TEXT,
  summary_en TEXT, summary_es TEXT,
  ticket_url TEXT, price_note TEXT,
  is_public INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE pages (            -- website pages, edited in the dashboard
  slug TEXT PRIMARY KEY,
  section TEXT, sort INTEGER DEFAULT 0,
  title_en TEXT, title_es TEXT,
  status TEXT NOT NULL DEFAULT 'draft'   -- draft, live
);

CREATE TABLE blocks (           -- sections on a page; draft and published copies
  id INTEGER PRIMARY KEY,
  page_slug TEXT NOT NULL REFERENCES pages(slug),
  kind TEXT NOT NULL,           -- hero, text_photo, sample_day, event_cards, faqs, prices
  sort INTEGER DEFAULT 0,
  is_hidden INTEGER NOT NULL DEFAULT 0,
  draft_json TEXT, live_json TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE media (            -- photos in R2
  id INTEGER PRIMARY KEY,
  r2_key TEXT NOT NULL UNIQUE,
  caption_en TEXT, caption_es TEXT, alt_en TEXT, alt_es TEXT,
  folder TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE tags (
  id INTEGER PRIMARY KEY,
  family TEXT NOT NULL, name TEXT NOT NULL,
  UNIQUE (family, name)
);

CREATE TABLE tag_links (
  tag_id INTEGER NOT NULL REFERENCES tags(id),
  record_type TEXT NOT NULL, record_id TEXT NOT NULL,
  PRIMARY KEY (tag_id, record_type, record_id)
);
