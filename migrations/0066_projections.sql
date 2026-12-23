-- 23 Dec: Finances > Projections. One set of versions, prices and costs for each year. It never changes bookings, Running Costs or the money lines.
CREATE TABLE projections (
  year INTEGER PRIMARY KEY,
  data TEXT NOT NULL,                       -- JSON: types, scenarios, seen
  rev INTEGER NOT NULL DEFAULT 1,           -- goes up on each save, so an old window can't write over newer changes
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
