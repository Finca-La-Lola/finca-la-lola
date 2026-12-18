-- 18 Dec: €10 a night more on every room and tent for breakfast; Room 4 sleeps 4; singles open onto the terrace;
-- lunch is not included (shared kitchen, shops, menu del día nearby).

UPDATE rooms SET price_night = price_night + 10, price_week = price_week + 70, price_2weeks = price_2weeks + 140
  WHERE kind IN ('room', 'apartment', 'bell_tent') AND price_night IS NOT NULL AND price_week IS NOT NULL;

UPDATE rooms SET beds = 'Double, plus a bunk bed', sleeps = 4, check_note = NULL,
  description_en = 'Our family room: a spacious en-suite that usually works as a double, with a bunk bed as well, so it sleeps up to four. Cool in summer, with your own bathroom, and ideal for families.'
  WHERE kind = 'room' AND name_en = 'Room 4';
UPDATE rooms SET check_note = NULL,
  description_en = 'A cosy single room with doors that open onto the terrace. One of four singles in a row sharing one bathroom, and one of the more affordable rooms in the house, with everything you need for a comfortable, restful stay at Finca La Lola.'
  WHERE kind = 'room' AND name_en = 'Room 7';
UPDATE rooms SET check_note = NULL,
  description_en = 'A cosy single with doors that open straight onto the terrace. One of four singles in a row sharing one bathroom: simple, comfortable and restful, and one of the more affordable rooms in the house.'
  WHERE kind = 'room' AND name_en IN ('Room 8', 'Room 9', 'Room 10');

-- Lunch: your own, from the shared kitchen or a local menu del día
UPDATE blocks SET draft_json = json_set(draft_json, '$.rows_en', replace(replace(json_extract(draft_json, '$.rows_en'),
  '10:30 Help yourself to breakfast', '10:30 Breakfast, included in your stay'),
  '14:00 Lunch when you are ready, from the shared kitchen', '14:00 Lunch your way: the shared kitchen, or a menu del día in town'))
  WHERE kind = 'day' AND page_slug IN ('home', 'holistic-holidays');
UPDATE blocks SET draft_json = json_set(draft_json, '$.x1_en', 'Breakfast is included. For lunch, use the shared kitchen or try a local menu del día, three courses for about €14. Paella night and a barbecue each week.')
  WHERE page_slug = 'stay' AND kind = 'pillars'
  AND json_extract(draft_json, '$.x1_en') = 'Meals cooked here from organic, local food. Help yourself to breakfast and lunch, with paella night and a barbecue each week.';
UPDATE blocks SET draft_json = json_set(draft_json, '$.items_en', replace(json_extract(draft_json, '$.items_en'),
  'What is included in a stay? | Fresh bedding and towels, breakfast, and tea and coffee, plus use of the shared kitchen. Please bring your own toiletries.',
  'What is included in a stay? | Fresh bedding and towels, breakfast, and tea and coffee, plus use of the shared kitchen. Please bring your own toiletries.' || char(10) ||
  'What about lunch and dinner? | Lunch is up to you. The shared kitchen is yours to use, with shops and a supermarket close by, or try a menu del día in a local restaurant: three courses with a beer or coffee for about €14. Paella night and a barbecue each week are €10 each.'))
  WHERE page_slug = 'contact' AND kind = 'faq' AND instr(json_extract(draft_json, '$.items_en'), 'What about lunch') = 0;
UPDATE blocks SET draft_json = json_set(draft_json, '$.e2_en', 'From €60 a night')
  WHERE page_slug = 'stay' AND kind = 'tiles' AND json_extract(draft_json, '$.e2_en') = 'From €50 a night';

UPDATE facts SET value_en = '€370 a week or €640 for two weeks in a single room; €770 or €1,390 in a double' WHERE key = 'longer';
