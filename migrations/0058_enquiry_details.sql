-- What a proposal needs to know (JSON: type of event, nights, food, activities and so on; the fields are in src/brief.js),
-- and the email being written. Dates, people, budget and catering stay in their own columns.
ALTER TABLE enquiries ADD COLUMN brief TEXT;
ALTER TABLE enquiries ADD COLUMN draft_subject TEXT;
ALTER TABLE enquiries ADD COLUMN draft_body TEXT;
