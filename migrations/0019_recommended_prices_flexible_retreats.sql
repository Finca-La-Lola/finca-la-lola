-- 18 Dec: recommended prices (a week = 6 nights, two weeks = 10 nights), retreat venue hire €1,000 a day,
-- exclusive hire €1,800 a day, and "Flexible retreats" for smaller groups.

UPDATE rooms SET price_night = 140, price_week = 840, price_2weeks = 1400, price_note = NULL WHERE kind = 'room' AND name_en IN ('Room 1', 'Room 2', 'Room 3');
UPDATE rooms SET price_night = 140, price_week = 840, price_2weeks = 1400, price_note = 'As a double. €20 a night for each extra guest in the bunk beds.' WHERE kind = 'room' AND name_en = 'Room 4';
UPDATE rooms SET price_night = 130, price_week = 780, price_2weeks = 1300, price_note = NULL WHERE kind = 'room' AND name_en IN ('Room 5', 'Room 6');
UPDATE rooms SET price_night = 60, price_week = 360, price_2weeks = 600, price_note = NULL WHERE kind = 'room' AND name_en IN ('Room 7', 'Room 8', 'Room 9', 'Room 10');
UPDATE rooms SET price_night = 220, price_week = 1320, price_2weeks = 2200, price_note = 'For two. €25 a night for each extra guest, up to six.',
  description_en = replace(description_en, ' Same price either way.', '')
  WHERE kind = 'apartment' AND name_en = 'Top floor suite';
UPDATE rooms SET price_night = 110, price_week = 660, price_2weeks = 1100 WHERE kind = 'bell_tent' AND name_en LIKE 'Bell tent %';
UPDATE rooms SET price_night = 45, price_week = 270, price_2weeks = 450 WHERE kind = 'bell_tent' AND name_en = 'Bed in a shared bell tent';

UPDATE facts SET value_en = 'From €1,000 a day', check_note = 'Minimum nights?' WHERE key = 'venue_hire';
UPDATE facts SET value_en = 'From €1,800 a day', check_note = NULL WHERE key = 'exclusive';
UPDATE facts SET label = 'Flexible retreats (smaller groups)', value_en = 'From €250 a day, plus the rooms you need', check_note = NULL WHERE key = 'shared_retreat';
UPDATE facts SET value_en = '€360 a week or €600 for two weeks in a single room; from €780 or €1,300 in a double' WHERE key = 'longer';

UPDATE blocks SET draft_json = json_set(draft_json,
  '$.t1_en', 'Flexible retreats',
  '$.x1_en', 'For smaller groups, or anyone who doesn''t need the whole place. Your group has its own practice times in the space that suits you, and you book just the rooms you need. You get the same team, the same food and the same care as a full venue hire. Other guests may be staying too, which keeps the price down and the Finca lively.')
  WHERE page_slug = 'host' AND kind = 'options';
UPDATE blocks SET draft_json = json_set(draft_json, '$.e2_en', 'From €45 a night')
  WHERE page_slug = 'stay' AND kind = 'tiles' AND json_extract(draft_json, '$.e2_en') = 'From €60 a night';
