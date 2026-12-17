-- Activities: managed in the dashboard, shown as pop-ups on the site, bookable against guests later.
CREATE TABLE activities (
  id INTEGER PRIMARY KEY,
  name_en TEXT NOT NULL, name_es TEXT,
  kind TEXT,
  short_en TEXT, short_es TEXT,
  description_en TEXT, description_es TEXT,
  guide_price TEXT, price_band TEXT, price_eur REAL, price_per TEXT,
  duration TEXT, min_people INTEGER, max_people INTEGER,
  where_at TEXT, notice TEXT,
  provider TEXT, provider_contact TEXT, provider_cost TEXT,
  photo TEXT,
  sort INTEGER DEFAULT 0,
  is_public INTEGER NOT NULL DEFAULT 1,
  check_note TEXT
);
INSERT INTO activities (name_en, name_es, kind, short_en, price_band, guide_price, price_eur, price_per, where_at, check_note, sort) VALUES ('Ceramics workshop','Taller de cerámica','workshop','Get your hands in clay with a local teacher.','€',NULL,NULL,NULL,NULL,'[PRICE TO SET] Guide price, how long it lasts, who runs it and how much notice they need.',1);
INSERT INTO activities (name_en, name_es, kind, short_en, price_band, guide_price, price_eur, price_per, where_at, check_note, sort) VALUES ('Watercolour workshop','Taller de acuarela','workshop','Paint the hills and the light, whatever your experience.','€',NULL,NULL,NULL,NULL,'[PRICE TO SET] Guide price, how long it lasts, who runs it and how much notice they need.',2);
INSERT INTO activities (name_en, name_es, kind, short_en, price_band, guide_price, price_eur, price_per, where_at, check_note, sort) VALUES ('Singing workshop','Taller de canto','workshop','Find your voice in a relaxed group session.','€',NULL,NULL,NULL,NULL,'[PRICE TO SET] Guide price, how long it lasts, who runs it and how much notice they need.',3);
INSERT INTO activities (name_en, name_es, kind, short_en, price_band, guide_price, price_eur, price_per, where_at, check_note, sort) VALUES ('Kung fu in the old bullring','Kung fu en la plaza de tienta','workshop','A class on the sand of the Plaza de Tienta.','€',NULL,NULL,NULL,'Plaza de Tienta','[PRICE TO SET] Guide price, how long it lasts, who runs it and how much notice they need.',4);
INSERT INTO activities (name_en, name_es, kind, short_en, price_band, guide_price, price_eur, price_per, where_at, check_note, sort) VALUES ('Flamenco class','Clase de flamenco','workshop','Learn the basics of Andalucía''s own dance.','€€',NULL,NULL,NULL,NULL,'[PRICE TO SET] Guide price, how long it lasts, who runs it and how much notice they need.',5);
INSERT INTO activities (name_en, name_es, kind, short_en, price_band, guide_price, price_eur, price_per, where_at, check_note, sort) VALUES ('Massage','Masaje','treatment','A massage on the terrace, with a view of the hills.','€€',NULL,NULL,NULL,'Morning Terrace','[PRICE TO SET] Guide price, how long it lasts, who runs it and how much notice they need.',6);
INSERT INTO activities (name_en, name_es, kind, short_en, price_band, guide_price, price_eur, price_per, where_at, check_note, sort) VALUES ('Sound healing','Sesión de sonido','treatment','A relaxing sound session to end the day.','€€',NULL,NULL,NULL,NULL,'[PRICE TO SET] Guide price, how long it lasts, who runs it and how much notice they need.',7);
INSERT INTO activities (name_en, name_es, kind, short_en, price_band, guide_price, price_eur, price_per, where_at, check_note, sort) VALUES ('Hiking in El Torcal','Senderismo en El Torcal','trip','Walk among the limestone shapes of El Torcal de Antequera.','€€',NULL,NULL,NULL,'El Torcal de Antequera','[PRICE TO SET] Guide price, how long it lasts, who runs it and how much notice they need.',8);
INSERT INTO activities (name_en, name_es, kind, short_en, price_band, guide_price, price_eur, price_per, where_at, check_note, sort) VALUES ('The Alhambra in Granada','La Alhambra de Granada','trip','A day at Granada''s palace and gardens.','€€',NULL,NULL,NULL,'Granada','[PRICE TO SET] Guide price, how long it lasts, who runs it and how much notice they need. Travel time from the Finca?',9);
INSERT INTO activities (name_en, name_es, kind, short_en, price_band, guide_price, price_eur, price_per, where_at, check_note, sort) VALUES ('Paella night','Noche de paella','food','A big pan of paella shared at the long table, once a week.',NULL,'€10 per person',10,'person','The Finca','[CHECK] Which night of the week?',10);
INSERT INTO activities (name_en, name_es, kind, short_en, price_band, guide_price, price_eur, price_per, where_at, check_note, sort) VALUES ('Barbecue','Barbacoa','food','A barbecue evening outside, once a week.',NULL,'€10 per person',10,'person','The Finca','[CHECK] Which night of the week?',11);
UPDATE blocks SET is_hidden = 1 WHERE page_slug = 'stay' AND kind = 'points';
UPDATE blocks SET kind = 'activities', draft_json = json_set(draft_json, '$.eyebrow_en', 'Experiences', '$.title_en', 'Add as much or as little as you like', '$.intro_en', 'Workshops, treatments, days out and evenings, arranged with local teachers and guides. Click any of them for more, and let us know what you fancy before you arrive.', '$.note_en', '') WHERE kind = 'pills' AND page_slug IN ('stay', 'holistic-holidays');
