-- 23 Dec: Finances > Running Costs. A plan for a year's spend; it never counts in the Finances totals.
CREATE TABLE running_costs (
  id INTEGER PRIMARY KEY,
  year INTEGER NOT NULL,
  section TEXT NOT NULL DEFAULT 'House',     -- House, Marketing, Other ongoing
  name TEXT NOT NULL,
  months TEXT NOT NULL,                      -- 12 amounts before IVA, January first, as JSON
  state TEXT NOT NULL DEFAULT 'planned',     -- planned, idea
  is_on INTEGER NOT NULL DEFAULT 0,          -- an idea that is switched on counts in "With ideas"
  bundle TEXT,                               -- the bigger idea this cost is part of
  why TEXT,
  check_note TEXT,
  source TEXT,                               -- where the amount is kept when it belongs to another section: listing
  source_id INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX running_costs_year ON running_costs (year);
CREATE UNIQUE INDEX running_costs_source ON running_costs (year, source, source_id) WHERE source IS NOT NULL;
