-- Marketing > Testimonials: what people have said, whether they agreed to it being used, and where it shows on the website.
CREATE TABLE testimonials (
  id INTEGER PRIMARY KEY,
  full_text TEXT NOT NULL,        -- their exact words
  short_text TEXT,                -- for the website: cuts only, no rewriting
  translation TEXT,               -- shown on the website's other language
  lang TEXT NOT NULL DEFAULT 'en',
  name TEXT,
  shown_as TEXT,                  -- the name visitors see
  role_or_group TEXT,
  type TEXT,                      -- leader, guest, stay, event, teacher
  said_on TEXT,                   -- free text, e.g. October 2026
  source TEXT,                    -- link or note: where it came from
  photo TEXT,                     -- r2 key from the Photo library
  event_name TEXT,
  event_id INTEGER, person_id INTEGER, booking_id INTEGER,
  permission TEXT NOT NULL DEFAULT 'not_asked',   -- not_asked, asked, yes, no
  permission_on TEXT,
  permission_how TEXT,
  pages TEXT NOT NULL DEFAULT '', -- comma list of page slugs, with a comma at each end
  sort INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
