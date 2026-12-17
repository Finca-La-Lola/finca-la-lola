-- Stay page: more from the old Holistic Holidays page (eat, sleep, do, be; experiences; days out; who it's for).
UPDATE blocks SET sort = 6 WHERE page_slug = 'stay' AND kind = 'text_photo' AND sort = 3;
UPDATE blocks SET sort = 7 WHERE page_slug = 'stay' AND kind = 'friends';
INSERT INTO blocks (page_slug, kind, sort, draft_json) SELECT 'stay', 'points', 3, '{"eyebrow_en": "Holistic Holidays", "title_en": "Eat, sleep, do, be", "intro_en": "Come for a few days, a week or more. There''s no fixed timetable: join in with what you like, or do nothing at all. Weeks have themes too: Adventure, Creativity, Practice, Community and Restoration.", "t1_en": "Eat", "x1_en": "Food cooked here with organic, local ingredients. Help yourself to breakfast and lunch, with fresh produce out all day and a shared kitchen. Paella night and a barbecue each week, €10 each.", "t2_en": "Sleep", "x2_en": "A room in the house, a bell tent among the trees, or a pitch for your campervan. Towels and bedding included.", "t3_en": "Do", "x3_en": "A free morning practice on the land with local teachers: yoga, swimming, kung fu or meditation. Then workshops, trips and treatments if you want them.", "t4_en": "Be", "x4_en": "The pool, the oak woods, the long views. Doing very little is very much allowed."}' WHERE NOT EXISTS (SELECT 1 FROM blocks WHERE page_slug = 'stay' AND kind = 'points' AND sort = 3);
INSERT INTO blocks (page_slug, kind, sort, draft_json) SELECT 'stay', 'pills', 4, '{"eyebrow_en": "Experiences", "title_en": "Add as much or as little as you like", "items_en": "Ceramics workshop €\nWatercolour workshop €\nSinging workshop €\nKung fu in the old bullring €\nFlamenco class €€\nMassage €€\nSound healing €€\nHiking in El Torcal €€\nThe Alhambra in Granada €€", "note_en": "Arranged with local teachers and guides and priced by group size. Let us know what you fancy before you arrive."}' WHERE NOT EXISTS (SELECT 1 FROM blocks WHERE page_slug = 'stay' AND kind = 'pills' AND sort = 4);
INSERT INTO blocks (page_slug, kind, sort, draft_json) SELECT 'stay', 'text_photo', 5, '{"eyebrow_en": "For everyone", "title_en": "Solo, with friends or with the family", "text_en": "The Finca was first built for family holidays, and it still works that way: solo travellers, couples, friends and families all fit in here.\nMálaga, Granada, Córdoba and Ronda are all within about an hour, and Archidona, Salinas and Antequera have good local restaurants for a night out.", "photo": "", "photo_label": "Families by the pool", "photo_tags": "people, main pool", "bg": "white"}' WHERE NOT EXISTS (SELECT 1 FROM blocks WHERE page_slug = 'stay' AND kind = 'text_photo' AND sort = 5);
UPDATE blocks SET draft_json = json_set(draft_json, '$.items_en', 'Ceramics workshop €
Watercolour workshop €
Singing workshop €
Kung fu in the old bullring €
Flamenco class €€
Massage €€
Sound healing €€
Hiking in El Torcal €€
The Alhambra in Granada €€
Paella night or barbecue, €10', '$.note_en', 'Arranged with local teachers and guides and priced by group size. Let us know what you fancy before you arrive.') WHERE page_slug = 'holistic-holidays' AND kind = 'pills' AND json_extract(draft_json, '$.items_en') LIKE 'Ceramics%';
UPDATE blocks SET draft_json = json_set(draft_json, '$.text_en', 'Stay in the house or a bell tent for a few days, a week or more. Each morning there''s a free practice on the land, open to everyone and led by local teachers: yoga, swimming, kung fu or meditation. After that the day is yours: the pool, the oak woods, a trip to Granada or Córdoba, or an afternoon workshop.
Weeks have themes: Adventure, Creativity, Practice, Community and Restoration.') WHERE page_slug = 'holistic-holidays' AND kind = 'text_photo' AND instr(json_extract(draft_json, '$.text_en'), 'join the morning practice in the Domo') > 0;
UPDATE blocks SET draft_json = json_set(draft_json, '$.rows_en', '8:00 Coffee and sunrise on the Morning Terrace
9:00 Free morning practice on the land: yoga, swimming, kung fu or meditation
10:30 Help yourself to breakfast
12:00 The pool, a walk in the oak woods, or a trip to Granada
14:00 Lunch when you are ready, from the shared kitchen
17:00 A workshop, a massage, or nothing at all
20:30 Dinner together: paella night, a barbecue, or cooking with the others') WHERE kind = 'day' AND page_slug IN ('home', 'holistic-holidays') AND instr(json_extract(draft_json, '$.rows_en'), '14:00 Long lunch in the Bodega') > 0;
UPDATE facts SET value_en = '+44 7720 562798', check_note = '[CHECK] From the old website. Still the number to show? A Spanish number too?' WHERE key = 'phone' AND COALESCE(value_en, '') = '';
UPDATE facts SET value_en = 'Towels and bedding. A shared kitchen for guests. Please bring your own toiletries.' WHERE key = 'included' AND value_en = 'Towels and bedding. Please bring your own toiletries.';
