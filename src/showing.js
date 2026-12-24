// "Showing someone": while it's on, in that browser only, La Casera has just the pages below and nothing can be changed.
// These pages are written from the fields listed here, never made by hiding parts of the real ones, so private details
// are never sent to the browser. Every other address says it's hidden, new pages included, until it is added to PAGES.
import { esc, html } from './lib.js';
import { bad } from './plan-export.js';
import { GAP, GROUPS } from './letters.js';
import { HIDDEN_MARKS, maskFor } from './safe-text.js';
import { rowAttrs, rowLink, pill, popup } from './ui.js';

export const isShowing = (request) => /(^|;\s*)fll_show=1/.test(request.headers.get('cookie') || '');
// The switch itself. Turning it on also clears the pages this browser has kept, so the Back button can't bring one up.
export function setShowing(on) {
  const h = new Headers({ location: on ? '/admin/spaces' : '/admin', 'cache-control': 'no-store', 'set-cookie': `fll_show=${on ? 1 : 0}; Path=/; Max-Age=${on ? 34560000 : 0}; HttpOnly; Secure; SameSite=Lax` });
  if (on) h.set('clear-site-data', '"cache"');
  return new Response(null, { status: 303, headers: h });
}
export const SHOW_BUTTON = '<form method="post" action="/admin/showing" style="margin:0"><button type="submit" name="on" value="1" class="showbtn">Showing someone</button></form>';

const all = async (env, sql) => (await env.DB.prepare(sql).all()).results;
const eur = (n) => (Number(n) ? '€' + Number(n).toLocaleString('en-GB') : '');
const day = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const top = (h, lead) => `<div class="top"><div><h1>${h}</h1><p class="lead">${lead}</p></div></div>`;
const text = (s) => (s ? `<div class="txt">${esc(s)}</div>` : '');

// Cards in groups, each opening a pop-up. Only what is already on the website.
const cards = (rows, groups, line, facts) => groups.map(([k, label]) => {
  const here = rows.filter((r) => (groups.some(([x]) => x === r.kind) ? r.kind : groups[0][0]) === k); // one with no kind goes first, as on the real page
  if (!here.length) return '';
  return `<section style="display:flex;flex-direction:column;gap:12px"><h2>${esc(label)}</h2><div class="scards">${here.map((r) => `<a class="scard" href="#" data-pop="${r.id}" style="${r.photo ? `background-image:linear-gradient(to top, rgba(25,25,25,.82), rgba(25,25,25,.15) 65%), url('/media/${encodeURI(r.photo)}')` : 'background:#d8cfb4'}"><span class="txt" style="color:${r.photo ? '#FBF8EF' : '#191919'}"><b>${esc(r.name_en)}</b>${r.short ? `<i>${esc(r.short)}</i>` : ''}<small>${esc(line(r))}</small></span></a>${popup({ id: r.id, title: r.name_en, sub: r.short || '', rows: facts(r), body: text(r.description_en) })}`).join('')}</div></section>`;
}).join('');

async function spaces(env) {
  const rows = await all(env, "SELECT id, name_en, CASE WHEN COALESCE(kind, '') = '' AND name_en LIKE '%Pool' THEN 'around' ELSE kind END AS kind, size, capacity, tagline_en AS short, description_en, photo FROM spaces WHERE is_public = 1 AND COALESCE(kind, '') <> 'project' ORDER BY sort, id");
  return top('Facilities', 'Where people practise, swim, eat and rest.') + cards(rows, [['practice', 'Practice spaces'], ['around', 'Around the Finca'], ['house', 'The house & practical']], (r) => [r.size, r.capacity && `Up to ${r.capacity} people`].filter(Boolean).join(' · '), (r) => [['Size', esc(r.size || '')], ['Room for', r.capacity ? `Up to ${Number(r.capacity)} people` : '']]);
}
async function rooms(env) {
  const rows = await all(env, 'SELECT id, name_en, kind, beds, bathroom, sleeps, price_night, price_week, price_2weeks, description_en, photo FROM rooms WHERE is_public = 1 ORDER BY sort, id');
  return top('Rooms', 'Rooms in the house, the Top Floor Suite, bell tents and pitches.') + cards(rows, [['room', 'Rooms'], ['apartment', 'Apartment'], ['bell_tent', 'Bell tents'], ['pitch', 'Pitches']], (r) => [r.sleeps && `Sleeps ${r.sleeps}`, r.price_night && `${eur(r.price_night)} a night`].filter(Boolean).join(' · '), (r) => [['Sleeps', esc(r.sleeps || '')], ['Beds', esc(r.beds || '')], ['Bathroom', esc(r.bathroom || '')], ['A night', eur(r.price_night)], ['A week', eur(r.price_week)], ['Two weeks', eur(r.price_2weeks)]]);
}
async function activities(env) {
  const rows = await all(env, 'SELECT id, name_en, kind, short_en AS short, description_en, guide_price, price_band, duration, min_people, max_people, where_at, photo FROM activities WHERE is_public = 1 ORDER BY sort, id');
  const people = (r) => (r.min_people && r.max_people ? `${r.min_people} to ${r.max_people}` : r.max_people ? `Up to ${r.max_people}` : r.min_people ? `From ${r.min_people}` : '');
  return top('Activities', 'What guests can add to a stay or a retreat.') + cards(rows, [['workshop', 'Workshops & classes'], ['treatment', 'Treatments'], ['city', 'Cities & culture'], ['trip', 'Trips & days out'], ['food', 'Food & evenings']], (r) => [r.guide_price || r.price_band, r.duration].filter(Boolean).join(' · '), (r) => [['Guide price', esc(r.guide_price || r.price_band || '')], ['How long', esc(r.duration || '')], ['People', esc(people(r))], ['Where', esc(r.where_at || '')]]);
}
async function events(env) {
  const KIND = { festival: 'Festival', retreat: 'Retreat', holistic_holiday: 'Holistic Holidays', day_event: 'Day event' };
  const rows = await all(env, "SELECT id, title_en, kind, starts_on, ends_on, date_note, summary_en, status FROM events WHERE is_public = 1 AND kind <> 'private' AND status IN ('planned', 'confirmed') ORDER BY COALESCE(starts_on, '9999'), id");
  const when = (r) => esc(r.date_note || (r.starts_on ? day(r.starts_on) + (r.ends_on && r.ends_on !== r.starts_on ? ` to ${day(r.ends_on)}` : '') : 'Date to come')), st = (r) => pill(r.status === 'confirmed' ? 'good' : 'info', r.status === 'confirmed' ? 'Confirmed' : 'Planned');
  return top('Events', 'What’s on at the Finca.') + `<div class="panel tablebox"><table class="list"><thead><tr><th>Event</th><th>Type</th><th>When</th><th>Status</th></tr></thead><tbody>${rows.map((r) => `<tr${rowAttrs(r.id)}><td>${rowLink(r.id, '#', r.title_en)}</td><td>${esc(KIND[r.kind] || '')}</td><td>${when(r)}</td><td>${st(r)}</td></tr>`).join('') || '<tr><td colspan="4">Nothing on the website yet.</td></tr>'}</tbody></table></div>${rows.map((r) => popup({ id: r.id, title: r.title_en, pills: st(r), rows: [['When', when(r)], ['Type', esc(KIND[r.kind] || '')]], body: text(r.summary_en) })).join('')}`;
}
async function templates(env) {
  const [rows, mask] = [await all(env, 'SELECT id, grp, name, use_when, subject_en, body_en FROM email_templates ORDER BY sort, id'), await maskFor(env)];
  // A paragraph with a name, contact details, the January price or commission in it is left out.
  const fine = (s) => { const t = String(s || '').replace(GAP, ''); return !bad(t) && !/commission/i.test(t) && !HIDDEN_MARKS.some((m) => (mask(t) || '').includes(m)); }, safe = (s) => String(s || '').split(/\n{2,}/).filter(fine).join('\n\n');
  return top('Template emails', 'Emails ready to fill in and send.') + GROUPS.map(([k, label]) => { const l = rows.filter((r) => r.grp === k && fine(r.name)); return l.length ? `<section class="panel"><h2 style="margin:0 0 8px">${esc(label)}</h2><table class="list"><tbody>${l.map((r) => `<tr${rowAttrs(r.id)}><td>${rowLink(r.id, '#', r.name)}</td><td>${esc(fine(r.use_when) ? r.use_when || '' : '')}</td></tr>`).join('')}</tbody></table></section>${l.map((r) => popup({ id: r.id, title: r.name, rows: [['Subject', esc(fine(r.subject_en) ? r.subject_en || '' : '')]], body: text(safe(r.body_en)) })).join('')}` : ''; }).join('');
}

// address: [menu heading, name, icon, what makes it].
const PAGES = {
  '/admin/spaces': ['Finca La Lola', 'Facilities', 'space', spaces],
  '/admin/rooms': ['Finca La Lola', 'Rooms', 'bed', rooms],
  '/admin/activities': ['Finca La Lola', 'Activities', 'activity', activities],
  '/admin/events': ['Events', 'All events', 'event', events],
  '/admin/templates': ['Marketing', 'Template emails', 'copy', templates],
};
export async function showingPage(request, env, url, page) {
  const at = url.pathname.replace(/\/+$/, ''), here = request.method === 'GET' ? PAGES[at] : null;
  const heads = [...new Set(Object.values(PAGES).map((p) => p[0]))], link = (href, label, pic, on, out = '') => `<a class="sub i i-${pic}${on ? ' on' : ''}" href="${href}"${out}>${label}</a>`;
  const nav = `<nav class="side" aria-label="Main menu"><a class="brand" href="/admin/spaces"><span>Finca La Lola</span><small>La Casera</small></a>
<div class="grp"><span class="sec">Website</span>${link('/live/home', 'View live site', 'web', false, ' target="_blank"')}</div>${heads.map((h) => `<div class="grp"><span class="sec">${h}</span>${Object.entries(PAGES).filter(([, p]) => p[0] === h).map(([href, p]) => link(href, p[1], p[2], href === at)).join('')}</div>`).join('')}
<div class="who"><form method="post" action="/admin/showing" class="showon"><span>Showing someone</span><button type="submit" name="on" value="0">Stop</button></form></div></nav>`;
  const body = here ? await here[3](env) : `${top('Hidden while you’re showing someone', 'Press Stop at the foot of the menu to see everything again.')}<p><a class="btn" href="/admin/spaces">Go to Facilities</a></p>`;
  return html(page(here ? here[1] : 'Hidden', nav, body), here ? 200 : 403);
}
