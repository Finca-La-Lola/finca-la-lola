-- Dashboard first pass: notes for things to check, events status, facts with an id, and starting data.
ALTER TABLE rooms ADD COLUMN check_note TEXT;
ALTER TABLE spaces ADD COLUMN check_note TEXT;
ALTER TABLE events ADD COLUMN check_note TEXT;
ALTER TABLE events ADD COLUMN status TEXT;
ALTER TABLE events ADD COLUMN who TEXT;
DROP TABLE facts;
CREATE TABLE facts (
  id INTEGER PRIMARY KEY,
  key TEXT UNIQUE,
  group_name TEXT, label TEXT,
  value_en TEXT, value_es TEXT,
  sort INTEGER DEFAULT 0,
  is_public INTEGER NOT NULL DEFAULT 0,
  check_note TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT INTO rooms (name_en,kind,beds,bathroom,sleeps,price_night,sort,is_public,check_note) VALUES ('Room 1','room','Double','en-suite',2,150,1,1,'[CHECK] Room names and which rooms are en-suite. Price uses the higher website figure (Brief had €120).');
INSERT INTO rooms (name_en,kind,beds,bathroom,sleeps,price_night,sort,is_public,check_note) VALUES ('Room 2','room','Double','en-suite',2,150,2,1,'[CHECK] As Room 1.');
INSERT INTO rooms (name_en,kind,beds,bathroom,sleeps,price_night,sort,is_public,check_note) VALUES ('Room 3','room','Twin or double','en-suite',2,150,3,1,'[CHECK] Twin or double, made up to order?');
INSERT INTO rooms (name_en,kind,beds,bathroom,sleeps,price_night,sort,is_public,check_note) VALUES ('Room 4','room','Twin or double','en-suite',2,150,4,1,'[CHECK] As Room 3.');
INSERT INTO rooms (name_en,kind,beds,bathroom,sleeps,price_night,sort,is_public,check_note) VALUES ('Room 5','room','Double','shared',2,120,5,1,'[CHECK] Price uses the higher website figure (Brief had €100).');
INSERT INTO rooms (name_en,kind,beds,bathroom,sleeps,price_night,sort,is_public,check_note) VALUES ('Room 6','room','Double','shared',2,120,6,1,'[CHECK] As Room 5.');
INSERT INTO rooms (name_en,kind,beds,bathroom,sleeps,price_night,sort,is_public,check_note) VALUES ('Room 7','room','Single','shared',1,50,7,1,'[CHECK] Website says each single has a terrace.');
INSERT INTO rooms (name_en,kind,beds,bathroom,sleeps,price_night,sort,is_public,check_note) VALUES ('Room 8','room','Single','shared',1,50,8,1,'[CHECK] As Room 7.');
INSERT INTO rooms (name_en,kind,beds,bathroom,sleeps,price_night,sort,is_public,check_note) VALUES ('Room 9','room','Single','shared',1,50,9,1,'[CHECK] As Room 7.');
INSERT INTO rooms (name_en,kind,beds,bathroom,sleeps,price_night,sort,is_public,check_note) VALUES ('Room 10','room','Single','shared',1,50,10,1,'[CHECK] As Room 7. Weekly rate €250?');
INSERT INTO rooms (name_en,kind,beds,bathroom,sleeps,price_night,sort,is_public,check_note) VALUES ('Apartment','apartment','Up to 6','own toilet',6,NULL,11,0,'[CHECK] Family use or retreat dorm, not rented separately. Is the website''s "top-floor suite" the same space? Is there also a ground-floor apartment?');
INSERT INTO rooms (name_en,kind,beds,bathroom,sleeps,price_night,sort,is_public,check_note) VALUES ('Private bell tent','bell_tent','Twin or double','shower block',2,120,12,1,'[CHECK] Up to 10 bell tents in total. Bathroom arrangement for tents?');
INSERT INTO rooms (name_en,kind,beds,bathroom,sleeps,price_night,sort,is_public,check_note) VALUES ('Bed in a shared bell tent','bell_tent','Single bed','shower block',1,50,13,1,NULL);
INSERT INTO rooms (name_en,kind,beds,bathroom,sleeps,price_night,sort,is_public,check_note) VALUES ('Campervan pitch','pitch','Your van','shower block',2,20,14,1,'[CHECK] How many pitches?');
INSERT INTO spaces (name_en,name_es,size,capacity,description_en,sort,is_public,check_note) VALUES ('The new pavilion (Shala)','Nuevo pabellón','80m²',30,'In front of the house, with views across the valley. Floor built 2026; roof structure early 2027.',1,1,'[CHECK] Needs a new name (ideas: The Pavilion, El Mirador, The Platform). Metal structure quotes Feb or Mar 2027.');
INSERT INTO spaces (name_en,name_es,size,capacity,description_en,sort,is_public,check_note) VALUES ('El Domo','El Domo','12m dome',NULL,'A round space in the grounds for movement, workshops and sound.',2,1,'[CHECK] Capacity?');
INSERT INTO spaces (name_en,name_es,size,capacity,description_en,sort,is_public,check_note) VALUES ('Plaza de Tienta','Plaza de Tienta','Former bullring, sand floor',100,'Ceremony, performance and dancing under the stars.',3,1,NULL);
INSERT INTO spaces (name_en,name_es,size,capacity,description_en,sort,is_public,check_note) VALUES ('Morning Terrace','Terraza de la mañana','40m²',24,'Morning sun and long views. Also where massages happen.',4,1,NULL);
INSERT INTO spaces (name_en,name_es,size,capacity,description_en,sort,is_public,check_note) VALUES ('Pool Terrace','Terraza de la piscina',NULL,20,'Shaded and beside the pool, for smaller groups and quiet practice.',5,1,NULL);
INSERT INTO spaces (name_en,name_es,size,capacity,description_en,sort,is_public,check_note) VALUES ('Main pool','Piscina principal','20m, spring-fed',NULL,'With views across the valley.',6,1,NULL);
INSERT INTO spaces (name_en,name_es,size,capacity,description_en,sort,is_public,check_note) VALUES ('Quiet pool','Piscina tranquila','Smaller',NULL,'For reading and resting.',7,1,NULL);
INSERT INTO spaces (name_en,name_es,size,capacity,description_en,sort,is_public,check_note) VALUES ('Bodega','Bodega',NULL,NULL,'Where we eat together and meet in the evenings.',8,1,'[CHECK] Seated capacity for meals?');
INSERT INTO spaces (name_en,name_es,size,capacity,description_en,sort,is_public,check_note) VALUES ('The land','La finca','46 hectares',NULL,'Fruit trees, a vegetable patch, open-air areas and paths across the hills.',9,1,NULL);
INSERT INTO spaces (name_en,name_es,size,capacity,description_en,sort,is_public,check_note) VALUES ('Yoga Barn','Yoga Barn',NULL,NULL,'A project, not a space yet. Only appears on the Projects page.',10,0,'Never list as a space until it is built.');
INSERT INTO facts (group_name,key,label,value_en,value_es,sort,is_public,check_note) VALUES ('Contact','address','Address','Venta Aguas Malas, A-7200, 29315 Archidona, Málaga',NULL,1,1,NULL);
INSERT INTO facts (group_name,key,label,value_en,value_es,sort,is_public,check_note) VALUES ('Contact','email','Email','info@fincalalola.com',NULL,2,1,NULL);
INSERT INTO facts (group_name,key,label,value_en,value_es,sort,is_public,check_note) VALUES ('Contact','phone','Phone or WhatsApp','',NULL,3,1,'[CHECK] Which number goes on the website?');
INSERT INTO facts (group_name,key,label,value_en,value_es,sort,is_public,check_note) VALUES ('Getting here','airport','From Málaga airport','45 minutes by car','45 minutos en coche',1,1,NULL);
INSERT INTO facts (group_name,key,label,value_en,value_es,sort,is_public,check_note) VALUES ('Getting here','transfer','Airport transfer','About €10 per person each way, on request',NULL,2,1,'[CHECK] Still the price?');
INSERT INTO facts (group_name,key,label,value_en,value_es,sort,is_public,check_note) VALUES ('Getting here','train','Nearest train station','',NULL,3,1,'[CHECK] Antequera Santa Ana?');
INSERT INTO facts (group_name,key,label,value_en,value_es,sort,is_public,check_note) VALUES ('Getting here','granada','To Granada','',NULL,4,1,'[CHECK] Travel time.');
INSERT INTO facts (group_name,key,label,value_en,value_es,sort,is_public,check_note) VALUES ('Getting here','cordoba','To Córdoba','',NULL,5,1,'[CHECK] Travel time.');
INSERT INTO facts (group_name,key,label,value_en,value_es,sort,is_public,check_note) VALUES ('Getting here','torcal','To Antequera and El Torcal','',NULL,6,1,'[CHECK] Travel time.');
INSERT INTO facts (group_name,key,label,value_en,value_es,sort,is_public,check_note) VALUES ('The house','land','Land','46 hectares','46 hectáreas',1,1,NULL);
INSERT INTO facts (group_name,key,label,value_en,value_es,sort,is_public,check_note) VALUES ('The house','sleeps','Sleeps','Up to 20 in the house, plus bell tents','Hasta 20 en la casa, más tiendas campana',2,1,'[CHECK] 12 or 10 bedrooms? Sources disagree.');
INSERT INTO facts (group_name,key,label,value_en,value_es,sort,is_public,check_note) VALUES ('The house','included','Included','Towels and bedding. Please bring your own toiletries.',NULL,3,1,NULL);
INSERT INTO facts (group_name,key,label,value_en,value_es,sort,is_public,check_note) VALUES ('The house','wifi','Wifi','',NULL,4,1,'[CHECK]');
INSERT INTO facts (group_name,key,label,value_en,value_es,sort,is_public,check_note) VALUES ('Prices','iva','Do prices include IVA?','',NULL,1,0,'[CHECK] Decide and show IVA separately where needed.');
INSERT INTO facts (group_name,key,label,value_en,value_es,sort,is_public,check_note) VALUES ('Prices','venue_hire','Retreat venue hire','€1,000 + 10% IVA, 3-night minimum',NULL,2,1,'[CHECK] Per night or per stay?');
INSERT INTO facts (group_name,key,label,value_en,value_es,sort,is_public,check_note) VALUES ('Prices','shared_retreat','Shared retreat','',NULL,3,0,'[PRICE TO SET]');
INSERT INTO facts (group_name,key,label,value_en,value_es,sort,is_public,check_note) VALUES ('Prices','exclusive','Exclusive house or tented area','',NULL,4,0,'[PRICE TO SET]');
INSERT INTO facts (group_name,key,label,value_en,value_es,sort,is_public,check_note) VALUES ('Prices','whole_finca','Whole-Finca rental','From €1,000 a night',NULL,5,1,'[CHECK] Per night? Minimum stay?');
INSERT INTO facts (group_name,key,label,value_en,value_es,sort,is_public,check_note) VALUES ('Prices','food','Food for retreats','About €50 per person per day',NULL,6,1,NULL);
INSERT INTO facts (group_name,key,label,value_en,value_es,sort,is_public,check_note) VALUES ('Prices','paella','Paella night or BBQ','€10 per person',NULL,7,1,NULL);
INSERT INTO facts (group_name,key,label,value_en,value_es,sort,is_public,check_note) VALUES ('Prices','longer','Longer stays','From €250 a week for a single room',NULL,8,0,'[CHECK]');
INSERT INTO facts (group_name,key,label,value_en,value_es,sort,is_public,check_note) VALUES ('Terms','deposit','Venue hire payments','€500 deposit to hold dates; 50% at six months; balance four weeks before',NULL,1,1,NULL);
INSERT INTO facts (group_name,key,label,value_en,value_es,sort,is_public,check_note) VALUES ('Terms','cancellation','Cancellation','',NULL,2,1,'[CHECK]');
INSERT INTO facts (group_name,key,label,value_en,value_es,sort,is_public,check_note) VALUES ('Policies','children','Children','',NULL,1,1,'[CHECK]');
INSERT INTO facts (group_name,key,label,value_en,value_es,sort,is_public,check_note) VALUES ('Policies','dogs','Dogs','',NULL,2,1,'[CHECK]');
INSERT INTO facts (group_name,key,label,value_en,value_es,sort,is_public,check_note) VALUES ('Policies','own_cook','Bringing your own cook','',NULL,3,1,'[CHECK]');
INSERT INTO events (title_en,title_es,kind,status,starts_on,ends_on,date_note,who,summary_en,price_note,is_public,check_note) VALUES ('The Cosmic Dance','The Cosmic Dance','festival','confirmed','2027-05-22','2027-05-23','22 to 23 May 2027','Lola, Sandy, The Cosmic Boat','Two days of song, dance and play with The Cosmic Boat.','Early bird €30 on Ticket Tailor',1,NULL);
INSERT INTO events (title_en,title_es,kind,status,starts_on,ends_on,date_note,who,summary_en,price_note,is_public,check_note) VALUES ('Partner Yoga with Sevanti Unity',NULL,'retreat','confirmed','2027-10-22','2027-10-27','22 to 27 Oct 2027','Sevanti','Six days of partner yoga, connection and rest in the autumn sun.',NULL,1,NULL);
INSERT INTO events (title_en,title_es,kind,status,starts_on,ends_on,date_note,who,summary_en,price_note,is_public,check_note) VALUES ('Cultivating Inner Energy',NULL,'retreat','planning',NULL,NULL,'Five retreats through 2027','Stephen and guests','Five retreats following the Chinese seasons.',NULL,1,'[CHECK] Dates.');
INSERT INTO events (title_en,title_es,kind,status,starts_on,ends_on,date_note,who,summary_en,price_note,is_public,check_note) VALUES ('Holistic Holidays: spring',NULL,'holistic_holiday','confirmed','2027-04-01','2027-06-30','April to June 2027','Emma','Come for a few days or a week, with practice and activities.',NULL,1,'[CHECK] Themed week names.');
INSERT INTO events (title_en,title_es,kind,status,starts_on,ends_on,date_note,who,summary_en,price_note,is_public,check_note) VALUES ('Holistic Holidays: autumn',NULL,'holistic_holiday','confirmed','2027-09-01','2027-11-30','September to November 2027','Emma','The autumn season, with themed weeks.',NULL,1,'[CHECK] Themed week names.');
INSERT INTO events (title_en,title_es,kind,status,starts_on,ends_on,date_note,who,summary_en,price_note,is_public,check_note) VALUES ('Spring day events',NULL,'day_event','planning',NULL,NULL,'Spring 2027','Four festival contacts','Gatherings run by friends of the Finca.',NULL,0,'[CHECK] Enquiries open, dates to confirm.');
INSERT INTO events (title_en,title_es,kind,status,starts_on,ends_on,date_note,who,summary_en,price_note,is_public,check_note) VALUES ('Sleeping Giants',NULL,'festival','parked',NULL,NULL,'September 2027','Lola, Sandy','Our own festival, parked for now.',NULL,0,NULL);
INSERT INTO events (title_en,title_es,kind,status,starts_on,ends_on,date_note,who,summary_en,price_note,is_public,check_note) VALUES ('Moving with the Tao',NULL,'retreat','past','2026-10-10','2026-10-13','10 to 13 Oct 2026','Paul Cavel','Hosted retreat.',NULL,0,'[CHECK] Repeat in 2027?');
INSERT INTO events (title_en,title_es,kind,status,starts_on,ends_on,date_note,who,summary_en,price_note,is_public,check_note) VALUES ('The Cosmic Dance 2026',NULL,'festival','past',NULL,NULL,'October 2026','Lola, Sandy, The Cosmic Boat','Our first Cosmic Dance.',NULL,0,'[CHECK] Exact dates.');
INSERT INTO pages (slug,title_en,section,sort,status) VALUES ('home','Home','Home',0,'draft');
INSERT INTO pages (slug,title_en,section,sort,status) VALUES ('retreats','Retreats','Retreats',1,'draft');
INSERT INTO pages (slug,title_en,section,sort,status) VALUES ('host','Host with us','Retreats',2,'draft');
INSERT INTO pages (slug,title_en,section,sort,status) VALUES ('events','Events','Events',3,'draft');
INSERT INTO pages (slug,title_en,section,sort,status) VALUES ('cosmic-dance','The Cosmic Dance','Events',4,'draft');
INSERT INTO pages (slug,title_en,section,sort,status) VALUES ('stay','Stay','Stay',5,'draft');
INSERT INTO pages (slug,title_en,section,sort,status) VALUES ('holistic-holidays','Holistic Holidays','Stay',6,'draft');
INSERT INTO pages (slug,title_en,section,sort,status) VALUES ('rooms','Rooms and tents','Stay',7,'draft');
INSERT INTO pages (slug,title_en,section,sort,status) VALUES ('about','About','About',8,'draft');
INSERT INTO pages (slug,title_en,section,sort,status) VALUES ('contact','Contact','Contact',9,'draft');
INSERT INTO blocks (page_slug,kind,sort,draft_json,live_json) VALUES ('home','hero',0,'{"title_en": "Energy, joy and 46 hectares of Andalucía", "title_es": "Energía, alegría y 46 hectáreas de Andalucía", "sub_en": "Retreats, gatherings and slow holidays on a working finca near Archidona, 45 minutes from Málaga.", "sub_es": "Retiros, encuentros y vacaciones tranquilas en una finca cerca de Archidona, a 45 minutos de Málaga.", "btn1_en": "See what''s on", "btn2_en": "Host with us", "photo": "", "photo_label": "Homepage film: drone over the land, the Domo, Cosmic Dance at dusk"}',NULL);
INSERT INTO blocks (page_slug,kind,sort,draft_json,live_json) VALUES ('home','intro',1,'{"eyebrow_en": "Three ways in", "eyebrow_es": "Tres maneras de venir", "title_en": "Practise, gather or simply stay", "title_es": "Practica, reúnete o simplemente quédate"}',NULL);
INSERT INTO blocks (page_slug,kind,sort,draft_json,live_json) VALUES ('home','doors',2,'{"t1_en": "Retreats", "t1_es": "Retiros", "x1_en": "Join a retreat with teachers we love, or bring your own group. Qigong, Tai Chi, dance, sound, breath and more.", "p1": "", "p1_label": "Qigong in the Domo", "t2_en": "Events", "t2_es": "Eventos", "x2_en": "Festivals, gatherings and celebrations under big skies, from our own Cosmic Dance to your party.", "p2": "", "p2_label": "Cosmic Dance in the Plaza de Tienta", "t3_en": "Stay", "t3_es": "Alójate", "x3_en": "Holistic Holidays and slow stays, from a single room or a bell tent to the whole house.", "p3": "", "p3_label": "Pool and terrace, late afternoon"}',NULL);
INSERT INTO blocks (page_slug,kind,sort,draft_json,live_json) VALUES ('home','events',3,'{"title_en": "Coming up", "title_es": "Próximamente", "link_en": "Full calendar"}',NULL);
INSERT INTO blocks (page_slug,kind,sort,draft_json,live_json) VALUES ('home','day',4,'{"eyebrow_en": "A day here", "title_en": "The rhythm of a Holistic Holiday", "rows_en": "8:00 Coffee and sunrise on the Morning Terrace\n9:00 Morning practice in the Domo, open to everyone\n10:30 Breakfast together\n12:00 The pool, a walk on the land, or a trip to Granada\n14:00 Long lunch in the Bodega\n17:00 A workshop, a massage, or nothing at all\n20:00 Dinner, then stars over the Plaza de Tienta", "btn_en": "Plan your stay", "photo": "", "photo_label": "Breakfast on the Morning Terrace"}',NULL);
INSERT INTO blocks (page_slug,kind,sort,draft_json,live_json) VALUES ('home','figures',5,'{"n1": "46 ha", "l1_en": "of land, fruit trees and open sky", "n2": "45 min", "l2_en": "from Málaga airport", "n3": "20", "l3_en": "guests in the house, more in bell tents", "n4": "5", "l4_en": "places to practise, from a dome to a bullring"}',NULL);
INSERT INTO blocks (page_slug,kind,sort,draft_json,live_json) VALUES ('home','quote',6,'{"quote_en": "\"Great teaching by Paul Cavel, superb food by Dakini, and a marvellous venue for relaxation and study.\"", "who": "Rafael, Moving with the Tao"}',NULL);
INSERT INTO blocks (page_slug,kind,sort,draft_json,live_json) VALUES ('home','cta',7,'{"eyebrow_en": "For teachers and organisers", "title_en": "Bring your group", "text_en": "The house, the tents and the spaces, with food and support as you need it. Share the Finca, or have the house or tents to yourselves.", "btn_en": "Host with us", "photo": "", "photo_label": "A group circle on the Pool Terrace"}',NULL);
