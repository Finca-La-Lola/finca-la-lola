-- 18 Dec: Cities and culture as their own section, each with a list of things to see, do and eat there.
ALTER TABLE activities ADD COLUMN highlights_en TEXT;
ALTER TABLE activities ADD COLUMN highlights_es TEXT;

UPDATE activities SET kind = 'city', guide_price = NULL, check_note = NULL, sort = 1,
  highlights_en = 'See: The Plaza Ochavada, an unusual eight-sided square from the 1780s' || char(10) || 'See: The Ermita de la Virgen de Gracia, on the hill above the town, with views for miles' || char(10) || 'Eat: Tapas in the bars around the square'
  WHERE name_en = 'Archidona';
UPDATE activities SET kind = 'city', guide_price = NULL, check_note = NULL, sort = 3,
  highlights_en = 'See: The Alcazaba and the Gibralfaro castle, with views over the port' || char(10) || 'See: The Picasso Museum, in the city where he was born' || char(10) || 'See: The cathedral' || char(10) || 'Do: Walk the port and Malagueta beach' || char(10) || 'Eat: Espetos, sardines grilled on the beach' || char(10) || 'Eat: The Atarazanas market'
  WHERE name_en = 'Málaga';
UPDATE activities SET name_en = 'Granada', name_es = 'Granada', kind = 'city', guide_price = NULL, check_note = NULL, sort = 4,
  short_en = 'The Alhambra, the old Albaicín and the snow on the Sierra Nevada, 45 minutes away.',
  description_en = 'One of the great cities of Andalucía, where the Moorish and Christian worlds meet. Give it a full day.',
  highlights_en = 'See: The Alhambra palaces and gardens. Tickets about €22, guided tours from about €40. Book well ahead' || char(10) || 'See: The Albaicín, and the Mirador de San Nicolás at sunset' || char(10) || 'See: The cathedral and the Royal Chapel' || char(10) || 'Do: The Hammam Al Ándalus, Moorish baths below the Alhambra (from about €70)' || char(10) || 'Eat: Tapas, often free with a drink'
  WHERE name_en IN ('Granada and Its Tapas', 'Granada and its tapas');
UPDATE activities SET name_en = 'Córdoba', name_es = 'Córdoba', kind = 'city', guide_price = NULL, check_note = NULL, sort = 5,
  short_en = 'The Mezquita, the Roman bridge and flower-filled patios, an hour away.',
  highlights_en = 'See: The Mezquita, the great mosque-cathedral. Entry €15' || char(10) || 'See: The Alcázar de los Reyes Cristianos and its gardens' || char(10) || 'See: The Roman bridge at sunset' || char(10) || 'Do: Get lost in the Judería and its flower-filled patios' || char(10) || 'Eat: Salmorejo and flamenquín'
  WHERE name_en = 'Córdoba and the Mezquita';
UPDATE activities SET kind = 'city', guide_price = NULL, check_note = NULL, sort = 6,
  highlights_en = 'See: The Puente Nuevo bridge over the El Tajo gorge' || char(10) || 'See: The old bullring and its museum' || char(10) || 'See: The Arab baths' || char(10) || 'Do: Walk down to the viewpoints below the bridge' || char(10) || 'Eat: Wine from the Serranía de Ronda'
  WHERE name_en = 'Ronda';
UPDATE activities SET kind = 'city', guide_price = NULL, check_note = NULL, sort = 7,
  highlights_en = 'See: The cathedral and the Giralda tower' || char(10) || 'See: The Real Alcázar palaces and gardens' || char(10) || 'See: The Plaza de España' || char(10) || 'Do: A flamenco show in Triana or Santa Cruz' || char(10) || 'Eat: Tapas in Triana'
  WHERE name_en = 'Seville';
INSERT INTO activities (name_en, name_es, kind, short_en, description_en, where_at, sort, is_public, highlights_en)
  SELECT 'Antequera', 'Antequera', 'city', 'Our nearest city: churches, a Moorish fortress and 5,000-year-old dolmens.',
    'A handsome old city in the middle of Andalucía, with more than thirty churches and a World Heritage Site on its doorstep. Easy to pair with El Torcal.',
    'Antequera, about 15 minutes by car', 2, 1,
    'See: The Dolmens of Antequera, giant stone tombs over 5,000 years old. Free, and a UNESCO World Heritage Site' || char(10) || 'See: The Alcazaba and the Real Colegiata de Santa María' || char(10) || 'See: The Peña de los Enamorados, the rock shaped like a sleeping face' || char(10) || 'Do: Walk the limestone paths of El Torcal' || char(10) || 'Eat: Porra antequerana, a thick cold tomato soup, and molletes, soft local bread rolls'
  WHERE NOT EXISTS (SELECT 1 FROM activities WHERE name_en = 'Antequera');
-- The Alhambra and the Dolmens now sit inside Granada and Antequera
UPDATE activities SET is_public = 0, check_note = 'Hidden 18 Dec: now listed under Granada in Cities and culture.' WHERE name_en IN ('The Alhambra in Granada', 'The Alhambra In Granada');
UPDATE activities SET is_public = 0, check_note = 'Hidden 18 Dec: now listed under Antequera in Cities and culture.' WHERE name_en = 'Dolmens of Antequera';

-- Spa day in Granada; massages here at the Finca; the stable in Antequera
UPDATE activities SET short_en = 'A slow day of warm water and quiet in Granada''s Moorish baths.',
  description_en = 'Spend a slow day at the Hammam Al Ándalus in Granada, Moorish baths at the foot of the Alhambra, with warm, hot and cold pools, a steam room and mint tea. Massages are also available here at the Finca.',
  where_at = 'Granada, about 45 minutes by car', provider = 'Hammam Al Ándalus, Granada', check_note = NULL
  WHERE name_en = 'Spa Day';
UPDATE activities SET provider = 'Equialia, Los Llanos de Antequera', check_note = NULL WHERE name_en = 'Horse Riding';

-- Tastings: Claude's suggestions to contact
UPDATE activities SET where_at = 'An award-winning mill near Antequera',
  provider = 'Suggested: Almazara Finca La Torre, Bobadilla (Antequera)',
  check_note = 'Suggested 18 Dec: contact Finca La Torre about visits, tastings and a price.'
  WHERE name_en = 'Olive Oil Tasting';
UPDATE activities SET short_en = 'Sweet Málaga wines and a cellar tour at a bodega near Antequera.',
  description_en = 'A guided visit and tasting at a family bodega near Antequera, from dry wines to the sweet wines Málaga is known for. It pairs well with the flamingos at Fuente de Piedra.',
  where_at = 'Near Antequera', provider = 'Suggested: Bodegas Málaga Virgen (Fuente de Piedra) or Bodega Cortijo La Fuente (Mollina)',
  check_note = 'Suggested 18 Dec: contact one of these about visits, tastings and a price.'
  WHERE name_en = 'Wine Tasting';

-- Getting here and nearby: a Cities and culture section before Days out
UPDATE blocks SET sort = sort + 1 WHERE page_slug = 'getting-here' AND sort >= 4
  AND NOT EXISTS (SELECT 1 FROM blocks WHERE page_slug = 'getting-here' AND kind = 'activities' AND json_extract(draft_json, '$.only') = 'city');
INSERT INTO blocks (page_slug, kind, sort, draft_json)
  SELECT 'getting-here', 'activities', 4, '{"eyebrow_en": "Cities and culture", "eyebrow_es": "Ciudades y cultura", "title_en": "Andalucía from its heart", "intro_en": "We sit right in the middle of Andalucía, so its great cities are all within easy reach: Moorish palaces, white towns and long lunches. Go for the day and come home to the quiet. We can help with transport.", "only": "city", "note_en": "Prices are a guide. We help you arrange everything with our trusted network of local providers, and you pay them directly."}'
  WHERE NOT EXISTS (SELECT 1 FROM blocks WHERE page_slug = 'getting-here' AND kind = 'activities' AND json_extract(draft_json, '$.only') = 'city');
UPDATE blocks SET draft_json = json_set(draft_json, '$.intro_en', 'Mountains, lakes, walks and tastings. Click any of them for more; we can help you plan.')
  WHERE page_slug = 'getting-here' AND kind = 'activities' AND json_extract(draft_json, '$.only') = 'trip'
  AND json_extract(draft_json, '$.intro_en') LIKE 'Towns, cities, walks and tastings%';
