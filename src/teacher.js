// Events > Teacher proposals: one page for an event, which Jordan can edit and make again as often as needed.
// Each person has their own link and their own answers. Links are off until Jordan switches them on, and nothing is sent from here.
// People with a link see the last page that was made, not half-finished edits. Our costs and break-even are never on it.
import { esc, html, json, redirect, getPhoto } from './lib.js';
import { backLink, dmy, pill } from './ui.js';
import { eventDates } from './events.js';
import { eventTabs } from './event-plans.js';
import { NEVER } from './ai.js';
import { clashLinks, inTheWay, spanOf, taken } from './clash.js';
import { dayOf, sky, teacherPage } from './teacher-page.js';
import { newToken, photoBox, PICK_DIALOG, PICK_JS, SAFE, shell } from './proposals.js';

const rows = async (env, sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results;
const one = (env, sql, ...b) => env.DB.prepare(sql).bind(...b).first();
const parse = (s, d) => { try { return JSON.parse(s) ?? d; } catch (e) { return d; } };
const str = (v, n = 300) => String(v ?? '').replace(/\r/g, '').trim().slice(0, n);
const strs = (v, n = 12) => (Array.isArray(v) ? v : []).map((x) => str(x, 1500)).filter(Boolean).slice(0, n);
const lines = (s) => String(s || '').split('\n').map((x) => x.trim()).filter(Boolean);
const isDate = (s) => /^20\d\d-\d\d-\d\d$/.test(s || '') && !isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
const today = () => new Date().toISOString().slice(0, 10), low = (s) => String(s || '').trim().toLowerCase();
const and = (L) => (L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} and ${L[L.length - 1]}`);
const HOME = '/admin/events/proposals', media = (k) => '/media/' + encodeURI(k).replace(/'/g, '%27');

// ---------- What a page holds. Only known fields are kept ----------
const pos = (v) => (/^\d{1,3}(\.\d+)?% \d{1,3}(\.\d+)?%$/.test(v || '') ? v : '');
const photo = (p) => ({ k: str(p && p.k), alt: str(p && p.alt, 200), pos: pos(p && p.pos) });
const part = (x) => ({ time: str(x && x.time, 60), heading: str(x && x.heading, 120), text: strs(x && x.text), photo: photo(x && x.photo) });
function clean(d) {
  const objs = (v, n) => (Array.isArray(v) ? v : []).filter((x) => x && typeof x === 'object').slice(0, n), seen = new Set(), days = new Set();
  return {
    title: str(d.title, 80), under: str(d.under, 80), date_line: strs(d.date_line, 3), greeting: str(d.greeting, 80), letter: strs(d.letter), sign: str(d.sign, 60) || 'Jordan', hero: photo(d.hero), story: objs(d.story, 8).map(part).filter((x) => x.heading || x.text.length), wide: part(d.wide),
    dates_heading: str(d.dates_heading, 120) || 'Choose your day', dates_intro: str(d.dates_intro), other: d.other !== false, fine: str(d.fine, 400), dates: objs(d.dates, 8).filter((x) => isDate(x.on) && !days.has(x.on) && days.add(x.on)).map((x) => ({ on: x.on, title: str(x.title, 80), text: str(x.text, 600) })),
    flow_heading: str(d.flow_heading, 120) || 'How the day could flow', flow_intro: str(d.flow_intro), flow: objs(d.flow, 30).map((x) => { const id = /^[a-z0-9]{1,12}$/.test(x.id || '') && !seen.has(x.id) ? x.id : 'n' + crypto.randomUUID().slice(0, 8); seen.add(id); return { id, time: str(x.time, 20), text: str(x.text, 200), theirs: !!x.theirs, note: str(x.note) }; }).filter((x) => x.text),
    choice: { label: str(d.choice && d.choice.label, 160), options: strs(d.choice && d.choice.options, 5) }, we: strs(d.we), you: strs(d.you), pay: strs(d.pay), ending: str(d.ending, 120) || 'Let me know what you think', end_photo: photo(d.end_photo), check: strs(d.check, 20),
  };
}
const photosOf = (d) => [...new Set([d.hero.k, ...d.story.map((x) => x.photo.k), d.wide.photo.k, d.end_photo.k].filter(Boolean))];
// What a new page starts with. The rest comes from the event and its plan.
const START = { greeting: 'Hello,', dates_intro: 'Each date would feel a little different. Tap every one that works for you.', fine: 'Sun and moon times are worked out for the Finca. The weather is what’s usual around Antequera, not a forecast.', flow_intro: 'Loose for now. Move anything you like.', we: ['The place, the food and the tickets. We answer the questions, welcome everyone and clear up afterwards.', 'We’ll make a page for the day, posts and posters, and tell our own people and the local groups.'] };

// ---------- What people write ----------
const labels = (d) => Object.fromEntries(d.flow.filter((x) => x.theirs).map((x) => [x.id, x.text]));
// Only what is on their page now can change. Anything they wrote on a part that has since gone is kept as it was.
export function takeAnswers(d, old, v) {
  const L = labels(d), now = new Set(d.dates.map((x) => x.on)), given = Array.isArray(v.dates) ? v.dates : [], slots = { ...(old.slots || {}) };
  for (const [id, q] of Object.entries(L)) { if (!v.slots || typeof v.slots[id] !== 'string') continue; const a = str(v.slots[id], 1000); if (a) slots[id] = { q, a }; else delete slots[id]; }
  return { dates: [...(old.dates || []).filter((x) => !now.has(x)), ...given.filter((x) => now.has(x))].sort(), other: d.other && typeof v.other === 'string' ? str(v.other, 300) : old.other || '', slots, choice: d.choice.options.length ? (d.choice.options.includes(v.choice) ? v.choice : '') : old.choice || '' };
}
const wrote = (a) => !!((a.dates || []).length || a.other || a.choice || Object.keys(a.slots || {}).length);
function answerList(a, d) {
  const now = new Set(d.dates.map((x) => x.on)), L = labels(d), gone = ' <span class="sub" style="display:inline">(no longer on the page)</span>', full = { weekday: 'long', day: 'numeric', month: 'long' };
  const out = [(a.dates || []).length && ['Dates that work', a.dates.map((x) => esc(dayOf(x, 'en', full)) + (now.has(x) ? '' : gone)).join('<br>')], a.other && ['Another date', esc(a.other)], a.choice && [d.choice.label || 'Chosen', esc(a.choice)], ...Object.entries(a.slots || {}).map(([id, x]) => [x.q, esc(x.a) + (id in L ? '' : gone)])].filter(Boolean);
  return `<dl class="said">${out.map(([q, v]) => `<div><dt>${esc(q)}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
}

// The link: /proposal/t/<token>, and its own photos under it. The same Cloudflare rule as guest proposals covers it.
export async function publicTeacher(env, url, request) {
  const [, , , token, kind, n] = url.pathname.split('/'), method = request.method, p = /^[\w-]{32}$/.test(token || '') ? await one(env, 'SELECT l.id, l.name, l.token, l.answers, p.lang, p.live FROM event_page_links l JOIN event_pages p ON p.id = l.page_id WHERE l.token = ? AND l.shared = 1 AND p.live IS NOT NULL', token) : null;
  if (!p) return method === 'POST' ? json({ ok: false }, 404) : html(shell('en', 'This page isn’t available', '<section><div class="w"><h1 style="font-size:40px">This page isn’t available</h1><p style="margin-top:16px">The link may have been switched off. Please ask us for a new one.</p><p>Esta página no está disponible. Pídenos un enlace nuevo.</p></div></section>'), 404, SAFE);
  const d = clean(parse(p.live, {})), at = `/proposal/t/${p.token}`, pics = photosOf(d);
  if (method === 'POST' && !kind) {
    if (!(Number(request.headers.get('content-length')) <= 60000)) return json({ ok: false }, 413);
    const v = await request.json().catch(() => null); if (!v || typeof v !== 'object') return json({ ok: false }, 400);
    await env.DB.prepare("UPDATE event_page_links SET answers = ?, answered_at = datetime('now') WHERE id = ?").bind(JSON.stringify(takeAnswers(d, parse(p.answers, {}), v)), p.id).run();
    return json({ ok: true });
  }
  if (!['GET', 'HEAD'].includes(method)) return new Response('Not found', { status: 404 });
  if (kind === 'photo') {
    const key = /^\d+$/.test(n || '') ? pics[Number(n)] : null, obj = key && !key.startsWith('private/') ? await getPhoto(env, key) : null;
    return obj ? new Response(obj.body, { headers: { ...SAFE, 'content-type': obj.httpMetadata?.contentType || 'image/jpeg', 'cache-control': 'private, max-age=300' } }) : new Response('Not found', { status: 404 });
  }
  if (kind) return new Response('Not found', { status: 404 });
  if (method === 'GET') await env.DB.prepare("UPDATE event_page_links SET opens = opens + 1, opened_at = datetime('now') WHERE id = ?").bind(p.id).run();
  return html(teacherPage(d, p.lang, { pic: (k) => `${at}/photo/${pics.indexOf(k)}`, name: p.name || '', answers: parse(p.answers, {}), save: at }), 200, SAFE);
}

// ---------- In Backstage ----------
const isNew = (l) => !!l.answered_at && (!l.seen_at || l.answered_at > l.seen_at);
export const wroteCount = async (env) => (await one(env, 'SELECT count(*) AS n FROM event_page_links WHERE answered_at IS NOT NULL AND (seen_at IS NULL OR answered_at > seen_at)')).n;
export const deletePages = (env, eventId) => [env.DB.prepare('DELETE FROM event_page_links WHERE page_id IN (SELECT id FROM event_pages WHERE event_id = ?)').bind(eventId), env.DB.prepare('DELETE FROM event_page_versions WHERE page_id IN (SELECT id FROM event_pages WHERE event_id = ?)').bind(eventId), env.DB.prepare('DELETE FROM event_pages WHERE event_id = ?').bind(eventId)];
const addPage = async (env, eid, lang, d) => (await env.DB.prepare('INSERT INTO event_pages (event_id, lang, data) VALUES (?, ?, ?)').bind(eid, lang, JSON.stringify(d)).run()).meta.last_row_id;
const addLink = (env, pid, name) => env.DB.prepare('INSERT INTO event_page_links (page_id, name, token) VALUES (?, ?, ?)').bind(pid, name || null, newToken());
const make = (env, p) => env.DB.batch([env.DB.prepare('INSERT INTO event_page_versions (page_id, data) VALUES (?, ?)').bind(p.id, p.data), env.DB.prepare("UPDATE event_pages SET live = data, live_at = datetime('now') WHERE id = ?").bind(p.id)]);
const linkState = (l) => (isNew(l) ? pill('act', 'New reply') : wrote(parse(l.answers, {})) ? pill('good', 'Replied') : l.sent_on ? pill('good', `Sent ${dmy(l.sent_on)}`) : pill('off', 'Not sent'));

// A new page starts from the event and its plan. Costs and break-even stay behind.
async function fromEvent(env, e) {
  const r = await one(env, 'SELECT data FROM event_plans WHERE key = ?', String(e.id)), p = r ? parse(r.data, {}) : {}, who = (p.people || []).find((x) => x.name && x.status !== 'no' && /teach|lead|host/i.test(x.role)), first = who && low(who.name).split(/\s+/)[0];
  const day = e.starts_on && (!e.ends_on || e.ends_on === e.starts_on);
  return { who: who ? who.name : '', d: clean({ ...START, title: e.title_en, under: who ? `with ${who.name}` : '', date_line: [day ? dayOf(e.starts_on, 'en', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : eventDates(e), 'Finca La Lola, near Archidona'], letter: [p.feel], hero: { k: e.photo }, dates: day && e.starts_on >= today() ? [{ on: e.starts_on }] : [], flow: (p.timetable || []).map((x) => ({ time: x.time, text: x.what, theirs: !!(first && low(x.who).startsWith(first)) })) }) };
}
// From the Events chat's file. photos: which photo in the library each name became.
function fromFile(x, S, photos) {
  const ph = (p) => (Array.isArray(p) ? { k: photos[p[0]] || '', alt: p[1], pos: p[2] } : p || {}), at = (y) => (y ? { ...y, photo: ph(y.photo) } : {}), own = ['Dance Day', 'The Cosmic Dance'].includes(x.title), year = (String(x.date_line).match(/20\d\d/) || [])[0] || '2027';
  const iso = (s) => { const t = Date.parse(`${s} ${year} UTC`); return isNaN(t) ? '' : new Date(t).toISOString().slice(0, 10); };
  return clean({ ...x, under: x.under ?? (!x.with ? '' : x.title === 'The Cosmic Dance' ? x.with : `with ${x.with}`), sign: S.sign, hero: ph(x.hero), story: (x.story || []).map(at), wide: at(x.wide), end_photo: ph(x.end_photo), dates_intro: x.dates_intro ?? S.dates_intro, other: !x.no_other_date, fine: S.fine, dates: (x.dates || []).map((y) => ({ on: y.on || iso(y.date), title: y.title, text: y.text })),
    flow_heading: x.flow_heading || S.flow_heading, flow_intro: x.flow_intro ?? S.flow_intro, flow: (x.flow || []).map((y, i) => ({ id: `a${i + 1}`, time: y.time, text: y.yours || y.what, theirs: !!y.yours, note: y.note })), we: x.we_look_after || S.we_look_after, you: [...(x.you_bring || []), ...(own || !S.share_line ? [] : [S.share_line])], pay: x.for_your_time, ending: S.ending });
}
async function loadFile(env, f) {
  const d = parse(f.get('pages'), null), photos = parse(f.get('photos'), {}) || {}, over = f.get('replace') === '1', back = (o) => redirect(HOME + '?' + new URLSearchParams(o));
  if (!d || !Array.isArray(d.events) || !d.events.some((x) => x && (x.story || x.letter))) return back({ err: 'That isn’t a proposals file. It should be the one from this chat, ending in .json.' });
  const lang = d.lang === 'es' ? 'es' : 'en', S = d.shared || {}, evs = await rows(env, 'SELECT id, title_en FROM events'), had = await rows(env, 'SELECT * FROM event_pages WHERE lang = ? ORDER BY id', lang), none = [], kept = []; let n = 0;
  for (const x of d.events.slice(0, 40)) {
    if (!x || typeof x !== 'object') continue;
    const e = evs.find((y) => low(y.title_en) === low(x.title)) || evs.find((y) => y.id === Number(x.event_id)); if (!e) { none.push(str(x.title, 80) || 'one with no name'); continue; }
    const c = fromFile(x, S, photos), h = had.find((y) => y.event_id === e.id);
    if (h && !over) { kept.push(e.title_en); continue; }
    if (h) await env.DB.prepare("UPDATE event_pages SET before = data, data = ?, updated_at = datetime('now') WHERE id = ?").bind(JSON.stringify(c), h.id).run();
    else { const id = await addPage(env, e.id, lang, c); if (/^with /.test(c.under)) await addLink(env, id, c.under.slice(5)).run(); }
    n += 1;
  }
  return back({ msg: `${n} ${n === 1 ? 'page' : 'pages'} loaded.${kept.length ? ` Already here, so left alone: ${kept.join(', ')}.` : ''}${none.length ? ` No event with this name: ${none.join(', ')}.` : ''}` });
}

function fromForm(f, known, old) {
  const g = (k) => f.getAll(k).map(String), t = (k) => String(f.get(k) || ''), alts = Object.fromEntries([old.hero, ...old.story.map((x) => x.photo), old.wide.photo, old.end_photo].map((p) => [p.k, p.alt])), theirs = new Set(g('fl_theirs'));
  const pic = (k, p) => (known.has(k) ? { k, pos: p, alt: alts[k] || known.get(k) || '' } : {}), [st, sx, sp, so] = ['st_time', 'st_text', 'st_photo', 'st_photo_pos'].map(g), [dt, dx] = ['dt_title', 'dt_text'].map(g), [fi, fm, fn] = ['fl_id', 'fl_time', 'fl_note'].map(g);
  return clean({ ...Object.fromEntries(['title', 'under', 'greeting', 'sign', 'dates_heading', 'dates_intro', 'fine', 'flow_heading', 'flow_intro', 'ending'].map((k) => [k, t(k)])), ...Object.fromEntries(['date_line', 'letter', 'we', 'you', 'pay', 'check'].map((k) => [k, lines(t(k))])), other: f.has('other'), hero: pic(t('hero'), t('hero_pos')), end_photo: pic(t('end_photo'), t('end_photo_pos')),
    story: g('st_heading').map((h, i) => ({ heading: h, time: st[i], text: lines(sx[i]), photo: pic(sp[i], so[i]) })), wide: { time: t('wide_time'), heading: t('wide_heading'), text: lines(t('wide_text')), photo: pic(t('wide_photo'), t('wide_photo_pos')) },
    dates: g('dt_on').map((on, i) => ({ on, title: dt[i], text: dx[i] })).filter((x) => x.on).sort((a, b) => a.on.localeCompare(b.on)), flow: g('fl_text').map((text, i) => ({ id: fi[i], time: fm[i], text, theirs: theirs.has(String(i)), note: fn[i] })), choice: { label: t('choice_label'), options: lines(t('choice_options')) } });
}

async function checks(env, d, p, e) {
  const words = JSON.stringify({ ...d, check: [] }), bare = [!d.hero.k && 'the top', ...d.story.filter((x) => !x.photo.k).map((x) => x.heading || 'a part with no heading'), d.wide.heading && !d.wide.photo.k && d.wide.heading, !d.end_photo.k && 'the ending'].filter(Boolean), out = [];
  if (!d.letter.length) out.push('There’s no letter.');
  if (!d.pay.length) out.push('There’s nothing under For your time.');
  if (bare.length) out.push(`No photo yet for ${esc(and(bare))}.`);
  if (/\[[^\]"{}]*[a-z][^\]"{}]*\]/i.test([...d.letter, ...d.pay, ...d.we, ...d.you].join(' '))) out.push('There’s still something in [square brackets] to fill in.');
  if (NEVER.test(words)) out.push('It mentions something we don’t promise: air conditioning or the Yoga Barn.');
  if (/break.?even|our (costs|margin|profit)/i.test(words)) out.push('It mentions our costs or break-even. Teachers will read this.');
  if (/still to come|coming soon|\bplanned\b/i.test(words)) out.push('It mentions something that isn’t finished yet. Check you’re happy to say so.');
  const gone = d.dates.filter((x) => x.on < today()); if (gone.length) out.push(`${esc(and(gone.map((x) => dayOf(x.on))))} ${gone.length === 1 ? 'has' : 'have'} passed.`);
  if (d.dates.length) {
    const T = await taken(env), others = (await rows(env, 'SELECT p.data, e.title_en FROM event_pages p JOIN events e ON e.id = p.event_id WHERE p.id <> ? AND p.event_id <> ?', p.id, p.event_id)).map((x) => ({ name: x.title_en, on: new Set(clean(parse(x.data, {})).dates.map((y) => y.on)) }));
    for (const x of d.dates) { const way = inTheWay(T, { type: 'event', id: e.id, kind: e.kind, names: e.title_en, ...spanOf(x.on, x.on, true) }), also = others.filter((o) => o.on.has(x.on)).map((o) => o.name); if (way.length) out.push(`${esc(dayOf(x.on))} overlaps ${clashLinks(way)}.`); if (also.length) out.push(`${esc(dayOf(x.on))} is also offered for ${esc(and(also))}.`); }
  }
  return out;
}
const CSS = `<style>.pw{display:grid;grid-template-columns:minmax(0,1fr) 410px;gap:22px;align-items:start}.pv{position:sticky;top:16px}.pv iframe{width:100%;height:calc(100vh - 110px);min-height:480px;border:1px solid #d9d2b0;border-radius:14px;background:#FBF8EF}.ef textarea{line-height:1.5}.chk{margin:0;padding-left:20px;font-size:14px;line-height:1.6}.side2{display:flex;flex-direction:column;gap:18px;min-width:0}
.pps{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:14px}.pp{display:flex;flex-direction:column;gap:6px;font-size:13px}.pp i{display:block;aspect-ratio:3/2;border-radius:8px;background:#e6dcc0 center/cover;cursor:crosshair}.pp .btn2{font-size:12px;padding:5px 9px}.card{border:1px solid #e6e0c8;border-radius:12px;padding:12px;display:grid;gap:8px 12px}.c-story{grid-template-columns:190px minmax(0,1fr)}.c-story>div:last-child{display:grid;gap:8px;grid-template-columns:150px minmax(0,1fr);align-content:start}.c-story textarea{grid-column:1/-1}.c-date{grid-template-columns:160px minmax(0,1fr)}.c-date>:nth-child(n+3){grid-column:1/-1}.c-date small{font-size:13px;color:#4a4a42}.c-flow{grid-template-columns:90px minmax(0,1fr) auto}.c-flow>:last-child{grid-column:1/-1}.c-flow .pick{align-self:center}
#ppick{border:0;border-radius:14px;padding:18px;width:min(820px,94vw);max-height:84vh}#ppick::backdrop{background:rgba(25,25,25,.55)}#ppick .g{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;margin-top:12px}#ppick .g button{aspect-ratio:3/2;border:0;border-radius:8px;background:#e6dcc0 center/cover;cursor:pointer;font-size:0}#ppick .g button:focus-visible{outline:3px solid #F0A33A}
.said{margin:10px 0 0;display:grid;gap:10px}.said dt{font-size:13px;font-weight:700;color:#3B4E3E}.said dd{margin:2px 0 0;overflow-wrap:anywhere;line-height:1.5}.per{border-top:1px solid #e6e0c8;padding:14px 0}.per:first-of-type{border-top:0;padding-top:4px}.per .top2{display:flex;gap:8px 14px;flex-wrap:wrap;align-items:center;margin-bottom:8px}.per form{margin:0}#sbar{position:sticky;bottom:10px;z-index:6;background:#3B4E3E;color:#fff;border-radius:12px;padding:10px 16px;display:flex;gap:10px 18px;align-items:center;flex-wrap:wrap;box-shadow:0 4px 16px rgba(0,0,0,.2)}#sbar .btn{background:#fbf8ef;color:#191919;margin-left:auto}
@media(max-width:1100px){.pw{grid-template-columns:minmax(0,1fr)}.pv{position:static}.pv iframe{height:640px}}@media(max-width:640px){.c-story,.c-story>div:last-child,.c-date{grid-template-columns:minmax(0,1fr)}.c-flow{grid-template-columns:80px minmax(0,1fr)}.c-flow>:nth-child(n+4){grid-column:1/-1}}</style>`;
const pbox = (name, p, label, top = '') => photoBox(name, p.k, label, top).replace(/<\/div>$/, `<input type="hidden" name="${name}_pos" value="${esc(p.pos || '')}"></div>`);
// Runs in the browser. No backticks or dollar-braces in here.
const EDIT_JS = String.raw`(function(){var f=document.getElementById('pform');
document.querySelectorAll('[data-copy]').forEach(function(b){b.addEventListener('click',function(){var i=b.parentNode.querySelector('input[readonly]');i.select();navigator.clipboard.writeText(i.value).then(function(){b.textContent='Copied'})})});
if(!f)return;function posOf(p){return p.querySelector('input[name$=_pos]')}function touch(){f.dispatchEvent(new Event('input'))}
f.querySelectorAll('.pp').forEach(function(p){var v=posOf(p).value;if(v)p.querySelector('i').style.backgroundPosition=v});
f.addEventListener('click',function(e){var i=e.target.closest('.pp i'),b=e.target.closest('[data-more]'),c=e.target.closest('[data-pick],[data-nopick]');
if(c){var q=c.closest('.pp');posOf(q).value='';q.querySelector('i').style.backgroundPosition='';return}
if(i){var r=i.getBoundingClientRect(),v=Math.round((e.clientX-r.left)/r.width*100)+'% '+Math.round((e.clientY-r.top)/r.height*100)+'%';posOf(i.closest('.pp')).value=v;i.style.backgroundPosition=v;touch();return}
if(!b)return;var box=document.getElementById(b.dataset.more),n=box.lastElementChild.cloneNode(true);n.querySelectorAll('input,textarea').forEach(function(x){if(x.type==='checkbox'){x.checked=false;x.value=Number(x.value)+1}else x.value=''});n.querySelectorAll('i').forEach(function(x){x.removeAttribute('style')});n.querySelectorAll('[data-sky]').forEach(function(x){x.textContent=''});box.appendChild(n);n.querySelector('input:not([type=hidden]):not([type=checkbox])').focus()});
function say(x){var o=x.closest('.card').querySelector('[data-sky]'),s=/^20\d\d-\d\d-\d\d$/.test(x.value)?sky(x.value):null;o.textContent=s?new Date(x.value+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'long',timeZone:'UTC'})+'. Sunset '+s.sunset+'. Moon '+Math.round(s.lit*100)+'% lit and '+(s.growing?'growing':'shrinking')+'.':''}
f.querySelectorAll('[name=dt_on]').forEach(say);f.addEventListener('input',function(e){if(e.target.name==='dt_on')say(e.target)})})();`;

async function editPage(env, p, e, url, email, layout, css) {
  const d = clean(parse(p.data, {})), at = `${HOME}/${p.id}`, msg = url.searchParams.get('msg'), [links, versions, todo] = await Promise.all([rows(env, 'SELECT * FROM event_page_links WHERE page_id = ? ORDER BY id', p.id), rows(env, 'SELECT id, made_at, data FROM event_page_versions WHERE page_id = ? ORDER BY id DESC LIMIT 20', p.id), checks(env, d, p, e)]);
  if (links.some(isNew)) await env.DB.prepare('UPDATE event_page_links SET seen_at = answered_at WHERE page_id = ? AND answered_at IS NOT NULL').bind(p.id).run();
  const waiting = p.live !== p.data, out = links.filter((l) => l.shared || l.sent_on), whoHas = and(out.map((l) => l.name || 'someone')).slice(0, 200), clock = (s) => new Date(s.replace(' ', 'T') + 'Z').toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });
  const act = (v, l, cls = 'btn2', more = '') => `<form method="post" action="${at}" style="margin:0"><input type="hidden" name="do" value="${v}">${more}<button class="${cls}">${l}</button></form>`, hid = (k, v) => `<input type="hidden" name="${k}" value="${v}">`;
  const f = (l, k, v = d[k], more = '') => `<label>${l}<input name="${k}" value="${esc(v ?? '')}"${more}></label>`, area = (l, k, v = d[k], n = 3) => `<label class="w">${l}<textarea name="${k}" rows="${n}">${esc(Array.isArray(v) ? v.join('\n') : v)}</textarea></label>`, more = (id, l) => `<div class="w"><button class="btn2 i i-plus" type="button" data-more="${id}">${l}</button></div>`;
  const story = (x) => `<div class="card c-story">${pbox('st_photo', x.photo || {}, x.heading || 'this part')}<div><input name="st_time" value="${esc(x.time || '')}" aria-label="When, in words" placeholder="When, in words"><input name="st_heading" value="${esc(x.heading || '')}" aria-label="Heading" placeholder="Heading"><textarea name="st_text" rows="5" aria-label="Words" placeholder="Words. Each new line starts a paragraph.">${esc((x.text || []).join('\n'))}</textarea></div></div>`;
  const date = (x) => `<div class="card c-date"><input type="date" name="dt_on" value="${esc(x.on || '')}" aria-label="Date"><input name="dt_title" value="${esc(x.title || '')}" aria-label="Its name" placeholder="Its name, like “A new moon, a fresh start”"><small data-sky></small><textarea name="dt_text" rows="3" aria-label="What it would feel like" placeholder="What it would feel like">${esc(x.text || '')}</textarea></div>`;
  const flow = (x, i) => `<div class="card c-flow"><input name="fl_time" value="${esc(x.time || '')}" aria-label="Time" placeholder="Time"><input name="fl_text" value="${esc(x.text || '')}" aria-label="What happens" placeholder="What happens"><label class="pick"><input type="checkbox" name="fl_theirs" value="${i}"${x.theirs ? ' checked' : ''}>Theirs to fill</label><input type="hidden" name="fl_id" value="${esc(x.id || '')}"><input name="fl_note" value="${esc(x.note || '')}" aria-label="Small note under it" placeholder="Small note under it, if it’s theirs to fill"></div>`;
  const form = `<form class="ef" id="pform" method="post" action="${at}">${hid('do', 'save')}
<fieldset><legend>The top</legend>${f('Title', 'title', d.title, ' required')}${f('Line under it', 'under')}${area('Date, on one or two lines', 'date_line', d.date_line, 2)}<div class="w pps">${pbox('hero', d.hero, 'the top', '<b>Main photo</b>')}</div><p class="w enote">Click a photo where its middle should be. Links with a name start with that name.</p></fieldset>
<fieldset><legend>The letter</legend>${f('Greeting, when a link has no name', 'greeting')}${f('Signed', 'sign')}${area('Words. Each new line starts a paragraph.', 'letter', d.letter, 6)}</fieldset>
<fieldset><legend>The story of the day</legend><div class="w" id="stories" style="display:grid;gap:12px">${[...d.story, {}].map(story).join('')}</div>${more('stories', 'Add a part')}</fieldset>
<fieldset><legend>The last part, across the whole page</legend>${f('When, in words', 'wide_time', d.wide.time)}${f('Heading', 'wide_heading', d.wide.heading)}${area('Words', 'wide_text', d.wide.text, 3)}<div class="w pps">${pbox('wide_photo', d.wide.photo, 'the last part')}</div></fieldset>
<fieldset><legend>Dates to choose from</legend>${f('Heading', 'dates_heading')}${area('Line under it', 'dates_intro', d.dates_intro, 1)}<div class="w" id="dates" style="display:grid;gap:12px">${[...d.dates, {}].map(date).join('')}</div>${more('dates', 'Add a date')}<label class="pick w" style="justify-self:start"><input type="checkbox" name="other"${d.other ? ' checked' : ''}>Let them write in another date</label><p class="w enote">The moon is drawn from the date. With no dates, this part doesn’t show.</p>${area('Small print', 'fine', d.fine, 2)}</fieldset>
<fieldset><legend>How the day could flow</legend>${f('Heading', 'flow_heading')}${area('Line under it', 'flow_intro', d.flow_intro, 1)}<div class="w" id="flows" style="display:grid;gap:10px">${[...d.flow, {}].map(flow).join('')}</div>${more('flows', 'Add a line')}${f('A question with buttons, if you like', 'choice_label', d.choice.label)}${area('Its buttons, one on each line', 'choice_options', d.choice.options, 2)}</fieldset>
<fieldset><legend>The three short parts</legend>${area('We look after', 'we', d.we, 4)}${area('You bring', 'you', d.you, 4)}${area('For your time', 'pay', d.pay, 4)}</fieldset>
<fieldset><legend>The ending</legend>${f('Last line', 'ending')}<div class="w pps">${pbox('end_photo', d.end_photo, 'the ending', '<b>Last photo</b>')}</div></fieldset>
<fieldset><legend>For you only</legend>${area('Things to settle before it goes out, one on each line. Never on the page.', 'check', d.check, 3)}</fieldset>
<div id="sbar"><span role="status" id="pdirty" style="font-size:14px"></span><button class="btn">Save</button></div></form>`;
  const person = (l) => { const a = parse(l.answers, {}), link = `${url.origin}/proposal/t/${l.token}`, me = hid('link', l.id); return `<div class="per"><div class="top2"><b>${esc(l.name || 'No name')}</b>${linkState(l)}<span class="sub" style="display:inline">${l.shared ? `Link on. ${l.opens ? `Opened ${l.opens} ${l.opens === 1 ? 'time' : 'times'}, last on ${dmy(l.opened_at)}.` : 'Not opened yet.'}` : 'Link off.'}</span></div><div class="ebar">${l.shared ? `<span style="display:flex;gap:8px;flex:1 1 260px"><input readonly value="${esc(link)}" aria-label="Link for ${esc(l.name || 'this person')}" style="flex:1"><button class="btn2 i i-copy" type="button" data-copy>Copy</button></span>${act('off', 'Switch off', 'btn2', me)}` : act('on', 'Switch the link on', 'btn2', me)}${l.sent_on ? '' : act('sent', 'I’ve sent it', 'btn2', me)}<a class="btn2" href="${at}/preview?link=${l.id}" target="_blank" rel="noopener">Their page</a>${!l.shared && !wrote(a) ? act('unlink', 'Remove', 'btn2', me) : ''}</div>${wrote(a) ? answerList(a, clean(parse(p.live || p.data, {}))) : ''}</div>`; };
  return layout(d.title || e.title_en, 'teacher_proposals', email, `<style>${css}</style>${CSS}${backLink(HOME, 'All teacher proposals')}${eventTabs(e.id, 'proposal')}
<div class="top"><div><h1>${esc(d.title || e.title_en)}</h1><p class="lead">${esc(d.under || 'A page to share')}${p.lang === 'es' ? '. In Spanish' : ''}. ${p.live ? `Last made ${dmy(p.live_at)} at ${clock(p.live_at)}.` : 'Not made yet, so nobody can see it.'}</p></div><div class="ebar">${p.before ? act('undo', 'Undo the last save') : ''}<a class="btn2 i i-out" href="${at}/preview" target="_blank" rel="noopener">See the full page</a>${waiting ? act('make', p.live ? 'Make the page again' : 'Make the page', 'btn') : ''}</div></div>
${msg ? `<div class="note" role="status" style="background:#dfe7d8">${esc(msg)}</div>` : ''}
${waiting && p.live ? `<div class="note" role="status"><b>Your changes aren’t on the page yet.</b> ${out.length ? `${esc(whoHas)} ${out.length === 1 ? 'has' : 'have'} this page and still ${out.length === 1 ? 'sees' : 'see'} the last one you made. Press “Make the page again” when you’re ready for ${out.length === 1 ? 'them' : 'everyone'} to see the changes. Anything already written on it is kept.` : 'Press “Make the page again” when you’re ready.'}</div>` : ''}
${!waiting && out.length ? `<div class="note" style="background:#fbf8ef"><b>${esc(whoHas)} ${out.length === 1 ? 'has' : 'have'} this page.</b> You can still edit it. They won’t see a change until you make the page again.</div>` : ''}
${d.check.length || todo.length ? `<div class="note">${d.check.length ? `<b>To settle before it goes out.</b> Only you see this.<ul class="chk">${d.check.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${todo.length ? `<b${d.check.length ? ' style="display:block;margin-top:10px"' : ''}>Check the page</b><ul class="chk">${todo.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}</div>` : ''}
<div class="pw"><div class="side2"><section class="panel"><h2 style="margin:0 0 6px">Who it’s for</h2><p class="lead" style="margin:0 0 10px">Each person gets their own link, and nobody sees anyone else’s answers. Nothing is sent from here.</p>${links.map(person).join('') || ''}<form method="post" action="${at}" style="margin:12px 0 0;display:grid;gap:8px">${hid('do', 'people')}<label style="font-size:14px;font-weight:600">Add people, one on each line, as you’d greet them<textarea name="names" rows="2" style="width:100%;margin-top:6px" required></textarea></label><div class="ebar"><button class="btn2 i i-plus">Add</button></div></form>${links.filter((l) => !l.shared).length > 1 ? `<div style="margin-top:10px">${act('allon', 'Switch every link on')}</div>` : ''}<p style="margin:12px 0 0;font-size:14px">To send a PDF instead, open the full page and press Save as PDF.</p></section>${form}
<section class="panel"><h2 style="margin:0 0 10px">Pages you’ve made</h2>${versions.length ? versions.map((v, i) => `<div class="per"><div class="top2" style="margin:0"><span>${dmy(v.made_at)} at ${clock(v.made_at)}${i ? '' : ', the one people see'}</span><a href="${at}/preview?version=${v.id}" target="_blank" rel="noopener">See it</a>${v.data === p.data ? '' : act('restore', 'Go back to this one', 'btn2', hid('version', v.id))}</div></div>`).join('') : '<p class="lead" style="margin:0">None yet. Each time you make the page, a copy is kept here.</p>'}</section>
<details><summary style="cursor:pointer;font-size:13px">Copy or delete this page</summary><div class="ebar" style="margin-top:10px">${act('copy', 'Copy it for this event')}${out.length ? '<span style="font-size:13px">Someone has this page, so it can’t be deleted.</span>' : act('delete', 'Delete it for good', 'btn-del')}</div></details></div><div class="pv"><iframe src="${at}/preview" title="Preview, as it looks on a phone"></iframe></div></div>
${PICK_DIALOG}<script>(function(){${PICK_JS}})();var __name=function(f){return f};var sky=${sky.toString()};${EDIT_JS}</script>`);
}

// Loading a file: its photos go into the photo library first, once each, and then the pages. Runs in the browser.
const LOAD_JS = String.raw`(function(){var f=document.getElementById('lform'),s=document.getElementById('lsay');f.addEventListener('submit',function(e){e.preventDefault();var b=f.querySelector('button');b.disabled=true;s.textContent='Reading the file…';
f.elements.file.files[0].text().then(function(t){var d;try{d=JSON.parse(t)}catch(x){d={}}var P=d.photos||{};delete d.photos;return fetch('/api/admin/media').then(function(r){return r.json()}).then(function(m){var map={},names=Object.keys(P),i=0;
function next(){if(i>=names.length)return map;var n=names[i++],p=P[n],slug=n.toLowerCase().replace(/[^a-z0-9]+/g,'-'),had=m.items.filter(function(x){return x.r2_key.indexOf('proposals/'+slug+'-')===0&&/^[a-z0-9]+[.]/.test(x.r2_key.slice(('proposals/'+slug+'-').length))})[0];if(had){map[n]=had.r2_key;return next()}
s.textContent='Adding photo '+i+' of '+names.length+'…';return fetch(p.data).then(function(r){return r.blob()}).then(function(blob){var fd=new FormData();fd.append('folder','proposals');fd.append('files',new File([blob],slug+'.jpg',{type:'image/jpeg'}));return fetch('/admin/media?ajax=1',{method:'POST',body:fd})}).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){var a=j.added[0];map[n]=a.r2_key;return fetch('/api/admin/media/'+a.id,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({caption:p.caption||n})})}).then(next)}
return next()}).then(function(map){s.textContent='Making the pages…';f.elements.pages.value=JSON.stringify(d);f.elements.photos.value=JSON.stringify(map);f.elements.file.disabled=true;f.submit()})}).catch(function(){b.disabled=false;f.elements.file.disabled=false;s.textContent='That didn’t work. Check your connection and press Load it again. Photos already added won’t be added twice.'})})})();`;
async function listPage(env, url, email, layout) {
  const g = (k) => url.searchParams.get(k) || '', [list, links, evs] = await Promise.all([rows(env, "SELECT p.*, e.title_en, e.starts_on, e.ends_on, e.date_note FROM event_pages p JOIN events e ON e.id = p.event_id ORDER BY COALESCE(e.starts_on, '9999'), p.id"), rows(env, 'SELECT * FROM event_page_links ORDER BY id'), rows(env, "SELECT id, title_en FROM events WHERE COALESCE(status, '') NOT IN ('past', 'cancelled') AND id NOT IN (SELECT event_id FROM event_pages) ORDER BY COALESCE(starts_on, '9999'), id")]);
  const line = (p) => { const L = links.filter((l) => l.page_id === p.id), d = clean(parse(p.data, {})), fresh = L.filter(isNew).length, replied = L.filter((l) => wrote(parse(l.answers, {}))).length, sent = L.filter((l) => l.sent_on).length; return `<tr><td><a class="rowlink" href="${HOME}/${p.id}">${esc(p.title_en)}</a>${p.lang === 'es' ? '<span class="sub">In Spanish</span>' : ''}</td><td>${esc(L.length > 3 ? `${L.length} people` : and(L.map((l) => l.name || 'No name')) || 'Nobody yet')}</td><td>${d.dates.length ? esc(d.dates.map((x) => dayOf(x.on, 'en', { day: 'numeric', month: 'short' })).join(', ')) : ''}</td><td>${p.live ? (p.live === p.data ? `Made ${dmy(p.live_at)}` : 'Changes not on the page yet') : 'Not made yet'}</td><td>${fresh ? pill('act', `${fresh} new ${fresh === 1 ? 'reply' : 'replies'}`) : replied ? pill('good', `${replied} replied`) : sent ? pill('good', `Sent to ${sent}`) : pill('wait', 'Draft')}${d.check.length ? `<span class="sub">${d.check.length} to settle</span>` : ''}</td></tr>`; };
  return layout('Teacher proposals', 'teacher_proposals', email, `<div class="top"><div><h1>Teacher proposals</h1><p class="lead">A page for each event, to share with the people who’d lead it. Edit one and make it again whenever you like. Nothing is sent from here.</p></div></div>
${g('err') ? `<div class="note" role="alert" style="background:#f3d6d8">${esc(g('err'))}</div>` : ''}${g('msg') ? `<div class="note" role="status" style="background:#dfe7d8">${esc(g('msg'))}</div>` : ''}
<section class="panel tablebox">${list.length ? `<table class="list"><thead><tr>${['Event', 'For', 'Dates offered', 'The page', 'Status'].map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${list.map(line).join('')}</tbody></table>` : '<p class="lead" style="margin:0">None yet. Load the file, or start one from any event below.</p>'}</section>
${evs.length ? `<section class="panel"><h2 style="margin:0 0 10px">Start one from an event</h2><form method="post" action="${HOME}" class="ebar" style="margin:0"><select name="event" aria-label="Event" style="flex:0 1 320px">${evs.map((e) => `<option value="${e.id}">${esc(e.title_en)}</option>`).join('')}</select><button class="btn2">Start it</button></form></section>` : ''}
<section class="panel"><h2 style="margin:0 0 10px">Load pages from a file</h2><form id="lform" method="post" action="${HOME}" style="display:flex;gap:10px 14px;flex-wrap:wrap;align-items:center;margin:0"><input type="file" name="file" accept=".json,application/json" required aria-label="Proposals file"><input type="hidden" name="pages"><input type="hidden" name="photos"><button class="btn2 i i-upload">Load it</button><label style="display:flex;gap:6px;align-items:center;font-size:14px"><input type="checkbox" name="replace" value="1"> Replace the words of pages already here. Answers are kept</label><span role="status" id="lsay" style="flex:1 1 100%;font-size:14px"></span></form></section><script>${LOAD_JS}</script>`);
}

// /admin/events/proposals, /admin/events/proposals/<page> and /admin/events/<event>/proposal
export async function teacherRoutes({ env, request, url, parts, method, email, layout, css }) {
  const go = (id, msg) => redirect(`${HOME}/${id}${msg ? '?msg=' + encodeURIComponent(msg) : ''}`), id = parts[3];
  if (parts[2] !== 'proposals') {
    const e = await one(env, 'SELECT * FROM events WHERE id = ?', Number(parts[2]) || 0); if (!e) return html('Not found', 404);
    const p = await one(env, 'SELECT id FROM event_pages WHERE event_id = ? ORDER BY id LIMIT 1', e.id); if (p) return go(p.id);
    return layout(`${e.title_en}: teacher proposal`, 'events', email, `${backLink('/admin/events', 'All events')}${eventTabs(e.id, 'proposal')}<div class="top"><div><h1>${esc(e.title_en)}</h1><p class="lead">${esc(eventDates(e) || 'No date yet')}</p></div></div><section class="panel"><p class="lead">No teacher proposal yet. It’s a page to share with whoever would lead this event: the day as a story, dates to choose from, and space for their sessions. It starts from the event and its plan, without your costs.</p><form method="post" action="${HOME}" style="margin:0"><input type="hidden" name="event" value="${e.id}"><button class="btn">Start one</button></form></section>`);
  }
  if (!id) {
    if (method !== 'POST') return listPage(env, url, email, layout);
    const f = await request.formData(); if (f.has('pages')) return loadFile(env, f);
    const e = await one(env, 'SELECT * FROM events WHERE id = ?', Number(f.get('event')) || 0); if (!e) return redirect(HOME);
    const s = await fromEvent(env, e), n = await addPage(env, e.id, 'en', s.d); if (s.who) await addLink(env, n, s.who).run();
    return go(n, 'Started from the event. Add the story and photos, then save.');
  }
  const p = await one(env, 'SELECT * FROM event_pages WHERE id = ?', Number(id) || 0), e = p && await one(env, 'SELECT * FROM events WHERE id = ?', p.event_id); if (!p || !e) return html('Not found', 404);
  if (parts[4] === 'preview') {
    const q = (k) => Number(url.searchParams.get(k)) || 0, l = q('link') && await one(env, 'SELECT * FROM event_page_links WHERE id = ? AND page_id = ?', q('link'), p.id), v = q('version') && await one(env, 'SELECT data FROM event_page_versions WHERE id = ? AND page_id = ?', q('version'), p.id);
    return html(teacherPage(clean(parse(v ? v.data : l && p.live ? p.live : p.data, {})), p.lang, { pic: media, name: l ? l.name || '' : '', answers: l ? parse(l.answers, {}) : {}, pdf: true }), 200, SAFE);
  }
  if (method !== 'POST') return editPage(env, p, e, url, email, layout, css);
  const f = await request.formData(), what = f.get('do'), set = (sql, ...b) => env.DB.prepare(`UPDATE event_pages SET ${sql}, updated_at = datetime('now') WHERE id = ?`).bind(...b, p.id).run(), l = f.has('link') ? await one(env, 'SELECT * FROM event_page_links WHERE id = ? AND page_id = ?', Number(f.get('link')) || 0, p.id) : null;
  if (what === 'save') {
    const known = new Map((await rows(env, "SELECT r2_key, COALESCE(NULLIF(alt_en, ''), caption_en, '') AS t FROM media WHERE r2_key NOT LIKE 'private/%'")).map((m) => [m.r2_key, m.t])), old = clean(parse(p.data, {})); for (const k of photosOf(old)) if (!known.has(k)) known.set(k, '');
    const next = JSON.stringify(fromForm(f, known, old)); if (next !== p.data) await set('before = data, data = ?', next);
    return go(p.id, 'Saved.');
  }
  if (what === 'undo' && p.before) { await set('data = before, before = data'); return go(p.id, 'Put back as it was.'); }
  if (what === 'make') { await make(env, p); return go(p.id, 'The page is made. Anyone with a link sees this one now.'); }
  if (what === 'restore') { const v = await one(env, 'SELECT data FROM event_page_versions WHERE id = ? AND page_id = ?', Number(f.get('version')) || 0, p.id); if (v) await set('before = data, data = ?', v.data); return go(p.id, 'That page is back for you to edit.'); }
  if (what === 'people') { const names = [...new Set(lines(f.get('names')).map((x) => x.replace(/,$/, '').slice(0, 80)))].slice(0, 100); if (names.length) await env.DB.batch(names.map((n) => addLink(env, p.id, n))); return go(p.id, `${names.length} added. Their links are off until you switch them on.`); }
  if (what === 'on' || what === 'allon') { if (!p.live) await make(env, p); await env.DB.prepare(`UPDATE event_page_links SET shared = 1 WHERE page_id = ?${l ? ' AND id = ?' : ''}`).bind(...(l ? [p.id, l.id] : what === 'on' ? [0] : [p.id])).run(); return go(p.id, l ? 'The link is on.' : 'Every link is on.'); }
  if (l && what === 'off') { await env.DB.prepare('UPDATE event_page_links SET shared = 0 WHERE id = ?').bind(l.id).run(); return go(p.id, 'The link is off. Nobody can open it now.'); }
  if (l && what === 'sent') { if (!p.live) await make(env, p); await env.DB.prepare('UPDATE event_page_links SET sent_on = ? WHERE id = ?').bind(today(), l.id).run(); return go(p.id, 'Marked as sent.'); }
  if (l && what === 'unlink' && !l.shared && !wrote(parse(l.answers, {}))) { await env.DB.prepare('DELETE FROM event_page_links WHERE id = ?').bind(l.id).run(); return go(p.id, 'Removed.'); }
  if (what === 'copy') return go(await addPage(env, p.event_id, p.lang, clean(parse(p.data, {}))), 'This is the copy. It has no people or links yet.');
  if (what === 'delete' && !(await one(env, 'SELECT 1 AS x FROM event_page_links WHERE page_id = ? AND (shared = 1 OR sent_on IS NOT NULL OR answers IS NOT NULL)', p.id))) { await env.DB.batch([env.DB.prepare('DELETE FROM event_page_links WHERE page_id = ?').bind(p.id), env.DB.prepare('DELETE FROM event_page_versions WHERE page_id = ?').bind(p.id), env.DB.prepare('DELETE FROM event_pages WHERE id = ?').bind(p.id)]); return redirect(HOME); }
  return go(p.id);
}
