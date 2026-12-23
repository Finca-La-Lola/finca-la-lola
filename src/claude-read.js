// What Claude can read in Backstage, through the connector in claude.js.
// Every query names the exact columns it may use, and every answer is built field by field. Nothing here uses SELECT *.
// Never read here: enquiry and booking records, people, friends, emails, testimonials, documents, invoices, finance lines,
// and the notes fields, which often hold guest names and quotes. Counts and totals only.
import { briefOf, priceList } from './brief.js';
import { load as financeLines, picture, GROUPS } from './finances.js';
import { heatOf, chancesOf, predicted } from './enquiries.js';
import { maskFor } from './safe-text.js';

const all = async (env, sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results;
const one = (env, sql, ...b) => env.DB.prepare(sql).bind(...b).first();
const parse = (s, or) => { try { return JSON.parse(s) ?? or; } catch (e) { return or; } };
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const yes = (v) => !!v;
const day = (v) => (/^\d{4}-\d\d-\d\d/.test(v || '') ? v.slice(0, 10) : null);
const months = (s) => { const m = parse(s, []); return Array.isArray(m) ? m.map(r2) : []; };
const total = (m) => r2(m.reduce((a, n) => a + n, 0));
const year = (a) => a.year || new Date().getUTCFullYear() + (new Date().getUTCMonth() === 11 ? 1 : 0);
const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined && v !== ''));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FEW = 3; // a money total for fewer records than this is not shown, as it would give away one person's figure

// A listing's own web address. Personal profiles and chat links are left out.
const web = (u) => { const s = String(u || '').trim(); return !s || /[@\s]/.test(s) || /(^|\/\/|\.)(wa\.me|t\.me|instagram\.com|facebook\.com|fb\.com|linkedin\.com|whatsapp\.com)/i.test(s) ? null : s.split(/[?#]/)[0]; };

async function tasks(env, a) {
  const m = await maskFor(env);
  const rows = await all(env, `SELECT id, title, due_on, done, area, campaign_id, person_id, enquiry_id, urgent, (SELECT name FROM focuses WHERE id = tasks.focus_id) AS focus, COALESCE(waiting_for, '') <> '' AS waiting, COALESCE(detail, '') <> '' OR COALESCE(holds_up, '') <> '' AS more FROM tasks WHERE done = 0 OR ? = 1 ORDER BY done, COALESCE(due_on, '9999'), sort, id LIMIT 500`, a.include_done ? 1 : 0);
  const ideas = await all(env, 'SELECT id, kind, text, status FROM ideas ORDER BY id DESC LIMIT 200');
  const KINDS = ['marketing', 'post', 'platform', 'partner', 'event', 'other'];
  return {
    tasks: rows.map((t) => clean({ id: t.id, title: t.person_id || t.enquiry_id ? 'A job about a guest or enquiry (hidden)' : m(t.title), due_on: day(t.due_on), done: yes(t.done), area: ['admin', 'marketing'].includes(t.area) ? t.area : null, campaign_id: t.campaign_id, key_task: t.focus ? m(t.focus) : null, urgent: t.urgent ? true : null, needs_something_first: t.waiting ? true : null, has_details_in_backstage: t.more ? true : null })),
    ideas: ideas.map((i) => clean({ id: i.id, kind: KINDS.includes(i.kind) ? i.kind : null, text: m(i.text), status: i.status })),
  };
}

const HIRE = ['venue_hire', 'flexible_retreat', 'exclusive_hire'];
async function marketing(env, a) {
  const y = year(a), m = await maskFor(env), from = `${y - 1}-07-01`, to = `${y}-12-31`;
  const [plan, camps, weeks, posts, jobs, costs, books, enq] = await Promise.all([
    one(env, "SELECT aim, targets, COALESCE(notes, '') <> '' AS has_notes FROM marketing_plans WHERE year = ?", y),
    all(env, "SELECT id, name, purpose, audience, offer, aim, starts_on, ends_on, status, COALESCE(notes, '') <> '' AS has_notes FROM campaigns WHERE year = ? ORDER BY COALESCE(starts_on, '9999'), id", y),
    all(env, 'SELECT week_on, main_job, social_focus FROM marketing_weeks WHERE week_on BETWEEN ? AND ? ORDER BY week_on', from, to),
    all(env, 'SELECT id, week_on, post_on, campaign_id, idea, caption, places, status FROM marketing_posts WHERE week_on BETWEEN ? AND ? ORDER BY week_on, id', from, to),
    all(env, "SELECT t.id, t.title, t.due_on, t.done, t.campaign_id, t.person_id, t.enquiry_id FROM tasks t LEFT JOIN campaigns c ON c.id = t.campaign_id WHERE t.area = 'marketing' AND (c.year = ?1 OR (c.id IS NULL AND (t.due_on IS NULL OR t.due_on BETWEEN ?2 AND ?3))) ORDER BY COALESCE(t.due_on, '9999'), t.id", y, from, to),
    all(env, "SELECT id, name, months, state, source_id FROM running_costs WHERE year = ? AND source = 'campaign' ORDER BY id", y),
    all(env, "SELECT kind, start_date FROM bookings WHERE status <> 'cancelled' AND start_date IS NOT NULL"),
    all(env, 'SELECT campaign_id AS id, count(*) AS n FROM enquiries WHERE campaign_id IS NOT NULL GROUP BY campaign_id'),
  ]);
  const t = parse(plan && plan.targets, {}) || {}, L = (v) => (Array.isArray(v) ? v : []), q = t.enquiries || {}, n = new Map(enq.map((r) => [r.id, r.n]));
  return {
    year: y, aim: plan ? m(plan.aim) : null,
    targets: L(t.targets).map((x) => clean({ name: m(x.name), counts: x.counts === 'house' ? 'whole-house weeks' : 'retreats', from: day(x.from), to: day(x.to), target: Number(x.target) || 0, book_by: day(x.by), booked: books.filter((b) => (x.counts === 'house' ? b.kind === 'rental' : HIRE.includes(b.kind)) && b.start_date >= x.from && b.start_date <= x.to).length })),
    enquiry_target: { enquiries_for_each_booking: Number(q.rate) || null, already_had: Number(q.start) || 0, counted_from: day(q.from), by: day(q.by) },
    where_enquiries_should_come_from: L(t.sources).map((x) => clean({ name: m(x.name), expected: Number(x.expected) || 0, what: m(x.what) })),
    campaigns: camps.map((c) => clean({ id: c.id, name: m(c.name), purpose: c.purpose, status: c.status, starts_on: day(c.starts_on), ends_on: day(c.ends_on), audience: m(c.audience), offer: m(c.offer), aim: m(c.aim), enquiries_so_far: n.get(c.id) || 0, has_notes_in_backstage: c.has_notes ? true : null })),
    weeks: weeks.map((w) => clean({ week_on: day(w.week_on), main_job: m(w.main_job), social_focus: m(w.social_focus) })),
    posts: posts.map((p) => clean({ id: p.id, week_on: day(p.week_on), post_on: day(p.post_on), campaign_id: p.campaign_id, idea: m(p.idea), caption: m(p.caption), places: m(p.places), status: p.status })),
    jobs: jobs.map((j) => clean({ id: j.id, title: j.person_id || j.enquiry_id ? 'A job about a guest or enquiry (hidden)' : m(j.title), due_on: day(j.due_on), done: yes(j.done), campaign_id: j.campaign_id })),
    costs_before_iva: costs.map((c) => ({ id: c.id, campaign_id: c.source_id, name: m(c.name), months: months(c.months), year_total: total(months(c.months)), state: c.state })),
    not_shown: 'Who to chase, who each job is with, and the notes on the plan and its campaigns: these can hold guest names and quotes.',
  };
}

async function listings(env) {
  const m = await maskFor(env);
  const rows = await all(env, `SELECT id, platform, kind, status, url, website, renews_on, cost_eur, cost_period, based_in, specialty, audience FROM listings ORDER BY kind, platform`);
  const out = (press) => rows.filter((r) => (r.kind === 'press') === press).map((r) => clean({ id: r.id, name: m(String(r.platform || '').replace(/\s*\(.*?\)/g, '')), status: r.status, our_page: web(r.url), website: web(r.website), renews_on: day(r.renews_on), cost_eur: r.cost_eur, cost_period: r.cost_period, based_in: m(r.based_in), what_they_do: m(r.specialty), audience: m(r.audience) }));
  return { listings_and_platforms: out(false), press_and_promotion: out(true), not_shown: 'Contacts, notes and emails.' };
}

async function projects(env) {
  const m = await maskFor(env);
  const rows = await all(env, "SELECT id, name, status, priority, need, year, what, why, done_when, licence, needed_for, est_low, est_high, approved_eur, start_on, end_on FROM projects ORDER BY id");
  const quotes = await all(env, 'SELECT id, project_id, supplier, net_eur, iva_pct, includes, timing, valid_until, payment_stages, chosen FROM project_quotes ORDER BY id');
  const steps = await all(env, "SELECT id, project_id, title, due_on, done FROM project_steps ORDER BY COALESCE(due_on, '9999'), id");
  const spent = new Map((await all(env, "SELECT project_id AS id, sum(amount_eur - iva_eur) AS n FROM money WHERE project_id IS NOT NULL AND type = 'normal' AND direction = 'out' GROUP BY project_id")).map((r) => [r.id, r2(r.n)]));
  return {
    all_amounts: 'euros, before IVA',
    projects: rows.map((p) => clean({
      id: p.id, name: m(p.name), status: p.status, priority: p.priority, need: p.need, year: p.year, what: m(p.what), why: m(p.why), done_when: m(p.done_when), licence: m(p.licence), needed_for: m(p.needed_for),
      estimate_low: p.est_low, estimate_high: p.est_high, budget_approved: p.approved_eur, spent_so_far: spent.get(p.id) || 0, starts_on: day(p.start_on), ends_on: day(p.end_on),
      quotes: quotes.filter((q) => q.project_id === p.id).map((q) => clean({ id: q.id, supplier: String(q.supplier || '').replace(/[^\s@]+@[^\s@]+|\+?\d[\d ]{7,}/g, '[contact]').slice(0, 120), before_iva: q.net_eur, iva_percent: q.iva_pct, includes: m(q.includes), timing: m(q.timing), valid_until: day(q.valid_until), payment_stages: m(q.payment_stages), chosen: yes(q.chosen) })),
      milestones: steps.filter((s) => s.project_id === p.id).map((s) => clean({ id: s.id, title: m(s.title), due_on: day(s.due_on), done: yes(s.done) })),
    })),
    not_shown: 'Who is on each project, its notes and its files.',
  };
}

async function events(env) {
  const m = await maskFor(env);
  const rows = await all(env, "SELECT id, title_en, title_es, kind, status, starts_on, ends_on, date_note, series, summary_en, summary_es, ticket_url, price_note, page_slug, is_public FROM events ORDER BY COALESCE(starts_on, '9999'), id");
  return {
    events: rows.map((e) => {
      const base = { id: e.id, kind: e.kind, status: e.status, starts_on: day(e.starts_on), ends_on: day(e.ends_on), on_the_website: yes(e.is_public) };
      if (!e.is_public) return clean({ ...base, title: e.kind === 'private' ? 'Private event' : m(e.title_en) });
      return clean({ ...base, title: e.title_en, title_es: e.title_es, dates_in_words: e.date_note, series: e.series, summary: e.summary_en, summary_es: e.summary_es, tickets: web(e.ticket_url), price_note: e.price_note, page: e.page_slug });
    }),
    not_shown: 'Guest lists, who each event is with, and details of events that are not on the website.',
  };
}

async function runningCosts(env, a) {
  const y = year(a), m = await maskFor(env);
  const rows = await all(env, "SELECT id, section, name, months, state, is_on, bundle, source FROM running_costs WHERE year = ? ORDER BY section, id", y);
  const list = rows.map((r) => ({ ...clean({ id: r.id, section: r.section, name: m(r.name), state: r.state, idea_switched_on: r.state === 'idea' ? yes(r.is_on) : null, part_of: m(r.bundle), comes_from: ['listing', 'campaign'].includes(r.source) ? r.source : null }), months: months(r.months), year_total: total(months(r.months)) }));
  const sum = (f) => r2(list.filter(f).reduce((n, r) => n + r.year_total, 0));
  return { year: y, all_amounts: 'euros, before IVA', months_are: MONTHS, planned_total: sum((r) => r.state !== 'idea'), with_switched_on_ideas: sum((r) => r.state !== 'idea' || r.idea_switched_on), costs: list, not_shown: 'The reasons and check notes on each cost.' };
}

async function financeTotals(env, a) {
  const y = String(a.year || new Date().getUTCFullYear()), m = await maskFor(env);
  const rows = (await financeLines(env)).filter((r) => r.year === y && r.counts);
  const keys = [['income', 'Money in'], ...GROUPS], line = (list) => { const p = picture(list); return Object.fromEntries([...keys.map(([k, l]) => [l, r2(p.g[k])]), ['Result before development', r2(p.before)], ['Result after development', r2(p.after)]]); };
  const cats = new Map();
  for (const r of rows) { const k = `${(keys.find(([x]) => x === r.g) || ['', 'Other'])[1]}: ${m(r.cat) || 'no category'}`; cats.set(k, (cats.get(k) || 0) + r.net); }
  return {
    year: y, all_amounts: 'euros, before IVA. Transfers, deposits held and lines set aside are not counted.', year_totals: line(rows),
    by_month: MONTHS.map((l, i) => ({ month: l, ...line(rows.filter((r) => Number(String(r.on_date).slice(5, 7)) === i + 1)) })),
    by_category: Object.fromEntries([...cats].sort().map(([k, v]) => [k, r2(v)])),
    not_shown: 'Single lines, suppliers, invoices and bank details.',
  };
}

// Website sections: only the keys that hold page text or simple settings. Quotes and who said them are left out.
const TEXT_KEY = /^(?:eyebrow|title|sub|intro|text|note|btn\d?|link|link_text|find|form_sub|form_title|calc|calcnote|consent|finale|finale_date|finale_text|items|rows|photo_label|fact|keys|only|event|series|kind|food_pp|space_day|[teflnrvwx]\d|p\d_label)(?:_en|_es)?$/;
export const readableKey = (k) => TEXT_KEY.test(k);
const pick = (s) => Object.fromEntries(Object.entries(parse(s, {}) || {}).filter(([k, v]) => readableKey(k) && ['string', 'number'].includes(typeof v) && v !== ''));
async function website(env, a) {
  const pages = await all(env, 'SELECT slug, title_en, title_es, status FROM pages ORDER BY sort');
  if (!a.page) return { pages: pages.map((p) => clean({ page: p.slug, title: p.title_en, title_es: p.title_es, status: p.status })), next: 'Ask again with a page to read its text.' };
  if (!pages.some((p) => p.slug === a.page)) throw new Error('There is no page called that. Ask without a page to see the list.');
  const blocks = await all(env, "SELECT id, kind, is_hidden, draft_json, live_json FROM blocks WHERE page_slug = ? AND kind <> 'quote' ORDER BY sort", a.page);
  return {
    page: a.page,
    sections: blocks.map((b) => { const d = pick(b.draft_json), l = pick(b.live_json), same = JSON.stringify(d) === JSON.stringify(l); return clean({ id: b.id, kind: b.kind, hidden: b.is_hidden ? true : null, draft: d, published: same ? 'the same as the draft' : Object.keys(l).length ? l : 'not published yet' }); }),
    not_shown: 'Testimonials and quotes.',
  };
}

async function house(env, a) {
  const get = {
    rooms: () => all(env, 'SELECT id, name_en, name_es, kind, beds, bathroom, sleeps, price_night, price_week, price_2weeks, price_note, description_en, description_es, is_public FROM rooms ORDER BY sort, id'),
    spaces: () => all(env, "SELECT id, name_en, name_es, kind, tagline_en, tagline_es, size, capacity, description_en, description_es, is_public FROM spaces WHERE COALESCE(kind, '') <> 'project' ORDER BY sort, id"),
    activities: () => all(env, 'SELECT id, name_en, name_es, kind, short_en, short_es, description_en, description_es, highlights_en, highlights_es, guide_price, price_band, price_eur, price_per, duration, min_people, max_people, where_at, notice, is_public FROM activities ORDER BY kind, sort, id'),
    house_info: async () => (await all(env, "SELECT id, group_name, label, value_en, value_es, is_public FROM facts WHERE COALESCE(key, '') <> 'friends_code' ORDER BY group_name, sort, key")).map((f) => (f.is_public ? f : { id: f.id, group_name: f.group_name, label: f.label, is_public: 0, hidden: 'Not on the website, so not shown here' })),
  };
  const rows = (await get[a.what]()).map(({ is_public, ...r }) => clean({ ...r, on_the_website: yes(is_public) }));
  return { [a.what]: rows, prices: 'euros, before IVA', not_shown: 'Check notes, who runs each activity and what we pay them, and the Friends discount code.' };
}

const STREAM = { venue_hire: 'Retreat venue hire', flexible_retreat: 'Flexible Retreats', exclusive_hire: 'Exclusive hire', holistic_holiday: 'Holistic Holidays', stay: 'Stay', rental: 'Whole-Finca rental', event: 'Event', day_event: 'Day event', retreat: 'Our retreat' };
const BSTATUS = ['provisional', 'confirmed', 'completed', 'cancelled'], ESTATUS = ['new', 'replied', 'proposal', 'booked', 'lost', 'closed'];
async function counts(env) {
  const enq = await all(env, `SELECT e.*, (SELECT max(m.sent_at) FROM messages m WHERE m.enquiry_id = e.id) AS last FROM enquiries e`);
  const books = await all(env, "SELECT kind, status, value_eur, substr(start_date, 1, 4) AS y FROM bookings");
  // Worked out here from the price list. Only the totals below ever leave.
  const prices = await priceList(env); for (const r of enq) r.worth = briefOf(r, prices).worth;
  const chances = await chancesOf(env), tally = (list, f) => list.reduce((o, r) => { const k = f(r); o[k] = (o[k] || 0) + 1; return o; }, {});
  const heat = (r) => heatOf(r, r.last), open = enq.filter((r) => !['booked', 'lost', 'closed'].includes(r.status)), valued = open.filter((r) => r.worth);
  const money = (list, f) => (list.length ? (list.length < FEW ? `not shown: fewer than ${FEW} with a value` : r2(list.reduce((n, r) => n + f(r), 0))) : 0);
  const years = [...new Set(books.map((b) => (/^\d{4}$/.test(b.y || '') ? b.y : 'no date')))].sort();
  return {
    enquiries: {
      total: enq.length, open: open.length, open_by_warmth: tally(open, heat), by_status: tally(enq, (r) => (ESTATUS.includes(r.status) ? r.status : 'other')), open_by_type: tally(open, (r) => STREAM[r.stream] || 'Other'),
      came_in_by_month: Object.fromEntries(Object.entries(tally(enq, (r) => String(r.received_on || r.created_at || '').slice(0, 7) || 'no date')).sort()),
      open_with_a_value: valued.length, estimated_value: money(valued, (r) => Number(r.worth)), predicted_income: money(valued, (r) => predicted(r, heat(r), chances) || 0),
    },
    bookings: Object.fromEntries(years.map((y) => { const b = books.filter((x) => (/^\d{4}$/.test(x.y || '') ? x.y : 'no date') === y), live = b.filter((x) => x.status !== 'cancelled'), v = live.filter((x) => x.value_eur); return [y, { by_status: tally(b, (x) => (BSTATUS.includes(x.status) ? x.status : 'other')), by_type: tally(live, (x) => STREAM[x.kind] || 'Other'), value_before_iva: money(v, (x) => Number(x.value_eur)) }]; })),
    not_shown: 'Every enquiry and booking itself: names, messages, dates, notes and single values.',
  };
}

const NONE = {}, YEAR = { year: { type: 'integer', minimum: 2020, maximum: 2099, description: 'The year. Leave out for the one being worked on now.' } };
export const READ_TOOLS = [
  { name: 'read_tasks_and_ideas', title: 'Tasks & Ideas', description: 'The jobs and ideas lists in Backstage, with names of people hidden.', props: { include_done: { type: 'boolean', description: 'Also show finished jobs.' } }, run: tasks },
  { name: 'read_marketing_plan', title: 'Marketing plan', description: 'The marketing plan for a year: aim, targets and how many are booked, campaigns, weekly calendar, posts, jobs and costs.', props: YEAR, run: marketing },
  { name: 'read_listings_and_press', title: 'Listings, Press & Promotion', description: 'Listing sites, agencies, press and promoters: status, cost, renewal date and audience. No contacts.', props: NONE, run: listings },
  { name: 'read_projects', title: 'Projects & quotes', description: 'Building and improvement projects: status, scope, estimates, quotes, milestones and spend.', props: NONE, run: projects },
  { name: 'read_events', title: 'Events', description: 'Festivals, retreats and day events: dates, status and website text. No guest lists.', props: NONE, run: events },
  { name: 'read_running_costs', title: 'Running Costs', description: 'What the house costs to run in a year, month by month, planned costs and ideas.', props: YEAR, run: runningCosts },
  { name: 'read_finance_totals', title: 'Finance totals', description: 'Monthly and category totals for a year. No single lines, suppliers or invoices.', props: YEAR, run: financeTotals },
  { name: 'read_website_text', title: 'Website text', description: 'The website’s pages, or the draft and published text of one page.', props: { page: { type: 'string', maxLength: 80, description: 'The page’s short name from the list, e.g. home. Leave out to get the list.' } }, run: website },
  { name: 'read_rooms_and_house_info', title: 'Rooms, facilities, activities & house info', description: 'Rooms and prices, facilities (practice spaces, pools), activities, or house info.', props: { what: { type: 'string', enum: ['rooms', 'spaces', 'activities', 'house_info'], description: 'Which one to read.' } }, required: ['what'], run: house },
  { name: 'read_enquiry_and_booking_counts', title: 'Enquiry & booking counts', description: 'How many enquiries and bookings there are, by status, warmth, type and month, with totals. No names or single records.', props: NONE, run: counts },
];
