-- One set of event statuses: idea, planned, confirmed, on hold, past, cancelled.
-- "On hold" and "idea" are kept off the website (as "parked" was). Any event already On hold and switched on gets a note, as it now comes off.
UPDATE events SET check_note = trim(COALESCE(check_note || ' ', '') || 'On hold, so it is no longer shown on the website.') WHERE lower(status) = 'on hold' AND is_public = 1;
UPDATE events SET status = 'planned' WHERE lower(status) = 'planning';
UPDATE events SET status = 'on hold' WHERE lower(status) IN ('parked', 'on hold');
INSERT INTO events (title_en, kind, status, starts_on, ends_on, date_note, who, summary_en, is_public, check_note)
SELECT 'Retreat Leaders Weekend', 'retreat', 'planned', '2027-04-02', '2027-04-04', '2 to 4 April 2027', 'Jordan', 'Two nights for retreat leaders to try the Finca as their next venue. By invitation.', 0, 'Goes ahead if six leaders have said yes by 12 March.'
WHERE NOT EXISTS (SELECT 1 FROM events WHERE lower(title_en) LIKE 'retreat leader%weekend%');
