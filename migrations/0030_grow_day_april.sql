-- 18 Dec: Grow Day moves to April (planting time): Saturday 17 April 2027, to be confirmed.
UPDATE events SET starts_on = '2027-04-17', ends_on = '2027-04-17', date_note = 'Saturday 17 April 2027 (to be confirmed)'
  WHERE title_en = 'Grow Day' AND starts_on = '2027-06-05';
UPDATE blocks SET draft_json = json_set(draft_json, '$.eyebrow_en', 'Spring Saturdays · Saturday 17 April 2027', '$.eyebrow_es', 'Sábados de primavera · sábado 17 de abril de 2027')
  WHERE page_slug = 'grow-day' AND kind = 'page_hero' AND json_extract(draft_json, '$.eyebrow_en') = 'Spring Saturdays · Saturday 5 June 2027';
