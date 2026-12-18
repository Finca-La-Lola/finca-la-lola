-- 18 Dec: tasting suppliers chosen; January: contact them, the Hammam, the stable and the golf course about referral partnerships.
UPDATE activities SET provider = 'Almazara Finca La Torre, Bobadilla (Antequera)',
  check_note = 'January: contact about visits, prices and a referral partnership (we send guests their way, they send people ours).'
  WHERE name_en = 'Olive Oil Tasting';
UPDATE activities SET provider = 'Bodegas Málaga Virgen (Fuente de Piedra) and Bodega Cortijo La Fuente (Mollina)',
  check_note = 'January: contact both about visits, prices and a referral partnership.'
  WHERE name_en = 'Wine Tasting';
UPDATE activities SET provider = COALESCE(provider, 'Antequera Golf'),
  check_note = 'January: contact about a referral partnership.' WHERE name_en = 'Golf at Antequera' AND check_note IS NULL;
UPDATE activities SET check_note = 'January: contact about a referral partnership.' WHERE name_en IN ('Spa Day', 'Horse Riding') AND check_note IS NULL;
