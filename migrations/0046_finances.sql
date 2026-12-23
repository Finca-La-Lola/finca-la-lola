-- 23 Dec: Finances (was Money). amount_eur stays the full amount with IVA; before IVA = amount_eur - iva_eur.
ALTER TABLE money ADD COLUMN ref TEXT;                              -- the line's reference in an imported year, e.g. 2026-001
ALTER TABLE money ADD COLUMN type TEXT NOT NULL DEFAULT 'normal';   -- normal; not counted in totals: transfer, deposit, unexplained, aside (replaced by an imported line)
ALTER TABLE money ADD COLUMN grp TEXT;                              -- income, event, house, setup, marketing, retainer, travel, admin, development
ALTER TABLE money ADD COLUMN iva_eur REAL NOT NULL DEFAULT 0;
ALTER TABLE money ADD COLUMN activity TEXT;                         -- for money that belongs to stays rather than an event, e.g. House rentals
ALTER TABLE money ADD COLUMN account TEXT;
ALTER TABLE money ADD COLUMN invoice_no TEXT;
ALTER TABLE money ADD COLUMN check_note TEXT;
ALTER TABLE money ADD COLUMN statement_text TEXT;
CREATE UNIQUE INDEX money_ref ON money (ref) WHERE ref IS NOT NULL;
-- One invoice can cover several lines: files.money_id is the first, these are the others.
CREATE TABLE money_files (
  money_id INTEGER NOT NULL,
  file_id INTEGER NOT NULL,
  PRIMARY KEY (money_id, file_id)
);
CREATE INDEX money_files_file ON money_files (file_id);
