// Marketing > Plan > Export: the whole plan on one clean page, made fresh each time, to print or save as a PDF.
// "To share" is built from allowed fields only, then every typed line is checked for the January price, commission terms,
// names and contact details. "For us" has everything and is marked Private.
import { esc, html, FONTS } from './lib.js';
import { makeTallies, planTargets } from './plan.js';
import { estimates } from './projections.js';
import { maskFor, HIDDEN_MARKS } from './safe-text.js';
import { backLink } from './ui.js';

const all = async (env, sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results;
const parse = (s, d) => { try { return JSON.parse(s) ?? d; } catch (e) { return d; } };
const sum = (a) => a.reduce((x, y) => x + (Number(y) || 0), 0);
const day = (d, year) => (d ? new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', ...(year ? { year: 'numeric' } : {}), timeZone: 'UTC' }) : '');
const span = (a, b) => (!a ? 'No date yet' : !b || a === b ? day(a) : a.slice(0, 7) === b.slice(0, 7) ? `${Number(a.slice(8))} to ${day(b)}` : `${day(a)} to ${day(b)}`);
const eur = (n) => (Math.round(n) < 0 ? '−' : '') + '€' + Math.round(Math.abs(n)).toLocaleString('en-GB');
const num = (n) => String(Math.round(n * 10) / 10);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);

export const SECTIONS = [['short', 'The plan in short'], ['targets', 'Targets'], ['income', 'Estimated income'], ['campaigns', 'Campaigns'], ['events', 'Events'], ['agents', 'Agents, listings and press'], ['channels', 'Website, social media and email'], ['costs', 'What it costs'], ['calendar', 'Calendar'], ['measure', 'How we measure it']];

// Anything about the January price, another reduced price, or what agents are paid.
const PRICE = /(€\s*750|\b750\s*(€|eur|a night|per night|\+|plus)|\bjanuary\s+(price|offer|rate|deal|discount)|\b(reduced|special|lower|discounted)\s+(rate|price)|\bdiscount|\bthe offer\b|\bprice\s+(returns|goes back|back)\b|\binstead of €)/i;
const TERMS = /(\d\s*%[^.]*\b(commission|venue hire|hire fee)|\bcommission\b[^.]*\d\s*%|\bagent terms\b)/i;
export const bad = (s) => PRICE.test(s) || TERMS.test(s);

// Keeps what can be shared from one typed line. Whatever goes is written down, so Jordan can see it first.
export function sharer(mask, left) {
  const hidden = (s) => { const m = mask(s) || ''; return HIDDEN_MARKS.some((k) => m.includes(k)); };
  return (text, where) => {
    const out = [];
    for (const line of String(text || '').split(/(?<=[.!?])\s+|\n+/).map((x) => x.trim()).filter(Boolean)) {
      if (hidden(line)) { left.push({ where, text: line, why: 'It may hold a name or contact details' }); continue; }
      if (!bad(line)) { out.push(line); continue; }
      const keep = [], gone = [];
      for (const part of line.split(/,\s+(?:and\s+)?|;\s+/)) (bad(part) ? gone : keep).push(part);
      // Only a price can be cut out of the middle of a sentence. What an agent is paid goes with its whole sentence.
      const safe = keep.join(', '), whole = TERMS.test(line) || !gone.length || !safe || bad(safe);
      left.push({ where, text: whole ? line : gone.join(', '), why: PRICE.test(line) ? 'About the January price or an offer' : 'Commission terms' });
      if (!whole) out.push(cap(safe) + (/[.!?]$/.test(safe) ? '' : '.'));
    }
    return out.join(' ').replace(/\.$/, (m) => (out.length > 1 ? m : ''));
  };
}

const groupOf = (t) => (!t ? 'Other bookings' : /our own/i.test(t.name) ? t.name : /retreat/i.test(t.name) ? 'Retreats' : /whole.(house|finca)/i.test(t.name) ? 'Whole-house rentals' : t.name);
// The low, middle and high estimates side by side. The January price never has a line of its own: it counts as a retreat.
async function income(env, y) {
  const E = await estimates(env, y); if (!E) return null;
  const names = [], at = (b, k, f) => sum(b.rows.filter((r) => groupOf(r.type) === k).map((r) => r[f]));
  for (const r of [...E.bands].reverse().flatMap((b) => b.rows)) if (!names.includes(groupOf(r.type))) names.push(groupOf(r.type));
  const unit = (k) => (E.types.find((t) => groupOf(t) === k) || {}).unit || '';
  const rows = names.map((k) => ({ name: k, unit: /week|day/i.test(unit(k)) ? ` <small>(${esc(unit(k))})</small>` : '', n: E.bands.map((b) => at(b, k, 'n')), e: E.bands.map((b) => at(b, k, 'inc')) })).sort((a, b) => Math.max(...b.e) - Math.max(...a.e));
  const total = E.bands.map((b) => sum(b.rows.map((r) => r.inc))), cost = E.bands.map((b) => sum(b.rows.map((r) => r.cost)));
  return rows.length && total.some((n) => n > 0) ? { labels: E.bands.map((b) => b.label), rows, total, cost, running: E.running, own: E.own, booked: E.booked } : null;
}

async function gather(env, y) {
  const q = (sql, ...b) => all(env, sql, ...b), a = `${y}-01-01`, z = `${y}-12-31`;
  const [plan, campaigns, weeks, events, listings, costs, jobs, posts, letters, emails, pages, friends, agencies] = await Promise.all([
    env.DB.prepare('SELECT aim, notes, targets FROM marketing_plans WHERE year = ?').bind(y).first(),
    q("SELECT * FROM campaigns WHERE year = ? ORDER BY COALESCE(starts_on, '9999'), id", y),
    q("SELECT * FROM marketing_weeks WHERE week_on BETWEEN date(?, '-6 days') AND ? ORDER BY week_on", a, z),
    q("SELECT title_en, kind, series, starts_on, ends_on, status, is_public, price_note FROM events WHERE starts_on BETWEEN ? AND ? AND status NOT IN ('on_hold', 'on hold', 'hold', 'cancelled') ORDER BY starts_on", a, z),
    q('SELECT platform, kind, status, cost_eur, cost_period, renews_on, notes FROM listings ORDER BY platform'),
    q("SELECT name, months, state, source, bundle FROM running_costs WHERE year = ? AND section = 'Marketing' ORDER BY id", y),
    q("SELECT t.title, t.due_on, t.who, t.done, t.campaign_id FROM tasks t LEFT JOIN campaigns c ON c.id = t.campaign_id WHERE t.area = 'marketing' AND (c.year = ?1 OR (c.id IS NULL AND substr(t.due_on, 1, 4) = ?2)) ORDER BY COALESCE(t.due_on, '9999'), t.id", y, String(y)),
    q("SELECT status, count(*) AS n FROM marketing_posts WHERE substr(COALESCE(post_on, week_on), 1, 4) = ? GROUP BY status", String(y)),
    q("SELECT count(*) AS n FROM newsletters"), q('SELECT count(*) AS n FROM campaign_emails'), q("SELECT count(*) AS n FROM pages WHERE status = 'live'"),
    q("SELECT count(*) AS n FROM friends WHERE COALESCE(consent_text, '') <> ''"), q("SELECT count(*) AS n FROM organisations WHERE kind = 'agency'"),
  ]);
  return { y, plan: plan || {}, targets: planTargets(plan && plan.targets), campaigns, weeks, events, listings, costs: costs.map((c) => ({ ...c, months: parse(c.months, []) })), jobs, posts, letters: letters[0].n, emails: emails[0].n, pages: pages[0].n, friends: friends[0].n, agencies: agencies[0].n, income: await income(env, y), tally: await makeTallies(env, y) };
}

const table = (head, rows, cls = 'st') => `<table class="${cls}"><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr${r.total ? ' class="tot"' : ''}>${(r.cells || r).map((c, i) => `<td data-l="${esc(head[i])}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const ul = (a) => `<ul>${a.filter(Boolean).map((x) => `<li>${x}</li>`).join('')}</ul>`;
const p = (t) => (t ? `<p>${t}</p>` : '');
const para = (t) => String(t || '').split(/\n{2,}/).map((x) => (x.trim() ? `<p>${esc(x.trim()).replace(/\n/g, '<br>')}</p>` : '')).join('');

// Builds the chosen sections. us: the full version. Returns the sections and what was left out of the shared one.
function build(D, us, mask) {
  const left = [], keep = sharer(mask, left), t = (v, where) => esc(us ? String(v || '').trim() : keep(v, where)), out = {}, T = D.targets, tl = D.tally;
  const planned = D.costs.filter((c) => c.state === 'planned' && sum(c.months)), ideas = D.costs.filter((c) => c.state !== 'planned' && sum(c.months)), total = sum(planned.map((c) => sum(c.months)));
  const named = (n) => { const m = mask(n) || ''; return !bad(n) && !HIDDEN_MARKS.some((k) => m.includes(k)); };

  const goals = T.targets.filter((x) => x.target > 0), nights = (x) => (x.counts === 'house' ? (x.target === 1 ? 'week' : 'weeks') : x.target === 1 ? 'retreat' : 'retreats');
  const inShort = [goals.length && `In ${D.y} we want to book ${list(['retreats', 'house'].map((k) => { const n = sum(goals.filter((x) => (x.counts === 'house') === (k === 'house')).map((x) => x.target)); return n && `${num(n)} ${k === 'house' ? (n === 1 ? 'week' : 'weeks') + ' of whole-house rental' : n === 1 ? 'retreat' : 'retreats'}`; }).filter(Boolean))}.`, total && `Marketing is planned at ${eur(total)} for the year, before IVA.`].filter(Boolean).join(' ');
  const aim = t(D.plan.aim, 'The aim');
  out.short = p(aim) + p(inShort) + (us && D.plan.notes ? `<h3>Notes</h3>${para(D.plan.notes)}` : '');

  if (goals.length) {
    const s = tl.sums(T), src = T.sources.filter((x) => x.expected > 0), got = tl.bySource(T);
    out.targets = table(['What', 'Target', 'Booked so far', 'Book by'], goals.map((x) => { const y = tl.tally(x); return [t(x.name, 'Targets') || 'Target', `${num(x.target)} ${nights(x)}`, num(y.booked) + (y.held ? `, and ${num(y.held)} on hold` : '') + (us && y.all.length ? `<br><small>${y.all.map((b) => esc(b.title)).join(', ')}</small>` : ''), x.by ? day(x.by) : '']; }))
      + (s.need ? p(`We expect one retreat booking for every ${num(T.enquiries.rate)} enquiries. ${s.want} new ${s.want === 1 ? 'retreat needs' : 'retreats need'} about ${s.need}. We have ${s.have} so far${s.find ? `, so there are ${s.find} still to find${T.enquiries.by ? ` by ${day(T.enquiries.by)}` : ''}` : ''}.`) : '')
      + (src.length ? table(us ? ['Where they should come from', 'New enquiries', 'Received', 'What we do'] : ['Where they should come from', 'New enquiries'], src.map((x) => [t(x.name, 'Where enquiries come from') || 'Another source', num(x.expected), ...(us ? [got.n[T.sources.indexOf(x)], esc(x.what || '')] : [])])) : '')
      + (us && T.enquiries.note ? para(T.enquiries.note) : '');
  }
  const I = D.income;
  if (I) {
    const about = (n) => eur(Math.round(n / 100) * 100), line = (l, a, tot) => ({ total: tot, cells: [l, ...a] }), one = I.labels.length === 1;
    const lone = I.labels.map((_, i) => { const l = I.rows.filter((r) => r.e[i] > 0); return !us && l.length === 1 && l[0].n[i] === 1; }); // the total would be one booking's price
    const says = { Low: 'Low is a careful year', Middle: 'Middle is this plan’s targets', High: 'High is if more comes in than we plan for' };
    out.income = p(`What bookings could bring in during ${D.y}, before IVA and before any costs.${one ? '' : ` ${I.labels.map((l) => says[l]).join('. ')}.`}${I.booked ? ' Everything already booked is included.' : ''}`)
      + table(['How many', ...I.labels], [...I.rows.map((r) => line((us || named(r.name) ? esc(r.name) : 'Other bookings') + r.unit, r.n.map(num))), line('Estimated income', I.total.map((n, i) => (lone[i] ? 'Not shown' : us ? eur(n) : about(n))), true)], 'q')
      + (us ? table(['Money', ...I.labels], [...I.rows.filter((r) => r.e.some((n) => n > 0)).map((r) => line(esc(r.name), r.e.map(eur))), line('Money in', I.total.map(eur), true), line('Booking costs', I.cost.map(eur)), line('Running costs', I.labels.map(() => eur(I.running))), line('What’s left', I.total.map((n, i) => eur(n - I.cost[i] - I.running)), true), line('Left without the retainer and travel', I.total.map((n, i) => eur(n - I.cost[i] - I.running + I.own)))], 'q') + p('The same figures as Projections.') : '');
    if (!us) left.push({ where: 'Estimated income', text: 'The money for each type, and our costs', why: 'It could show the price of a single booking' });
  }
  if (D.campaigns.length) {
    const live = D.campaigns.filter((c) => us || (c.status !== 'idea' && c.purpose));
    for (const c of us ? [] : D.campaigns) if (!live.includes(c)) left.push({ where: 'Campaigns', text: c.name, why: c.purpose ? 'It’s still an idea' : 'It has nothing chosen under “What it is for”, so it looks like our own work' });
    out.campaigns = !live.length ? '' : us ? live.map((c) => `<div class="card"><h3>${esc(c.name)} <small>${esc(cap(c.status))}, ${span(c.starts_on, c.ends_on)}</small></h3>${ul([c.audience && `<b>Who it’s for:</b> ${esc(c.audience)}`, c.offer && `<b>Offer, or what we ask:</b> ${esc(c.offer)}`, c.aim && `<b>Aim:</b> ${esc(c.aim)}`, c.notes && `<b>Notes:</b> ${esc(c.notes).replace(/\n/g, '<br>')}`])}${D.jobs.some((j) => j.campaign_id === c.id) ? `<h4>Jobs</h4>${ul(D.jobs.filter((j) => j.campaign_id === c.id).map((j) => `${esc(j.title)}${j.who ? ` (${esc(j.who)})` : ''}${j.due_on ? `, by ${day(j.due_on)}` : ''}${j.done ? ' <b>Done</b>' : ''}`))}` : ''}</div>`).join('')
      : table(['Campaign', 'When', 'Who it’s for', 'Aim'], live.map((c) => [t(c.name, 'Campaigns') || 'A campaign', span(c.starts_on, c.ends_on), t(c.audience, c.name), t(c.aim, c.name)]));
  }
  const KIND = { festival: 'Festival', retreat: 'Retreat', day_event: 'Day event', holistic_holiday: 'Holistic Holidays', private: 'Private' };
  const ev = D.events.filter((e) => us || (e.kind !== 'private' && e.status !== 'idea'));
  out.events = ev.length ? table(['Date', 'Event', 'Type', 'Status'], ev.map((e) => [span(e.starts_on, e.ends_on), esc(us || e.is_public || named(e.title_en) ? e.title_en : KIND[e.kind] || 'Event'), esc(e.series || KIND[e.kind] || cap(String(e.kind || '').replace(/_/g, ' '))), esc(cap(e.status)) + (e.is_public && e.status === 'confirmed' && e.price_note && !bad(e.price_note) ? `<br><small>${esc(e.price_note)}</small>` : '')])) + (ev.some((e) => e.status === 'planned') ? p('Planned events may still change.') : '') : '';

  const L = (kind, ...st) => D.listings.filter((x) => (x.kind === 'press') === (kind === 'press') && st.includes(x.status)), names = (a) => a.map((x) => esc(x.platform) + (us && x.cost_eur ? ` (${eur(x.cost_eur)}${x.cost_period === 'year' ? ' a year' : ''}${x.renews_on ? `, renews ${day(x.renews_on, 1)}` : ''})` : '')).join(', '), line = (l, a) => a.length && `<b>${l}:</b> ${names(a)}`;
  const talks = [...L('listing', 'approached'), ...L('press', 'approached')], rows = [line('Live now', L('listing', 'live')), line('Applied', L('listing', 'applied')), line('To try', L('listing', 'to_try')), us && line('Expired', L('listing', 'expired')), us && line('Blocked', L('listing', 'blocked')), line('Press and promotion, live', L('press', 'live')), line('Press to approach', L('press', 'to_try')), talks.length && (us ? line('In touch with', talks) : `<b>In touch with:</b> ${talks.length} more`), us && D.agencies && `<b>Agencies in La Casera:</b> ${D.agencies}`].filter(Boolean);
  out.agents = rows.length ? ul(rows) : '';
  if (!us && talks.length) left.push({ where: 'Agents, listings and press', text: `The names of ${talks.length} we are in touch with`, why: 'Names of agents and contacts' });

  const posts = sum(D.posts.map((x) => x.n)), up = sum(D.posts.filter((x) => x.status === 'posted').map((x) => x.n));
  out.channels = ul([D.pages && `<b>Website:</b> ${D.pages} pages written. It’s where every other channel sends people.`, (posts || D.weeks.some((w) => w.social_focus)) && `<b>Social media:</b> ${posts ? `${posts} ${posts === 1 ? 'post' : 'posts'} in the plan${up ? `, ${up} already up` : ''}. ` : ''}${D.weeks.some((w) => w.social_focus) ? 'Each week has one theme, shown in the calendar.' : ''}`, D.emails && `<b>Personal emails:</b> ${D.emails} written for people who have asked about the Finca.`, `<b>Newsletters:</b> these only go to people who said yes.${us ? ` ${D.friends} so far.` : ''}${D.letters ? ` ${D.letters} written.` : ''}`]);

  if (total || ideas.length) {
    // Small costs that come every month go on one line. A cost with a name in it is never named in the shared version.
    const monthly = us ? [] : planned.filter((c) => !c.source && c.months.filter(Boolean).length >= 10), rest = planned.filter((c) => !monthly.includes(c)), other = us ? [] : rest.filter((c) => !named(c.name)), Q = (m) => [0, 3, 6, 9].map((i) => sum(m.slice(i, i + 3)));
    const row = (name, cs, tot) => { const q = [0, 1, 2, 3].map((i) => sum(cs.map((c) => Q(c.months)[i]))); return { total: tot, cells: [name, ...q.map(eur), `<b>${eur(sum(q))}</b>`] }; };
    const tools = monthly.map((c) => c.name).filter(named);
    out.costs = (total ? table(['Cost', 'Jan to Mar', 'Apr to Jun', 'Jul to Sep', 'Oct to Dec', 'Year'], [...(monthly.length ? [row(`Regular monthly costs${tools.length ? `, such as ${esc(list(tools.slice(0, 3)))}` : ''}`, monthly)] : []), ...rest.filter((c) => !other.includes(c)).map((c) => row(esc(c.name.replace(/\s*\((retreat )?plan\)/i, '')), [c])), ...(other.length ? [row('Other marketing costs', other)] : []), row('Total', planned, true)], 'q') + p('All before IVA. Commission isn’t shown, because it is only paid when a booking comes in.') : '')
      + (ideas.length ? p(`<b>Ideas, not in the total:</b> ${list(ideas.map((c) => `${us || named(c.name) ? esc(c.name) : 'one more idea'} (${eur(sum(c.months))})`))}.`) : '');
    if (!us && [...monthly, ...other, ...ideas].some((c) => !named(c.name))) left.push({ where: 'What it costs', text: `The names of ${[...monthly, ...other, ...ideas].filter((c) => !named(c.name)).length} costs. Their amounts are still counted`, why: 'They may hold a name' });
  }
  const wk = D.weeks.map((w) => [day(w.week_on), t(w.main_job, `Week of ${day(w.week_on)}`), t(w.social_focus, `Week of ${day(w.week_on)}`)]).filter((r) => r[1] || r[2]);
  out.calendar = wk.length ? table(['Week of', 'Main job', 'Social media theme'], wk) : '';
  out.measure = D.campaigns.length || goals.length ? `<p>We’ll look every week at:</p>${ul(['website visits and forms filled in', 'new enquiries, and where they came from', 'how quickly we reply', 'proposals sent and deposits paid', 'what each enquiry and booking cost'])}` : '';
  // The newsletter line alone, or events and listings, don't make a plan.
  if (!D.campaigns.length && !goals.length && !D.weeks.length && !aim) return { out: {}, left: [] };
  if (!us) {
    if (D.plan.notes) left.push({ where: 'The plan in short', text: 'Your notes on the plan', why: 'Notes are only in For us' });
    if (D.campaigns.some((c) => c.offer || c.notes)) left.push({ where: 'Campaigns', text: 'The offers, notes and jobs, with who to contact', why: 'Offers and names are only in For us' });
  }
  return { out, left };
}

const CSS = `*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}body{margin:0;background:#FBF8EF;color:#191919;font:16px/1.55 Figtree,system-ui,sans-serif}.w{max-width:860px;margin:0 auto;padding:0 24px}
header{background:#A73E46;color:#FBF8EF;border-bottom:8px solid #F0A33A;padding:34px 0 30px}header .w{display:flex;gap:22px;align-items:center}header img{width:76px;height:76px;background:#FBF8EF;border-radius:50%}h1,h2{font-family:'Cinzel Decorative',Georgia,serif;font-weight:400;line-height:1.15;margin:0}h1{font-size:34px}header p{margin:8px 0 0;color:#F1DDA9}
.priv{background:#191919;color:#fff;text-align:center;font-weight:700;padding:7px 12px;letter-spacing:.04em}section{padding:30px 0 4px}h2{font-size:25px;color:#A73E46;margin-bottom:14px}h3{font-size:17px;margin:18px 0 8px}h3 small,td small{font-weight:400;color:#4a4a42;font-size:13px}h4{margin:12px 0 4px;font-size:14px}p{margin:0 0 12px}ul{margin:0 0 12px;padding-left:20px}li{margin:4px 0}
table{width:100%;border-collapse:collapse;margin:0 0 16px;font-size:15px}th{background:#3B4E3E;color:#fff;text-align:left;font-weight:600;padding:8px 10px;font-size:14px}td{border-bottom:1px solid #ddd3b4;padding:8px 10px;vertical-align:top}.tot td{background:#F1DDA9;font-weight:700}.q td:not(:first-child),.q th:not(:first-child){text-align:right;white-space:nowrap}.card{border:1px solid #ddd3b4;border-left:4px solid #F0A33A;border-radius:8px;padding:4px 16px 8px;margin:0 0 14px;background:#fff}
footer{margin:26px 0 40px;padding-top:14px;border-top:1px solid #ddd3b4;font-size:13px;color:#4a4a42}.bar{position:sticky;top:0;z-index:5;background:#fff;border-bottom:1px solid #ddd3b4}.bar .w{display:flex;justify-content:space-between;align-items:center;gap:12px;padding-top:10px;padding-bottom:10px;max-width:860px}.bar a{color:#A73E46}.bar button{font:600 15px Figtree,system-ui,sans-serif;background:#A73E46;color:#fff;border:0;border-radius:999px;padding:10px 20px;cursor:pointer}
@media screen and (max-width:640px){h1{font-size:26px}header img{width:56px;height:56px}.st thead{display:none}.st,.st tbody,.st tr,.st td{display:block}.st tr{border:1px solid #ddd3b4;border-radius:10px;background:#fff;margin:0 0 10px;padding:6px 0}.st td{border:0;padding:4px 14px}.st td:empty{display:none}.st td:first-child{font-weight:700}.st td:not(:first-child):before{content:attr(data-l) ': ';color:#4a4a42;font-size:13px}.q{font-size:12px}.q th,.q td{padding:7px 4px;font-size:12px}.q th:not(:first-child){white-space:normal}}
@media print{@page{size:A4;margin:14mm 13mm}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{background:#fff;font-size:11pt;line-height:1.42}.bar{display:none}.w{max-width:none;padding:0}header{border-radius:8px;padding:20px 22px}h1{font-size:25pt}section{padding:14px 0 0}h2{font-size:17pt;margin-bottom:9px}table{font-size:9.5pt}th{font-size:9pt}thead{display:table-header-group}tr{break-inside:avoid}tbody tr:last-child{break-before:avoid}ul li:first-child{break-before:avoid}h2,h3,h4{break-after:avoid}.card{background:none}}`;

export async function exportRoutes({ env, url, parts, email, layout }) {
  const y = /^20\d\d$/.test(url.searchParams.get('year') || '') ? Number(url.searchParams.get('year')) : new Date().getUTCFullYear() + (new Date().getUTCMonth() === 11 ? 1 : 0);
  const us = url.searchParams.get('for') === 'us', D = await gather(env, y), mask = us ? (s) => s : await maskFor(env), { out, left } = build(D, us, mask);
  const has = SECTIONS.filter(([k]) => out[k]), asked = url.searchParams.getAll('s'), on = has.filter(([k]) => !asked.length || asked.includes(k));
  const made = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Madrid' });
  if (parts[3] === 'page') {
    return html(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Finca La Lola marketing plan ${y}${us ? ' (private)' : ''}</title>${FONTS}<style>${CSS}</style></head><body>
<div class="bar"><div class="w"><a href="/admin/marketing/export?year=${y}${us ? '&for=us' : ''}">‹ Change what’s in it</a><button type="button" onclick="print()">Print or save as PDF</button></div></div>
${us ? '<div class="priv">Private: for Finca La Lola only</div>' : ''}<header><div class="w"><img src="/logo-160.png" alt=""><div><h1>Marketing plan ${y}</h1><p>Finca La Lola, Archidona. ${made}.</p></div></div></header>
<main class="w">${on.map(([k, l]) => `<section><h2>${esc(l)}</h2>${out[k]}</section>`).join('')}<footer>Made on ${made}. Figures are estimates before IVA and may change.${us ? ' Private: please don’t pass this on.' : ''}</footer></main></body></html>`);
  }
  const tab = (k, l, x) => `<a class="btn2${(k === 'us') === us ? ' on' : ''}" href="/admin/marketing/export?year=${y}&for=${k}"${(k === 'us') === us ? ' aria-current="page"' : ''}><b>${l}</b><span>${x}</span></a>`;
  return layout('Export the plan', 'marketing', email, `<style>.xv{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:12px;margin:0 0 16px}.xv a{display:flex;flex-direction:column;align-items:flex-start;gap:3px;border-radius:12px;padding:14px 18px;text-align:left}.xv a span{font-size:13px;font-weight:400;white-space:normal}.xv a.on{background:#3B4E3E;color:#fff;border-color:#3B4E3E}.xs{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:8px 18px;margin:0 0 18px}.xs label{display:flex;gap:9px;align-items:center;min-height:34px}.xs input{width:19px;height:19px}.xl{margin:0;padding:0;list-style:none}.xl li{border-top:1px solid #e6e0c8;padding:9px 0}.xl small{display:block;color:#4a4a42;font-size:13px}</style>
${backLink(`/admin/marketing?year=${y}`, 'Marketing plan')}
<div class="top"><div><h1>Export the ${y} plan</h1><p class="lead">A clean copy of the plan, made from what’s here now. Nothing is sent to anyone.</p></div></div>
<nav class="xv" aria-label="Who it is for">${tab('share', 'To share', 'No prices, offers, commission or names')}${tab('us', 'For us', 'Everything, marked Private')}</nav>
${has.length ? `<form class="panel" method="get" action="/admin/marketing/export/page"><input type="hidden" name="year" value="${y}"><input type="hidden" name="for" value="${us ? 'us' : 'share'}"><h2 style="margin:0 0 10px">What to put in</h2><div class="xs">${has.map(([k, l]) => `<label><input type="checkbox" name="s" value="${k}" checked> ${esc(l)}</label>`).join('')}</div><button class="btn" type="submit">Open it</button>${out.targets ? '' : `<p class="sm" style="font-size:13px;margin:12px 0 0">There are no targets for ${y} yet. Add them in <a href="/admin/marketing?year=${y}#targets">Targets</a> and they’ll show here.</p>`}${out.income ? '' : `<p class="sm" style="font-size:13px;margin:12px 0 0">Estimated income is left out, because <a href="/admin/finances/projections?year=${y}">Projections</a> has no version marked Low, Middle or High for ${y}.</p>`}</form>` : `<section class="panel"><p style="margin:0">There is nothing in the ${y} plan yet.</p></section>`}
${us || !has.length ? '' : `<section class="panel"><h2 style="margin:0 0 6px">Left out of this version</h2><p class="lead" style="margin:0 0 8px">Have a quick look before you share it. To put a line back, reword it in the plan without the price or the name.</p><ul class="xl">${left.map((l) => `<li><b>${esc(l.where)}:</b> ${esc(l.text)}<small>${esc(l.why)}</small></li>`).join('')}</ul></section>`}`);
}
