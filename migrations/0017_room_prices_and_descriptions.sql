-- 18 Dec: room and tent prices (night, week, two weeks), room descriptions, top floor suite,
-- what's included, one IVA note instead of "+ IVA" after every price, whole-Finca off-season price,
-- Ronda drive time, Jordan leading Holistic Holidays.

ALTER TABLE rooms ADD COLUMN price_week REAL;
ALTER TABLE rooms ADD COLUMN price_2weeks REAL;

-- Prices (all plus 10% IVA, said once on each page)
UPDATE rooms SET price_night = 120, price_week = 700, price_2weeks = 1250 WHERE kind = 'room' AND name_en IN ('Room 1','Room 2','Room 3','Room 4','Room 5','Room 6');
UPDATE rooms SET price_night = 50, price_week = 300, price_2weeks = 500 WHERE kind = 'room' AND name_en IN ('Room 7','Room 8','Room 9','Room 10');
UPDATE rooms SET price_night = 100, price_week = 600, price_2weeks = 1000 WHERE kind = 'bell_tent' AND name_en LIKE 'Bell tent %';
UPDATE rooms SET price_night = 50, price_week = 300, price_2weeks = 500, is_public = 1,
  description_en = 'A single bed in one of our new bell tents, shared with one other guest. The most affordable way to stay at the Finca, among the trees close to the house.',
  check_note = NULL
  WHERE kind = 'bell_tent' AND name_en = 'Bed in a shared bell tent';

-- The top floor suite (was "Apartment", hidden)
UPDATE rooms SET name_en = 'Top floor suite', name_es = 'Suite en la planta alta', is_public = 1,
  price_night = 200, price_week = 1200, price_2weeks = 2000, bathroom = 'en-suite', beds = 'A double, or up to 6 singles', sleeps = 6,
  description_en = 'The best of the best at Finca La Lola. This beautiful apartment sits at the very top of the house, with its own bathroom and a terrace with panoramic views across the campo. Stay as two, in a luxurious space with a little more privacy from the rest of the Finca, or set it up with up to six single beds for a group of friends, or as shared rooms on a retreat. Same price either way.',
  check_note = NULL
  WHERE kind = 'apartment' AND name_en IN ('Apartment', 'Top floor suite');

-- Descriptions
UPDATE rooms SET description_en = 'A spacious double with its own en-suite bathroom and a bed closer to a king than a double. Cool and quiet in summer, with the privacy of your own bathroom: a perfect room for a couple.' WHERE kind = 'room' AND name_en = 'Room 1';
UPDATE rooms SET description_en = 'Another spacious en-suite double, cool in summer, with a big, comfortable bed and your own bathroom. A lovely private room for two, or for anyone who wants a little space to themselves.' WHERE kind = 'room' AND name_en = 'Room 2';
UPDATE rooms SET description_en = 'A spacious en-suite room that can be made up as a twin or one big double, so it works as well for two friends as it does for a couple. Cool in summer, with your own bathroom for privacy.' WHERE kind = 'room' AND name_en = 'Room 3';
UPDATE rooms SET description_en = 'Our family room: a spacious en-suite with a bunk bed alongside the main bed, so there is room for children, or friends who don''t mind a ladder. Cool in summer, with your own bathroom.' WHERE kind = 'room' AND name_en = 'Room 4';
UPDATE rooms SET description_en = 'One of our two most spacious rooms, with stunning views and light pouring in. A big, comfortable double bed, closer to a king, and cool in summer. Shares a bathroom with Room 6.' WHERE kind = 'room' AND name_en = 'Room 5';
UPDATE rooms SET description_en = 'The other of our two largest rooms, full of light, with stunning views across the campo and a bed closer to a king than a double. Shares a bathroom with Room 5, which makes the pair ideal for friends or family travelling together.' WHERE kind = 'room' AND name_en = 'Room 6';
UPDATE rooms SET description_en = 'A cosy single room with private access to its own terrace and a shared bathroom. One of the more affordable rooms in the house, with everything you need for a comfortable, restful stay at Finca La Lola.' WHERE kind = 'room' AND name_en = 'Room 7';
UPDATE rooms SET description_en = 'A cosy single room with a shared bathroom. One of the more affordable rooms in the house: simple, comfortable and restful, with everything you need.' WHERE kind = 'room' AND name_en IN ('Room 8', 'Room 9', 'Room 10');

-- Check notes: clear the ones now answered, keep or add the ones still open (only where Claude wrote them)
UPDATE rooms SET check_note = NULL WHERE kind = 'room' AND name_en IN ('Room 1','Room 2','Room 3','Room 5','Room 6','Room 7') AND check_note LIKE '[CHECK]%';
UPDATE rooms SET check_note = 'Beds and sleeps: what is the main bed, and how many does the room sleep with the bunk bed?' WHERE kind = 'room' AND name_en = 'Room 4' AND (check_note IS NULL OR check_note LIKE '[CHECK]%');
UPDATE rooms SET check_note = 'Does this room have its own terrace, like Room 7? If so, add it to the description.' WHERE kind = 'room' AND name_en IN ('Room 8','Room 9','Room 10') AND (check_note IS NULL OR check_note LIKE '[CHECK]%');
UPDATE rooms SET check_note = 'Bathroom arrangement for the tents?' WHERE kind = 'bell_tent' AND name_en = 'Bell tent 1' AND check_note LIKE '[CHECK]%';

-- What's included, and IVA once
UPDATE facts SET value_en = 'Fresh bedding and towels, breakfast, and tea and coffee. Guests can also use the shared kitchen. Please bring your own toiletries.',
  check_note = 'Finance: check what including breakfast, tea and coffee costs per guest night.' WHERE key = 'included';
UPDATE facts SET value_en = 'All our prices are plus 10% IVA.', value_es = 'Todos nuestros precios son más 10% de IVA.', is_public = 1, check_note = NULL WHERE key = 'iva';
UPDATE facts SET value_en = 'From €750 a day' WHERE key = 'venue_hire' AND value_en = 'From €750 a day + IVA';
UPDATE facts SET value_en = 'From €250 a day, plus accommodation' WHERE key = 'shared_retreat' AND value_en = 'From €250 a day + IVA, plus accommodation';
UPDATE facts SET value_en = 'From €1,500 a day' WHERE key = 'exclusive' AND value_en = 'From €1,500 a day + IVA';
UPDATE facts SET value_en = 'From €750 a night out of season, €1,000 in the busiest weeks', check_note = 'Minimum stay? Which weeks count as busiest?' WHERE key = 'whole_finca';
UPDATE facts SET value_en = '€300 a week or €500 for two weeks in a single room; €700 or €1,250 in a double' WHERE key = 'longer';

-- Page copy: one line about IVA and what's included
UPDATE blocks SET draft_json = json_set(draft_json, '$.title_en', 'Rooms, tents and prices',
  '$.intro_en', 'We have recently refurbished every room in the house, giving each its own feel and colour palette. Fresh bedding and towels, breakfast, and tea and coffee are included.',
  '$.note_en', 'Prices are per room or tent, plus 10% IVA. New photos of the rooms are coming in early spring.')
  WHERE page_slug = 'rooms' AND kind = 'rooms';
UPDATE blocks SET draft_json = json_set(draft_json, '$.intro_en', 'Refurbished rooms in the house and new bell tents among the trees. Bedding, towels, breakfast, tea and coffee are included.',
  '$.note_en', 'Prices are per room or tent, plus 10% IVA.')
  WHERE page_slug = 'holistic-holidays' AND kind = 'rooms';
UPDATE blocks SET draft_json = json_set(draft_json, '$.note_en', 'Bedding, towels, breakfast, tea and coffee included. The top floor suite works for two, or as shared rooms for up to six. All prices plus 10% IVA.')
  WHERE page_slug = 'host' AND kind = 'rooms';
UPDATE blocks SET draft_json = json_set(draft_json, '$.intro_en', 'Every option includes help from our team, and as much or as little food as you need. All prices plus 10% IVA.')
  WHERE page_slug = 'host' AND kind = 'options' AND json_extract(draft_json, '$.intro_en') = 'Every option includes help from our team, and as much or as little food as you need.';
UPDATE blocks SET draft_json = json_set(draft_json, '$.items_en', replace(replace(json_extract(draft_json, '$.items_en'),
  'Are prices with IVA? | Prices for retreats and events are plus IVA. [Holiday room prices to confirm.]', 'Are prices with IVA? | All our prices are plus 10% IVA.'),
  'What is included in a stay? | Towels and bedding, and use of the shared kitchen. Please bring your own toiletries.', 'What is included in a stay? | Fresh bedding and towels, breakfast, and tea and coffee, plus use of the shared kitchen. Please bring your own toiletries.'))
  WHERE page_slug = 'contact' AND kind = 'faq';

-- Ronda: about an hour
UPDATE activities SET where_at = 'Ronda, about 1 hour by car', check_note = NULL WHERE name_en = 'Ronda';

-- Holistic Holidays: Jordan leads
UPDATE events SET who = 'Jordan', check_note = NULL WHERE kind = 'holistic_holiday' AND (who IS NULL OR who = '') AND check_note LIKE 'Who leads Holistic Holidays?%';
