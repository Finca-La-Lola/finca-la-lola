-- 18 Dec: Emma off the website until confirmed; Explore Andalusia map; travel times match the map.

-- Emma: take her card off the About team (draft and live) and off Holistic Holidays.
UPDATE blocks SET draft_json = json_remove(draft_json, '$.n4', '$.r4_en', '$.p4', '$.p4_label', '$.p4_tags')
  WHERE page_slug = 'about' AND kind = 'team' AND draft_json IS NOT NULL;
UPDATE blocks SET live_json = json_remove(live_json, '$.n4', '$.r4_en', '$.p4', '$.p4_label', '$.p4_tags')
  WHERE page_slug = 'about' AND kind = 'team' AND live_json IS NOT NULL;
UPDATE events SET who = NULL, check_note = 'Who leads Holistic Holidays? (Emma taken off 18 Dec until it is firmed up.)'
  WHERE who = 'Emma';

-- Getting here: the map as a full-width section near the top.
UPDATE blocks SET sort = sort + 1 WHERE page_slug = 'getting-here' AND sort >= 1
  AND NOT EXISTS (SELECT 1 FROM blocks WHERE page_slug = 'getting-here' AND kind = 'map');
INSERT INTO blocks (page_slug, kind, sort, draft_json)
  SELECT 'getting-here', 'map', 1, '{"eyebrow_en": "Where we are", "eyebrow_es": "Dónde estamos", "title_en": "Explore Andalucía from Finca La Lola", "title_es": "Explora Andalucía desde Finca La Lola", "intro_en": "We are right in the middle of Andalucía, so the cities, mountains and coast are all an easy day out. Click the map to see it bigger.", "intro_es": "Estamos en pleno centro de Andalucía: ciudades, montañas y costa a un paseo en coche. Haz clic en el mapa para verlo más grande."}'
  WHERE NOT EXISTS (SELECT 1 FROM blocks WHERE page_slug = 'getting-here' AND kind = 'map');

-- The "Finding the gate" photo was a map placeholder: now it wants a photo of the gate or the drive.
UPDATE blocks SET draft_json = json_set(draft_json, '$.photo_label', 'The gate and the drive', '$.photo_tags', 'gate, house')
  WHERE page_slug = 'getting-here' AND kind = 'text_photo' AND json_extract(draft_json, '$.photo_label') = 'Map';

-- Contact: show the map in place of the map placeholder.
UPDATE blocks SET draft_json = json_set(draft_json, '$.map', '1')
  WHERE page_slug = 'contact' AND kind = 'contact_form';

-- Travel times, matching the map.
INSERT INTO facts (group_name, key, label, value_en, value_es, sort, is_public)
  SELECT 'Getting here', 'antequera', 'To Antequera', '15 minutes by car', '15 minutos en coche', 3, 1
  WHERE NOT EXISTS (SELECT 1 FROM facts WHERE key = 'antequera');
UPDATE facts SET value_en = '45 minutes by car', value_es = '45 minutos en coche' WHERE key = 'granada';
UPDATE facts SET value_en = '1 hour by car', value_es = '1 hora en coche' WHERE key = 'cordoba';
UPDATE blocks SET draft_json = json_set(draft_json, '$.keys', 'address,airport,transfer,train,archidona_time,antequera,granada,cordoba')
  WHERE page_slug = 'getting-here' AND kind = 'facts_list';
UPDATE activities SET where_at = 'Ronda, about 1 hour by car',
  check_note = 'Drive time: the map says 1 hour, the old Nearby page said 1 hour 30. Which is right?'
  WHERE name_en = 'Ronda';
