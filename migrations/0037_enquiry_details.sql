-- 22 Dec: more about each enquiry, for follow-ups and marketing: how it came in, tags (type of retreat or event, size, season), budget and catering.
ALTER TABLE enquiries ADD COLUMN channel TEXT;   -- Venue Retreat, RetreatHub, The Retreat Company, Website, Instagram, Email, Referral, Agency
ALTER TABLE enquiries ADD COLUMN tags TEXT;      -- comma list
ALTER TABLE enquiries ADD COLUMN budget TEXT;
ALTER TABLE enquiries ADD COLUMN catering TEXT;
UPDATE enquiries SET channel = 'Website' WHERE channel IS NULL AND source = 'website';
