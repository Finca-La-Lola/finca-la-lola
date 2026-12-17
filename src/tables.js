// The record types you can edit in the dashboard. Column names here are the only ones SQL ever uses.
export const YESNO = 'bool';
export const TABLES = {
  rooms: {
    title: 'Rooms and tents', single: 'room', section: 'finca', order: 'sort, id',
    intro: 'Every room, bell tent and pitch. Prices per night. These feed the website, Beds24 and proposals.',
    list: ['name_en', 'kind', 'beds', 'bathroom', 'sleeps', 'price_night', 'photo', 'is_public', 'check_note'],
    fields: [
      ['name_en', 'Name (English)', 'text'], ['name_es', 'Name (Spanish)', 'text'],
      ['kind', 'Type', 'select', ['room', 'apartment', 'bell_tent', 'pitch']],
      ['beds', 'Beds', 'text'], ['bathroom', 'Bathroom', 'select', ['en-suite', 'shared', 'own toilet', 'shower block']],
      ['sleeps', 'Sleeps', 'number'], ['price_night', 'Price per night (€)', 'number'], ['price_note', 'Price note', 'text'],
      ['description_en', 'Description (English)', 'textarea'], ['description_es', 'Description (Spanish)', 'textarea'],
      ['photos', 'Photos', 'photos'],
      ['beds24_id', 'Beds24 room ID', 'text'], ['sort', 'Order', 'number'],
      ['is_public', 'Show on the website', 'bool'], ['check_note', 'To check', 'textarea']
    ]
  },
  spaces: {
    title: 'Spaces', single: 'space', section: 'finca', cards: 'kind', order: "CASE kind WHEN 'practice' THEN 0 WHEN 'around' THEN 1 ELSE 2 END, sort, id",
    intro: 'Practice spaces for retreats, and the places around the Finca that guests use: pools, the Bodega and the land.',
    list: ['name_en', 'kind', 'size', 'capacity', 'photo', 'is_public', 'check_note'],
    fields: [
      ['name_en', 'Name (English)', 'text'], ['name_es', 'Name (Spanish)', 'text'],
      ['kind', 'Type', 'select', ['practice', 'around', 'project']],
      ['tagline_en', 'Headline (English)', 'text'], ['tagline_es', 'Headline (Spanish)', 'text'],
      ['size', 'Size', 'text'], ['capacity', 'Capacity (people)', 'number'],
      ['description_en', 'Description (English)', 'textarea'], ['description_es', 'Description (Spanish)', 'textarea'],
      ['photos', 'Photos', 'photos'],
      ['sort', 'Order', 'number'], ['is_public', 'Show on the website', 'bool'], ['check_note', 'To check', 'textarea']
    ]
  },
  facts: {
    title: 'House info', single: 'fact', section: 'finca', order: 'group_name, sort, key',
    intro: 'One-off facts: contact details, travel, what is included, prices and terms.',
    list: ['group_name', 'label', 'value_en', 'is_public', 'check_note'],
    fields: [
      ['group_name', 'Group', 'select', ['Contact', 'Getting here', 'The house', 'Prices', 'Terms', 'Policies']],
      ['label', 'What it is', 'text'], ['key', 'Short code (for the website)', 'text'],
      ['value_en', 'English', 'textarea'], ['value_es', 'Spanish', 'textarea'],
      ['sort', 'Order', 'number'], ['is_public', 'Show on the website', 'bool'], ['check_note', 'To check', 'textarea']
    ]
  },
  events: {
    title: 'Events', single: 'event', section: 'events', order: 'COALESCE(starts_on, \'9999\'), id',
    intro: 'Our own events, hosted retreats, Holistic Holidays seasons and day events. Public ones appear on the website calendar.',
    list: ['title_en', 'kind', 'starts_on', 'date_note', 'status', 'is_public', 'check_note'],
    fields: [
      ['title_en', 'Title (English)', 'text'], ['title_es', 'Title (Spanish)', 'text'],
      ['kind', 'Type', 'select', ['festival', 'retreat', 'holistic_holiday', 'day_event', 'private']],
      ['status', 'Status', 'select', ['confirmed', 'planning', 'on hold', 'parked', 'past']],
      ['starts_on', 'Starts', 'date'], ['ends_on', 'Ends', 'date'], ['date_note', 'Dates in words', 'text'],
      ['who', 'With', 'text'],
      ['summary_en', 'Short summary (English)', 'textarea'], ['summary_es', 'Short summary (Spanish)', 'textarea'],
      ['ticket_url', 'Ticket or booking link', 'text'], ['price_note', 'Price note', 'text'],
      ['is_public', 'Show on the website', 'bool'], ['check_note', 'To check', 'textarea']
    ]
  }
};
