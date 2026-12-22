-- 22 Dec: couples and companions. A person can be linked to the person they travel with (both ways).
ALTER TABLE people ADD COLUMN with_person_id INTEGER;
