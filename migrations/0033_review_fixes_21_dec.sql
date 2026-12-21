-- 21 Dec, from the first Sunday review. Each change only applies if the text is still as seeded,
-- so anything Jordan has already edited in Edit mode is left alone.

-- Holistic Holidays: no themed weeks; mornings left loose (a swim, quiet, reflection, your own practice, or a session with the team).
UPDATE blocks SET draft_json = json_set(draft_json, '$.text_en', 'Stay in the house or a bell tent for a few days, a week or more. Mornings are yours to take slowly: a swim in the spring-fed pool, a quiet coffee, time for reflection and your own rituals, or a session with one of the team here if you would like company. After that the day is yours: the oak woods, a trip to Granada or Córdoba, or an afternoon workshop.
There is no fixed programme. When you book, we tell you what is happening while you are here, and we can shape your stay around the things you would like to do, from a ceramics workshop to a day at the Alhambra.')
  WHERE page_slug = 'holistic-holidays' AND kind = 'text_photo' AND json_extract(draft_json, '$.text_en') LIKE '%Weeks have themes%';

UPDATE blocks SET draft_json = json_set(draft_json, '$.rows_en', replace(json_extract(draft_json, '$.rows_en'),
  '10:00 Free morning practice on the land: yoga, swimming, kung fu or meditation',
  '10:00 Your own morning: quiet time, a swim, your own practice, or a session with one of the team'))
  WHERE kind = 'day' AND page_slug IN ('holistic-holidays', 'home') AND json_extract(draft_json, '$.rows_en') LIKE '%10:00 Free morning practice on the land%';

UPDATE blocks SET draft_json = json_set(draft_json, '$.x3_en', 'Quiet mornings for reflection and your own practice, or join a session with one of the team. Then workshops and trips if you want them.')
  WHERE page_slug = 'stay' AND kind = 'pillars' AND json_extract(draft_json, '$.x3_en') = 'A free morning practice on the land, then workshops and trips if you want them.';

UPDATE blocks SET draft_json = json_set(draft_json, '$.sub_en', 'Slow mornings, practice if you want it, then the day is yours.')
  WHERE page_slug = 'holistic-holidays' AND kind = 'page_hero' AND json_extract(draft_json, '$.sub_en') = 'A holiday with practice built in. Morning practice if you want it, then the day is yours.';
UPDATE blocks SET draft_json = json_set(draft_json, '$.x1_en', 'Slow mornings, practice if you want it, then the day is yours.')
  WHERE page_slug = 'stay' AND kind = 'tiles' AND json_extract(draft_json, '$.x1_en') = 'A holiday with practice built in. Morning practice if you want it, then the day is yours.';

UPDATE events SET summary_en = 'The autumn season: come for a few days or a week.' WHERE title_en = 'Holistic Holidays: Autumn' AND summary_en = 'The autumn season, with themed weeks.';

-- Capacity: the site says up to 20 guests in the house. On Host with Us the bed totals stay, counting rooms as groups use them:
-- Room 4 as a double (the bunk bed is for families) and the Top Floor Suite for 4. That makes 20 in the house, 40 with the tents.
ALTER TABLE rooms ADD COLUMN group_sleeps INTEGER;
ALTER TABLE rooms ADD COLUMN group_beds TEXT;
ALTER TABLE rooms ADD COLUMN group_note TEXT;
UPDATE rooms SET group_sleeps = 2, group_beds = 'Double' WHERE name_en = 'Room 4';
UPDATE rooms SET group_sleeps = 4, group_beds = 'A double, or up to 4 singles', group_note = 'For two. €25 a night for each extra guest, up to four.' WHERE name_en = 'Top Floor Suite';
UPDATE blocks SET draft_json = json_set(draft_json, '$.note_en', 'Bedding, towels, breakfast, tea and coffee included. The Top Floor Suite works for two, or as a shared room for up to four. All prices plus 10% IVA.')
  WHERE page_slug = 'host' AND kind = 'rooms' AND json_extract(draft_json, '$.note_en') LIKE '%top floor suite works for two, or as shared rooms for up to six%';
UPDATE facts SET value_en = 'Up to 20 guests in the house, plus bell tents', value_es = 'Hasta 20 huéspedes en la casa, y tiendas campana', check_note = 'Confirm the tourism licence is for 20 guests, and whether it covers the bell tents (Jordan, 21 Dec).'
  WHERE key = 'sleeps' AND value_en = 'Up to 20 in the house, plus bell tents';

-- Privacy and Booking terms: holding pages so the footer links lead somewhere. Full versions come after Beds24.
INSERT INTO pages (slug, section, sort, title_en, title_es, status) SELECT 'privacy', 'legal', 20, 'Privacy', 'Privacidad', 'draft' WHERE NOT EXISTS (SELECT 1 FROM pages WHERE slug = 'privacy');
INSERT INTO blocks (page_slug, kind, sort, draft_json) SELECT 'privacy', 'page_hero', 0, '{"eyebrow_en": "Privacy", "eyebrow_es": "Privacidad", "title_en": "Privacy policy", "title_es": "Política de privacidad", "sub_en": "Our full privacy policy is coming soon.", "sub_es": "Nuestra política de privacidad completa estará disponible muy pronto.", "photo": "", "photo_label": "The land", "photo_tags": "the land, landscape"}' WHERE NOT EXISTS (SELECT 1 FROM blocks WHERE page_slug = 'privacy' AND kind = 'page_hero');
INSERT INTO blocks (page_slug, kind, sort, draft_json) SELECT 'privacy', 'contact_cta', 1, '{"eyebrow_en": "In the meantime", "eyebrow_es": "Mientras tanto", "title_en": "Questions about your details?", "title_es": "¿Preguntas sobre tus datos?", "text_en": "If you would like to know what we hold about you, or want us to change or delete it, just write to us at info@fincalalola.com.", "text_es": "Si quieres saber qué datos tenemos sobre ti, o que los cambiemos o borremos, escríbenos a info@fincalalola.com.", "btn_en": "Get in touch", "btn_es": "Escríbenos"}' WHERE NOT EXISTS (SELECT 1 FROM blocks WHERE page_slug = 'privacy' AND kind = 'contact_cta');

INSERT INTO pages (slug, section, sort, title_en, title_es, status) SELECT 'terms', 'legal', 21, 'Booking Terms', 'Condiciones de reserva', 'draft' WHERE NOT EXISTS (SELECT 1 FROM pages WHERE slug = 'terms');
INSERT INTO blocks (page_slug, kind, sort, draft_json) SELECT 'terms', 'page_hero', 0, '{"eyebrow_en": "Booking terms", "eyebrow_es": "Condiciones de reserva", "title_en": "Booking terms", "title_es": "Condiciones de reserva", "sub_en": "Our full booking terms are coming soon.", "sub_es": "Nuestras condiciones de reserva completas estarán disponibles muy pronto.", "photo": "", "photo_label": "The house", "photo_tags": "house"}' WHERE NOT EXISTS (SELECT 1 FROM blocks WHERE page_slug = 'terms' AND kind = 'page_hero');
INSERT INTO blocks (page_slug, kind, sort, draft_json) SELECT 'terms', 'contact_cta', 1, '{"eyebrow_en": "In the meantime", "eyebrow_es": "Mientras tanto", "title_en": "Ask us about your booking", "title_es": "Pregúntanos por tu reserva", "text_en": "Get in touch and we will send you the terms for your stay, retreat or event before you book.", "text_es": "Escríbenos y te enviaremos las condiciones de tu estancia, retiro o evento antes de reservar.", "btn_en": "Get in touch", "btn_es": "Escríbenos"}' WHERE NOT EXISTS (SELECT 1 FROM blocks WHERE page_slug = 'terms' AND kind = 'contact_cta');
