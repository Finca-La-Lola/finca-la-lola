-- Several photos per space or room, one of them the main photo. The main one is also kept in the photo column.
CREATE TABLE photo_links (
  id INTEGER PRIMARY KEY,
  record_type TEXT NOT NULL,
  record_id INTEGER NOT NULL,
  r2_key TEXT NOT NULL,
  is_main INTEGER NOT NULL DEFAULT 0,
  sort INTEGER DEFAULT 0,
  UNIQUE (record_type, record_id, r2_key)
);
INSERT INTO photo_links (record_type, record_id, r2_key, is_main) SELECT 'spaces', id, photo, 1 FROM spaces WHERE COALESCE(photo,'') <> '';
INSERT INTO photo_links (record_type, record_id, r2_key, is_main) SELECT 'rooms', id, photo, 1 FROM rooms WHERE COALESCE(photo,'') <> '';

-- A short headline for each space, for cards and feature sections.
ALTER TABLE spaces ADD COLUMN tagline_en TEXT;
ALTER TABLE spaces ADD COLUMN tagline_es TEXT;

-- Plaza de Tienta: Jordan's chosen copy (what it is now first, then what it was). Only if the description hasn't been edited since.
UPDATE spaces SET tagline_en = 'From Plaza de Toros to Plaza de Todos', tagline_es = 'De plaza de toros a plaza de todos' WHERE name_en = 'Plaza de Tienta' AND tagline_en IS NULL;
UPDATE spaces SET description_en = 'A circle for everyone: up to 100 people on soft sand under an open sky, dancing, singing, gathered round a fire or putting on a show. The curved walls carry sound beautifully. It was built as the Finca''s training ring, where young bulls were once tested.'
WHERE name_en = 'Plaza de Tienta' AND (description_en IS NULL OR instr(description_en, 'The old training ring from the Finca') = 1 OR description_en = 'Ceremony, performance and dancing under the stars.');
