-- 22 Dec: why an enquiry was lost or cancelled.
ALTER TABLE enquiries ADD COLUMN lost_reason TEXT;
