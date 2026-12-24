// Marketing > Overview: how marketing is going, from what La Casera really has on record. Every sentence is made from
// the numbers by a rule. A figure with no record behind it is left out or says so. Each section below stands on its own.
import { esc, redirect } from './lib.js';
import { makeTallies, planTargets } from './plan.js';
import { estimates } from './projections.js';
import { pill } from './ui.js';
import { isSkipped, madrid, skipCookie, sourceOf } from './visits.js';

const all = async (env, sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results;
const parse = (s, d) => { try { return JSON.parse(s) ?? d; } catch (e) { return d; } };
const sum = (a) => a.reduce((x, y) => x + (Number(y) || 0), 0);
const add = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const back = (d, months) => { const x = new Date(d + 'T12:00:00Z'), day = x.getUTCDate(); x.setUTCDate(1); x.setUTCMonth(x.getUTCMonth() - months); x.setUTCDate(Math.min(day, new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate())); return x.toISOString().slice(0, 10); };
const monday = (d) => add(d, -((new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7));
const say = (d, o = { day: 'numeric', month: 'long' }) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' });
const short = (d) => say(d, { weekday: 'short', day: 'numeric', month: 'long' });
const span = (a, b) => (a === b ? say(a) : a.slice(0, 7) === b.slice(0, 7) ? `${Number(a.slice(8))} to ${say(b)}` : `${say(a)} to ${say(b)}`);
const num = (n) => (Math.round(n * 10) / 10).toLocaleString('en-GB');
const eur = (n) => '€' + Math.round(n).toLocaleString('en-GB');
const many = (n, one, more = one + 's') => `${num(n)} ${n === 1 ? one : more}`;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// A saved time is UTC. A date on its own has no hour.
const when = (s) => { const v = String(s || ''); if (v.length < 16) return { d: v.slice(0, 10), h: null }; const x = new Date(v.replace(' ', 'T') + (/[Z+]/.test(v.slice(16)) ? '' : 'Z')); if (isNaN(x)) return { d: v.slice(0, 10), h: null }; const m = madrid(x); return { d: m.day, h: m.hour }; };

const PERIODS = [['today', 'Today'], ['week', 'This week'], ['month', 'This month'], ['year', 'This year']];
export function rangeOf(period, today) {
  if (period === 'today') return { from: today, to: today, was: [add(today, -7), add(today, -7)], vs: `last ${say(today, { weekday: 'long' })}` };
  if (period === 'week') { const m = monday(today); return { from: m, to: today, was: [add(m, -7), add(today, -7)], vs: 'the same days last week' }; }
  if (period === 'year') { const y = Number(today.slice(0, 4)); return { from: `${y}-01-01`, to: today, was: [`${y - 1}-01-01`, back(today, 12)], vs: `the same dates in ${y - 1}` }; }
  const f = today.slice(0, 7) + '-01', b = back(today, 1); return { from: f, to: today, was: [b.slice(0, 7) + '-01', b], vs: 'the same dates last month' };
}
// The bars on the two charts: hours, days, weeks or months to suit the button.
export function bars(period, r, hour) {
  const out = [];
  if (period === 'today') for (let h = 0; h <= hour; h += 3) out.push({ label: `${h}:00`, name: `${h}:00 to ${h + 3}:00`, has: (x) => x.h !== null && x.h >= h && x.h < h + 3 });
  else if (period === 'week') for (let d = r.from; d <= r.to; d = add(d, 1)) out.push({ label: say(d, { weekday: 'short' }), name: short(d), has: ((k) => (x) => x.d === k)(d) });
  else if (period === 'month') for (let d = r.from; d <= r.to; d = add(monday(d), 7)) { const e = add(monday(d), 6) < r.to ? add(monday(d), 6) : r.to; out.push({ label: say(d, { day: 'numeric', month: 'short' }), name: span(d, e), has: ((a, b) => (x) => x.d >= a && x.d <= b)(d, e) }); }
  else for (let m = 1; m <= Number(r.to.slice(5, 7)); m++) { const k = `${r.to.slice(0, 4)}-${String(m).padStart(2, '0')}`; out.push({ label: say(k + '-01', { month: 'short' }), name: say(k + '-01', { month: 'long' }), has: ((q) => (x) => x.d.startsWith(q))(k) }); }
  return out;
}

const SOURCES = [['listing', 'Listing sites'], ['agent', 'Agents'], ['search', 'Google and other search'], ['google_ads', 'Google adverts'], ['social', 'Instagram and Facebook'], ['email', 'Our emails'], ['other', 'Typed in, or from elsewhere']];
const group = (s) => (s.startsWith('listing:') ? 'listing' : s === 'meta_ads' ? 'social' : ['search', 'google_ads', 'social', 'email'].includes(s) ? s : 'other');

// ---------- Everything the page needs, read once ----------
async function gather(env, today) {
  const q = (sql, ...b) => all(env, sql, ...b), old = `${Number(today.slice(0, 4)) - 1}-01-01`, wk = monday(today), y = Number(today.slice(0, 4));
  const [visits, since, enq, proposals, sent, books, friends, listings, agencies, money, posts, sends, replies, talk, jobs, weeks, emails, letters, events, camps, wait, planYear, costs] = await Promise.all([
    q('SELECT day AS d, hour AS h, page, source, post, sum(views) AS views, sum(visits) AS n FROM site_visits WHERE day >= ? GROUP BY day, hour, page, source, post', old),
    env.DB.prepare('SELECT min(day) AS d FROM site_visits').first(),
    q("SELECT e.id, e.source, e.channel, e.campaign_source, e.received_on, e.created_at, p.organisation AS org, p.roles FROM enquiries e LEFT JOIN people p ON p.id = e.person_id"),
    q("SELECT enquiry_id, sent_on FROM proposals WHERE status = 'sent' AND sent_on IS NOT NULL"),
    q("SELECT enquiry_id, sent_on FROM files WHERE kind = 'proposal' AND sent_on IS NOT NULL AND enquiry_id IS NOT NULL"),
    q("SELECT id, enquiry_id, source, organisation, payments, paid_eur, confirmed_at FROM bookings WHERE status <> 'cancelled'"),
    q("SELECT lower(email) AS email, min(at) AS at FROM (SELECT email, created_at AS at FROM friends UNION ALL SELECT email, consent_at FROM people WHERE consent_marketing = 1 AND COALESCE(consent_at, '') <> '' AND COALESCE(email, '') <> '') GROUP BY 1"),
    q("SELECT id, platform, match_words, website, url FROM listings WHERE kind <> 'press'"),
    q("SELECT lower(name) AS name FROM organisations WHERE kind = 'agency'"),
    q("SELECT m.on_date AS d, m.amount_eur - COALESCE(m.iva_eur, 0) AS n, lower(COALESCE(m.category, '') || ' ' || COALESCE(m.description, '') || ' ' || COALESCE(m.organisation, '')) AS words, lower(COALESCE(m.category, '')) AS cat FROM money m WHERE m.type = 'normal' AND m.direction = 'out' AND (m.grp = 'marketing' OR lower(m.category) LIKE 'marketing%') AND m.on_date IS NOT NULL"),
    q('SELECT id, idea, status, week_on, post_on, posted_on, reached, saves, photo, places, length(COALESCE(caption, \'\')) > 0 AS written FROM marketing_posts'),
    q('SELECT s.email_id, lower(s.address) AS address, substr(s.sent_on, 1, 10) AS d, e.name FROM campaign_sends s LEFT JOIN campaign_emails e ON e.id = s.email_id'),
    q("SELECT DISTINCT lower(m.from_email) AS address, substr(m.sent_at, 1, 10) AS d FROM messages m WHERE m.direction = 'in' AND lower(m.from_email) IN (SELECT lower(address) FROM campaign_sends)"),
    q("SELECT enquiry_id AS id, direction, sent_at FROM messages WHERE enquiry_id IS NOT NULL AND sent_at IS NOT NULL ORDER BY sent_at, id"),
    q("SELECT id, title, due_on, done, done_on FROM tasks WHERE area = 'marketing' AND (done = 0 OR done_on >= ?) ORDER BY COALESCE(due_on, '9999'), id", add(wk, -7)),
    q('SELECT * FROM marketing_weeks WHERE week_on IN (?, ?, ?)', add(wk, -7), add(wk, 7), add(wk, 14)),
    q('SELECT id, name, send_on, status FROM campaign_emails'),
    q('SELECT id, name, status, send_on, sent_on, sent_count FROM newsletters'),
    q("SELECT id, title_en, starts_on, status FROM events WHERE starts_on BETWEEN ? AND ? AND status IN ('planned', 'confirmed') ORDER BY starts_on", add(wk, 7), add(wk, 20)),
    q('SELECT name, starts_on, ends_on FROM campaigns WHERE status IN (\'planned\', \'running\')'),
    q("SELECT e.id, e.status, COALESCE(p.name, e.name, e.email) AS name, e.received_on, e.created_at FROM enquiries e LEFT JOIN people p ON p.id = e.person_id WHERE e.status IN ('new', 'replied', 'proposal')"),
    env.DB.prepare('SELECT year FROM campaigns WHERE year >= ? ORDER BY CASE WHEN year = ? THEN 0 ELSE 1 END, year LIMIT 1').bind(y, today.slice(5, 7) === '12' ? y + 1 : y).first(),
    q("SELECT name, year, months, source, source_id FROM running_costs WHERE section = 'Marketing' AND state = 'planned' AND year BETWEEN ? AND ?", y, y + 1),
  ]);
  const hosts = listings.map((l) => ({ id: l.id, words: [l.platform, ...String(l.match_words || '').split('|')].map((w) => String(w || '').toLowerCase().trim()).filter((w) => w.length > 2) })), agency = new Set(agencies.map((a) => a.name));
  const from = (text) => { const t = String(text || '').toLowerCase(); return t && hosts.some((l) => l.words.some((w) => t.includes(w))) ? 'listing' : ''; };
  // Where an enquiry came from: the tag in its link, then the agent, then where it says it came through.
  const src = (e) => {
    if (e.campaign_source) return group(sourceOf({ tag: e.campaign_source }));
    if (/agent|agency/i.test(`${e.roles || ''} ${e.channel || ''}`) || agency.has(String(e.org || '').toLowerCase())) return 'agent';
    const c = String(e.channel || '');
    return from(c) || (/instagram|facebook/i.test(c) ? 'social' : /google|search/i.test(c) ? 'search' : 'other');
  };
  const E = enq.map((e) => ({ ...e, ...(e.received_on && String(e.created_at || '').slice(0, 10) !== e.received_on ? { d: e.received_on, h: null } : when(e.created_at)), src: src(e) })), byId = new Map(E.map((e) => [e.id, e]));
  const seen = new Set(), P = [...proposals, ...sent].map((p) => ({ id: p.enquiry_id, ...when(p.sent_on) })).filter((p) => { const k = p.id + p.d; return seen.has(k) ? false : seen.add(k); });
  const B = books.map((b) => {
    const got = parse(b.payments, []).map((p) => Array.isArray(p) && p[3]).filter(Boolean).sort()[0] || (Number(b.paid_eur) > 0 && b.confirmed_at) || '';
    return { ...b, ...when(got), src: byId.has(b.enquiry_id) ? byId.get(b.enquiry_id).src : from(b.source) || 'other' };
  }).filter((b) => b.d);
  const spend = money.map((m) => ({ ...m, h: null, src: /google/.test(m.words) && /ads|advert/.test(m.words) ? 'google_ads' : /\b(meta|facebook|instagram)\b/.test(m.words) ? 'social' : /listing/.test(m.cat) || (from(m.words) && !/ads/.test(m.cat)) ? 'listing' : '' }));
  return { today, visits, since: since && since.d, E, P, B, F: friends.map((f) => ({ ...when(f.at) })), spend, posts, sends, replies, talk, jobs, weeks, emails, letters, events, camps, wait, planYear: planYear ? planYear.year : null, costs: costs.map((c) => ({ ...c, months: parse(c.months, []) })) };
}

const within = (list, [a, b], hour) => list.filter((x) => x.d >= a && (x.d < b || (x.d === b && (hour === null || x.h === null || x.h === undefined || x.h <= hour))));
const first = (list) => list.reduce((m, x) => (x.d && (!m || x.d < m) ? x.d : m), '');

// ---------- The sections ----------
function needsYou(D) {
  const last = new Map(); for (const m of D.talk) last.set(m.id, m);
  const yesterday = Date.now() - 864e5, at = (s) => Date.parse(String(s).replace(' ', 'T') + (String(s).length > 10 && !/Z|\+/.test(String(s).slice(16)) ? 'Z' : '')) || 0;
  const waiting = D.wait.filter((e) => { const m = last.get(e.id); return m ? m.direction === 'in' && at(m.sent_at) < yesterday : e.status === 'new' && at(e.received_on || e.created_at) < yesterday; });
  const due = D.posts.filter((p) => p.status !== 'posted' && (p.post_on || p.week_on) <= add(D.today, 7) && (!p.written || !p.photo || p.status !== 'approved')), late = D.jobs.filter((j) => !j.done && j.due_on && j.due_on < D.today);
  const why = (p) => [!p.written && 'words', !p.photo && 'a photo', p.status !== 'approved' && 'your yes'].filter(Boolean).join(', ');
  const bit = (list, title, line, more, href) => (list.length ? `<div><h3>${title}</h3><ul class="ov-l">${list.slice(0, 4).map((x) => `<li>${line(x)}</li>`).join('')}</ul>${list.length > 4 ? `<a class="ov-m" href="${href}">See all ${list.length}</a>` : ''}</div>` : '');
  const body = bit(waiting, `${many(waiting.length, 'enquiry', 'enquiries')} waiting over a day for a reply`, (e) => `<a href="/admin/enquiries/${e.id}">${esc(e.name || 'Enquiry')}</a>`, '', '/admin/enquiries')
    + bit(due, `${many(due.length, 'post')} not ready`, (p) => `<a href="/admin/social?open=p${p.id}">${esc(p.idea || 'Post')}</a>, ${say(p.post_on || p.week_on, { day: 'numeric', month: 'short' })}. Needs ${why(p)}`, '', '/admin/social')
    + bit(late, `${many(late.length, 'late job')}`, (j) => `<a href="/admin/tasks?open=t${j.id}">${esc(j.title)}</a>, due ${say(j.due_on, { day: 'numeric', month: 'short' })}`, '', '/admin/marketing#calendar');
  return `<div class="ov-n">${body ? `${pill('act', 'Needs you')}<div class="ov-g">${body}</div>` : `${pill('good', 'All clear')} <span>Nothing is waiting for you.</span>`}</div>`;
}

const METRICS = [['visits', 'Website visits'], ['forms', 'Website forms filled in'], ['enquiries', 'New enquiries'], ['proposals', 'Proposals sent'], ['bookings', 'Bookings with a deposit'], ['signups', 'Newsletter sign-ups']];
function figures(D, r, hour, period) {
  const lists = { visits: D.visits, forms: D.E.filter((e) => e.source === 'website'), enquiries: D.E, proposals: D.P, bookings: D.B, signups: D.F }, out = {};
  for (const [k] of METRICS) {
    const l = lists[k], count = (x) => (k === 'visits' ? sum(x.map((v) => v.n)) : x.length), begin = k === 'visits' ? D.since : k === 'forms' ? first(D.E) : first(l);
    out[k] = { now: count(within(l, [r.from, r.to], null)), was: begin && begin <= r.was[0] ? count(within(l, r.was, period === 'today' || k === 'visits' ? hour : null)) : null, list: within(l, [r.from, r.to], null) };
  }
  if (!D.since) { out.visits.now = null; if (!lists.forms.length) out.forms.now = null; }
  return out;
}
const change = (f, vs) => (f.was === null ? '' : f.now === f.was ? `No change from ${vs}` : `${f.now > f.was ? 'Up' : 'Down'} from ${num(f.was)}, ${vs}`);
const tiles = (F, r) => `<section class="ov-t" aria-label="Main figures">${METRICS.map(([k, l]) => `<div><span>${l}</span><b>${F[k].now === null ? '–' : num(F[k].now)}</b><small>${F[k].now === null ? 'Counting starts when the new site goes live' : change(F[k], r.vs) || 'Nothing earlier to compare with'}</small></div>`).join('')}</section>`;

// Two lines, made from the numbers by rule.
function summary(F, src, r, period) {
  const time = { today: 'today', week: 'this week', month: 'this month', year: 'this year' }[period], e = F.enquiries, v = F.visits, vs = (f) => (f.was === null ? '' : f.now === f.was ? `, no change from ${r.vs}` : `, ${f.now > f.was ? 'up' : 'down'} from ${num(f.was)} ${/^last/.test(r.vs) ? '' : 'over '}${r.vs}`);
  const one = `${e.now ? many(e.now, 'new enquiry', 'new enquiries') : 'No new enquiries'} ${time}${vs(e)}.${v.now === null ? '' : ` ${many(v.now, 'website visit')}${vs(v)}.`}`;
  const top = src.filter((s) => s.enquiries && s.key !== 'other').sort((a, b) => b.enquiries - a.enquiries), tie = top[1] && top[1].enquiries === top[0].enquiries;
  const done = [F.proposals.now && `${many(F.proposals.now, 'proposal')} sent`, F.bookings.now && `${many(F.bookings.now, 'booking')} with a deposit`].filter(Boolean).join(' and ');
  const two = [top[0] && !tie ? `${top[0].label} brought the most enquiries we can trace (${top[0].enquiries}).` : '', done ? `${cap(done)}.` : 'No proposals sent and no deposits in.'].filter(Boolean).join(' ');
  return `<p class="ov-s">${esc(one)}</p><p class="ov-s">${esc(two)}</p>`;
}

function chart(title, list, B, count, tone, unit, none = '') {
  const n = B.map((b) => count(list.filter(b.has))), top = Math.max(...n, 1), lost = count(list) - sum(n);
  return `<section class="panel"><h2>${title}</h2>${none ? `<p class="lead" style="margin:6px 0 0">${none}</p>` : `<div class="ov-c" role="img" aria-label="${esc(`${title}: ${B.map((b, i) => `${b.name}, ${n[i]}`).join('; ')}`)}">${B.map((b, i) => `<div title="${esc(`${b.name}: ${num(n[i])} ${unit}`)}"><b>${num(n[i])}</b><i style="height:${Math.round((n[i] / top) * 130)}px;background:${tone}"></i><span>${esc(b.label)}</span></div>`).join('')}</div>${lost ? `<p class="lead" style="margin:8px 0 0;font-size:13px">${many(lost, 'more', 'more')} with no time written down.</p>` : ''}`}</section>`;
}

function sources(D, F, r) {
  const real = within(D.spend, [r.from, r.to], null), months = r.from.slice(8) === '01' ? [Number(r.from.slice(5, 7)) - 1, Number(r.to.slice(5, 7))] : null, y = Number(r.from.slice(0, 4));
  const kind = (c) => (c.source === 'listing' || /listing/i.test(c.name) ? 'listing' : /google/i.test(c.name) && /advert|ads/i.test(c.name) ? 'google_ads' : /\b(meta|facebook|instagram)\b/i.test(c.name) ? 'social' : '');
  return SOURCES.map(([key, label]) => {
    const v = within(D.visits, [r.from, r.to], null).filter((x) => x.source && group(x.source) === key), e = F.enquiries.list.filter((x) => x.src === key).length, spent = sum(real.filter((x) => x.src === key).map((x) => x.n));
    const plan = !spent && months ? sum(D.costs.filter((c) => c.year === y && kind(c) === key).map((c) => sum(c.months.slice(...months)))) : 0;
    return { key, label, visits: D.since && key !== 'agent' ? sum(v.map((x) => x.n)) : null, enquiries: e, bookings: F.bookings.list.filter((x) => x.src === key).length, spent, plan };
  });
}
const sourceTable = (S, r) => `<section class="panel"><h2>Where they come from</h2><p class="lead" style="margin:4px 0 12px">Which sources bring enquiries and bookings, and what each enquiry costs. Before IVA.</p><table class="ov-tb"><thead><tr><th>Source</th><th class="wide">Visits</th><th>Enquiries</th><th>Bookings</th><th class="wide">Spent</th><th>Cost per enquiry</th></tr></thead><tbody>${S.map((s) => `<tr><th scope="row">${s.label}</th><td class="wide">${s.visits === null ? '–' : num(s.visits)}</td><td>${s.key === 'search' && !s.enquiries ? '–' : num(s.enquiries)}</td><td>${s.key === 'search' && !s.bookings ? '–' : num(s.bookings)}</td><td class="wide">${s.spent ? eur(s.spent) : s.plan ? `<small>${eur(s.plan)} in the plan</small>` : '–'}</td><td>${s.spent && s.enquiries ? eur(s.spent / s.enquiries) : '–'}</td></tr>`).join('')}</tbody></table>
<p class="lead" style="margin:10px 0 0;font-size:13px">Someone who found us by searching only shows there if their enquiry says so.${S.some((s) => s.plan) ? ` “In the plan” means there is no real spending for it in Finances from ${say(r.from)}.` : ''}</p></section>`;

function pages(D, r, titles) {
  const m = new Map(); for (const v of within(D.visits, [r.from, r.to], null)) m.set(v.page, (m.get(v.page) || 0) + v.views);
  const l = [...m].sort((a, b) => b[1] - a[1]).slice(0, 8);
  return `<section class="panel"><h2>Pages people look at</h2>${l.length ? `<p class="lead" style="margin:4px 0 8px">Page views</p>${l.map(([k, n]) => `<div class="ov-p"><span>${esc(titles.get(k) || k)}</span><b>${num(n)}</b><i style="width:${Math.max(1, Math.round((n / l[0][1]) * 100))}%"></i></div>`).join('')}` : `<p class="lead" style="margin:6px 0 0">${D.since ? 'No page views in these dates.' : 'Counting starts when the new site goes live.'}</p>`}</section>`;
}

const repliesTo = (D, list) => { const at = new Map(); for (const s of list) if (!at.has(s.address) || s.d < at.get(s.address)) at.set(s.address, s.d); return [...at].filter(([a, d]) => D.replies.some((x) => x.address === a && x.d >= d)).length; };
function engagement(D, F, r) {
  const up = D.posts.filter((p) => p.status === 'posted').map((p) => ({ ...p, d: p.posted_on || p.post_on || p.week_on })), here = within(up, [r.from, r.to], null), known = here.filter((p) => p.reached !== null), saved = here.filter((p) => p.saves !== null), sent = within(D.sends, [r.from, r.to], null);
  const at = (s) => Date.parse(String(s).replace(' ', 'T') + (/Z|\+/.test(String(s).slice(16)) ? '' : 'Z')), times = [];
  // Only where both emails have a time on them, not just a date.
  for (const e of F.enquiries.list) { const t = D.talk.filter((m) => m.id === e.id && String(m.sent_at).length >= 16), a = t.find((m) => m.direction === 'in'), b = a && t.find((m) => m.direction === 'out' && at(m.sent_at) > at(a.sent_at)); if (b) times.push((at(b.sent_at) - at(a.sent_at)) / 36e5); }
  times.sort((a, b) => a - b); const mid = times.length ? times[Math.floor((times.length - 1) / 2)] : null;
  const rows = [['Posts put up', num(here.length)], known.length && ['People reached', num(sum(known.map((p) => p.reached))) + (known.length < here.length ? ` <small>from ${known.length} of ${here.length} posts</small>` : '')], saved.length && ['Saves and shares', num(sum(saved.map((p) => p.saves)))], ['Personal emails sent', num(sent.length)], sent.length && ['Replies to them', num(repliesTo(D, sent))], mid !== null && ['Usual time to our first reply', `${mid < 1 ? 'Under an hour' : mid < 48 ? many(Math.round(mid), 'hour') : many(Math.round(mid / 24), 'day')} <small>from ${many(times.length, 'enquiry', 'enquiries')}</small>`]].filter(Boolean);
  return `<section class="panel"><h2>Engagement</h2><p class="lead" style="margin:4px 0 8px">Are people answering and sharing?</p>${rows.map(([l, v]) => `<div class="ov-r"><span>${l}</span><b>${v}</b></div>`).join('')}${here.length && !known.length ? '<p class="lead" style="margin:8px 0 0;font-size:13px">Type in how each post did on <a href="/admin/social">Social Media</a> to see people reached.</p>' : ''}</section>`;
}

async function against(env, D) {
  const y = D.planYear, none = (t) => `<section class="panel"><h2>Against the plan</h2><p class="lead" style="margin:6px 0 0">${t}</p></section>`;
  if (!y) return none('There is no marketing plan yet. <a href="/admin/marketing">Start one</a>.');
  const row = await env.DB.prepare('SELECT targets FROM marketing_plans WHERE year = ?').bind(y).first(), T = planTargets(row && row.targets), [t, est] = await Promise.all([makeTallies(env, y), estimates(env, y)]), planned = sum(D.costs.filter((c) => c.year === y).map((c) => sum(c.months))), spent = sum(D.spend.filter((m) => m.d.startsWith(String(y))).map((m) => m.n));
  const goals = T.targets.filter((x) => x.target > 0), s = t.sums(T), q = T.enquiries;
  // How far through its time a target is, against how much of it is done.
  const state = (n, of, a, b) => { if (n >= of) return ['good', 'Done']; if (!a || !b || D.today < a) return ['off', 'Not started']; if (D.today > b) return ['act', 'Behind']; const due = of * ((Date.parse(D.today) - Date.parse(a)) / Math.max(864e5, Date.parse(b) - Date.parse(a))); return n === 0 && due < 1 ? ['off', 'Nothing yet'] : n >= due ? ['good', 'On track'] : n >= due * 0.7 ? ['wait', 'Close'] : ['act', 'Behind']; };
  const start = q.from || `${y}-01-01`, card = (name, n, of, text, note, p) => `<div><div class="ov-h"><b>${esc(name)}</b>${pill(...p)}</div><strong>${text}</strong><span class="bar" role="img" aria-label="${Math.round(of ? Math.min(100, (n / of) * 100) : 0)}%"><i style="width:${of ? Math.min(100, (n / of) * 100) : 0}%"></i></span><small>${note}</small></div>`;
  // The low, middle and high estimates from Projections for the same kind of booking in the same months, with what is booked.
  const range = (x, booked) => {
    const m = [x.from, x.to].map((d) => (d && d.startsWith(String(y)) ? Number(d.slice(5, 7)) : 0)); if (!est || est.bands.length < 2 || !m[0] || !m[1]) return '';
    const mine = est.types.filter((k) => (x.counts === 'house' ? /whole.(house|finca)/i.test(k.name) : /retreat/i.test(k.name) && !/our own/i.test(k.name)));
    return `. ${est.bands.map((b) => `${b.label} ${num(booked + sum(mine.map((k) => sum((b.counts[k.key] || []).slice(m[0] - 1, m[1])))))}`).join(', ')}`;
  };
  const cards = goals.map((x) => { const y2 = t.tally(x), u = x.counts === 'house' ? 'weeks ' : ''; return card(x.name, y2.booked, x.target, `${num(y2.booked)} of ${num(x.target)}`, `${u ? 'Weeks booked' : 'Booked'}${x.by ? ` by ${say(x.by)}` : ''}${y2.held ? `, and ${num(y2.held)} on hold` : ''}${range(x, y2.booked)}`, state(y2.booked, x.target, start, x.by)); });
  if (goals.length && s.need) { const want = Math.max(0, s.need - q.start), got = s.got.length; if (want) cards.push(card('New retreat enquiries', got, want, `${num(got)} of ${num(want)}`, q.by ? `By ${say(q.by)}` : 'No date set', state(got, want, q.from, q.by))); }
  if (planned) cards.push(card('Spending', spent, planned, `${eur(spent)} of ${eur(planned)}`, `Planned for ${y}, before IVA`, spent > planned ? ['act', 'Over the plan'] : spent ? ['good', 'Within the plan'] : ['off', 'Nothing yet']));
  return `<section class="panel"><h2>Against the ${y} plan</h2><p class="lead" style="margin:4px 0 14px">Always the whole plan, whichever dates you pick above.${goals.length ? '' : ` There are no targets for ${y} yet. <a href="/admin/marketing?year=${y}#targets">Add them</a> or load your plan file.`}</p>${cards.length ? `<div class="ov-a">${cards.join('')}</div>` : ''}</section>`;
}

const li = (title, note, tag = '') => `<li><span><b>${title}</b>${note ? `<small>${note}</small>` : ''}</span>${tag}</li>`;
function lastWeek(D) {
  const a = add(monday(D.today), -7), z = add(a, 6), r = [a, z], b = [add(a, -7), add(a, -1)], n = (l, x) => within(l, x, null), visits = (x) => sum(n(D.visits, x).map((v) => v.n)), wk = D.weeks.find((w) => w.week_on === a);
  const cmp = (now, was, one, more) => `<b>${many(now, one, more)}</b> (${num(was)} the week before)`, items = [];
  for (const p of D.posts.filter((x) => x.status === 'posted' && (x.posted_on || x.post_on || '') >= a && (x.posted_on || x.post_on || '') <= z)) { const v = sum(D.visits.filter((x) => x.post === 'post-' + p.id && x.d >= a).map((x) => x.n)); items.push(li(`<a href="/admin/social?open=p${p.id}">Post: ${esc(p.idea || 'no title')}</a>`, [p.reached !== null && `${num(p.reached)} people reached`, p.saves !== null && many(p.saves, 'save or share', 'saves and shares'), v && many(v, 'visit')].filter(Boolean).join(', ') || 'No results typed in yet')); }
  const sent = n(D.sends, r); for (const id of new Set(sent.map((s) => s.email_id))) { const l = sent.filter((s) => s.email_id === id), back = repliesTo(D, l); items.push(li(`<a href="/admin/campaigns/${id}">Emails: ${esc(l[0].name || 'personal emails')}</a>`, `${many(l.length, 'email')} sent, ${many(back, 'reply', 'replies')} so far`)); }
  for (const l of D.letters.filter((x) => x.sent_on && x.sent_on.slice(0, 10) >= a && x.sent_on.slice(0, 10) <= z)) items.push(li(`Newsletter: ${esc(l.name)}`, l.sent_count ? `Sent to ${many(l.sent_count, 'person', 'people')}` : 'Sent'));
  const ads = n(D.spend, r).filter((m) => m.src === 'google_ads' || (m.src === 'social' && /ads|advert/.test(m.words))); if (ads.length) { const v = sum(n(D.visits, r).filter((x) => x.source === 'google_ads' || x.source === 'meta_ads').map((x) => x.n)), e = n(D.E, r).filter((x) => ['google', 'meta'].includes(x.campaign_source)).length; items.push(li(`Adverts, ${eur(sum(ads.map((m) => m.n)))} spent`, [D.since && many(v, 'visit'), many(e, 'enquiry', 'enquiries')].filter(Boolean).join(' and '))); }
  for (const j of D.jobs.filter((x) => x.done && x.done_on >= a && x.done_on <= z)) items.push(li(esc(j.title), 'Finished'));
  for (const j of D.jobs.filter((x) => !x.done && x.due_on >= a && x.due_on <= z)) items.push(li(`<a href="/admin/tasks?open=t${j.id}">${esc(j.title)}</a>`, `Was due ${short(j.due_on)}`, pill('wait', 'Carried over')));
  const nums = [D.since && D.since <= z && cmp(visits(r), visits(b), 'visit'), cmp(n(D.E, r).length, n(D.E, b).length, 'enquiry', 'enquiries'), n(D.P, r).length + n(D.P, b).length > 0 && cmp(n(D.P, r).length, n(D.P, b).length, 'proposal')].filter(Boolean);
  return `<section class="panel"><h2>Last week</h2><p class="lead" style="margin:4px 0 10px">${span(a, z)}. What we did and what came of it.</p><p style="margin:0 0 10px">${nums.join(', ')}.</p>${wk && wk.main_job ? `<p style="margin:0 0 10px"><b>The plan was:</b> ${esc(wk.main_job)}</p>` : ''}${items.length ? `<ul class="ov-w">${items.join('')}</ul>` : '<p class="lead" style="margin:0">No posts, emails, newsletters or finished jobs on record for this week.</p>'}</section>`;
}
function nextWeek(D) {
  const a = add(monday(D.today), 7), z = add(a, 6), z2 = add(a, 13), wk = D.weeks.find((w) => w.week_on === a), wk2 = D.weeks.find((w) => w.week_on === add(a, 7)), L = [], put = (d, x) => L.push({ d, x });
  for (const p of D.posts.filter((x) => x.status !== 'posted' && x.post_on >= a && x.post_on <= z)) { const miss = [!p.written && 'no words yet', !p.photo && 'no photo yet'].filter(Boolean).join(' and '); put(p.post_on, li(`<a href="/admin/social?open=p${p.id}">${short(p.post_on)}, post: ${esc(p.idea || 'no title')}</a>`, miss ? cap(miss) : esc(p.places || ''), miss ? pill('act', 'Needs you') : p.status === 'approved' ? pill('good', 'Approved') : pill('wait', 'Needs your yes'))); }
  for (const e of D.emails.filter((x) => x.send_on >= a && x.send_on <= z)) put(e.send_on, li(`<a href="/admin/campaigns/${e.id}">${short(e.send_on)}, emails: ${esc(e.name || '')}</a>`, '', pill(e.status === 'ready' ? 'good' : e.status === 'done' ? 'off' : 'wait', cap(e.status || 'draft'))));
  for (const l of D.letters.filter((x) => !x.sent_on && x.send_on >= a && x.send_on <= z)) put(l.send_on, li(`<a href="/admin/newsletters">${short(l.send_on)}, newsletter: ${esc(l.name)}</a>`, '', pill(l.status === 'ready' ? 'good' : 'wait', cap(l.status))));
  for (const j of D.jobs.filter((x) => !x.done && x.due_on && (x.due_on < D.today || (x.due_on >= a && x.due_on <= z)))) { const late = j.due_on < D.today; put(late ? '0' : j.due_on, li(`<a href="/admin/tasks?open=t${j.id}">${late ? '' : short(j.due_on) + ', '}${esc(j.title)}</a>`, late ? `Was due ${short(j.due_on)}` : '', pill('wait', late ? 'Carried over' : 'To do'))); }
  for (const e of D.events) put(e.starts_on, li(`<a href="/admin/events/${e.id}">${short(e.starts_on)}, ${esc(e.title_en)}</a>`, e.starts_on > z ? 'The week after' : 'Event', pill(e.status === 'confirmed' ? 'good' : 'info', cap(e.status))));
  for (const c of D.camps) if (c.starts_on > z && c.starts_on <= z2) put(c.starts_on, li(`${short(c.starts_on)}, ${esc(c.name)} starts`, 'Campaign, the week after')); else if (c.starts_on >= a && c.starts_on <= z) put(c.starts_on, li(`${short(c.starts_on)}, ${esc(c.name)} starts`, 'Campaign'));
  L.sort((p, q) => p.d.localeCompare(q.d));
  return `<section class="panel"><h2>Next week</h2><p class="lead" style="margin:4px 0 10px">${span(a, z)}. From the plan, posts, emails and tasks.</p>${wk && (wk.main_job || wk.social_focus) ? `<p style="margin:0 0 10px">${[wk.main_job && `<b>Main job:</b> ${esc(wk.main_job)}`, wk.social_focus && `<b>Social focus:</b> ${esc(wk.social_focus)}`].filter(Boolean).join('<br>')}</p>` : ''}${L.length ? `<ul class="ov-w">${L.map((x) => x.x).join('')}</ul>` : '<p class="lead" style="margin:0">Nothing is planned yet.</p>'}${wk2 && wk2.main_job ? `<p style="margin:10px 0 0"><b>The week after:</b> ${esc(wk2.main_job)}</p>` : ''}</section>`;
}

const CSS = `<style>
.ov-b{display:flex;flex-wrap:wrap;gap:6px}.ov-b a{min-height:44px;display:inline-flex;align-items:center}.ov-b a.on{background:#3B4E3E;color:#F1EFDC}.ov-s{margin:6px 0 0;font-size:17px;line-height:1.5}.ov-n{margin-top:14px;padding-top:14px;border-top:1px solid #e6e0c8}.ov-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:14px 26px;margin-top:10px}.ov-g h3{margin:0 0 4px;font-size:15px}.ov-l{margin:0;padding:0;list-style:none;font-size:14px}.ov-l li{padding:4px 0}.ov-m{font-size:13px}
.ov-t{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.ov-t>div{background:#F1DDA9;border-radius:12px;padding:14px 16px;display:flex;flex-direction:column;gap:2px}.ov-t span,.ov-t small{font-size:14px;color:#4a4a42}.ov-t b{font-size:30px;line-height:1.2}.ov-2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:start}.ov-2>.panel{margin:0;height:100%}
.ov-c{display:flex;gap:10px;align-items:flex-end;margin-top:16px}.ov-c>div{flex:1 1 0;min-width:0;text-align:center;display:flex;flex-direction:column;align-items:center}.ov-c b{font-size:13px;padding-bottom:4px}.ov-c i{display:block;width:100%;max-width:26px;border-radius:4px 4px 0 0}.ov-c span{width:100%;border-top:1px solid #b9b292;padding-top:6px;font-size:12px;color:#4a4a42;white-space:nowrap}
.ov-tb{width:100%;border-collapse:separate;border-spacing:0;font-variant-numeric:tabular-nums}.ov-tb thead th{background:#3B4E3E;color:#FBF8EF;font-size:13px;padding:10px 12px;text-align:right}.ov-tb th:first-child{text-align:left}.ov-tb thead th:first-child{border-radius:8px 0 0 0}.ov-tb thead th:last-child{border-radius:0 8px 0 0}.ov-tb tbody th{font-weight:400}.ov-tb tbody th,.ov-tb td{padding:11px 12px;border-bottom:1px solid #ebe6cd;text-align:right;font-size:15px}
.ov-p{display:grid;grid-template-columns:1fr auto;gap:4px 12px;padding:7px 0}.ov-p i{grid-column:1/-1;height:8px;background:#A73E46;border-radius:0 4px 4px 0}.ov-r{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-top:1px solid #ebe6cd}.ov-r b{text-align:right}.ov-r small{font-weight:400;color:#4a4a42;font-size:13px}
.ov-a{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:22px 28px}.ov-a strong{display:block;font-size:22px;margin:6px 0}.ov-a small{display:block;margin-top:6px;font-size:14px;color:#4a4a42}.ov-h{display:flex;justify-content:space-between;gap:8px;align-items:start}.ov-a .bar{display:block;height:10px;border-radius:5px;background:#e6e0c8;overflow:hidden}.ov-a .bar i{display:block;height:100%;background:#3B4E3E}
.ov-w{list-style:none;margin:0;padding:0}.ov-w li{display:flex;justify-content:space-between;gap:12px;align-items:start;padding:11px 0;border-top:1px solid #ebe6cd}.ov-w b{font-weight:600}.ov-w small{display:block;font-size:14px;color:#4a4a42;margin-top:2px}.ov-w .hp{flex:none}.ov-f{font-size:13px;color:#4a4a42;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center}.ov-f form{margin:0}
@media(max-width:900px){.ov-2{grid-template-columns:minmax(0,1fr)}}@media(max-width:700px){.ov-t{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.ov-t>div{padding:11px 12px}.ov-t b{font-size:25px}.ov-t span,.ov-t small{font-size:13px}.ov-tb .wide{display:none}.ov-tb thead th,.ov-tb tbody th,.ov-tb td{padding:10px 6px}.ov-c{gap:4px}.ov-c span{font-size:11px}.ov-b{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));width:100%}.ov-b a{justify-content:center;padding:8px 4px;font-size:13px;text-align:center}}
</style>`;

export async function overviewRoutes({ env, request, url, method, email, layout }) {
  if (method === 'POST') { const f = await request.formData(), r = redirect('/admin/marketing/overview#device'), h = new Headers(r.headers); h.append('set-cookie', skipCookie(f.get('skip') === '1')); return new Response(null, { status: r.status, headers: h }); }
  const now = madrid(), asked = url.searchParams.get('show'), period = PERIODS.some(([k]) => k === asked) ? asked : 'month', r = rangeOf(period, now.day);
  const [D, titles] = await Promise.all([gather(env, now.day), all(env, 'SELECT slug, title_en FROM pages')]);
  const F = figures(D, r, now.hour, period), S = sources(D, F, r), B = bars(period, r, now.hour), off = isSkipped(request);
  const unit = { today: 'Every three hours', week: 'Each day', month: 'Each week', year: 'Each month' }[period];
  return layout('Marketing Overview', 'marketing_overview', email, `${CSS}
<div class="top"><div><h1>Marketing Overview</h1><p class="lead">${period === 'today' ? `${say(r.to, { weekday: 'long', day: 'numeric', month: 'long' })} so far` : `${span(r.from, r.to)} ${r.to.slice(0, 4)}`}, compared with ${r.vs}. Charts: ${unit.toLowerCase()}.</p></div><nav class="ov-b" aria-label="Show figures for">${PERIODS.map(([k, l]) => `<a class="btn2${k === period ? ' on' : ''}" href="/admin/marketing/overview?show=${k}"${k === period ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav></div>
<section class="panel"><h2>Where things stand</h2>${summary(F, S, r, period)}${needsYou(D)}</section>
${tiles(F, r)}
<div class="ov-2">${chart('Website visits', F.visits.list, B, (l) => sum(l.map((v) => v.n)), '#A73E46', 'visits', D.since ? '' : 'Counting starts when the new site goes live.')}${chart('New enquiries', F.enquiries.list, B, (l) => l.length, '#3B4E3E', 'enquiries')}</div>
${sourceTable(S, r)}
<div class="ov-2">${pages(D, r, new Map(titles.map((p) => [p.slug, p.title_en])))}${engagement(D, F, r)}</div>
${await against(env, D)}
<div class="ov-2">${lastWeek(D)}${nextWeek(D)}</div>
<div class="ov-f" id="device"><span>Visits are counted as totals only, with no cookies for visitors. ${off ? 'This device isn’t counted.' : 'Your own visits on this device count too.'}</span><form method="post" action="/admin/marketing/overview"><input type="hidden" name="skip" value="${off ? 0 : 1}"><button class="btn2" type="submit">${off ? 'Count this device again' : 'Don’t count this device'}</button></form></div>`);
}
