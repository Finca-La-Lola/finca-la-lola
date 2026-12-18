-- 18 Dec: names of things in Title Case (Ceramics Workshop, Holistic Holidays); headings and sentences stay in sentence case.
UPDATE activities SET name_en = 'Ceramics Workshop' WHERE name_en = 'Ceramics workshop';
UPDATE activities SET name_en = 'Watercolour Workshop' WHERE name_en = 'Watercolour workshop';
UPDATE activities SET name_en = 'Singing Workshop' WHERE name_en = 'Singing workshop';
UPDATE activities SET name_en = 'Kung Fu in the Old Bullring' WHERE name_en = 'Kung fu in the old bullring';
UPDATE activities SET name_en = 'Flamenco Class' WHERE name_en = 'Flamenco class';
UPDATE activities SET name_en = 'Sound Healing' WHERE name_en = 'Sound healing';
UPDATE activities SET name_en = 'Hiking in El Torcal' WHERE name_en = 'Hiking in El Torcal';
UPDATE activities SET name_en = 'The Alhambra in Granada' WHERE name_en = 'The Alhambra in Granada';
UPDATE activities SET name_en = 'Paella Night' WHERE name_en = 'Paella night';
UPDATE activities SET name_en = 'Granada and Its Tapas' WHERE name_en = 'Granada and its tapas';
UPDATE activities SET name_en = 'Córdoba and the Mezquita' WHERE name_en = 'Córdoba and the Mezquita';
UPDATE activities SET name_en = 'El Chorro Lakes' WHERE name_en = 'El Chorro lakes';
UPDATE activities SET name_en = 'The Beach' WHERE name_en = 'The beach';
UPDATE activities SET name_en = 'Olive Oil Tasting' WHERE name_en = 'Olive oil tasting';
UPDATE activities SET name_en = 'Wine Tasting' WHERE name_en = 'Wine tasting';
UPDATE activities SET name_en = 'Flamingos at Fuente de Piedra' WHERE name_en = 'Flamingos at Fuente de Piedra';
UPDATE spaces SET name_en = 'The New Pavilion (Shala)' WHERE name_en = 'The new pavilion (Shala)';
UPDATE spaces SET name_en = 'Main Pool' WHERE name_en = 'Main pool';
UPDATE spaces SET name_en = 'Quiet Pool' WHERE name_en = 'Quiet pool';
UPDATE spaces SET name_en = 'The Land' WHERE name_en = 'The land';
UPDATE events SET title_en = 'Holistic Holidays: Spring' WHERE title_en = 'Holistic Holidays: spring';
UPDATE events SET title_en = 'Holistic Holidays: Autumn' WHERE title_en = 'Holistic Holidays: autumn';
UPDATE events SET title_en = 'Spring Day Events' WHERE title_en = 'Spring day events';
UPDATE events SET title_en = 'Partner Yoga with Sevanti Unity' WHERE title_en = 'Partner Yoga with Sevanti Unity';
UPDATE rooms SET name_en = 'Bed in a Shared Bell Tent' WHERE name_en = 'Bed in a shared bell tent';
UPDATE rooms SET name_en = 'Campervan Pitch' WHERE name_en = 'Campervan pitch';
UPDATE rooms SET name_en = 'Top Floor Suite' WHERE name_en = 'Top floor suite';
UPDATE rooms SET name_en = 'Bell Tent ' || substr(name_en, 10) WHERE name_en LIKE 'Bell tent %';
UPDATE pages SET title_en = 'Host with Us' WHERE title_en = 'Host with us';
UPDATE pages SET title_en = 'Run Your Event Here' WHERE title_en = 'Run your event here';
UPDATE pages SET title_en = 'Rooms and Tents' WHERE title_en = 'Rooms and tents';
UPDATE pages SET title_en = 'Getting Here and Nearby' WHERE title_en = 'Getting here and nearby';
UPDATE pages SET title_en = 'Projects and Get Involved' WHERE title_en = 'Projects and get involved';
UPDATE pages SET title_en = 'Retreats at Finca La Lola' WHERE title_en = 'Retreats at Finca La Lola';
UPDATE blocks SET draft_json = json_set(draft_json, '$.t1_en', 'Rooms and Tents') WHERE kind = 'tiles' AND json_extract(draft_json, '$.t1_en') = 'Rooms and tents';
UPDATE blocks SET draft_json = json_set(draft_json, '$.t1_en', 'Host with Us') WHERE kind = 'tiles' AND json_extract(draft_json, '$.t1_en') = 'Host with us';
UPDATE blocks SET draft_json = json_set(draft_json, '$.t1_en', 'Run Your Event Here') WHERE kind = 'tiles' AND json_extract(draft_json, '$.t1_en') = 'Run your event here';
UPDATE blocks SET draft_json = json_set(draft_json, '$.t1_en', 'Getting Here and Nearby') WHERE kind = 'tiles' AND json_extract(draft_json, '$.t1_en') = 'Getting here and nearby';
UPDATE blocks SET draft_json = json_set(draft_json, '$.t1_en', 'Projects and Get Involved') WHERE kind = 'tiles' AND json_extract(draft_json, '$.t1_en') = 'Projects and get involved';
UPDATE blocks SET draft_json = json_set(draft_json, '$.t2_en', 'Rooms and Tents') WHERE kind = 'tiles' AND json_extract(draft_json, '$.t2_en') = 'Rooms and tents';
UPDATE blocks SET draft_json = json_set(draft_json, '$.t2_en', 'Host with Us') WHERE kind = 'tiles' AND json_extract(draft_json, '$.t2_en') = 'Host with us';
UPDATE blocks SET draft_json = json_set(draft_json, '$.t2_en', 'Run Your Event Here') WHERE kind = 'tiles' AND json_extract(draft_json, '$.t2_en') = 'Run your event here';
UPDATE blocks SET draft_json = json_set(draft_json, '$.t2_en', 'Getting Here and Nearby') WHERE kind = 'tiles' AND json_extract(draft_json, '$.t2_en') = 'Getting here and nearby';
UPDATE blocks SET draft_json = json_set(draft_json, '$.t2_en', 'Projects and Get Involved') WHERE kind = 'tiles' AND json_extract(draft_json, '$.t2_en') = 'Projects and get involved';
UPDATE blocks SET draft_json = json_set(draft_json, '$.t3_en', 'Rooms and Tents') WHERE kind = 'tiles' AND json_extract(draft_json, '$.t3_en') = 'Rooms and tents';
UPDATE blocks SET draft_json = json_set(draft_json, '$.t3_en', 'Host with Us') WHERE kind = 'tiles' AND json_extract(draft_json, '$.t3_en') = 'Host with us';
UPDATE blocks SET draft_json = json_set(draft_json, '$.t3_en', 'Run Your Event Here') WHERE kind = 'tiles' AND json_extract(draft_json, '$.t3_en') = 'Run your event here';
UPDATE blocks SET draft_json = json_set(draft_json, '$.t3_en', 'Getting Here and Nearby') WHERE kind = 'tiles' AND json_extract(draft_json, '$.t3_en') = 'Getting here and nearby';
UPDATE blocks SET draft_json = json_set(draft_json, '$.t3_en', 'Projects and Get Involved') WHERE kind = 'tiles' AND json_extract(draft_json, '$.t3_en') = 'Projects and get involved';
UPDATE blocks SET draft_json = json_set(draft_json, '$.t1_en', 'Flexible Retreats') WHERE kind = 'options' AND json_extract(draft_json, '$.t1_en') = 'Flexible retreats';
UPDATE blocks SET draft_json = json_set(draft_json, '$.t2_en', 'Retreat Venue Hire') WHERE kind = 'options' AND json_extract(draft_json, '$.t2_en') = 'Retreat venue hire';
UPDATE blocks SET draft_json = json_set(draft_json, '$.t3_en', 'Exclusive Hire') WHERE kind = 'options' AND json_extract(draft_json, '$.t3_en') = 'Exclusive hire';
UPDATE facts SET label = 'Flexible Retreats (smaller groups)' WHERE key = 'shared_retreat' AND label = 'Flexible retreats (smaller groups)';

-- Photos for events, chosen in the dashboard or in Edit mode
ALTER TABLE events ADD COLUMN photo TEXT;

-- Food, transfers, activities and trips: a guide, arranged with trusted local suppliers, paid to them directly
UPDATE facts SET value_en = 'About €50 per person a day, a guide that depends on numbers' WHERE key = 'food';
UPDATE facts SET value_en = 'About €10 per person each way, with a trusted local driver' WHERE key = 'transfer';
UPDATE blocks SET draft_json = json_set(draft_json, '$.text_en', 'We work with trusted local cooks who plan menus with you, from simple and nourishing to celebration feasts. Mostly plant-based, using what is in season, with every diet looked after. Food prices are a guide and depend on numbers; we help you arrange it all, and you pay the cooks directly.')
  WHERE page_slug = 'host' AND kind = 'text_photo' AND json_extract(draft_json, '$.title_en') = 'Meals your group will talk about'
  AND json_extract(draft_json, '$.text_en') = 'Our cooks plan menus with you, from simple and nourishing to celebration feasts. Mostly plant-based, using what is in season, with every diet looked after.';
UPDATE blocks SET draft_json = json_set(draft_json, '$.note_en', 'Prices are a guide and depend on numbers. We help you arrange everything with our trusted network of local providers, and you pay them directly.')
  WHERE kind = 'activities' AND COALESCE(json_extract(draft_json, '$.note_en'), '') = '';
UPDATE blocks SET draft_json = json_set(draft_json, '$.items_en', replace(json_extract(draft_json, '$.items_en'),
  'We can arrange a transfer for about €10 per person each way, or you can hire a car.',
  'We can arrange a transfer with a trusted local driver, about €10 per person each way and paid to them directly, or you can hire a car.'))
  WHERE page_slug = 'contact' AND kind = 'faq';

-- Flexible retreats: the Domo for small groups; food from trusted local cooks; calculator note
UPDATE blocks SET draft_json = json_set(draft_json,
  '$.t1_en', 'A space of your own',
  '$.x1_en', 'Smaller groups love the Domo, a little further from the house for more privacy. We agree spaces and times with you before you arrive.',
  '$.x3_en', 'Breakfast is included, and our trusted local cooks can make lunch and dinner for your group.',
  '$.calcnote_en', 'An estimate to help you plan, with our current prices. Food, transfers and activities are a guide and depend on numbers: we help you arrange them with trusted local suppliers, and you pay them directly. We confirm everything in a proposal, and a €500 deposit holds your dates.')
  WHERE page_slug = 'host' AND kind = 'flexcalc';

-- Breakfast: 7:30 to 9:30, a quiet time of day
UPDATE blocks SET draft_json = json_set(draft_json, '$.rows_en', replace(replace(replace(json_extract(draft_json, '$.rows_en'),
  '8:00 Coffee and sunrise on the Morning Terrace' || char(10), ''),
  '10:30 Breakfast, included in your stay', '12:00 The pool, a walk in the oak woods, or a trip to Granada'),
  '9:00 Free morning practice', '7:30 A quiet breakfast, with tea and coffee, until 9:30' || char(10) || '10:00 Free morning practice'))
  WHERE kind = 'day' AND page_slug IN ('home', 'holistic-holidays') AND instr(json_extract(draft_json, '$.rows_en'), '10:30 Breakfast, included in your stay') > 0;
UPDATE blocks SET draft_json = json_set(draft_json, '$.rows_en', replace(json_extract(draft_json, '$.rows_en'),
  '12:00 The pool, a walk in the oak woods, or a trip to Granada' || char(10) || '12:00 The pool, a walk in the oak woods, or a trip to Granada',
  '12:00 The pool, a walk in the oak woods, or a trip to Granada'))
  WHERE kind = 'day' AND page_slug IN ('home', 'holistic-holidays');
UPDATE blocks SET sort = sort + 1 WHERE page_slug IN ('stay', 'holistic-holidays') AND sort >= 3
  AND NOT EXISTS (SELECT 1 FROM blocks WHERE page_slug = 'stay' AND kind = 'text_photo' AND json_extract(draft_json, '$.eyebrow_en') = 'Mornings');
INSERT INTO blocks (page_slug, kind, sort, draft_json)
  SELECT p.slug, 'text_photo', 3, '{"eyebrow_en": "Mornings", "eyebrow_es": "Las mañanas", "title_en": "Wake up at your own pace", "text_en": "Breakfast, teas and coffees are included with your stay, from 7:30 to 9:30 every day. We keep it a quiet time of day, so you can wake up slowly and find space for your own morning routines and rituals.", "photo": "", "photo_label": "Breakfast on the Morning Terrace", "photo_tags": "breakfast, morning terrace, food", "bg": "yellow", "flip": "1"}'
  FROM (SELECT 'stay' AS slug UNION ALL SELECT 'holistic-holidays') p
  WHERE NOT EXISTS (SELECT 1 FROM blocks b WHERE b.page_slug = p.slug AND b.kind = 'text_photo' AND json_extract(b.draft_json, '$.eyebrow_en') = 'Mornings');
UPDATE blocks SET draft_json = json_set(draft_json, '$.x1_en', 'Breakfast, tea and coffee are included, from 7:30 to 9:30. For lunch, use the shared kitchen or try a local menu del día, three courses for about €14. Paella night and a barbecue each week.')
  WHERE page_slug = 'stay' AND kind = 'pillars' AND json_extract(draft_json, '$.x1_en') LIKE 'Breakfast is included. For lunch%';
