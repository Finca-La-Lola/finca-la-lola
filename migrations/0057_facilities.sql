-- The everyday facilities, hidden from the website until they have been checked.
INSERT INTO spaces (name_en, name_es, kind, sort, is_public, description_en, check_note)
SELECT 'Kitchen', 'Cocina', 'house', 20, 0, 'The shared kitchen, which guests can use.', 'Say what is in it and who can use it, then switch it on.' WHERE NOT EXISTS (SELECT 1 FROM spaces WHERE name_en LIKE '%kitchen%');
INSERT INTO spaces (name_en, name_es, kind, sort, is_public, check_note)
SELECT 'Dining areas', 'Comedores', 'house', 21, 0, 'Say where they are, inside and out, and how many people each one seats.' WHERE NOT EXISTS (SELECT 1 FROM spaces WHERE name_en LIKE '%dining%');
INSERT INTO spaces (name_en, name_es, kind, sort, is_public, check_note)
SELECT 'Parking', 'Aparcamiento', 'house', 22, 0, 'Say how many cars fit, and whether coaches and vans can get in.' WHERE NOT EXISTS (SELECT 1 FROM spaces WHERE name_en LIKE '%parking%');
INSERT INTO spaces (name_en, name_es, kind, sort, is_public, check_note)
SELECT 'Wi-Fi', 'Wifi', 'house', 23, 0, 'Say where it reaches and how fast it is. Do not put the password here.' WHERE NOT EXISTS (SELECT 1 FROM spaces WHERE name_en LIKE '%wi%fi%');
