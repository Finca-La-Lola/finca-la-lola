-- 24 Dec, from Jordan: the Plaza de Tienta holds 150, and the Main Pool's unfinished words. Only where the old words are still there.
UPDATE blocks SET draft_json = replace(draft_json, 'old bullring for 100', 'old bullring for 150'), live_json = replace(live_json, 'old bullring for 100', 'old bullring for 150') WHERE instr(draft_json, 'old bullring for 100') > 0 OR instr(live_json, 'old bullring for 100') > 0;
UPDATE spaces SET description_en = 'Our big pool, filled from the spring and looking out over the hills. Long enough for proper laps, and just as good for floating about between sessions.',
  description_es = CASE WHEN COALESCE(trim(description_es), '') = '' THEN 'Nuestra piscina grande, con agua de manantial y vistas a las colinas. Lo bastante larga para nadar en serio, e igual de buena para flotar un rato entre sesiones.' ELSE description_es END
WHERE name_en = 'Main Pool' AND rtrim(trim(description_en), '. ') = 'Beautiful large pool with';
