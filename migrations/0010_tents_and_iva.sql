-- 10 bell tents (each double or twin), new in 2026, close to the house. Host prices are plus IVA.
UPDATE rooms SET name_en = 'Bell tent 1', beds = 'Double or twin', sleeps = 2,
  description_en = 'New in 2026, in a quiet spot among the trees close to the house. Made up as a double or twin.',
  check_note = '[CHECK] Tent price: Jordan thinks the house could cost more and tents less. Bathroom arrangement for tents?'
WHERE name_en = 'Private bell tent' AND kind = 'bell_tent';
WITH RECURSIVE n(n) AS (SELECT 2 UNION ALL SELECT n + 1 FROM n WHERE n < 10)
INSERT INTO rooms (name_en, kind, beds, bathroom, sleeps, price_night, description_en, sort, is_public, photo)
SELECT 'Bell tent ' || n.n, 'bell_tent', 'Double or twin', t.bathroom, 2, t.price_night, t.description_en, t.sort, 1, t.photo
FROM n JOIN rooms t ON t.name_en = 'Bell tent 1' AND t.kind = 'bell_tent'
WHERE NOT EXISTS (SELECT 1 FROM rooms WHERE name_en = 'Bell tent ' || n.n);
UPDATE rooms SET is_public = 0, check_note = '[CHECK] Still offering single beds in a shared tent? Hidden from the website for now so it does not double-count the tents.' WHERE name_en = 'Bed in a shared bell tent';

UPDATE facts SET value_en = 'From €250 a day + IVA, plus accommodation', label = 'Flexible hire (alongside other guests)', check_note = '[CHECK] Final name for this option.' WHERE key = 'shared_retreat';
UPDATE facts SET value_en = 'From €750 a day + IVA', check_note = '[CHECK] Minimum nights? Is accommodation included, or charged per room?' WHERE key = 'venue_hire';
UPDATE facts SET value_en = 'From €1,500 a day + IVA', check_note = '[CHECK] How does this sit next to Rent the Finca (from €1,000 a night)?' WHERE key = 'exclusive';
UPDATE facts SET value_en = 'Retreat and event hire prices are plus IVA.', is_public = 0, check_note = '[CHECK] Are room prices for holiday guests IVA-inclusive?' WHERE key = 'iva';

UPDATE blocks SET draft_json = json_set(draft_json, '$.t1_en', 'Flexible hire') WHERE page_slug = 'host' AND kind = 'options' AND json_extract(draft_json, '$.t1_en') = 'Space hire';
UPDATE blocks SET draft_json = json_set(draft_json, '$.intro_en', 'Doubles, twins and singles in the house, some en-suite, plus ten new bell tents close to the house, each set up as a double or twin. Accommodation is priced per room or tent, per night.') WHERE page_slug = 'host' AND kind = 'rooms';
