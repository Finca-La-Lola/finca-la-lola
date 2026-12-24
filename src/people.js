// People, Enquiries, the "To review" queue, Import, Tasks and Ideas.
// Rule: nothing from an email reaches People or Enquiries until Jordan approves it in To review.
import { esc, html, redirect } from './lib.js';
import { importBookingRow, ensureOrganisation } from './bookings.js';
import { campaignOptions } from './plan.js';
import { AGREED_CSS, confirmRoute } from './confirm.js';
import { WARMTH, shortName, heatPill, statusPill, saveQuick, saveChances, enquiriesPage, oneEnquiry, card } from './enquiries.js';
import { BRIEF_CSS, briefRoute, eventBadge, loadDetails } from './brief.js';
import { backLink, popup, reach, rowAttrs, rowLink, dmy } from './ui.js';
import { typeIcon } from './icons.js';
import { taskRoutes } from './tasks.js';
import { testimonialLinks } from './testimonials.js';
import { storeFile, deleteFilesWhere, serveFile, readZip, docsHtml, threadHtml, THREAD_CSS, worthKeeping, guessKind, DOC_KINDS } from './correspondence.js';

// Relationship: who someone is to La Lola (stored in people.roles; several allowed).
export const ROLES = [['team', 'La Lola team'], ['retreat_leader', 'Retreat leader'], ['collaborator', 'Collaborator'], ['supplier', 'Supplier'], ['promoter', 'Promoter or partner'], ['agency', 'Agency'], ['press', 'Press'], ['guest', 'Guest'], ['friend', 'Friend of La Lola']];
// What someone can do for an event or retreat (people.skills, stored as labels).
export const SKILLS = ['Chef and food', 'Yoga', 'Tai chi', 'Qigong', 'Kung fu', 'Dance', 'Bodywork and massage', 'Music', 'DJ', 'Sound healing', 'Breathwork', 'Meditation', 'Circles and ceremony', 'Art and decor', 'Ceramics', 'Workshops', 'Permaculture', 'Retreat hosting', 'Event organising', 'Photo and video', 'Marketing and promotion', 'Web and tech', 'Translation and admin', 'Building and gardens', 'Cleaning and housekeeping', 'Equipment hire', 'Market stall'];
export const AREAS = ['Local', 'Spain (town not known)', 'Rest of Spain', 'UK', 'Rest of Europe', 'USA', 'Further'];
const PARTS = ['Guest', 'Ticket refunded', 'Teacher', 'Chef', 'Artist or musician', 'Workshop', 'On the programme', 'Organiser', 'Volunteer', 'Supplier', 'Promotion'];
const LOCAL_PLACES = /archidona|antequera|m[aá]laga|benalm[aá]dena|marbella|granada|nerja|fuengirola|torremolinos|ronda|loja|estepona|axarqu[ií]a|v[eé]lez|alhaur[ií]n|c[oó]mpeta|[oó]rgiva|alpujarra/i;
const EUROPE = /italy|france|germany|belgium|netherlands|holland|portugal|ireland|switzerland|austria|denmark|sweden|norway|finland|poland|lithuania|latvia|estonia|czech|slovakia|hungary|greece|romania|bulgaria|croatia|slovenia|luxembourg/i;
export function areaOf(based, country) {
  const b = String(based || ''), c = String(country || '');
  if (LOCAL_PLACES.test(b)) return 'Local';
  if (/thailand/i.test(c)) return 'Further';
  if (/^spain$|españa/i.test(c.trim())) return b.replace(/\?/g, '').trim() ? 'Rest of Spain' : 'Spain (town not known)';
  if (/\buk\b|united kingdom|england|scotland|wales/i.test(c)) return 'UK';
  if (/usa|united states|\bus\b|america/i.test(c)) return 'USA';
  if (EUROPE.test(c)) return 'Rest of Europe';
  return c.trim() ? 'Further' : null;
}
// Older names for relationships, from earlier imports and lists.
const ROLE_ALIASES = { teacher: 'collaborator', artist: 'collaborator', co_creator: 'collaborator', 'co-creator': 'collaborator', 'artist or musician': 'collaborator', partner: 'promoter', 'promoter or partner': 'promoter', 'retreat leader': 'retreat_leader', 'la lola team': 'team', 'agency or platform': 'agency', 'friend of la lola': 'friend', local: '' };
export const normRoles = (s) => String(s || '').split(',').map((x) => x.trim().toLowerCase()).map((x) => (x in ROLE_ALIASES ? ROLE_ALIASES[x] : x)).filter(Boolean).join(', ');
const skillList = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean).map((x) => SKILLS.find((k) => k.toLowerCase() === x.toLowerCase()) || x);
const mergeSkills = (a, b) => [...new Set([...skillList(a), ...skillList(b)])].join(', ');
const igUrl = (h) => { const x = String(h || '').trim(); if (!x) return ''; if (/^https?:/.test(x)) return x; return 'https://instagram.com/' + x.replace(/^@/, '').split(/[\s,]/)[0]; };
const webUrl = (w) => { const x = String(w || '').trim(); if (!x) return ''; return /^https?:/.test(x) ? x : 'https://' + x; };
const telUrl = (t) => 'tel:' + String(t || '').replace(/\(0\)/, '').replace(/[^+\d]/g, '');
export const STREAMS = [['venue_hire', 'Retreat venue hire'], ['flexible_retreat', 'Flexible Retreats'], ['exclusive_hire', 'Exclusive hire'], ['holistic_holiday', 'Holistic Holidays'], ['stay', 'A stay'], ['rental', 'Whole-Finca rental'], ['event', 'Event or party'], ['day_event', 'Day event tickets'], ['other', 'Other']];
export const STATUS = [['new', 'New'], ['replied', 'Replied'], ['proposal', 'Proposal sent'], ['booked', 'Booked'], ['lost', 'Lost'], ['closed', 'Closed']];
const CATS = [['open_loop', 'Needs a reply or action'], ['enquiry', 'Enquiry'], ['person', 'Person to keep'], ['idea', 'Marketing idea'], ['platform', 'Platform or listing'], ['money_admin', 'Money or admin'], ['ignore', 'Ignore']];
const IDEA_KINDS = [['marketing', 'Marketing'], ['post', 'Social media post'], ['platform', 'Platform or listing'], ['partner', 'Partner'], ['event', 'Event'], ['finance', 'Money or admin'], ['other', 'Other']];
const label = (list, k) => (list.find((x) => x[0] === k) || [k, k || ''])[1];
const opts = (list, v) => list.map(([k, l]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(l)}</option>`).join('');
const list = (s) => [...new Set(String(s || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean))];
const mergeList = (a, b) => [...new Set([...list(a), ...list(b)])].join(', ');
const day = (s) => String(s || '').slice(0, 10);
const link = (ref) => (/^https?:\/\//.test(ref || '') ? `<a href="${esc(ref)}" target="_blank" rel="noopener">Open the email</a>` : esc(ref || ''));
const cleanEmail = (e) => { const m = String(e || '').toLowerCase().match(/[^\s<>"',;]+@[^\s<>"',;]+\.[a-z]{2,}/); return m ? m[0] : ''; };

// Find a person by email (or create them), filling gaps without overwriting what is already there.
export async function upsertPerson(env, p) {
  if (p.organisation) await ensureOrganisation(env, p.organisation);
  const em = cleanEmail(p.email);
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  const found = em ? await env.DB.prepare('SELECT * FROM people WHERE lower(email) = ?').bind(em).first() : null;
  if (found) {
    await env.DB.prepare(`UPDATE people SET name = COALESCE(NULLIF(name,''), ?), phone = COALESCE(NULLIF(phone,''), ?), organisation = COALESCE(NULLIF(organisation,''), ?),
      country = COALESCE(NULLIF(country,''), ?), based_in = COALESCE(NULLIF(based_in,''), ?), lang = COALESCE(NULLIF(lang,''), ?), roles = ?, interests = ?,
      skills = ?, area = COALESCE(NULLIF(area,''), ?), instagram = COALESCE(NULLIF(instagram,''), ?), website = COALESCE(NULLIF(website,''), ?), rates = COALESCE(NULLIF(rates,''), ?), member_of = ?,
      consent_marketing = MAX(consent_marketing, ?), consent_text = COALESCE(consent_text, ?), consent_at = COALESCE(consent_at, ?),
      last_contact_at = MAX(COALESCE(last_contact_at, ''), ?), updated_at = datetime('now') WHERE id = ?`)
      .bind(p.name || null, p.phone || null, p.organisation || null, p.country || null, p.based_in || null, p.lang || null, mergeList(normRoles(found.roles), normRoles(p.roles)), mergeList(found.interests, p.interests),
        mergeSkills(found.skills, p.skills) || null, p.area || areaOf(p.based_in || found.based_in, p.country || found.country), p.instagram || null, p.website || null, p.rates || null, mergeSkills(found.member_of, p.member_of) || null,
        p.consent ? 1 : 0, p.consent ? (p.consent_text || null) : null, p.consent ? now : null, p.when || now, found.id).run();
    return found.id;
  }
  const r = await env.DB.prepare(`INSERT INTO people (name, email, phone, organisation, country, based_in, lang, roles, interests, skills, area, instagram, website, rates, member_of, source, consent_marketing, consent_text, consent_at, last_contact_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(p.name || null, em || null, p.phone || null, p.organisation || null, p.country || null, p.based_in || null, p.lang || null, mergeList('', normRoles(p.roles)), mergeList('', p.interests),
      mergeSkills('', p.skills) || null, p.area || areaOf(p.based_in, p.country), p.instagram || null, p.website || null, p.rates || null, mergeSkills('', p.member_of) || null, p.source || 'added by hand',
      p.consent ? 1 : 0, p.consent ? (p.consent_text || null) : null, p.consent ? now : null, p.when || now).run();
  return r.meta.last_row_id;
}

export async function addTimeline(env, t) {
  await env.DB.prepare('INSERT INTO timeline (person_id, enquiry_id, kind, happened_at, summary, source_ref) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(t.person_id || null, t.enquiry_id || null, t.kind || 'note', t.happened_at || new Date().toISOString().slice(0, 10), t.summary || '', t.source_ref || null).run();
}

// Small CSV reader (quotes, commas and new lines inside quotes).
function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  const s = String(text || '').replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const head = (rows.shift() || []).map((h) => h.trim().toLowerCase());
  return rows.filter((r) => r.some((x) => x.trim())).map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()])));
}
const IMPORT_COLS = ['received_at', 'from_name', 'from_email', 'subject', 'category', 'summary', 'name', 'email', 'phone', 'organisation', 'roles', 'interests', 'stream', 'dates', 'people', 'task', 'due_on', 'link', 'extract'];

export async function addReviewItem(env, it) {
  const sug = {};
  ['name', 'email', 'phone', 'organisation', 'roles', 'interests', 'stream', 'dates', 'people', 'summary', 'task', 'due_on', 'status', 'idea_kind', 'lang', 'country', 'based_in', 'person_notes', 'channel', 'tags', 'budget', 'catering', 'lost_reason'].forEach((k) => { if (it[k]) sug[k] = String(it[k]).slice(0, 2000); });
  const cat = CATS.some(([k]) => k === it.category) ? it.category : 'person';
  const r = await env.DB.prepare('INSERT INTO review_items (source, received_at, from_name, from_email, subject, body, source_ref, category, suggestion, thread_key) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(it.source || 'added by hand', it.received_at || null, it.from_name || null, cleanEmail(it.from_email) || null, String(it.subject || '').slice(0, 300) || null,
      String(it.extract || it.body || '').slice(0, 4000) || null, it.link || it.source_ref || null, cat, JSON.stringify(sug), it.thread_key || null).run();
  return r.meta.last_row_id;
}

// One item with its whole email thread and attachments (from the sweep bundle or a forwarded email).
// messages: [{sent_at, direction, from_name, from_email, to, subject, body, attachments: [{filename, path | bytes, mime}]}]
export async function addReviewThread(env, it, zip, intoId) {
  const msgs = Array.isArray(it.messages) ? it.messages : [];
  const lastIn = [...msgs].reverse().find((m) => m.direction !== 'out') || msgs[msgs.length - 1] || {};
  const rid = intoId || await addReviewItem(env, { ...it, extract: it.extract || (msgs.length ? '' : it.body), received_at: it.received_at || String(lastIn.sent_at || '').slice(0, 10),
    from_name: it.from_name || lastIn.from_name, from_email: it.from_email || lastIn.from_email, subject: it.subject || (msgs[0] && msgs[0].subject) });
  let nFiles = 0;
  for (const m of msgs) {
    const r = await env.DB.prepare('INSERT INTO messages (review_item_id, thread_key, direction, sent_at, from_name, from_email, to_emails, subject, body, source, source_ref) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(rid, it.thread_key || null, m.direction === 'out' ? 'out' : 'in', m.sent_at || null, m.from_name || null, cleanEmail(m.from_email) || null, String(m.to || '').slice(0, 500) || null,
        String(m.subject || '').slice(0, 300) || null, String(m.body || '').slice(0, 60000), it.source || 'inbox sweep', m.link || it.link || null).run();
    for (const a of m.attachments || []) {
      const bytes = a.bytes || (zip && a.path ? await zip.get(a.path) : null);
      const size = bytes ? (bytes.byteLength ?? 0) : 0;
      if (!bytes || !worthKeeping(a.filename, a.mime, size)) continue;
      await storeFile(env, bytes, { filename: a.filename, mime: a.mime, kind: a.kind || guessKind(a.filename), message_id: r.meta.last_row_id, review_item_id: rid, sent_on: String(m.sent_at || '').slice(0, 10) || null });
      nFiles++;
    }
  }
  return { id: rid, files: nFiles };
}

async function applyReview(env, item, f) {
  const cat = f.get('category') || item.category;
  const g = (k) => String(f.get(k) || '').trim();
  if (cat === 'ignore') return ['binned', 'Ignored'];
  const when = day(item.received_at) || undefined;
  const ref = item.source_ref || null;
  if (cat === 'idea' || cat === 'platform' || cat === 'money_admin') {
    const kind = cat === 'idea' ? (g('idea_kind') || 'marketing') : cat === 'platform' ? 'platform' : 'finance';
    await env.DB.prepare('INSERT INTO ideas (kind, text, source_ref) VALUES (?, ?, ?)').bind(kind, g('summary') || item.subject || '(no text)', ref).run();
    return ['approved', 'Saved to Ideas (' + label(IDEA_KINDS, kind) + ')'];
  }
  let pid = null;
  const attachTo = Number(f.get('attach_to')) || 0;
  if (attachTo) {
    const ex = await env.DB.prepare('SELECT id, person_id FROM enquiries WHERE id = ?').bind(attachTo).first();
    if (ex) {
      pid = ex.person_id;
      await linkThread(env, item.id, pid, ex.id);
      if (pid) await addTimeline(env, { person_id: pid, enquiry_id: ex.id, kind: 'email', happened_at: when, summary: g('summary') || item.subject || 'More emails', source_ref: ref });
      if (g('task')) await env.DB.prepare('UPDATE enquiries SET next_step = ?, next_step_on = ? WHERE id = ?').bind(g('task'), g('due_on') || null, ex.id).run();
      if (g('tags')) await env.DB.prepare("UPDATE enquiries SET tags = CASE WHEN COALESCE(tags,'') = '' THEN ? ELSE tags || ', ' || ? END WHERE id = ?").bind(g('tags'), g('tags'), ex.id).run();
      if (g('lost_reason')) await env.DB.prepare("UPDATE enquiries SET lost_reason = ?, status = CASE WHEN status IN ('booked') THEN status ELSE 'lost' END WHERE id = ?").bind(g('lost_reason'), ex.id).run();
      if (pid) await env.DB.prepare("UPDATE people SET last_contact_at = MAX(COALESCE(last_contact_at,''), ?) WHERE id = ?").bind(when || '', pid).run();
      return ['approved', 'Added to enquiry #' + ex.id];
    }
  }
  if (g('email') || g('name')) {
    pid = await upsertPerson(env, { name: g('name'), email: g('email'), phone: g('phone'), organisation: g('organisation'), roles: f.getAll('roles').join(', '), interests: g('interests'), lang: g('lang'), country: g('country'), based_in: g('based_in'), source: item.source === 'forwarded' ? 'forwarded email' : 'inbox sweep', when });
  }
  if (pid && g('person_notes')) await env.DB.prepare("UPDATE people SET notes = CASE WHEN COALESCE(notes,'') = '' THEN ? WHEN instr(notes, ?) > 0 THEN notes ELSE notes || char(10) || ? END WHERE id = ?").bind(g('person_notes'), g('person_notes'), g('person_notes'), pid).run();
  const out = [];
  if (cat === 'enquiry') {
    const r = await env.DB.prepare(`INSERT INTO enquiries (name, email, phone, topic, dates, people, message, lang, source, status, person_id, stream, next_step, next_step_on, source_ref, received_on)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'en', ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(g('name') || item.from_name, cleanEmail(g('email') || item.from_email), g('phone') || null, item.subject || g('stream'), g('dates') || null, g('people') || null, g('summary') || item.body || '',
        item.source === 'forwarded' ? 'forwarded email' : 'inbox sweep', g('status') || 'new', pid, g('stream') || 'other', g('task') || null, g('due_on') || null, ref, when || null).run();
    out.push('enquiry #' + r.meta.last_row_id);
    if (g('lost_reason')) await env.DB.prepare('UPDATE enquiries SET lost_reason = ? WHERE id = ?').bind(g('lost_reason'), r.meta.last_row_id).run();
    await env.DB.prepare('UPDATE enquiries SET channel = ?, tags = ?, budget = ?, catering = ?, topic = COALESCE(?, topic) WHERE id = ?').bind(g('channel') || null, g('tags') || null, g('budget') || null, g('catering') || null, g('topic') || null, r.meta.last_row_id).run();
    await linkThread(env, item.id, pid, r.meta.last_row_id);
    if (pid) await addTimeline(env, { person_id: pid, enquiry_id: r.meta.last_row_id, kind: 'email', happened_at: when, summary: 'Enquiry: ' + (g('summary') || item.subject || ''), source_ref: ref });
  } else if (pid) {
    await addTimeline(env, { person_id: pid, kind: 'email', happened_at: when, summary: g('summary') || item.subject || '', source_ref: ref });
    await linkThread(env, item.id, pid, null);
  }
  if (g('task') && cat !== 'enquiry') {
    await env.DB.prepare('INSERT INTO tasks (title, due_on, person_id, source_ref) VALUES (?, ?, ?, ?)').bind(g('task'), g('due_on') || null, pid, ref).run();
    out.push('a task');
  }
  if (pid) out.unshift('person #' + pid);
  return ['approved', out.length ? 'Added ' + out.join(', ') : 'Approved'];
}

async function linkThread(env, rid, pid, eid) {
  await env.DB.prepare('UPDATE messages SET person_id = ?, enquiry_id = ? WHERE review_item_id = ?').bind(pid || null, eid || null, rid).run();
  await env.DB.prepare('UPDATE files SET person_id = ?, enquiry_id = ? WHERE review_item_id = ?').bind(pid || null, eid || null, rid).run();
}
async function dropThread(env, rid) {
  await deleteFilesWhere(env, 'review_item_id', rid);
  await env.DB.prepare('DELETE FROM messages WHERE review_item_id = ? AND person_id IS NULL AND enquiry_id IS NULL AND listing_id IS NULL AND money_id IS NULL AND document_id IS NULL').bind(rid).run();
}

const keys = (pairs) => `<section class="keys">${pairs.map(([n, l]) => `<div><b>${n}</b><span>${l}</span></div>`).join('')}</section>`;

// The tabs under People. has: who belongs in it. A subscriber always has a recorded yes.
const cameTo = (E) => E.filter((e) => e.part === 'Guest');
const contactCell = (p) => `<span style="overflow-wrap:anywhere">${esc(p.email || '')}</span>${p.phone ? `<span class="sub">${esc(p.phone)}</span>` : ''}`;
const areaCell = (p) => `${esc(p.area || areaOf(p.based_in, p.country) || '')}${p.based_in ? `<span class="sub">${esc(p.based_in)}</span>` : ''}`;
const bookingCell = (B) => B.map((b) => `<a href="/admin/bookings/${b.id}">${esc(b.title || 'Booking')}</a>${b.start_date ? `<span class="sub">${dmy(b.start_date)}</span>` : ''}`).join('');
const newsYes = (p) => !!p.consent_marketing && !p.no_news;
const VIEWS = {
  leaders: { title: 'Retreat leaders', role: 'retreat_leader', lead: 'People who lead retreats and groups. To add someone here, tick Retreat leader on their page.', none: 'No one yet. Tick Retreat leader on someone’s page and they show here.',
    has: (p) => list(normRoles(p.roles)).includes('retreat_leader'), keys: (P, B) => [[P.length, 'Retreat leaders'], [P.filter((p) => B[p.id]).length, 'Have booked with us'], [P.filter((p) => p.open_enq).length, 'With an open enquiry'], [P.filter(newsYes).length, 'Happy to get news']],
    heads: ['Can do', 'Area', 'Contact', 'Booked with us', 'Open enquiries', 'Last contact'], cells: (p, B) => [esc(skillList(p.skills).join(', ')), areaCell(p), contactCell(p), bookingCell(B), p.open_enq || '', dmy(p.last_contact_at)] },
  customers: { title: 'Customers', role: 'guest', lead: 'Anyone who has booked with us, come to an event, or is marked as a guest.', none: 'No customers yet. They show here once they have a confirmed booking.',
    has: (p, B, E) => B.length > 0 || cameTo(E).length > 0 || list(normRoles(p.roles)).includes('guest'), keys: (P, B, E) => [[P.length, 'Customers'], [P.filter((p) => B[p.id]).length, 'With a booking'], [P.filter((p) => cameTo(E[p.id] || []).length).length, 'Came to an event'], [P.filter((p) => (B[p.id] || []).length + cameTo(E[p.id] || []).length > 1).length, 'More than once'], [P.filter(newsYes).length, 'Happy to get news']],
    heads: ['Bookings', 'Events', 'Area', 'Contact', 'Booked, before IVA', 'Gets news'], cells: (p, B, E) => { const t = B.reduce((a, b) => a + (Number(b.value_eur) || 0), 0); return [bookingCell(B), esc(cameTo(E).map((e) => e.event_name + (e.year ? ' ' + e.year : '')).join(', ')), areaCell(p), contactCell(p), t ? '€' + Math.round(t).toLocaleString('en-GB') : '', newsYes(p) ? 'Yes' : 'No']; } },
  subscribers: { title: 'Subscribers', lead: 'Only people who have said yes to news from us, including Friends of La Lola. To add someone, open their page and record their yes.', none: 'No one has said yes to news yet.',
    has: newsYes, keys: (P) => [[P.length, 'Subscribers'], [P.filter((p) => list(normRoles(p.roles)).includes('friend')).length, 'Friends of La Lola'], [P.filter((p) => p.lang === 'es').length, 'Read in Spanish'], [P.filter((p) => !p.email).length, 'With no email yet']],
    heads: ['Email', 'Relationship', 'Language', 'Said yes on', 'Where they said it'], cells: (p, B, E, roles) => [contactCell({ email: p.email }), roles(p), p.lang === 'es' ? 'Spanish' : p.lang === 'en' ? 'English' : '', dmy(p.consent_at), `${esc(p.source || '')}${p.consent_text ? `<span class="sub">${esc(p.consent_text)}</span>` : ''}`] },
};

export async function peopleRoutes({ env, request, url, parts, method, email, layout }) {
  const section = parts[1];
  const id = parts[2];

  // ---------- People ----------
  if (section === 'people') {
    if (method === 'POST' && id && parts[3] === 'note') {
      const f = await request.formData();
      if (String(f.get('summary') || '').trim()) await addTimeline(env, { person_id: Number(id), kind: f.get('kind') || 'note', happened_at: f.get('happened_at') || undefined, summary: String(f.get('summary')).trim() });
      await env.DB.prepare("UPDATE people SET last_contact_at = MAX(COALESCE(last_contact_at,''), ?) WHERE id = ?").bind(String(f.get('happened_at') || new Date().toISOString().slice(0, 10)), id).run();
      return redirect(`/admin/people/${id}#timeline`);
    }
    if (method === 'POST' && id && parts[3] === 'delete') {
      const n = await env.DB.prepare('SELECT count(*) AS n FROM enquiries WHERE person_id = ?').bind(id).first();
      if (n && n.n) return redirect(`/admin/people/${id}?cant=1`);
      await deleteFilesWhere(env, 'person_id', id);
      await env.DB.prepare('DELETE FROM messages WHERE person_id = ?').bind(id).run();
      await env.DB.prepare('DELETE FROM timeline WHERE person_id = ?').bind(id).run();
      await env.DB.prepare('UPDATE tasks SET person_id = NULL WHERE person_id = ?').bind(id).run();
      await env.DB.prepare('UPDATE testimonials SET person_id = NULL WHERE person_id = ?').bind(id).run();
      await env.DB.prepare('DELETE FROM people WHERE id = ?').bind(id).run();
      return redirect('/admin/people?deleted=1');
    }
    if (method === 'POST' && id && parts[3] === 'event' && parts[4] && parts[5] === 'delete') {
      await env.DB.prepare('DELETE FROM person_events WHERE id = ? AND person_id = ?').bind(Number(parts[4]), id).run();
      return redirect(`/admin/people/${id}#events`);
    }
    if (method === 'POST' && id && parts[3] === 'event') {
      const f = await request.formData();
      const nm = String(f.get('event_name') || '').trim();
      const evRow = nm ? await env.DB.prepare('SELECT starts_on FROM events WHERE title_en = ?').bind(nm).first() : null;
      if (nm) await env.DB.prepare('INSERT INTO person_events (person_id, event_name, year, part, notes) VALUES (?, ?, ?, ?, ?)').bind(id, nm, String(f.get('year') || '').trim() || (evRow && evRow.starts_on ? String(evRow.starts_on).slice(0, 4) : null), f.get('part') || null, String(f.get('notes') || '').trim() || null).run();
      return redirect(`/admin/people/${id}#events`);
    }
    if (method === 'POST' && id && parts[3] === 'task') {
      const f = await request.formData();
      if (String(f.get('title') || '').trim()) await env.DB.prepare('INSERT INTO tasks (title, due_on, person_id) VALUES (?, ?, ?)').bind(String(f.get('title')).trim(), f.get('due_on') || null, id).run();
      return redirect(`/admin/people/${id}#tasks`);
    }
    if (method === 'POST' && id) {
      const f = await request.formData();
      const g = (k) => String(f.get(k) || '').trim() || null;
      const roles = normRoles(f.getAll('roles').join(', '));
      const skills = f.getAll('skills').join(', ') || null;
      const consent = f.get('consent_marketing') ? 1 : 0;
      let pid = id;
      if (id === 'new') {
        const em = cleanEmail(g('email'));
        if (em) { const ex = await env.DB.prepare('SELECT id FROM people WHERE lower(email) = ?').bind(em).first(); if (ex) return redirect(`/admin/people/${ex.id}?exists=1`); }
        const r = await env.DB.prepare('INSERT INTO people (name, email, source) VALUES (?, ?, ?)').bind(g('name'), em || null, 'added by hand').run();
        pid = r.meta.last_row_id;
      }
      const cur = await env.DB.prepare('SELECT consent_marketing FROM people WHERE id = ?').bind(pid).first();
      // Ticking it again is them changing their mind after asking to stop.
      if (consent && cur && !cur.consent_marketing) await env.DB.prepare('UPDATE people SET no_news = 0 WHERE id = ?').bind(pid).run();
      await env.DB.prepare(`UPDATE people SET name = ?, email = ?, phone = ?, organisation = ?, country = ?, based_in = ?, lang = ?, roles = ?, interests = ?, notes = ?, check_note = ?,
        consent_marketing = ?, consent_text = CASE WHEN ? = 1 AND COALESCE(consent_text,'') = '' THEN ? ELSE consent_text END, consent_at = CASE WHEN ? = 1 AND ? = 0 THEN datetime('now') WHEN ? = 0 THEN NULL ELSE consent_at END,
        updated_at = datetime('now') WHERE id = ?`)
        .bind(g('name'), cleanEmail(g('email')) || null, g('phone'), g('organisation'), g('country'), g('based_in'), g('lang'), roles, g('interests'), g('notes'), g('check_note'),
          consent, consent, g('consent_text') || 'Recorded by hand in Backstage', consent, cur ? cur.consent_marketing : 0, consent, pid).run()
        .catch(async (e) => { if (String(e).includes('UNIQUE')) throw new Error('dup'); throw e; });
      await env.DB.prepare('UPDATE people SET skills = ?, area = ?, instagram = ?, website = ?, rates = ?, member_of = ? WHERE id = ?')
        .bind(skills, g('area') || areaOf(g('based_in'), g('country')), g('instagram'), g('website'), g('rates'), g('member_of'), pid).run();
      if (g('organisation')) await ensureOrganisation(env, g('organisation'));
      if (f.has('with_person_id')) {
        const w = Number(f.get('with_person_id')) || null;
        const before = await env.DB.prepare('SELECT with_person_id FROM people WHERE id = ?').bind(pid).first();
        if (before && before.with_person_id && before.with_person_id !== w) await env.DB.prepare('UPDATE people SET with_person_id = NULL WHERE id = ? AND with_person_id = ?').bind(before.with_person_id, pid).run();
        await env.DB.prepare('UPDATE people SET with_person_id = ? WHERE id = ?').bind(w, pid).run();
        if (w) await env.DB.prepare('UPDATE people SET with_person_id = ? WHERE id = ?').bind(pid, w).run();
      }
      return redirect(f.get('__back') ? '/admin/people?saved=1' : `/admin/people/${pid}?saved=1`);
    }
    if (id) {
      const p = id === 'new' ? { roles: ROLES.some(([k]) => k === url.searchParams.get('role')) ? url.searchParams.get('role') : '' } : await env.DB.prepare('SELECT * FROM people WHERE id = ?').bind(id).first();
      if (!p) return html('Not found', 404);
      const enq = id === 'new' ? [] : (await env.DB.prepare(`SELECT e.*, (SELECT count(*) FROM messages m WHERE m.enquiry_id = e.id) AS n_msgs,
          (SELECT max(sent_at) FROM messages m WHERE m.enquiry_id = e.id) AS last_at,
          (SELECT substr(COALESCE(m.from_name, '') || ': ' || replace(replace(m.body, char(10), ' '), char(13), ''), 1, 160) FROM messages m WHERE m.enquiry_id = e.id ORDER BY m.sent_at DESC, m.id DESC LIMIT 1) AS last_line,
          (SELECT count(*) FROM files f WHERE f.enquiry_id = e.id AND f.kind <> 'attachment') AS n_docs,
          (SELECT f.id FROM files f WHERE f.enquiry_id = e.id AND f.kind = 'proposal' ORDER BY f.id DESC LIMIT 1) AS proposal_id
        FROM enquiries e WHERE e.person_id = ? ORDER BY COALESCE(e.received_on, e.created_at) DESC`).bind(id).all()).results;
      const loose = id === 'new' ? [] : (await env.DB.prepare('SELECT * FROM messages WHERE person_id = ? AND enquiry_id IS NULL ORDER BY sent_at, id').bind(id).all()).results;
      const pfiles = id === 'new' ? [] : (await env.DB.prepare('SELECT * FROM files WHERE person_id = ? AND enquiry_id IS NULL ORDER BY id DESC').bind(id).all()).results;
      const pbooks = id === 'new' ? [] : (await env.DB.prepare('SELECT * FROM bookings WHERE person_id = ? ORDER BY start_date DESC').bind(id).all()).results;
      const pwith = p.with_person_id ? await env.DB.prepare('SELECT id, name, email FROM people WHERE id = ?').bind(p.with_person_id).first() : null;
      const everyoneW = id === 'new' ? [] : (await env.DB.prepare("SELECT id, name FROM people WHERE id <> ? AND COALESCE(name,'') <> '' ORDER BY name").bind(id).all()).results;
      const porg = p.organisation ? await env.DB.prepare('SELECT id FROM organisations WHERE lower(name) = lower(?)').bind(String(p.organisation).trim()).first() : null;
      const tl = id === 'new' ? [] : (await env.DB.prepare('SELECT * FROM timeline WHERE person_id = ? ORDER BY happened_at DESC, id DESC').bind(id).all()).results;
      const tk = id === 'new' ? [] : (await env.DB.prepare('SELECT * FROM tasks WHERE person_id = ? ORDER BY done, COALESCE(due_on, "9999")').bind(id).all()).results;
      const myRoles = list(normRoles(p.roles));
      const mySkills = skillList(p.skills);
      const pev = id === 'new' ? [] : (await env.DB.prepare('SELECT * FROM person_events WHERE person_id = ? ORDER BY COALESCE(year, "0000") DESC, id DESC').bind(id).all()).results;
      const evList = (await env.DB.prepare("SELECT id, title_en AS t, starts_on FROM events WHERE lower(title_en) <> 'test' ORDER BY COALESCE(starts_on, '0000') DESC, title_en").all()).results;
      const detailsForm = `<form class="edit" method="post" action="/admin/people/${id}">
<label>Name<input name="name" value="${esc(p.name || '')}"></label><label>Email<input name="email" type="email" value="${esc(p.email || '')}"></label>
<label>Phone<input name="phone" value="${esc(p.phone || '')}"></label><label>Organisation<input name="organisation" value="${esc(p.organisation || '')}"></label>
<label>Country<input name="country" value="${esc(p.country || '')}" placeholder="Spain, UK, USA…"></label><label>Based in (town or area)<input name="based_in" value="${esc(p.based_in || '')}" placeholder="Archidona, Málaga, London…"></label><label>Language<select name="lang"><option value=""></option>${opts([['en', 'English'], ['es', 'Spanish'], ['other', 'Other']], p.lang)}</select></label>
<label>Area<select name="area"><option value="">Work it out from where they're based</option>${AREAS.map((a) => `<option${a === p.area ? ' selected' : ''}>${esc(a)}</option>`).join('')}</select></label>
<label>Instagram<input name="instagram" value="${esc(p.instagram || '')}" placeholder="handle, e.g. dakini__cuisine"></label><label>Website<input name="website" value="${esc(p.website || '')}" placeholder="example.com"></label>
<label>Rates<input name="rates" value="${esc(p.rates || '')}" placeholder="e.g. €35 per person per day, or €300 a session"></label><label>Member of (groups or collectives)<input name="member_of" value="${esc(p.member_of || '')}" placeholder="The Cosmic Boat"></label>
<div class="wide"><div style="font-size:13px;font-weight:600;margin-bottom:6px">What they can do</div><div style="display:flex;flex-wrap:wrap;gap:8px 16px">${SKILLS.map((k) => `<label style="flex-direction:row;align-items:center;font-weight:400"><input type="checkbox" name="skills" value="${esc(k)}"${mySkills.includes(k) ? ' checked' : ''}> ${esc(k)}</label>`).join('')}</div></div>
<div class="wide"><div style="font-size:13px;font-weight:600;margin-bottom:6px">Relationship</div><div style="display:flex;flex-wrap:wrap;gap:8px 16px">${ROLES.map(([k, l]) => `<label style="flex-direction:row;align-items:center;font-weight:400"><input type="checkbox" name="roles" value="${k}"${myRoles.includes(k) ? ' checked' : ''}> ${esc(l)}</label>`).join('')}</div></div>
<label class="wide">Details and interests (comma list, e.g. women's circles, holistic holidays, festivals)<input name="interests" value="${esc(p.interests || '')}"></label>
<div class="wide" style="background:#F1EFDC;border-radius:10px;padding:12px 14px"><label style="flex-direction:row;align-items:center"><input type="checkbox" name="consent_marketing"${p.consent_marketing ? ' checked' : ''}> Happy to get our newsletter and news</label><span style="font-size:13px;color:#4a4a42">${p.consent_marketing ? 'Since ' + esc(day(p.consent_at)) + (p.consent_text ? ': ' + esc(p.consent_text) : '') : 'Only tick this if they said yes (a sign-up, or they asked to be kept in the loop).'}</span><input type="hidden" name="consent_text" value=""></div>
<label>Travels with (partner or companion)<select name="with_person_id"><option value="">No one</option>${everyoneW.map((x) => `<option value="${x.id}"${x.id === p.with_person_id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
<label class="wide">Notes<textarea name="notes" rows="3">${esc(p.notes || '')}</textarea></label>
<label class="wide">To check<input name="check_note" value="${esc(p.check_note || '')}"></label>
<div class="wide" style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" type="submit" name="__back" value="1">Save and back</button><button class="btn2" type="submit">Save and keep editing</button>${id !== 'new' ? `<button class="btn2 i i-bin" type="submit" formaction="/admin/people/${id}/delete" onclick="return confirm('Delete this person and their timeline? This cannot be undone.')" style="margin-left:auto">Delete person</button>` : ''}</div>
</form>`;
      return layout(p.name || 'New person', 'people', email, `${THREAD_CSS}
${backLink('/admin/people', 'All people')}
<div class="top"><div><h1>${esc(p.name || p.email || 'New person')}</h1><p class="lead">${porg ? `<a href="/admin/organisations/${porg.id}">${esc(p.organisation)}</a>${myRoles[0] ? ' · ' : ''}` : esc(p.organisation ? p.organisation + (myRoles[0] ? ' · ' : '') : '')}${esc(myRoles[0] ? label(ROLES, myRoles[0]) : '')}${pwith ? ` · travels with <a href="/admin/people/${pwith.id}">${esc(pwith.name || pwith.email)}</a>` : ''}${p.source ? ' · came from ' + esc(p.source) : ''}</p></div></div>
${url.searchParams.get('saved') ? '<div class="note" style="background:#dfe7d8">Saved.</div>' : ''}${url.searchParams.get('cant') ? '<div class="note">They have enquiries, so they can\'t be deleted. Close or move the enquiries first.</div>' : ''}${url.searchParams.get('exists') ? '<div class="note">This email is already in People, so here is their record.</div>' : ''}
${id === 'new' ? detailsForm : `<section class="panel" style="display:flex;flex-wrap:wrap;gap:6px 18px;font-size:14px;align-items:center">${p.email ? `<a href="mailto:${esc(p.email)}">${esc(p.email)}</a>` : ''}${p.phone ? `<a href="${esc(telUrl(p.phone))}">📞 ${esc(p.phone)}</a>` : ''}${p.country || p.based_in || p.area ? `<span>📍 ${esc([p.based_in, p.country].filter(Boolean).join(', '))}${p.area ? ` <span class="chip hid">${esc(p.area)}</span>` : ''}</span>` : ''}${p.instagram ? String(p.instagram).split(',').map((h) => h.trim()).filter(Boolean).map((h) => `<a class="btn2" style="padding:4px 10px" href="${esc(igUrl(h))}" target="_blank" rel="noopener">Instagram @${esc(h.replace(/^@/, ''))}</a>`).join('') : ''}${p.website ? `<a class="btn2" style="padding:4px 10px" href="${esc(webUrl(p.website))}" target="_blank" rel="noopener">Website</a>` : ''}${mySkills.length ? `<div style="flex-basis:100%;display:flex;flex-wrap:wrap;gap:6px">${mySkills.map((k) => `<a class="chip pub" style="text-decoration:none" href="/admin/people?skill=${encodeURIComponent(k)}">${esc(k)}</a>`).join('')}</div>` : ''}${p.rates ? `<div style="flex-basis:100%"><b>Rates:</b> ${esc(p.rates)}</div>` : ''}${p.member_of ? `<div style="flex-basis:100%"><b>Member of:</b> ${String(p.member_of).split(',').map((m) => m.trim()).filter(Boolean).map((m) => `<a href="/admin/people?member=${encodeURIComponent(m)}">${esc(m)}</a>`).join(', ')}</div>` : ''}${p.interests ? `<div style="flex-basis:100%;font-size:13px;color:#4a4a42">${esc(p.interests)}</div>` : ''}${myRoles.map((r) => `<span class="chip hid">${esc(label(ROLES, r))}</span>`).join('')}${p.consent_marketing ? '<span class="chip pub">Newsletter: yes</span>' : '<span class="chip hid">Newsletter: no</span>'}${p.check_note ? `<span class="chip check">To check: ${esc(p.check_note)}</span>` : ''}${p.notes ? `<div style="flex-basis:100%;white-space:pre-wrap">${esc(p.notes)}</div>` : ''}</section>
<section class="panel" id="events"><h2 style="margin:0 0 8px">Events with us</h2>
${pev.map((e) => `<form method="post" action="/admin/people/${id}/event/${e.id}/delete" style="display:flex;gap:10px;align-items:center;padding:6px 0;border-top:1px solid #e6e0c8;font-size:14px;flex-wrap:wrap"><a href="/admin/people?event=${encodeURIComponent(e.event_name)}"><b>${esc(e.event_name)}</b></a>${e.year ? `<span>${esc(e.year)}</span>` : ''}${e.part ? `<span class="chip hid">${esc(e.part)}</span>` : ''}${e.notes ? `<span style="color:#4a4a42">${esc(e.notes)}</span>` : ''}<button class="btn2 i i-bin" type="submit" style="padding:2px 8px;margin-left:auto" onclick="return confirm('Remove this event from their record?')">Remove</button></form>`).join('') || '<p class="lead" style="margin:0 0 6px">None recorded yet.</p>'}
<form method="post" action="/admin/people/${id}/event" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px"><select name="event_name" required style="flex:1 1 220px"><option value="">Pick an event…</option>${evList.map((e) => `<option value="${esc(e.t)}">${esc(e.t)}${e.starts_on ? ' (' + esc(String(e.starts_on).slice(0, 4)) + ')' : ''}</option>`).join('')}</select><input name="year" placeholder="Year" style="width:80px"><select name="part">${PARTS.map((x) => `<option>${esc(x)}</option>`).join('')}</select><input name="notes" placeholder="Notes (optional)" style="flex:1 1 160px"><button class="btn2 i i-plus" type="submit">Add</button></form><p style="font-size:13px;color:#4a4a42;margin:6px 0 0">Not in the list? Add the event in <a href="/admin/events">Events</a> first (it can stay hidden from the website).</p></section>
<section class="panel" id="enquiries"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><h2 style="margin:0">Enquiries</h2><a class="btn2 i i-plus" href="/admin/enquiries/new?person=${id}">Add an enquiry</a></div>
${enq.map((r) => `<a class="ecard" href="/admin/enquiries/${r.id}"><div class="top1"><b>${typeIcon(r.stream)}${esc(label(STREAMS, r.stream))}${r.topic ? ' · ' + esc(String(r.topic).slice(0, 70)) : ''}</b>${statusPill(r.status)}</div>
<div class="meta">Came in ${dmy(r.received_on || r.created_at)}${r.dates ? ' · ' + esc(r.dates) : ''}${r.people ? ' · ' + esc(r.people) + ' people' : ''}${r.value_eur ? ' · €' + Math.round(r.value_eur).toLocaleString('en-GB') : ''} · ${r.n_msgs} email${r.n_msgs === 1 ? '' : 's'}${r.last_at ? ', last ' + dmy(r.last_at) : ''}${r.n_docs ? ' · ' + r.n_docs + ' document' + (r.n_docs === 1 ? '' : 's') : ''}${r.proposal_id ? ' · proposal' : ''}${r.next_step ? ' · <b>Next: ' + esc(r.next_step) + (r.next_step_on ? ' by ' + esc(dmy(r.next_step_on)) : '') + '</b>' : ''}</div>
${r.lost_reason ? `<div class="meta">Why lost: ${esc(r.lost_reason)}</div>` : ''}${r.last_line ? `<div class="last">${esc(r.last_line)}</div>` : ''}</a>`).join('') || '<p class="lead">No enquiries yet.</p>'}</section>
${id === 'new' ? '' : await testimonialLinks(env, 'person_id', id)}${pbooks.length ? `<section class="panel" id="bookings"><h2 style="margin:0 0 8px">Bookings</h2>${pbooks.map((b) => `<div style="padding:6px 0;border-top:1px solid #e6e0c8"><a href="/admin/bookings/${b.id}"><b>${esc(b.title || '')}</b></a> · ${esc(String(b.start_date || ''))}${b.end_date ? ' to ' + esc(b.end_date) : ''} · ${esc(b.source || '')} · ${esc(b.status || '')}</div>`).join('')}</section>` : ''}
${loose.length ? `<section class="panel" id="emails"><h2 style="margin:0 0 8px">Other emails</h2><p class="lead" style="margin-top:0">Emails not part of an enquiry.</p>${threadHtml(loose, pfiles)}</section>` : ''}
${pfiles.length ? docsHtml(pfiles, '/admin/people/' + id) : ''}
<section class="panel" id="tasks"><h2 style="margin:0 0 8px">Tasks</h2>${tk.map((t) => `<form method="post" action="/admin/tasks/${t.id}" style="display:flex;gap:10px;align-items:center;padding:4px 0"><input type="hidden" name="back" value="/admin/people/${id}#tasks"><button class="btn2" type="submit" name="done" value="${t.done ? 0 : 1}" style="padding:4px 10px">${t.done ? 'Done ✓' : 'Mark done'}</button><span style="${t.done ? 'text-decoration:line-through;opacity:.6' : ''}">${esc(t.title)}${t.due_on ? ' · by ' + esc(t.due_on) : ''}</span></form>`).join('') || '<p class="lead">No tasks.</p>'}
<form method="post" action="/admin/people/${id}/task" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px"><input name="title" placeholder="New task, e.g. send proposal" style="flex:1 1 260px"><input name="due_on" type="date"><button class="btn2 i i-plus" type="submit">Add task</button></form></section>
<section class="panel" id="timeline"><h2 style="margin:0 0 8px">Timeline</h2>
<form method="post" action="/admin/people/${id}/note" style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px"><select name="kind">${opts([['note', 'Note'], ['call', 'Call'], ['email', 'Email'], ['booking', 'Booking']], 'note')}</select><input name="happened_at" type="date" value="${new Date().toISOString().slice(0, 10)}"><input name="summary" placeholder="What happened" style="flex:1 1 300px"><button class="btn2 i i-plus" type="submit">Add</button></form>
${tl.map((t) => `<div style="display:grid;grid-template-columns:110px 70px minmax(0,1fr);gap:10px;padding:8px 0;border-top:1px solid #e6e0c8;font-size:14px"><span>${dmy(t.happened_at)}</span><span class="chip hid" style="justify-self:start">${esc(t.kind || '')}</span><span>${esc(t.summary || '')}${t.source_ref ? ' · ' + link(t.source_ref) : ''}</span></div>`).join('') || '<p class="lead">Nothing yet.</p>'}</section><section class="panel" id="details"><details${url.searchParams.get('saved') ? ' open' : ''}><summary style="cursor:pointer;font-weight:600">Change contact details, what they do & notes</summary><div style="margin-top:12px">${detailsForm}</div></details></section>`}`);
    }
    const q = String(url.searchParams.get('q') || '').trim().toLowerCase();
    // Retreat leaders, Customers and Subscribers are the same records, looked at one group at a time.
    const view = VIEWS[url.searchParams.get('view')] ? url.searchParams.get('view') : '', V = VIEWS[view], home = '/admin/people' + (view ? '?view=' + view : '');
    const role = url.searchParams.get('role') || '';
    let { results } = await env.DB.prepare(`SELECT p.*, (SELECT count(*) FROM enquiries e WHERE e.person_id = p.id AND e.status NOT IN ('booked','lost','closed')) AS open_enq FROM people p ORDER BY COALESCE(p.last_contact_at, p.created_at) DESC`).all();
    const evRows = (await env.DB.prepare('SELECT person_id, event_name, year, part FROM person_events').all()).results;
    const evBy = {}; for (const r of evRows) (evBy[r.person_id] ||= []).push(r);
    const bkBy = {}; if (view) for (const b of (await env.DB.prepare("SELECT id, person_id, title, kind, start_date, value_eur FROM bookings WHERE person_id IS NOT NULL AND status IN ('confirmed', 'completed') ORDER BY start_date DESC").all()).results) (bkBy[b.person_id] ||= []).push(b);
    if (view) results = results.filter((p) => V.has(p, bkBy[p.id] || [], evBy[p.id] || []));
    const all = results;
    if (role) results = results.filter((p) => list(normRoles(p.roles)).includes(role));
    const skill = url.searchParams.get('skill') || '', areaF = url.searchParams.get('area') || '', evF = url.searchParams.get('event') || '', member = url.searchParams.get('member') || '';
    if (skill) results = results.filter((p) => skillList(p.skills).includes(skill));
    if (areaF) results = results.filter((p) => (p.area || areaOf(p.based_in, p.country)) === areaF);
    if (member) results = results.filter((p) => skillList(p.member_of).map((x) => x.toLowerCase()).includes(member.toLowerCase()));
    const evAll = [...new Set(evRows.map((r) => r.event_name))].sort();
    if (evF) results = results.filter((p) => (evBy[p.id] || []).some((r) => r.event_name === evF));
    const ctry = url.searchParams.get('country') || '';
    const countries = [...new Set(all.map((p) => p.country).filter(Boolean))].sort();
    if (ctry) results = results.filter((p) => p.country === ctry);
    if (q) results = results.filter((p) => [p.name, p.email, p.phone, p.organisation, p.notes, p.interests, p.skills, p.based_in, p.country, p.instagram, p.member_of, p.rates].join(' ').toLowerCase().includes(q));
    if (url.searchParams.get('csv') === '1') {
      const cell = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
      const csv = ['name,email,phone,organisation,relationship,can_do,area,based_in,country,instagram,website,rates,member_of,events,details,newsletter_ok,consent_since,source,last_contact'].concat(results.map((p) => [p.name, p.email, p.phone, p.organisation, list(normRoles(p.roles)).map((r) => label(ROLES, r)).join(', '), p.skills, p.area || areaOf(p.based_in, p.country), p.based_in, p.country, p.instagram, p.website, p.rates, p.member_of, (evBy[p.id] || []).map((r) => r.event_name + (r.year ? ' ' + r.year : '') + (r.part ? ' (' + r.part + ')' : '')).join('; '), p.interests, p.consent_marketing ? 'yes' : 'no', day(p.consent_at), p.source, day(p.last_contact_at)].map(cell).join(','))).join('\n');
      return new Response(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="finca-la-lola-${view || 'people'}.csv"` } });
    }
    const n = (r) => all.filter((p) => list(normRoles(p.roles)).includes(r)).length;
    const qs = new URLSearchParams([...url.searchParams].filter(([k]) => k !== 'csv' && k !== 'saved' && k !== 'deleted')).toString();
    const filtered = !!(role || skill || areaF || evF || member || ctry || q);
    const mails = [...new Set(results.map((p) => p.email).filter(Boolean))];
    const rolesOf = (p) => list(normRoles(p.roles)).map((r) => `<span class="chip hid">${esc(label(ROLES, r))}</span>`).join(' '), eventsOf = (p) => (evBy[p.id] || []).map((r) => r.event_name + (r.year ? ' ' + r.year : '')).join(', ');
    // Friends of La Lola count as subscribers. A sign-up with no record in People, or one that has since said no, isn't in the list.
    const lost = view === 'subscribers' ? (await env.DB.prepare("SELECT count(*) AS n FROM friends f WHERE NOT EXISTS (SELECT 1 FROM people p WHERE lower(p.email) = lower(f.email))").first()).n : 0;
    const missing = lost ? `<div class="note">${lost} ${lost === 1 ? 'sign-up' : 'sign-ups'} in <a href="/admin/friends">Friends of La Lola</a> ${lost === 1 ? 'has' : 'have'} no record in People, so ${lost === 1 ? 'isn’t' : 'aren’t'} in this list.</div>` : '';
    return layout(V ? V.title : 'People', V ? 'people_' + view : 'people', email, `
<div class="top"><div><h1>${V ? V.title : 'People'}</h1><p class="lead">${V ? V.lead : 'Everyone we know, one record each. Filter by what they can do and where they are to plan an event, or by relationship to plan a campaign.'}</p></div><div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn2 i i-download" href="/admin/people?csv=1${qs ? '&' + esc(qs) : ''}">Download (CSV)</a><a class="btn i i-plus" href="/admin/people/new${V && V.role ? `?role=${V.role}` : ''}">Add a person</a></div></div>
${url.searchParams.get('saved') ? '<div class="note" style="background:#dfe7d8">Saved.</div>' : ''}${url.searchParams.get('deleted') ? '<div class="note" style="background:#dfe7d8">Deleted.</div>' : ''}
${missing}${V ? keys(V.keys(all, bkBy, evBy)) : keys([[all.length, 'People'], [all.filter((p) => p.consent_marketing).length, 'Happy to get news'], [n('retreat_leader'), 'Retreat leaders'], [n('collaborator'), 'Collaborators'], [n('guest'), 'Guests'], [all.filter((p) => p.open_enq).length, 'With an open enquiry']])}
<form class="panel" method="get" action="/admin/people" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">${view ? `<input type="hidden" name="view" value="${view}">` : ''}<input name="q" value="${esc(q)}" placeholder="Search names, emails, notes" style="flex:1 1 260px"><select name="role"><option value="">Any relationship</option>${opts(ROLES, role)}</select><select name="skill"><option value="">Can do anything</option>${SKILLS.map((k) => `<option${k === skill ? ' selected' : ''}>${esc(k)}</option>`).join('')}</select><select name="area"><option value="">Any area</option>${AREAS.map((a) => `<option${a === areaF ? ' selected' : ''}>${esc(a)}</option>`).join('')}</select>${evAll.length ? `<select name="event"><option value="">Any event</option>${evAll.map((e) => `<option${e === evF ? ' selected' : ''}>${esc(e)}</option>`).join('')}</select>` : ''}${member ? `<input type="hidden" name="member" value="${esc(member)}"><span class="chip hid">Member of ${esc(member)}</span>` : ''}<select name="country"><option value="">Any country</option>${countries.map((c) => `<option${c === ctry ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select><button class="btn2" type="submit">Show</button>${filtered ? `<a href="${home}" style="font-size:13px">Clear</a>` : ''}</form>
${filtered || view ? `${filtered ? `<p class="lead" style="margin:0 0 10px">${results.length} ${results.length === 1 ? 'person matches' : 'people match'}.</p>` : ''}${mails.length ? `<details class="panel"><summary><b>Email addresses for this list (${mails.length})</b></summary><p class="lead" style="font-size:14px">Copy into Bcc for a group email. ${view === 'subscribers' ? 'Everyone here said yes to news.' : 'For a newsletter-style send, only use people who said yes to news.'}</p><textarea readonly rows="4" style="width:100%">${esc(mails.join(', '))}</textarea></details>` : ''}` : ''}
<div class="panel tablebox"><table class="list"><thead><tr>${V ? ['Name', ...V.heads].map((h) => `<th>${h}</th>`).join('') : '<th>Name</th><th>Relationship</th><th>Can do</th><th>Area</th><th>Contact</th><th>Events</th><th>Open enquiries</th><th>Last contact</th>'}</tr></thead><tbody>${results.map((p) => `<tr${rowAttrs(p.id)}><td>${rowLink(p.id, `/admin/people/${p.id}`, p.name || '(no name)')}${p.organisation ? `<span class="sub">${esc(p.organisation)}</span>` : ''}${p.check_note ? ' <span class="chip check">To check</span>' : ''}</td>${V ? V.cells(p, bkBy[p.id] || [], evBy[p.id] || [], rolesOf).map((c) => `<td>${c}</td>`).join('') : `<td>${rolesOf(p)}</td><td>${esc(skillList(p.skills).join(', '))}</td><td>${esc(p.area || areaOf(p.based_in, p.country) || '')}${p.based_in ? `<span class="sub">${esc(p.based_in)}</span>` : ''}</td><td style="overflow-wrap:anywhere">${esc(p.email || '')}${p.phone ? `<span class="sub">${esc(p.phone)}</span>` : ''}</td><td>${esc(eventsOf(p))}</td><td>${p.open_enq || ''}</td><td class="num">${dmy(p.last_contact_at)}</td>`}</tr>`).join('') || `<tr><td colspan="8">${filtered || !V ? 'No one here yet.' : V.none}</td></tr>`}</tbody></table></div>
${results.map((p) => popup({ id: p.id, title: p.name || p.email || '(no name)', sub: p.organisation || '', pills: rolesOf(p) + (p.check_note ? ' <span class="chip check">To check</span>' : ''), href: `/admin/people/${p.id}`, open: 'Open their page', notes: p.notes, rows: [['How to reach them', reach(p)], ['Can do', esc(skillList(p.skills).join(', '))], ['Based in', esc([p.based_in, p.country].filter(Boolean).join(', ') || p.area || '')], ['Rates', esc(p.rates || '')], ['Member of', esc(p.member_of || '')], ['Events', esc(eventsOf(p))], ['Open enquiries', p.open_enq ? `${p.open_enq}, <a href="/admin/people/${p.id}#enquiries">see them</a>` : ''], ['Happy to get news', p.consent_marketing ? 'Yes' : 'No'], ['Last contact', dmy(p.last_contact_at)], ['Came from', esc(p.source || '')], ['Details', esc(p.interests || '')], ['To check', esc(p.check_note || '')]] })).join('')}`);
  }

  // ---------- Enquiries ----------
  if (section === 'enquiries' || section === 'people') {
    if (method === 'POST' && id && id !== 'new' && (parts[3] === 'doc' || parts[3] === 'message')) {
      const f = await request.formData();
      const isEnq = section === 'enquiries';
      const rec = isEnq ? await env.DB.prepare('SELECT id, person_id FROM enquiries WHERE id = ?').bind(id).first() : { id: null, person_id: Number(id) };
      if (!rec) return html('Not found', 404);
      const back = `/admin/${section}/${id}`;
      const g = (k) => String(f.get(k) || '').trim();
      if (parts[3] === 'doc') {
        const file = f.get('file');
        if (file && typeof file === 'object' && file.size) {
          await storeFile(env, await file.arrayBuffer(), { filename: file.name, mime: file.type, kind: g('kind') || guessKind(file.name), title: g('title') || null, version: g('version') || null, sent_on: g('sent_on') || null, person_id: rec.person_id, enquiry_id: rec.id });
        } else if (/^https?:\/\//.test(g('url'))) {
          await env.DB.prepare('INSERT INTO files (person_id, enquiry_id, kind, title, url, version, sent_on) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(rec.person_id || null, rec.id, g('kind') || 'proposal', g('title') || g('url'), g('url'), g('version') || null, g('sent_on') || null).run();
        }
        return redirect(back + '#documents');
      }
      if (g('body')) {
        const p = rec.person_id ? await env.DB.prepare('SELECT name, email FROM people WHERE id = ?').bind(rec.person_id).first() : null;
        const out = f.get('direction') !== 'in';
        const when = g('sent_at') || new Date().toISOString().slice(0, 10);
        const r = await env.DB.prepare('INSERT INTO messages (person_id, enquiry_id, thread_key, direction, sent_at, from_name, from_email, subject, body, source) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .bind(rec.person_id || null, rec.id, rec.id ? 'enquiry-' + rec.id : null, out ? 'out' : 'in', when, out ? 'Finca La Lola' : (p && p.name) || null, out ? null : (p && p.email) || null, g('subject') || null, g('body'), 'added by hand').run();
        const file = f.get('file');
        if (file && typeof file === 'object' && file.size) await storeFile(env, await file.arrayBuffer(), { filename: file.name, mime: file.type, person_id: rec.person_id, enquiry_id: rec.id, message_id: r.meta.last_row_id, sent_on: when });
        if (rec.person_id) await env.DB.prepare("UPDATE people SET last_contact_at = MAX(COALESCE(last_contact_at,''), ?) WHERE id = ?").bind(when, rec.person_id).run();
        if (isEnq && out) await env.DB.prepare("UPDATE enquiries SET status = 'replied' WHERE id = ? AND status = 'new'").bind(rec.id).run();
      }
      return redirect(back + '#emails');
    }
  }

  if (section === 'file' && id) return serveFile(env, id, url.searchParams.get('download') === '1');
  if (section === 'files' && id && method === 'POST') {
    const f = await request.formData();
    const back = String(f.get('back') || '/admin');
    if (f.get('delete')) await deleteFilesWhere(env, 'id', id);
    else await env.DB.prepare('UPDATE files SET kind = ?, title = ?, version = ?, sent_on = ? WHERE id = ?').bind(String(f.get('kind') || 'attachment'), String(f.get('title') || '') || null, String(f.get('version') || '') || null, String(f.get('sent_on') || '') || null, id).run();
    return redirect((back.startsWith('/admin/') ? back : '/admin') + '#documents');
  }

  if (section === 'enquiries') {
    if (id && parts[3] === 'confirm') return confirmRoute({ env, request, url, id, from: 'enquiries', method, email, layout, css: BRIEF_CSS });
    if (method === 'POST' && id === 'details') return loadDetails(env, await request.formData(), email, layout, (r) => r.title || shortName(r));
    if (id && ((method === 'GET' && parts[3] === 'card') || (method === 'POST' && ['fill', 'write'].includes(parts[3])))) {
      const r = await oneEnquiry(env, id);
      return !r ? html('Not found', 404) : parts[3] === 'card' ? html(await card(env, r)) : briefRoute(env, parts[3], request, r);
    }
    if (method === 'POST' && id && !parts[3]) {
      const f = await request.formData();
      const g = (k) => String(f.get(k) || '').trim() || null;
      if (id === 'chances') return saveChances(env, f);
      if (f.get('quick')) return saveQuick(env, id, f);
      let eid = id;
      if (id === 'new') {
        let pid = Number(f.get('person_id')) || null;
        if (!pid && (g('email') || g('name'))) pid = await upsertPerson(env, { name: g('name'), email: g('email'), phone: g('phone'), source: 'added by hand' });
        const r = await env.DB.prepare("INSERT INTO enquiries (name, email, phone, person_id, source, status, received_on) VALUES (?, ?, ?, ?, 'added by hand', 'new', date('now'))").bind(g('name'), cleanEmail(g('email')) || null, g('phone'), pid).run();
        eid = r.meta.last_row_id;
        if (pid) await addTimeline(env, { person_id: pid, enquiry_id: eid, kind: 'note', summary: 'Enquiry added by hand: ' + (g('topic') || '') });
      }
      // Only what is on the form is saved. The full page has just some of these.
      const cols = { stream: g('stream') || 'other', status: g('status') === 'booked' ? 'new' : g('status') || 'new', value_eur: Number(f.get('value_eur')) || null, campaign_id: Number(g('campaign_id')) || null, warmth: WARMTH.some(([k]) => k === g('warmth')) ? g('warmth') : null };
      for (const k of ['topic', 'dates', 'people', 'next_step', 'next_step_on', 'notes', 'lost_reason', 'channel', 'tags', 'budget', 'catering', 'title']) cols[k] = g(k);
      if (g('received_on')) cols.received_on = g('received_on');
      const set = Object.entries(cols).filter(([k]) => f.has(k));
      if (set.length) await env.DB.prepare(`UPDATE enquiries SET ${set.map(([k]) => k + ' = ?').join(', ')} WHERE id = ?`).bind(...set.map(([, v]) => v), eid).run();
      if (g('status') === 'booked') return redirect(`/admin/enquiries/${eid}/confirm`);
      return redirect(f.get('__back') ? '/admin/enquiries?saved=1' : `/admin/enquiries/${eid}?saved=1`);
    }
    if (id) {
      const r = id === 'new' ? { status: 'new', person_id: Number(url.searchParams.get('person')) || null } : await env.DB.prepare('SELECT * FROM enquiries WHERE id = ?').bind(id).first();
      if (!r) return html('Not found', 404);
      const p = r.person_id ? await env.DB.prepare('SELECT id, name, email, phone, organisation FROM people WHERE id = ?').bind(r.person_id).first() : null;
      const msgs = id === 'new' ? [] : (await env.DB.prepare('SELECT * FROM messages WHERE enquiry_id = ? ORDER BY sent_at, id').bind(id).all()).results;
      const fls = id === 'new' ? [] : (await env.DB.prepare('SELECT * FROM files WHERE enquiry_id = ? ORDER BY COALESCE(sent_on, created_at) DESC, id DESC').bind(id).all()).results;
      const proposal = fls.find((f) => f.kind === 'proposal');
      const others = r.person_id && id !== 'new' ? (await env.DB.prepare('SELECT id, stream, status, COALESCE(received_on, created_at) AS came FROM enquiries WHERE person_id = ? AND id <> ? ORDER BY came DESC').bind(r.person_id, id).all()).results : [];
      const edit = `<form class="edit" method="post" action="/admin/enquiries/${id}">
<label class="wide">Subject<input name="topic" value="${esc(r.topic || '')}"></label>
${id === 'new' ? `${id === 'new' && !p ? '<label>Name<input name="name"></label><label>Email<input name="email" type="email"></label><label>Phone<input name="phone"></label>' : `<input type="hidden" name="person_id" value="${r.person_id || ''}">`}
<label>What for<select name="stream">${opts(STREAMS, r.stream)}</select></label><label>Status<select name="status">${opts(STATUS, r.status)}</select></label>
<label>Short name<input name="title" value="${esc(r.title || '')}" maxlength="120" placeholder="${id === 'new' ? 'e.g. Yoga retreat, May 2027' : esc(shortName(r))}"></label><label>Hot, Warm or Cold<select name="warmth"><option value="">Let Backstage suggest</option>${opts(WARMTH, r.warmth)}</select></label>
<label>Dates<input name="dates" value="${esc(r.dates || '')}"></label><label>How many people<input name="people" value="${esc(r.people || '')}"></label>
<label>Likely value (€, before IVA)<input name="value_eur" type="number" step="1" value="${esc(r.value_eur ?? '')}"></label><label>Came in on<input name="received_on" type="date" value="${esc(day(r.received_on || r.created_at))}"></label>
<label>Next step<input name="next_step" value="${esc(r.next_step || '')}" placeholder="e.g. send proposal"></label><label>By<input name="next_step_on" type="date" value="${esc(r.next_step_on || '')}"></label>
<label>Budget<input name="budget" value="${esc(r.budget || '')}"></label><label>Catering<input name="catering" value="${esc(r.catering || '')}" placeholder="full board, vegetarian, self-catering"></label>` : ''}
<label>Came in through<input name="channel" value="${esc(r.channel || '')}" placeholder="Venue Retreat, RetreatHub, Website, Instagram…" list="channels"><datalist id="channels">${['Venue Retreat', 'RetreatHub', 'The Retreat Company', 'BookRetreats', 'Website', 'Instagram', 'Email', 'Referral', 'Agency', 'Booking.com'].map((c) => `<option value="${c}">`).join('')}</datalist></label>
<label>Tags (comma list)<input name="tags" value="${esc(r.tags || '')}" placeholder="yoga, wellness, 12 to 20 people, spring"></label>
<label>Marketing campaign<select name="campaign_id">${await campaignOptions(env, r.campaign_id)}</select></label>
<label class="wide">If lost or cancelled: why<input name="lost_reason" value="${esc(r.lost_reason || '')}" placeholder="e.g. chose another venue, dates didn't work, budget"></label>
<label class="wide">Notes<textarea name="notes" rows="3">${esc(r.notes || '')}</textarea></label>
<div class="wide" style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" type="submit" name="__back" value="1">Save and back</button><button class="btn2" type="submit">Save and keep editing</button></div></form>`;
      if (id === 'new') return layout('Enquiry', 'enquiries', email, `${backLink('/admin/enquiries', 'All enquiries')}<div class="top"><div><h1>New enquiry</h1>${p ? `<p class="lead">For <a href="/admin/people/${p.id}">${esc(p.name || p.email)}</a></p>` : ''}</div></div><div class="panel">${edit}</div>`);
      const full = await oneEnquiry(env, id), heat = full.heat;
      return layout('Enquiry', 'enquiries', email, `${THREAD_CSS}<style>${BRIEF_CSS}${AGREED_CSS}h1 .badge{font-size:20px;width:46px;height:46px}</style>
${backLink('/admin/enquiries', 'All enquiries')}
<div class="top"><div><h1 style="display:flex;gap:12px;align-items:center">${eventBadge(full.x)}<span>${esc((p && (p.name || p.email)) || r.name || 'Enquiry')}</span></h1><p class="lead">${esc(label(STREAMS, r.stream))}${p ? ` · <a href="/admin/people/${p.id}">See the person</a>` : ''}${p && p.organisation ? ' · ' + esc(p.organisation) : ''}${(p && p.email) || r.email ? ' · <a href="mailto:' + esc((p && p.email) || r.email) + '?subject=' + encodeURIComponent('Re: ' + (r.topic || 'Finca La Lola')) + '">' + esc((p && p.email) || r.email) + '</a>' : ''}${(p && p.phone) || r.phone ? ' · ' + esc((p && p.phone) || r.phone) : ''}</p></div></div>
${url.searchParams.get('saved') ? '<div class="note" style="background:#dfe7d8">Saved.</div>' : ''}
<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">${heatPill(heat)}${['booked', 'closed'].includes(heat) ? '' : statusPill(r.status)}<span>${esc(r.title || shortName(r))}</span></div>
<section class="panel">${await card(env, full, true)}</section>
<section class="panel"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><div><b>${esc(r.topic || '')}</b><div style="font-size:14px;margin-top:4px">Came in ${esc(dmy(r.received_on || r.created_at))}${r.source ? ' · ' + esc(r.source) : ''}${r.campaign_tag ? ' · from a link tagged ' + esc(r.campaign_tag) + (r.campaign_source ? ' (' + esc(r.campaign_source) + ')' : '') : ''}${r.next_step ? ' · <b>Next: ' + esc(r.next_step) + (r.next_step_on ? ' by ' + esc(dmy(r.next_step_on)) : '') + '</b>' : ''}</div></div>
<div style="display:flex;gap:8px;flex-wrap:wrap">${proposal ? `<a class="btn" href="${proposal.url && !proposal.r2_key ? esc(proposal.url) : '/admin/file/' + proposal.id}" target="_blank" rel="noopener">Open the proposal</a>` : ''}<a class="btn2" href="#emails">Emails</a><a class="btn2" href="#documents">Documents</a>${r.status === 'booked' ? '' : `<a class="btn2" href="/admin/enquiries/${id}/confirm">Make it a booking</a>`}</div></div>
${r.channel || r.tags ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;font-size:13px">${r.channel ? `<span class="chip pub">via ${esc(r.channel)}</span>` : ''}${String(r.tags || '').split(',').map((x) => x.trim()).filter(Boolean).map((x) => `<a class="chip hid" href="/admin/enquiries?status=all&tag=${encodeURIComponent(x)}" style="text-decoration:none">${esc(x)}</a>`).join('')}</div>` : ''}
${others.length ? `<div style="font-size:13px;margin-top:10px">Their other enquiries: ${others.map((o) => `<a href="/admin/enquiries/${o.id}">${esc(label(STREAMS, o.stream))} (${dmy(o.came)}, ${esc(label(STATUS, o.status))})</a>`).join(' · ')}</div>` : ''}
<details style="margin-top:12px"><summary style="cursor:pointer;font-weight:600">Change the subject, notes and where it came from</summary><div style="margin-top:12px">${edit}</div></details></section>
<section class="panel" id="emails"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><h2 style="margin:0">Emails</h2>${msgs.length > 1 ? '<button class="btn2" type="button" onclick="document.querySelectorAll(\'#emails details.msg\').forEach(function(d){d.open=true})">Open all</button>' : ''}</div>
${threadHtml(msgs, fls)}
<details style="margin-top:12px;border-top:1px solid #e6e0c8;padding-top:10px"><summary style="cursor:pointer">Add an email (paste one you sent or got elsewhere)</summary>
<form method="post" action="/admin/enquiries/${id}/message" enctype="multipart/form-data" class="edit" style="margin-top:10px"><label>Which way<select name="direction"><option value="out">From us</option><option value="in">To us</option></select></label><label>Date<input name="sent_at" type="date" value="${new Date().toISOString().slice(0, 10)}"></label><label class="wide">Subject<input name="subject"></label><label class="wide">The email<textarea name="body" rows="6"></textarea></label><label class="wide">Attachment (optional)<input type="file" name="file"></label><div class="wide"><button class="btn2 i i-plus" type="submit">Add</button></div></form></details></section>
${docsHtml(fls, '/admin/enquiries/' + id)}`);
    }
    return enquiriesPage(env, url, email, layout);
  }

  // ---------- To review ----------
  if (section === 'review') {
    if (method === 'POST' && id === 'bin-ignored') {
      const { results: ign } = await env.DB.prepare("SELECT id FROM review_items WHERE status = 'pending' AND category = 'ignore'").all();
      for (const x of ign) await dropThread(env, x.id);
      await env.DB.prepare("UPDATE review_items SET status = 'binned', result = 'Ignored (in bulk)', decided_at = datetime('now') WHERE status = 'pending' AND category = 'ignore'").run();
      return redirect('/admin/review');
    }
    if (method === 'POST' && id) {
      const f = await request.formData();
      const item = await env.DB.prepare('SELECT * FROM review_items WHERE id = ?').bind(id).first();
      if (!item || item.status !== 'pending') return redirect('/admin/review');
      let st, res;
      if (f.get('action') === 'bin') [st, res] = ['binned', 'Binned'];
      else [st, res] = await applyReview(env, item, f);
      if (st === 'binned' || ['idea', 'platform', 'money_admin'].includes(f.get('category') || item.category)) await dropThread(env, item.id);
      await env.DB.prepare("UPDATE review_items SET status = ?, result = ?, category = ?, decided_at = datetime('now') WHERE id = ?").bind(st, res, f.get('category') || item.category, id).run();
      return redirect('/admin/review' + (f.get('cat') ? '?cat=' + f.get('cat') : '') + '#next');
    }
    const cat = url.searchParams.get('cat') || '';
    const { results: pend } = await env.DB.prepare(`SELECT * FROM review_items WHERE status = 'pending' ORDER BY CASE category WHEN 'open_loop' THEN 0 WHEN 'enquiry' THEN 1 WHEN 'person' THEN 2 WHEN 'idea' THEN 3 WHEN 'platform' THEN 4 WHEN 'money_admin' THEN 5 ELSE 6 END, received_at DESC, id`).all();
    const { results: done } = await env.DB.prepare("SELECT * FROM review_items WHERE status <> 'pending' ORDER BY decided_at DESC LIMIT 15").all();
    const shown = cat ? pend.filter((x) => x.category === cat) : pend;
    const page = shown.slice(0, 25);
    const extra = new Map();
    for (const x of page) {
      const { results: msgs } = await env.DB.prepare('SELECT * FROM messages WHERE review_item_id = ? ORDER BY sent_at, id').bind(x.id).all();
      const { results: fls } = await env.DB.prepare('SELECT * FROM files WHERE review_item_id = ?').bind(x.id).all();
      let sg = {}; try { sg = JSON.parse(x.suggestion || '{}'); } catch (e) { /* */ }
      const em = cleanEmail(sg.email || x.from_email);
      const { results: cands } = await env.DB.prepare(`SELECT DISTINCT e.id, e.stream, e.topic, e.dates, COALESCE(e.received_on, e.created_at) AS came, COALESCE(p.name, e.name) AS pname,
          (SELECT count(*) FROM messages m WHERE m.enquiry_id = e.id AND m.thread_key = ? AND ? <> '') AS same_thread
        FROM enquiries e LEFT JOIN people p ON p.id = e.person_id
        WHERE (? <> '' AND (lower(e.email) = ? OR lower(p.email) = ?)) OR (? <> '' AND e.id IN (SELECT enquiry_id FROM messages WHERE thread_key = ? AND enquiry_id IS NOT NULL))
        ORDER BY same_thread DESC, came DESC LIMIT 8`).bind(x.thread_key || '', x.thread_key || '', em, em, em, x.thread_key || '', x.thread_key || '').all();
      extra.set(x.id, { msgs, fls, cands });
    }
    const card = (x, i) => {
      const ex = extra.get(x.id) || { msgs: [], fls: [], cands: [] };
      const pre = ex.cands.find((c) => c.same_thread);
      const s = (() => { try { return JSON.parse(x.suggestion || '{}'); } catch (e) { return {}; } })();
      const v = (k, d) => esc(s[k] ?? d ?? '');
      return `<form class="panel" method="post" action="/admin/review/${x.id}"${i === 0 ? ' id="next"' : ''} style="display:flex;flex-direction:column;gap:12px">
<input type="hidden" name="cat" value="${esc(cat)}">
<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap"><div><b style="font-size:17px">${esc(x.subject || '(no subject)')}</b><div style="font-size:13px;color:#4a4a42">${esc(x.from_name || '')} ${x.from_email ? '&lt;' + esc(x.from_email) + '&gt;' : ''} · ${dmy(x.received_at)} · ${esc(x.source || '')}${x.source_ref ? ' · ' + link(x.source_ref) : ''}</div></div>
<label style="font-size:13px;font-weight:600;display:flex;flex-direction:column;gap:4px">This is<select name="category">${opts(CATS, x.category)}</select></label></div>
${ex.msgs.length ? `<details><summary style="cursor:pointer;font-size:14px">The emails (${ex.msgs.length})${ex.fls.length ? ' · 📎 ' + ex.fls.length + ' attachment' + (ex.fls.length === 1 ? '' : 's') : ''}</summary><div style="margin-top:6px">${threadHtml(ex.msgs, ex.fls)}</div></details>` : x.body ? `<details><summary style="cursor:pointer;font-size:14px">The email</summary><div style="white-space:pre-wrap;background:#F1EFDC;border-radius:10px;padding:12px 14px;font-size:14px;margin-top:8px">${esc(x.body)}</div></details>` : ''}
${ex.cands.length ? `<label style="font-size:13px;font-weight:600;display:flex;flex-direction:column;gap:4px;max-width:640px">Add to an enquiry we already have?<select name="attach_to"><option value="">No: as chosen below</option>${ex.cands.map((c) => `<option value="${c.id}"${pre && pre.id === c.id ? ' selected' : ''}>#${c.id} ${esc(c.pname || '')} · ${esc(label(STREAMS, c.stream))} · ${esc(String(c.topic || '').slice(0, 50))} · ${dmy(c.came)}${c.same_thread ? ' (same email thread)' : ''}</option>`).join('')}</select></label>` : ''}
<div class="edit"><label class="wide">Summary (becomes the note, the enquiry message or the idea)<textarea name="summary" rows="2">${v('summary')}</textarea></label>
<label>Name<input name="name" value="${v('name', x.from_name)}"></label><label>Email<input name="email" value="${v('email', x.from_email)}"></label>
<label>Phone<input name="phone" value="${v('phone')}"></label><label>Organisation<input name="organisation" value="${v('organisation')}"></label>
<div class="wide"><div style="font-size:13px;font-weight:600;margin-bottom:6px">Relationship</div><div style="display:flex;flex-wrap:wrap;gap:6px 16px">${ROLES.filter(([k]) => k !== 'friend').map(([k, l]) => `<label style="flex-direction:row;align-items:center;font-weight:400"><input type="checkbox" name="roles" value="${k}"${list(normRoles(s.roles)).includes(k) ? ' checked' : ''}> ${esc(l)}</label>`).join('')}</div></div>
<label class="wide">Interests<input name="interests" value="${v('interests')}"></label>
<label>If an enquiry: what for<select name="stream"><option value=""></option>${opts(STREAMS, s.stream)}</select></label><label>Enquiry status<select name="status">${opts(STATUS, s.status || 'new')}</select></label>
<label>Dates<input name="dates" value="${v('dates')}"></label><label>How many people<input name="people" value="${v('people')}"></label>
<label>Task or next step<input name="task" value="${v('task')}" placeholder="e.g. reply with dates"></label><label>By<input name="due_on" type="date" value="${v('due_on')}"></label>
<input type="hidden" name="lang" value="${v('lang')}"><input type="hidden" name="country" value="${v('country')}"><input type="hidden" name="based_in" value="${v('based_in')}">
<label>If an idea: kind<select name="idea_kind">${opts(IDEA_KINDS, s.idea_kind || 'marketing')}</select></label></div>
<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" type="submit" name="action" value="approve">Approve</button><button class="btn2 i i-bin" type="submit" name="action" value="bin">Bin</button></div></form>`;
    };
    const nIgnore = pend.filter((x) => x.category === 'ignore').length;
    return layout('To review', 'review', email, `${THREAD_CSS}
<div class="top"><div><h1>To review</h1><p class="lead">Everything from the inbox sweep and forwarded emails waits here. Check the suggestion, change anything, then Approve (it goes into People, Enquiries, Tasks or Ideas) or Bin. Nothing is added without your yes.</p></div><a class="btn2 i i-upload" href="/admin/import">Import a list</a></div>
${keys(CATS.map(([k, l]) => [pend.filter((x) => x.category === k).length, l]))}
<div class="pfilters"><a href="/admin/review" class="${cat ? '' : 'on'}" style="text-decoration:none">All (${pend.length})</a>${CATS.map(([k, l]) => `<a href="/admin/review?cat=${k}" class="${k === cat ? 'on' : ''}" style="text-decoration:none">${esc(l)}</a>`).join('')}</div>
${nIgnore ? `<form method="post" action="/admin/review/bin-ignored" class="panel" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><span>${nIgnore} marked "Ignore". Have a skim in the Ignore filter, then bin them all at once.</span><button class="btn2 i i-bin" type="submit" onclick="return confirm('Bin all ${nIgnore} items marked Ignore?')">Bin all marked Ignore</button></form>` : ''}
${page.map(card).join('') || '<div class="panel"><p class="lead" style="margin:0">All clear. Nothing waiting.</p></div>'}
${shown.length > 25 ? `<p class="lead">Showing 25 of ${shown.length}. They come up as you go.</p>` : ''}
${done.length ? `<section class="panel"><h2 style="margin:0 0 8px">Recently decided</h2>${done.map((x) => `<div style="display:flex;gap:10px;padding:6px 0;border-top:1px solid #e6e0c8;font-size:14px"><span class="chip ${x.status === 'approved' ? 'pub' : 'hid'}">${x.status === 'approved' ? 'Approved' : 'Binned'}</span><span>${esc(x.subject || '')} · ${esc(x.result || '')}</span></div>`).join('')}</section>` : ''}`);
  }

  // ---------- Import ----------
  if (section === 'import') {
    if (url.searchParams.get('template') === '1') {
      const ex = ['2026-11-03', 'Sam Example', 'sam@example.com', 'Retreat in May 2027?', 'enquiry', 'Yoga teacher asking about a week in May for 14 people', 'Sam Example', 'sam@example.com', '', 'Sam Yoga', 'retreat_leader', 'venue hire', 'venue_hire', 'May 2027', '14', 'Reply with May dates and prices', '2027-01-08', 'https://mail.google.com/...', 'First lines of the email'];
      const cell = (v) => '"' + String(v).replace(/"/g, '""') + '"';
      return new Response([IMPORT_COLS.join(','), ex.map(cell).join(',')].join('\n'), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="to-review-template.csv"' } });
    }
    let msg = '', fileName = '', mode = 'review';
    if (method === 'POST') {
      const f = await request.formData();
      const file = f.get('file');
      const src = f.get('source') || 'sweep';
      mode = f.get('mode') || 'review';
      const fname = file && typeof file === 'object' && file.size ? String(file.name || '').toLowerCase() : '';
      fileName = file && typeof file === 'object' && file.size ? String(file.name || '') : '';
      try {
        if (mode === 'decisions') {
          // Decisions made in a chat: one row per waiting item, matched by thread_key (or id). action = approve or bin.
          const txt = fname ? await file.text() : String(f.get('paste') || '');
          let rows = []; try { rows = JSON.parse(txt); } catch (e) { rows = parseCsv(txt); }
          if (!Array.isArray(rows)) rows = rows.items || [];
          let ok = 0, binned = 0, missing = 0;
          for (const d of rows.slice(0, 3000)) {
            const item = d.id ? await env.DB.prepare("SELECT * FROM review_items WHERE id = ? AND status = 'pending'").bind(Number(d.id)).first()
              : await env.DB.prepare("SELECT * FROM review_items WHERE thread_key = ? AND status = 'pending' ORDER BY id LIMIT 1").bind(String(d.thread_key || '')).first();
            if (String(d.action || '').toLowerCase() === 'add_person') {
              // Someone travelling with a person we know (often a partner without their own email).
              const other = d.with_email ? await env.DB.prepare('SELECT id FROM people WHERE lower(email) = lower(?)').bind(String(d.with_email)).first() : null;
              let np = await env.DB.prepare("SELECT id FROM people WHERE lower(name) = lower(?) AND COALESCE(email,'') = '' AND (with_person_id IS NULL OR with_person_id = ?) ORDER BY id LIMIT 1").bind(String(d.name || ''), other ? other.id : -1).first();
              if (!np) np = { id: (await env.DB.prepare("INSERT INTO people (name, roles, interests, source, notes) VALUES (?, ?, ?, 'added by hand', ?)").bind(d.name || null, normRoles(d.roles) || null, d.interests || null, d.notes || null).run()).meta.last_row_id };
              if (other) { await env.DB.prepare('UPDATE people SET with_person_id = ? WHERE id = ?').bind(other.id, np.id).run(); await env.DB.prepare('UPDATE people SET with_person_id = ? WHERE id = ?').bind(np.id, other.id).run(); }
              ok++; continue;
            }
            if (String(d.action || '').toLowerCase() === 'upsert_person') {
              // A person from the People sheet: matched by email, else by name among people with no email; fills and updates every field given.
              const em = cleanEmail(d.email);
              let pp = em ? await env.DB.prepare('SELECT * FROM people WHERE lower(email) = ?').bind(em).first() : null;
              if (!pp && d.name) pp = await env.DB.prepare("SELECT * FROM people WHERE lower(trim(name)) = lower(trim(?)) AND COALESCE(email,'') = '' ORDER BY id LIMIT 1").bind(String(d.name)).first();
              const pid = pp ? pp.id : (await env.DB.prepare("INSERT INTO people (name, email, source) VALUES (?, ?, 'people sheet')").bind(d.name || null, em || null).run()).meta.last_row_id;
              const v = (k) => (d[k] == null || String(d[k]).trim() === '' ? null : String(d[k]).trim());
              await env.DB.prepare(`UPDATE people SET name = COALESCE(?, name), email = COALESCE(?, email), phone = COALESCE(?, phone), organisation = COALESCE(?, organisation),
                roles = ?, skills = COALESCE(?, skills), area = COALESCE(?, area), based_in = COALESCE(?, based_in), country = COALESCE(?, country), instagram = COALESCE(?, instagram),
                website = COALESCE(?, website), rates = COALESCE(?, rates), member_of = COALESCE(?, member_of), interests = COALESCE(?, interests),
                notes = CASE WHEN ? IS NULL THEN notes WHEN COALESCE(notes,'') = '' THEN ? WHEN instr(notes, ?) > 0 THEN notes ELSE notes || char(10) || ? END,
                check_note = COALESCE(?, check_note), updated_at = datetime('now') WHERE id = ?`)
                .bind(v('name'), em || null, v('phone'), v('organisation'), mergeList(normRoles(pp ? pp.roles : ''), normRoles(d.relationship || d.roles)), v('skills') ? mergeSkills(pp ? pp.skills : '', d.skills) : null,
                  v('area') || (pp && pp.area ? null : areaOf(d.based_in, d.country)), v('based_in'), v('country'), v('instagram'), v('website'), v('rates'), v('member_of'), v('details'),
                  v('notes'), v('notes'), v('notes'), v('notes'), v('check_note'), pid).run();
              if (v('organisation')) await ensureOrganisation(env, v('organisation'));
              for (const ev of (Array.isArray(d.events) ? d.events : [])) {
                if (!ev || !ev.event_name) continue;
                const dup = await env.DB.prepare('SELECT id FROM person_events WHERE person_id = ? AND event_name = ? AND COALESCE(year,"") = ? AND COALESCE(part,"") = ?').bind(pid, ev.event_name, ev.year || '', ev.part || '').first();
                if (!dup) await env.DB.prepare('INSERT INTO person_events (person_id, event_name, year, part, notes) VALUES (?, ?, ?, ?, ?)').bind(pid, ev.event_name, ev.year || null, ev.part || null, ev.notes || null).run();
              }
              if (d.found) await addTimeline(env, { person_id: pid, kind: 'note', summary: 'From the inbox sweep: ' + String(d.found).slice(0, 600) });
              ok++; continue;
            }
            if (String(d.action || '').toLowerCase() === 'add_listing') {
              const ex = await env.DB.prepare('SELECT id FROM listings WHERE lower(platform) = lower(?)').bind(String(d.platform || '')).first();
              if (!ex && d.platform) await env.DB.prepare('INSERT INTO listings (platform, url, status, match_words, notes) VALUES (?, ?, ?, ?, ?)').bind(d.platform, d.url || null, d.status || 'to_try', d.match_words || null, d.notes || null).run();
              ok++; continue;
            }
            if (String(d.action || '').toLowerCase() === 'set_org') {
              // Organisation details, e.g. marking agencies so they can be emailed as a group.
              await ensureOrganisation(env, d.name);
              await env.DB.prepare("UPDATE organisations SET kind = COALESCE(?, kind), website = COALESCE(?, website), email = COALESCE(?, email), notes = CASE WHEN ? IS NULL THEN notes WHEN COALESCE(notes,'') = '' THEN ? ELSE notes || char(10) || ? END WHERE lower(name) = lower(?)")
                .bind(d.kind || null, d.website || null, d.email || null, d.notes || null, d.notes || null, d.notes || null, String(d.name || '')).run();
              ok++; continue;
            }
            if (String(d.action || '').toLowerCase() === 'add_enquiry') {
              // A new enquiry decided in the chat (for example the same client's next year).
              const pid = await upsertPerson(env, { name: d.name, email: d.email, phone: d.phone, organisation: d.organisation, roles: d.roles, interests: d.interests, country: d.country, based_in: d.based_in, source: 'added by hand' });
              const r = await env.DB.prepare("INSERT INTO enquiries (name, email, phone, topic, dates, people, message, lang, source, status, person_id, stream, next_step, next_step_on, received_on) VALUES (?, ?, ?, ?, ?, ?, ?, 'en', 'added by hand', ?, ?, ?, ?, ?, date('now'))")
                .bind(d.name || null, d.email || null, d.phone || null, d.topic || null, d.dates || null, d.people || null, d.summary || '', d.status || 'new', pid, d.stream || 'other', d.task || null, d.due_on || null).run();
              await addTimeline(env, { person_id: pid, enquiry_id: r.meta.last_row_id, kind: 'note', summary: 'Enquiry added: ' + (d.topic || d.summary || '') });
              ok++; continue;
            }
            if (!item) { missing++; continue; }
            let sug = {}; try { sug = JSON.parse(item.suggestion || '{}'); } catch (e) { /* */ }
            const merged = { ...sug, ...Object.fromEntries(Object.entries(d).filter(([, v]) => v !== '' && v != null)) };
            if (d.attach_to_enquiry_of) {
              const e = await env.DB.prepare("SELECT e.id FROM enquiries e LEFT JOIN people p ON p.id = e.person_id WHERE lower(COALESCE(p.email, e.email)) = lower(?) ORDER BY e.id DESC LIMIT 1").bind(String(d.attach_to_enquiry_of)).first();
              if (e) merged.attach_to = e.id;
            }
            const fake = { get: (k) => (merged[k] ?? null), getAll: (k) => String(merged[k] || '').split(',').map((x) => x.trim()).filter(Boolean) };
            let st, res;
            // File the emails and attachments somewhere other than People: a listing, a Money line or a Document.
            const keepOn = async (col, val) => {
              await env.DB.prepare(`UPDATE files SET ${col} = ?, review_item_id = NULL WHERE review_item_id = ?`).bind(val, item.id).run();
              await env.DB.prepare(`UPDATE messages SET ${col} = ? WHERE review_item_id = ?`).bind(val, item.id).run();
            };
            const filed = [];
            if (d.attach_to_listing) {
              const l = await env.DB.prepare('SELECT id, platform FROM listings WHERE lower(platform) = lower(?)').bind(String(d.attach_to_listing)).first();
              if (l) { await keepOn('listing_id', l.id); filed.push('listing ' + l.platform); }
            }
            if (d.add_money) {
              const m = d.add_money;
              const mid = (await env.DB.prepare('INSERT INTO money (on_date, direction, amount_eur, company, category, description, organisation, paid, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
                .bind(m.on_date || null, m.direction === 'in' ? 'in' : 'out', Number(m.amount_eur) || 0, m.company || 'OR', m.category || null, m.description || item.subject || null, m.organisation || null, m.paid === false ? 0 : 1, m.notes || null).run()).meta.last_row_id;
              if (m.event) { const ev = await env.DB.prepare('SELECT id FROM events WHERE lower(title_en) = lower(?)').bind(String(m.event)).first(); if (ev) await env.DB.prepare('UPDATE money SET event_id = ? WHERE id = ?').bind(ev.id, mid).run(); }
              await env.DB.prepare("UPDATE files SET kind = 'invoice' WHERE review_item_id = ? AND kind = 'attachment' AND (lower(filename) LIKE '%.pdf' OR lower(filename) LIKE '%factura%' OR lower(filename) LIKE '%invoice%')").bind(item.id).run();
              await keepOn('money_id', mid); filed.push('Finances');
              if (m.organisation) await ensureOrganisation(env, m.organisation);
            }
            if (d.file_to_document) {
              const doc = d.file_to_document;
              let ex = doc.title ? await env.DB.prepare('SELECT id FROM documents WHERE lower(title) = lower(?)').bind(String(doc.title)).first() : null;
              const did = ex ? ex.id : (await env.DB.prepare("INSERT INTO documents (category, title, company, notes, updated_at) VALUES (?, ?, ?, ?, datetime('now'))").bind(doc.category || 'other', doc.title || item.subject || 'Document', doc.company || null, doc.notes || null).run()).meta.last_row_id;
              await keepOn('document_id', did); filed.push('Documents');
            }
            if (filed.length && String(d.action || '').toLowerCase() === 'file') { [st, res] = ['approved', 'Filed on ' + filed.join(' and ')]; ok++; }
            else if (String(d.action || 'approve').toLowerCase() === 'bin') { [st, res] = ['binned', d.reason ? 'Binned: ' + d.reason : 'Binned']; binned++; }
            else {
              [st, res] = await applyReview(env, item, fake); ok++;
              const pm = String(res).match(/person #(\d+)/);
              if (pm && Array.isArray(d.events)) for (const ev of d.events) {
                if (!ev || !ev.event_name) continue;
                const dup = await env.DB.prepare('SELECT id FROM person_events WHERE person_id = ? AND event_name = ? AND COALESCE(part,"") = ?').bind(Number(pm[1]), ev.event_name, ev.part || '').first();
                if (!dup) await env.DB.prepare('INSERT INTO person_events (person_id, event_name, year, part, notes) VALUES (?, ?, ?, ?, ?)').bind(Number(pm[1]), ev.event_name, ev.year || null, ev.part || null, ev.notes || null).run();
              }
              if (pm && d.check_note) await env.DB.prepare("UPDATE people SET check_note = COALESCE(NULLIF(check_note,''), ?) WHERE id = ?").bind(String(d.check_note), Number(pm[1])).run();
            }
            const cat = merged.category || item.category;
            if (st === 'binned' || ['idea', 'platform', 'money_admin'].includes(cat)) await dropThread(env, item.id);
            await env.DB.prepare("UPDATE review_items SET status = ?, result = ?, category = ?, decided_at = datetime('now') WHERE id = ?").bind(st, res, cat, item.id).run();
          }
          msg = `${ok} approved and ${binned} binned.${missing ? ` ${missing} were not waiting any more (already decided), so were skipped.` : ''}`;
        } else if (mode === 'bookings') {
          const rows = parseCsv(fname ? await file.text() : String(f.get('paste') || ''));
          let added = 0, updated = 0;
          for (const r of rows.slice(0, 3000)) { const res = await importBookingRow(env, r); if (res === 'added') added++; else if (res === 'updated') updated++; }
          msg = `${added} bookings added and ${updated} updated.`;
        } else if (mode === 'people' || mode === 'ideas') {
          const rows = parseCsv(fname ? await file.text() : String(f.get('paste') || ''));
          let added = 0, updated = 0;
          for (const r of rows.slice(0, 5000)) {
            if (mode === 'ideas') {
              if (!r.text) continue;
              const ex = await env.DB.prepare('SELECT id FROM ideas WHERE text = ?').bind(r.text).first();
              if (ex) { updated++; continue; }
              await env.DB.prepare('INSERT INTO ideas (kind, text, source_ref) VALUES (?, ?, ?)').bind(IDEA_KINDS.some(([k]) => k === r.kind) ? r.kind : 'marketing', r.text, r.link || null).run();
              added++; continue;
            }
            if (!r.name && !r.email) continue;
            const em = cleanEmail(r.email);
            let before = em ? await env.DB.prepare('SELECT id FROM people WHERE lower(email) = ?').bind(em).first()
              : await env.DB.prepare("SELECT id FROM people WHERE lower(name) = lower(?) AND COALESCE(email,'') = ''").bind(r.name).first();
            const consent = /^(y|yes|1|true)$/i.test(r.consent || '');
            const pid = before && !em ? before.id : await upsertPerson(env, { name: r.name, email: em, phone: r.phone, organisation: r.organisation, country: r.country, roles: r.roles, interests: r.interests, source: r.source || src, consent, consent_text: r.consent_text || 'On a list Jordan imported: ' + (r.source || src), when: r.history_date || undefined });
            if (r.notes) await env.DB.prepare("UPDATE people SET notes = CASE WHEN COALESCE(notes,'') = '' THEN ? WHEN instr(notes, ?) > 0 THEN notes ELSE notes || char(10) || ? END WHERE id = ?").bind(r.notes, r.notes, r.notes, pid).run();
            if (r.check_note) await env.DB.prepare("UPDATE people SET check_note = COALESCE(NULLIF(check_note,''), ?) WHERE id = ?").bind(r.check_note, pid).run();
            if (r.history) {
              const dup = await env.DB.prepare('SELECT id FROM timeline WHERE person_id = ? AND summary = ?').bind(pid, r.history).first();
              if (!dup) await addTimeline(env, { person_id: pid, kind: r.history_kind || 'booking', happened_at: r.history_date || undefined, summary: r.history });
            }
            if (before) updated++; else added++;
          }
          msg = mode === 'ideas' ? `${added} ideas added${updated ? `, ${updated} already there` : ''}.` : `${added} people added and ${updated} updated in People.`;
        } else if (fname.endsWith('.zip') || fname.endsWith('.json')) {
          // The inbox sweep bundle: items.json with whole threads, plus their attachments in the zip.
          let zip = null, items;
          if (fname.endsWith('.zip')) {
            zip = await readZip(await file.arrayBuffer());
            const j = zip.names.find((n) => /(^|\/)items\.json$/.test(n));
            if (!j) throw new Error('The zip has no items.json');
            items = JSON.parse(new TextDecoder().decode(await zip.get(j)));
          } else items = JSON.parse(await file.text());
          if (!Array.isArray(items)) items = items.items || [];
          let n = 0, nf = 0, skipped = 0, merged = 0;
          for (const it of items.slice(0, 3000)) {
            if (it.thread_key) {
              const dup = await env.DB.prepare('SELECT id FROM review_items WHERE thread_key = ? AND status = ? LIMIT 1').bind(it.thread_key, 'pending').first();
              if (dup && it.earlier_emails) { const r = await addReviewThread(env, it, zip, dup.id); merged++; nf += r.files; continue; }
              if (dup) { skipped++; continue; }
            }
            const r = await addReviewThread(env, { ...it, source: it.source || src }, zip);
            n++; nf += r.files;
          }
          msg = `${n} items added to To review${nf ? `, with ${nf} attachments` : ''}.${merged ? ` ${merged} added their earlier emails to items already waiting.` : ''}${skipped ? ` ${skipped} were already waiting there, so were skipped.` : ''}`;
        } else {
          const text = fname ? await file.text() : String(f.get('paste') || '');
          const rows = parseCsv(text);
          for (const r of rows.slice(0, 2000)) await addReviewItem(env, { ...r, source: src });
          msg = rows.length ? `${Math.min(rows.length, 2000)} items added to To review.` : 'Nothing found. Check the first row has the column names.';
        }
      } catch (e) { msg = 'That file could not be read: ' + String(e.message || e); }
    }
    return layout('Import', 'import', email, `
<div class="top"><div><h1>Import a list</h1><p class="lead">For the inbox sweep and other lists (Ticket Tailor, old mailing lists, business cards). Everything goes into To review first.</p></div><a class="btn2 i i-download" href="/admin/import?template=1">Download the template (CSV)</a></div>
${msg ? (() => { const ok = !/could not|Nothing found/.test(msg); const go = mode === 'decisions' ? ['/admin/enquiries', 'Go to Enquiries'] : mode === 'bookings' ? ['/admin/bookings', 'Go to Bookings'] : mode === 'people' ? ['/admin/people', 'Go to People'] : mode === 'ideas' ? ['/admin/ideas', 'Go to Ideas'] : ['/admin/review', 'Go to To review'];
  return `<div class="note" style="background:${ok ? '#dfe7d8' : '#f3d6d8'}">${ok ? '✓ ' : ''}${esc(msg)} <a href="${go[0]}">${go[1]}</a></div>
<div id="impdone" style="position:fixed;inset:0;background:rgba(25,25,25,.45);display:flex;align-items:center;justify-content:center;z-index:50" onclick="if(event.target===this)this.remove()">
<div style="background:#fff;border-radius:14px;padding:24px 26px;max-width:440px;width:calc(100% - 40px);box-shadow:0 10px 40px rgba(0,0,0,.25)">
<div style="font-size:30px;line-height:1">${ok ? '✓' : '!'}</div><h2 style="margin:8px 0 6px">${ok ? (fileName ? 'Imported ' + esc(fileName) : 'Imported') : 'Not imported'}</h2><p style="margin:0 0 16px">${esc(msg)}</p>
<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" type="button" onclick="document.getElementById('impdone').remove()">${ok ? 'Import the next file' : 'Try again'}</button><a class="btn2" href="${go[0]}">${go[1]}</a></div></div></div>`; })() : ''}
<form class="edit panel" method="post" action="/admin/import" enctype="multipart/form-data">
<label class="wide">A file: a spreadsheet saved as CSV, or the inbox sweep bundle (.zip) Claude prepares<input type="file" name="file"></label>
<label class="wide">Or paste the CSV here<textarea name="paste" rows="6" placeholder="${IMPORT_COLS.join(',')}"></textarea></label>
<label>Where it goes<select name="mode"><option value="review">To review (emails and anything to check)</option><option value="people">Straight into People (your own lists)</option><option value="ideas">Straight into Ideas</option><option value="bookings">Straight into Bookings</option><option value="decisions">Apply decisions (from a chat with Claude)</option></select></label>
<label>Where it came from<select name="source">${opts([['sweep', 'Inbox sweep'], ['ticket tailor', 'Ticket Tailor'], ['mailing list', 'Old mailing list'], ['business cards', 'Business cards'], ['added by hand', 'Other']], 'sweep')}</select></label>
<div class="wide" style="font-size:13px;color:#4a4a42">Straight into People, columns: name, email, phone, organisation, country, roles, interests, notes, consent (yes only if they said yes), consent_text, source, history, history_date, check_note. People already in are matched by email and filled in, not overwritten.<br>Straight into Ideas, columns: kind, text, link.<br>Straight into Bookings, columns: kind, title, name, email, source, ref, start_date, end_date, guests, status, value_eur, paid_eur, organisation, notes. A Smoobu or Booking.com export works too.<br>To review, columns: ${IMPORT_COLS.join(', ')}. Only subject or name is needed; the rest helps. Category is one of: ${CATS.map(([k]) => k).join(', ')}.</div>
<div class="wide"><button class="btn i i-plus" type="submit">Add to To review</button></div></form>`);
  }

  // ---------- Tasks ----------
  if (section === 'tasks') return taskRoutes({ env, request, url, parts, method, email, layout });

  // ---------- Ideas ----------
  if (section === 'ideas') {
    if (method === 'POST' && id) {
      const f = await request.formData();
      const st = String(f.get('status') || 'open');
      if (['open', 'using', 'parked'].includes(st)) await env.DB.prepare('UPDATE ideas SET status = ? WHERE id = ?').bind(st, id).run();
      return redirect('/admin/ideas');
    }
    if (method === 'POST') {
      const f = await request.formData();
      if (String(f.get('text') || '').trim()) await env.DB.prepare('INSERT INTO ideas (kind, text) VALUES (?, ?)').bind(f.get('kind') || 'marketing', String(f.get('text')).trim()).run();
      return redirect('/admin/ideas');
    }
    const { results } = await env.DB.prepare("SELECT * FROM ideas ORDER BY CASE status WHEN 'using' THEN 0 WHEN 'open' THEN 1 ELSE 2 END, id DESC").all();
    return layout('Ideas', 'ideas', email, `
<div class="top"><div><h1>Ideas</h1><p class="lead">Marketing ideas, platforms and listings, partners and money or admin notes kept from the inbox. They feed the marketing plan and the Finances chat.</p></div></div>
<form class="panel" method="post" action="/admin/ideas" style="display:flex;gap:10px;flex-wrap:wrap"><select name="kind">${opts(IDEA_KINDS, 'marketing')}</select><input name="text" placeholder="New idea" style="flex:1 1 300px"><button class="btn2 i i-plus" type="submit">Add</button></form>
${IDEA_KINDS.map(([k, l]) => { const xs = results.filter((x) => (x.kind || 'other') === k); return xs.length ? `<section class="panel"><h2 style="margin:0 0 8px">${esc(l)}</h2>${xs.map((x) => `<form method="post" action="/admin/ideas/${x.id}" style="display:flex;gap:10px;align-items:center;padding:6px 0;border-top:1px solid #e6e0c8"><select name="status" onchange="this.form.submit()">${opts([['open', 'Open'], ['using', 'Using'], ['parked', 'Parked']], x.status)}</select><span>${esc(x.text)}${x.source_ref ? ' · ' + link(x.source_ref) : ''}</span></form>`).join('')}</section>` : ''; }).join('') || '<div class="panel"><p class="lead" style="margin:0">No ideas yet.</p></div>'}`);
  }
  return null;
}

export async function reviewCount(env) {
  const r = await env.DB.prepare("SELECT count(*) AS n FROM review_items WHERE status = 'pending'").first().catch(() => null);
  return r ? r.n : 0;
}
