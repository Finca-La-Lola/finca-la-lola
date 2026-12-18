-- 18 Dec: Events page: calendar first; Spring Saturdays lower down in a carousel; a Run your event section
-- with an enquiry form in a pop-up. Holistic Holidays are stays, not events (left out in the code).

UPDATE blocks SET draft_json = json_set(draft_json, '$.sub_en', 'Our own festival, retreats and day events, from the old bullring to the dome.')
  WHERE page_slug = 'events' AND kind = 'page_hero' AND json_extract(draft_json, '$.sub_en') LIKE 'Our own festival, Spring Saturdays%';
UPDATE blocks SET draft_json = json_set(draft_json, '$.eyebrow_en', 'Coming up', '$.eyebrow_es', 'Próximamente')
  WHERE page_slug = 'events' AND kind = 'calendar' AND json_extract(draft_json, '$.eyebrow_en') = 'Calendar';
UPDATE blocks SET sort = 1 WHERE page_slug = 'events' AND kind = 'calendar';
UPDATE blocks SET sort = 2 WHERE page_slug = 'events' AND kind = 'tiles';
UPDATE blocks SET sort = 3 WHERE page_slug = 'events' AND kind = 'series';
UPDATE blocks SET sort = 5 WHERE page_slug = 'events' AND kind = 'friends';

INSERT INTO blocks (page_slug, kind, sort, draft_json)
  SELECT p.slug, 'event_cta', 4, '{"eyebrow_en": "Run your event here", "eyebrow_es": "Organiza tu evento", "title_en": "Bring your event to the Finca", "intro_en": "We love working with like-minded people who want to run festivals, parties, gatherings and day events. Forty-six hectares of land, an old bullring, a dome and big open skies: something about this place gets people buzzing with creativity, and the sun shines for most of the year.", "t1_en": "Shared or exclusive", "x1_en": "Use our spaces alongside other guests, or hire the whole Finca exclusively: the house, the tents and every space, just for your event.", "t2_en": "Room to grow", "x2_en": "From a terrace for 20 to the old bullring for 100, with rooms, bell tents and campervan pitches so people can stay over.", "t3_en": "People who have done it", "x3_en": "We run our own festival here, so we can help with the plan, the site and trusted local suppliers.", "btn_en": "Tell us about your event", "btn_es": "Cuéntanos tu evento", "link": "/run-your-event", "link_text_en": "More about running your event", "form_title_en": "Tell us about your event", "form_sub_en": "A few details and your idea. We will come back within a day or two with options and prices."}'
  FROM (SELECT 'events' AS slug UNION ALL SELECT 'run-your-event') p
  WHERE NOT EXISTS (SELECT 1 FROM blocks b WHERE b.page_slug = p.slug AND b.kind = 'event_cta');
-- On Run your event here the section replaces the plain "Plan your event" box, and does not link to itself
UPDATE blocks SET draft_json = json_remove(draft_json, '$.link', '$.link_text_en') WHERE page_slug = 'run-your-event' AND kind = 'event_cta';
UPDATE blocks SET is_hidden = 1 WHERE page_slug = 'run-your-event' AND kind = 'contact_cta';
