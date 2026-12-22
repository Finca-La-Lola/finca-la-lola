-- 22 Dec: where someone is based (town or area), alongside country, so we can tell local, UK, US and so on apart.
ALTER TABLE people ADD COLUMN based_in TEXT;
