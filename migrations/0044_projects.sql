-- 23 Dec: Projects (works on the land and the house): quotes side by side, milestones, people, notes, and a link from Money.
-- Seeded from the 2027 plan (Jordan's figures, 18 Dec). All paused: paid development on the land stopped on 22 Dec.
CREATE TABLE projects (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'idea',    -- idea, quoting, approved, underway, paused, done, dropped
  priority TEXT,                          -- high, medium, low
  need TEXT,                              -- needed, funds, later
  year TEXT,                              -- the year it is planned for; empty = not set
  what TEXT,
  why TEXT,
  done_when TEXT,
  licence TEXT,
  needed_for TEXT,
  who TEXT,
  est_low REAL,                           -- euros, net of IVA
  est_high REAL,
  approved_eur REAL,
  start_on TEXT,
  end_on TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT
);
CREATE TABLE project_quotes (
  id INTEGER PRIMARY KEY,
  project_id INTEGER NOT NULL,
  supplier TEXT NOT NULL,
  net_eur REAL,
  iva_pct REAL NOT NULL DEFAULT 21,
  includes TEXT,
  timing TEXT,
  valid_until TEXT,
  payment_stages TEXT,
  chosen INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX project_quotes_project ON project_quotes (project_id);
CREATE TABLE project_steps (
  id INTEGER PRIMARY KEY,
  project_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  due_on TEXT,
  done INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX project_steps_project ON project_steps (project_id);
CREATE TABLE project_people (
  id INTEGER PRIMARY KEY,
  project_id INTEGER NOT NULL,
  person_id INTEGER NOT NULL,
  part TEXT
);
CREATE INDEX project_people_project ON project_people (project_id);
CREATE TABLE project_notes (
  id INTEGER PRIMARY KEY,
  project_id INTEGER NOT NULL,
  text TEXT NOT NULL,
  on_date TEXT NOT NULL DEFAULT (date('now'))
);
CREATE INDEX project_notes_project ON project_notes (project_id);
ALTER TABLE money ADD COLUMN project_id INTEGER;
ALTER TABLE files ADD COLUMN project_id INTEGER;
ALTER TABLE files ADD COLUMN quote_id INTEGER;

INSERT INTO projects (name, status, priority, need, year, what, est_low, est_high) VALUES
 ('Furniture and fittings for tents', 'paused', 'high', 'needed', '2027', '12 tents: beds, mattresses, bedding, rugs, lamps, tables, chairs, headboards, cushions, spreads, mostly from the market.', 13368, 20052),
 ('Land prep for tent areas', 'paused', 'high', 'needed', '2027', 'Prepare the tent areas: levelling, rocks, plants and trees.', 5000, 10000),
 ('Water and power to tent areas', 'paused', 'high', 'needed', '2027', 'Water and electrics to the main tent area. A second area 200 m away would cost more.', NULL, NULL),
 ('Tent bathroom and shower block', 'paused', 'high', 'needed', '2027', '14 m x 4 m metal building with wooden fittings: 4 toilets, 4 showers, plus plumbing and drainage.', NULL, NULL),
 ('Shade for the practice area', 'paused', 'high', 'needed', '2027', 'Metal shade structure over the new practice space.', 10850, 20000),
 ('New bedding for the house', 'paused', 'high', 'needed', '2027', 'Sheets, duvet covers, towels and bath mats for 12 rooms. Low = 2 sets each, high = 3 sets.', 2712, 6410),
 ('Kitchen and toilets', 'paused', 'medium', 'needed', '2027', 'Low = an outdoor kitchen (8-burner range, worktops, large fridge, shelves). High = Kiko''s full kitchen and toilet renovation.', 5600, 22918),
 ('Regritting the roads', 'paused', 'medium', 'needed', '2027', 'About 200 m of 2 m road, topped up with gravel.', 2590, 3885),
 ('Fabrics for the house rooms', 'paused', 'medium', 'funds', '2027', 'Headboards, cushions, bed spreads and curtains, room by room.', 4346, 6519),
 ('Air conditioning', 'paused', 'medium', 'funds', '2027', 'Low = 12 interior units at about €250. High = Frajú''s split units through the walls. Internal only: never mentioned to guests.', 3000, 11322),
 ('Pool bathrooms', 'paused', 'medium', 'funds', '2027', '2 toilets in a simple building off the pool base.', NULL, NULL),
 ('Exterior and interior painting', 'paused', NULL, NULL, NULL, 'Exterior and interior painting.', NULL, NULL),
 ('Small pool and spa area', 'paused', 'low', 'later', NULL, 'Repair the small pool, tiled base and steps (about 24 m²), shade with concrete walls, sauna.', 18048, 27072),
 ('Yoga Barn', 'paused', 'low', 'later', NULL, '200 m²: rubber underlay and wood-effect floor, door, roof and side repairs, windows, ceiling fans, electrics, lighting, fabrics.', 25000, 60000);

INSERT INTO project_quotes (project_id, supplier, net_eur, includes) SELECT id, 'Kiko', 22918, 'Kitchen and toilet renovation' FROM projects WHERE name = 'Kitchen and toilets';
INSERT INTO project_quotes (project_id, supplier, net_eur, includes) SELECT id, 'Rubio', 30240, 'Kitchen and toilet renovation' FROM projects WHERE name = 'Kitchen and toilets';
INSERT INTO project_quotes (project_id, supplier, net_eur, includes) SELECT id, 'Toca Madera', 10850, 'Timber pergola' FROM projects WHERE name = 'Shade for the practice area';
INSERT INTO project_quotes (project_id, supplier, net_eur, includes) SELECT id, 'Frajú', 11322.20, 'Split units through the walls' FROM projects WHERE name = 'Air conditioning';
INSERT INTO project_quotes (project_id, supplier, net_eur, includes) SELECT id, 'Pinturas Oscar', 7665.30, 'Exterior and interior painting' FROM projects WHERE name = 'Exterior and interior painting';
INSERT INTO project_notes (project_id, text, on_date) SELECT id, 'Paused: paid development on the land has stopped (Jordan).', '2026-12-22' FROM projects;
