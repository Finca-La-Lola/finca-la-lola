-- 23 Dec (Jordan): painting is finished and paid; the other projects are paused until planning and quoting are complete.
-- Only touches records still as they were seeded.
UPDATE project_quotes SET chosen = 1 WHERE supplier = 'Pinturas Oscar' AND project_id IN (SELECT id FROM projects WHERE name = 'Exterior and interior painting' AND status = 'paused');
UPDATE project_notes SET text = 'Finished and paid (Jordan).', on_date = '2026-12-23' WHERE text = 'Paused: paid development on the land has stopped (Jordan).' AND project_id IN (SELECT id FROM projects WHERE name = 'Exterior and interior painting');
UPDATE projects SET status = 'done', year = COALESCE(year, '2026'), updated_at = datetime('now') WHERE name = 'Exterior and interior painting' AND status = 'paused';
UPDATE project_notes SET text = 'Paused until proper planning and quoting are complete (Jordan).', on_date = '2026-12-23' WHERE text = 'Paused: paid development on the land has stopped (Jordan).';
