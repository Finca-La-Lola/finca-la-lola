-- 18 Dec: The Cosmic Dance copy and ticket link, from the current fincalalola.com page.
UPDATE events SET ticket_url = 'https://www.tickettailor.com/all-tickets/fincalalola/'
  WHERE title_en = 'The Cosmic Dance' AND COALESCE(ticket_url, '') = '';
UPDATE blocks SET draft_json = json_set(draft_json,
  '$.title_en', 'Set sail with The Cosmic Boat',
  '$.text_en', 'The Cosmic Dance is our festival of music, movement and creativity, made with The Cosmic Boat: a crew of musicians, dancers, artists and dreamers.' || char(10) || 'The days unfold as a story. Our navigator guides everyone from planet to planet, and each landing is a new session: workshops, dance, art, song and play, open to anyone who wants to step off the boat and join in. Live music comes from the Cosmic Boat crew. The full programme is coming soon.')
  WHERE page_slug = 'cosmic-dance' AND kind = 'text_photo' AND json_extract(draft_json, '$.eyebrow_en') = 'What it is'
  AND instr(json_extract(draft_json, '$.text_en'), '[More from Sandy') > 0;
UPDATE blocks SET draft_json = json_set(draft_json, '$.items_en',
  'Who is it for? | Anyone who wants to sing, dance, make things and play. No experience needed. Bring your friends.' || char(10) || json_extract(draft_json, '$.items_en'))
  WHERE page_slug = 'cosmic-dance' AND kind = 'faq' AND instr(json_extract(draft_json, '$.items_en'), 'Who is it for?') = 0;
