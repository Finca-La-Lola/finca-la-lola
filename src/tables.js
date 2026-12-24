// The record types you can edit in the dashboard. Column names here are the only ones SQL ever uses.
export const YESNO = 'bool';
export const TABLES = {
  rooms: {
    title: 'Rooms', single: 'room', section: 'finca', order: 'sort, id',
    intro: 'Every room, bell tent and pitch. Prices before IVA. These feed the website, Beds24 and proposals.',
    list: ['name_en', 'kind', 'beds', 'bathroom', 'sleeps', 'price_night', 'price_week', 'price_2weeks', 'photo', 'is_public', 'check_note'],
    fields: [
      ['name_en', 'Name (English)', 'text'], ['name_es', 'Name (Spanish)', 'text'],
      ['kind', 'Type', 'select', ['room', 'apartment', 'bell_tent', 'pitch']],
      ['beds', 'Beds', 'text'], ['bathroom', 'Bathroom', 'select', ['en-suite', 'shared', 'own toilet', 'shower block']],
      ['sleeps', 'Sleeps', 'number'], ['price_night', 'Price per night (€)', 'number'], ['price_week', 'Price for a week (€)', 'number'], ['price_2weeks', 'Price for two weeks (€)', 'number'], ['price_note', 'Price note', 'text'],
      ['group_sleeps', 'For groups (Host with Us): sleeps', 'number'], ['group_beds', 'For groups: beds', 'text'], ['group_note', 'For groups: price note', 'text'],
      ['description_en', 'Description (English)', 'textarea'], ['description_es', 'Description (Spanish)', 'textarea'],
      ['photos', 'Photos', 'photos'],
      ['beds24_id', 'Beds24 room ID', 'text'], ['sort', 'Order', 'number'],
      ['is_public', 'Show on the website', 'bool'], ['check_note', 'To check', 'textarea']
    ]
  },
  spaces: {
    title: 'Facilities', single: 'facility', section: 'finca', cards: 'kind',
    groups: [['practice', 'Practice spaces'], ['around', 'Around the Finca'], ['house', 'The house & practical']], order: "CASE kind WHEN 'practice' THEN 0 WHEN 'around' THEN 1 ELSE 2 END, sort, id",
    // Places that aren't built yet are only in Projects.
    where: "COALESCE(kind, '') <> 'project'",
    intro: 'Practice spaces, the places around the Finca that guests use, and practical things such as the kitchen and parking.',
    list: ['name_en', 'kind', 'size', 'capacity', 'photo', 'is_public', 'check_note'],
    fields: [
      ['name_en', 'Name (English)', 'text'], ['name_es', 'Name (Spanish)', 'text'],
      ['kind', 'Type', 'select', ['practice', 'around', 'house']],
      ['tagline_en', 'Headline (English)', 'text'], ['tagline_es', 'Headline (Spanish)', 'text'],
      ['size', 'Size', 'text'], ['capacity', 'Capacity (people)', 'number'],
      ['description_en', 'Description (English)', 'textarea'], ['description_es', 'Description (Spanish)', 'textarea'],
      ['photos', 'Photos', 'photos'],
      ['sort', 'Order', 'number'], ['is_public', 'Show on the website', 'bool'], ['check_note', 'To check', 'textarea']
    ]
  },
  activities: {
    title: 'Activities', single: 'activity', section: 'finca', cards: 'kind',
    groups: [['workshop', 'Workshops & classes'], ['treatment', 'Treatments'], ['city', 'Cities & culture'], ['trip', 'Trips & days out'], ['food', 'Food & evenings']],
    order: "CASE kind WHEN 'workshop' THEN 0 WHEN 'treatment' THEN 1 WHEN 'city' THEN 2 WHEN 'trip' THEN 3 ELSE 4 END, sort, id",
    intro: 'Workshops, treatments, trips and evenings guests can add to their stay. These show on the website as pop-ups, and later get booked against guests.',
    list: ['name_en', 'kind', 'guide_price', 'duration', 'photo', 'is_public', 'check_note'],
    fields: [
      ['name_en', 'Name (English)', 'text'], ['name_es', 'Name (Spanish)', 'text'],
      ['kind', 'Type', 'select', ['workshop', 'treatment', 'city', 'trip', 'food']],
      ['short_en', 'One line (English)', 'text'], ['short_es', 'One line (Spanish)', 'text'],
      ['description_en', 'More detail (English)', 'textarea'], ['description_es', 'More detail (Spanish)', 'textarea'],
      ['highlights_en', 'Things to do there (one per line, starting See:, Do: or Eat:)', 'textarea'], ['highlights_es', 'Things to do there (Spanish: Ver:, Hacer:, Comer:)', 'textarea'],
      ['guide_price', 'Guide price, as shown (e.g. From €35 per person)', 'text'], ['price_band', 'Price band if no price yet', 'select', ['€', '€€', '€€€']],
      ['price_eur', 'Price for bookings (€, number)', 'number'], ['price_per', 'Charged per', 'select', ['person', 'group', 'session']],
      ['duration', 'How long', 'text'], ['min_people', 'Minimum people', 'number'], ['max_people', 'Maximum people', 'number'],
      ['where_at', 'Where', 'text'], ['notice', 'How much notice we need', 'text'],
      ['provider', 'Run by (private: not shown on the website)', 'text'], ['provider_contact', 'Their contact (private)', 'text'], ['provider_cost', 'What we pay them (private)', 'text'],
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
    list: ['title_en', 'series', 'kind', 'starts_on', 'date_note', 'status', 'is_public', 'check_note'],
    fields: [
      ['title_en', 'Title (English)', 'text'], ['title_es', 'Title (Spanish)', 'text'],
      ['kind', 'Type', 'select', ['festival', 'retreat', 'holistic_holiday', 'day_event', 'private']],
      ['status', 'Status', 'select', ['idea', 'planned', 'confirmed', 'on hold', 'past', 'cancelled']],
      ['starts_on', 'Starts', 'date'], ['ends_on', 'Ends', 'date'], ['date_note', 'Dates in words', 'text'],
      ['who', 'With', 'text'], ['series', 'Series (e.g. Spring Saturdays)', 'text'],
      ['summary_en', 'Short summary (English)', 'textarea'], ['summary_es', 'Short summary (Spanish)', 'textarea'],
      ['ticket_url', 'Ticket or booking link', 'text'], ['page_slug', 'Its own website page (e.g. clay-day)', 'text'], ['price_note', 'Price note', 'text'],
      ['photos', 'Photos', 'photos'],
      ['is_public', 'Show on the website', 'bool'], ['check_note', 'To check', 'textarea']
    ]
  }
};
