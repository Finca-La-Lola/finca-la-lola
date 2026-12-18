-- 18 Dec: guide prices for day trips (entry only, + travel), and the activities agreed in earlier chats.

UPDATE activities SET guide_price = 'Tickets about €22, guided tours from about €40 (+ travel)', price_band = NULL,
  check_note = 'Guide price from the official ticket price (Dec 2026). The Alcazaba has been closed since the August 2026 earthquakes: check before booking.'
  WHERE name_en IN ('The Alhambra in Granada', 'The Alhambra In Granada') AND guide_price IS NULL;
UPDATE activities SET guide_price = 'Entry €15 (+ travel)', check_note = NULL WHERE name_en = 'Córdoba and the Mezquita' AND guide_price IS NULL;
UPDATE activities SET guide_price = 'Real Alcázar about €15.50 (+ travel)', check_note = NULL WHERE name_en = 'Seville' AND guide_price IS NULL;
UPDATE activities SET guide_price = 'Bullring and museum €10 (+ travel)' WHERE name_en = 'Ronda' AND guide_price IS NULL;
UPDATE activities SET guide_price = 'Entry €10, or €18 with a guide (+ travel)', check_note = 'Tickets sell out: book well ahead on the official site.' WHERE name_en = 'Caminito del Rey' AND guide_price IS NULL;
UPDATE activities SET guide_price = 'Kayak hire from €16 for 2 hours (+ travel)', check_note = NULL WHERE name_en IN ('El Chorro Lakes', 'El Chorro lakes') AND guide_price IS NULL;
UPDATE activities SET guide_price = 'Free to walk; guided walks on request (+ travel)', price_band = NULL,
  check_note = 'Price for a guided walk, and who runs it?' WHERE name_en = 'Hiking in El Torcal' AND guide_price IS NULL;
INSERT INTO activities (name_en, kind, short_en, description_en, guide_price, duration, where_at, notice, sort, is_public, check_note)
  SELECT 'Golf at Antequera', 'trip', 'A hilly 18-hole course between El Torcal and the Antequera plain.',
    'Antequera Golf sits 650 metres up, between the El Torcal mountains and the plain below, about 15 minutes from the Finca. Clubs and buggies can be hired, and we can book a tee time for you.',
    '18 holes from about €50 to €60 (+ travel)', 'Half a day', 'Antequera, about 15 minutes by car', 'A day or two ahead', 32, 1, NULL
  WHERE NOT EXISTS (SELECT 1 FROM activities WHERE name_en = 'Golf at Antequera');
INSERT INTO activities (name_en, kind, short_en, description_en, guide_price, duration, where_at, notice, sort, is_public, check_note)
  SELECT 'Spa Day', 'treatment', 'A slow day of warm water and quiet, in Granada''s Moorish baths or a spa nearby.',
    'Spend a slow day at the Hammam Al Ándalus in Granada, Moorish baths at the foot of the Alhambra, with warm, hot and cold pools, a steam room and mint tea. Or we can book a spa day closer to the Finca.',
    'Hammam from about €70 with a short massage (+ travel)', 'Half a day or a day', 'Granada, about 45 minutes by car, or nearby', 'A few days ahead', 33, 1, 'Which spa near the Finca, and its price?'
  WHERE NOT EXISTS (SELECT 1 FROM activities WHERE name_en = 'Spa Day');
INSERT INTO activities (name_en, kind, short_en, description_en, guide_price, duration, where_at, notice, sort, is_public, check_note)
  SELECT 'Horse Riding', 'trip', 'A guided ride through the fields and vineyards near Antequera.',
    'A gentle guided ride through cereal fields, olive groves and vineyards on the plain near Antequera, with a short lesson first for beginners. Rides are best in the morning or near sunset.',
    'From €50 for an hour, €70 for two (+ travel)', '1 or 2 hours', 'Near Antequera, about 20 minutes by car', 'A few days ahead', 34, 1, 'Which stable do we use?'
  WHERE NOT EXISTS (SELECT 1 FROM activities WHERE name_en = 'Horse Riding');
INSERT INTO activities (name_en, kind, short_en, description_en, guide_price, duration, where_at, notice, sort, is_public, check_note)
  SELECT 'Dolmens of Antequera', 'trip', 'Huge stone tombs over 5,000 years old, a World Heritage Site.',
    'The Menga and Viera dolmens and the Romeral tholos are some of the largest prehistoric stone monuments in Europe, and a UNESCO World Heritage Site with El Torcal and the Peña de los Enamorados. Pair it with lunch in Antequera.',
    'Free (+ travel)', 'An hour or two', 'Antequera, about 15 minutes by car', 'Free guided visits can be booked ahead', 35, 1, NULL
  WHERE NOT EXISTS (SELECT 1 FROM activities WHERE name_en = 'Dolmens of Antequera');
INSERT INTO activities (name_en, kind, short_en, description_en, guide_price, duration, where_at, notice, sort, is_public, check_note)
  SELECT 'Wild Swimming', 'trip', 'The lakes and rivers around us, and the good spots to swim in them.',
    'Some of the best swimming in Andalucía is inland. We can point you to the lakes and river spots we love, from the turquoise reservoirs at El Chorro to quieter places closer to home.',
    NULL, 'Half a day', 'Around the Finca and El Chorro', NULL, 36, 1, NULL
  WHERE NOT EXISTS (SELECT 1 FROM activities WHERE name_en = 'Wild Swimming');
INSERT INTO activities (name_en, kind, short_en, description_en, guide_price, duration, where_at, notice, sort, is_public, check_note)
  SELECT 'Yoga and Breathwork', 'workshop', 'A deeper session than the morning practice: movement, breath and stillness.',
    'A deeper session than the morning practice, combining movement, breath and stillness. Good for when you want to go further in.',
    NULL, '90 minutes', 'The Domo or the Pavilion', 'A day ahead', 12, 1, '[PRICE TO SET] Guide price and teacher.'
  WHERE NOT EXISTS (SELECT 1 FROM activities WHERE name_en = 'Yoga and Breathwork');
INSERT INTO activities (name_en, kind, short_en, description_en, guide_price, duration, where_at, notice, sort, is_public, check_note)
  SELECT 'Meditation', 'workshop', 'A guided session to quiet things down.',
    'A guided session to quiet things down, in the Domo, under the trees or by the water.',
    NULL, '1 hour', 'Around the Finca', 'A day ahead', 13, 1, '[PRICE TO SET] Guide price and teacher.'
  WHERE NOT EXISTS (SELECT 1 FROM activities WHERE name_en = 'Meditation');
INSERT INTO activities (name_en, kind, short_en, description_en, guide_price, duration, where_at, notice, sort, is_public, check_note)
  SELECT 'Cooking Class', 'food', 'Learn to cook something properly Spanish with a local cook.',
    'Learn to cook something properly Spanish with a local cook: paella, gazpacho, or whatever is in season. Then eat it together.',
    NULL, '3 hours', 'The Finca', 'A few days ahead', 40, 1, '[PRICE TO SET] Guide price and cook.'
  WHERE NOT EXISTS (SELECT 1 FROM activities WHERE name_en = 'Cooking Class');
INSERT INTO activities (name_en, kind, short_en, description_en, guide_price, duration, where_at, notice, sort, is_public, check_note)
  SELECT 'Astronomy Night', 'food', 'Dark, clear skies and someone who knows them well.',
    'The skies above Archidona are dark and clear. A guided evening looking at the stars, with a local astronomer or someone who just knows the sky well.',
    NULL, '2 hours, after dark', 'The Finca', 'A week ahead', 41, 1, '[PRICE TO SET] Who leads it, and a guide price.'
  WHERE NOT EXISTS (SELECT 1 FROM activities WHERE name_en = 'Astronomy Night');
