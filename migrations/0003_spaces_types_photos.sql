-- Spaces: a type (practice space, around the Finca, project), a photo, and better descriptions.
-- Descriptions only change where nobody has edited them in the dashboard yet.
ALTER TABLE spaces ADD COLUMN kind TEXT;
ALTER TABLE spaces ADD COLUMN photo TEXT;
ALTER TABLE rooms ADD COLUMN photo TEXT;
UPDATE spaces SET kind = 'project' WHERE name_en = 'Yoga Barn';
UPDATE spaces SET kind = 'practice' WHERE name_en = 'The new pavilion (Shala)';
UPDATE spaces SET description_en = 'Our newest space: an 80m² floor in front of the house, looking out across the valley. Room for about 30 people to move. A roof is planned for 2027.' WHERE name_en = 'The new pavilion (Shala)' AND (description_en IS NULL OR description_en = 'In front of the house, with views across the valley. Floor built 2026; roof structure early 2027.');
UPDATE spaces SET kind = 'practice' WHERE name_en = 'El Domo';
UPDATE spaces SET description_en = 'A 12m dome out in the grounds. Round, warm and good for sound, so it suits workshops, singing, dance and smaller groups.' WHERE name_en = 'El Domo' AND (description_en IS NULL OR description_en = 'A round space in the grounds for movement, workshops and sound.');
UPDATE spaces SET kind = 'practice' WHERE name_en = 'Plaza de Tienta';
UPDATE spaces SET description_en = 'The old training ring from the Finca''s bull-farm days: a circle of whitewashed walls with a soft sand floor, open to the sky. It holds up to 100 people, and the curved walls carry sound well, so it''s where we dance, sing, light fires and put on performances.' WHERE name_en = 'Plaza de Tienta' AND (description_en IS NULL OR description_en = 'Ceremony, performance and dancing under the stars.');
UPDATE spaces SET kind = 'practice' WHERE name_en = 'Morning Terrace';
UPDATE spaces SET description_en = 'Sheltered, next to the house, and the first place to catch the sun, with views over the hills. Up to 24 people seated for meditation, or a smaller group for movement. Massages happen here too.' WHERE name_en = 'Morning Terrace' AND (description_en IS NULL OR description_en = 'Morning sun and long views. Also where massages happen.');
UPDATE spaces SET kind = 'practice' WHERE name_en = 'Pool Terrace';
UPDATE spaces SET description_en = 'Right beside the pool and shaded through the day, with cool stone underfoot. Up to 20 people for gentler practice, and a swim is never far away.' WHERE name_en = 'Pool Terrace' AND (description_en IS NULL OR description_en = 'Shaded and beside the pool, for smaller groups and quiet practice.');
UPDATE spaces SET kind = 'around' WHERE name_en = 'Main pool';
UPDATE spaces SET description_en = 'A 20m spring-fed pool looking out over the hills. For proper lengths, a cool-off between sessions, or floating about doing nothing.' WHERE name_en = 'Main pool' AND (description_en IS NULL OR description_en = 'With views across the valley.');
UPDATE spaces SET kind = 'around' WHERE name_en = 'Quiet pool';
UPDATE spaces SET description_en = 'A smaller pool away from the main one, for reading, resting and a quieter dip.' WHERE name_en = 'Quiet pool' AND (description_en IS NULL OR description_en = 'For reading and resting.');
UPDATE spaces SET kind = 'around' WHERE name_en = 'Bodega';
UPDATE spaces SET description_en = 'Where we eat together at long tables, and where most evenings end up.' WHERE name_en = 'Bodega' AND (description_en IS NULL OR description_en = 'Where we eat together and meet in the evenings.');
UPDATE spaces SET kind = 'around' WHERE name_en = 'The land';
UPDATE spaces SET description_en = '46 hectares (about 115 acres) of rolling hills and oak trees. The Finca was once a working bull farm, and the wide old bull tracks are now walking paths in every direction. These days it''s birds, wildlife and a vegetable patch we''re slowly growing.' WHERE name_en = 'The land' AND (description_en IS NULL OR description_en = 'Fruit trees, a vegetable patch, open-air areas and paths across the hills.');
UPDATE spaces SET check_note = TRIM(COALESCE(check_note || ' ', '') || '[CHECK] How many people fit for workshops?') WHERE name_en = 'El Domo' AND check_note NOT LIKE '%workshops%';
UPDATE spaces SET check_note = '[CHECK] Is there a second, quieter pool? Where is it?' WHERE name_en = 'Quiet pool' AND check_note IS NULL;
UPDATE spaces SET check_note = '[CHECK] Is the Bodega where meals happen? How many seated?' WHERE name_en = 'Bodega' AND (check_note IS NULL OR check_note = '[CHECK] Seated capacity for meals?');
INSERT INTO facts (group_name,key,label,value_en,sort,is_public,check_note) SELECT 'The house','history','History','A working bull farm, with up to 200 bulls at a time. The Plaza de Tienta was its private training ring.',5,1,'[CHECK] From the old website. Dates? When did the family arrive?' WHERE NOT EXISTS (SELECT 1 FROM facts WHERE key = 'history');
