-- 24 Dec, from Jordan: the Plaza de Tienta holds 150. Only where the old words are still there.
UPDATE spaces SET description_en = replace(description_en, 'up to 100 people on soft sand', 'up to 150 people on soft sand') WHERE name_en = 'Plaza de Tienta';
