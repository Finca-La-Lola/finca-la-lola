-- Photos uploaded with the folder left on "rooms" were all tagged "rooms". Take that tag off; automatic descriptions add it back where it fits.
UPDATE media SET tags = trim(replace(', ' || tags || ', ', ', rooms, ', ', '), ', ') WHERE (', ' || tags || ', ') LIKE '%, rooms, %';
UPDATE media SET ai_tags = trim(replace(', ' || ai_tags || ', ', ', rooms, ', ', '), ', ') WHERE (', ' || ai_tags || ', ') LIKE '%, rooms, %';
