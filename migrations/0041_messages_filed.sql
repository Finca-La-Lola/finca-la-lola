-- 23 Dec: emails can be filed on a Money line or a Document, as well as a listing.
ALTER TABLE messages ADD COLUMN money_id INTEGER;
ALTER TABLE messages ADD COLUMN document_id INTEGER;
