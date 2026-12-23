// Finances: the picture of a year, all the lines behind it, suppliers, an import for a prepared year, and an export.
// Every figure is before IVA unless it says otherwise. Transfers, deposits held, unexplained money in and lines set aside are never counted.
import { esc, html, redirect } from './lib.js';
import { ensureOrganisation } from './bookings.js';
import { backLink, popup, rowAttrs, rowLink, tabBar } from './ui.js';
import { storeFile, safeName, mimeFor, threadHtml, THREAD_CSS, readZip } from './correspondence.js';
import { num } from './projects.js';
import { campaignOptions } from './plan.js';
import { runningPage, runningPost } from './running.js';
import { projectionsPage, projectionsPost } from './projections.js';

export const GROUPS = [['event', 'Event or stay cost'], ['house', 'House running'], ['setup', 'House set-up (one-off)'], ['marketing', 'Marketing'], ['retainer', "Jordan's retainer"], ['travel', 'Travel'], ['admin', 'Admin'], ['development', 'Development']];
const ALL_GROUPS = [['income', 'Money in'], ...GROUPS];
const RUNNING = ['house', 'setup', 'marketing', 'retainer', 'travel', 'admin'];
const TYPES = [['out', 'Money out'], ['in', 'Money in'], ['transfer', 'Transfer between our own accounts'], ['deposit', 'Deposit held'], ['unexplained', 'Unexplained money in'], ['aside', 'Set aside (not counted)']];
const COMPANIES = [['OR', 'Osiris Retreats'], ['OE', 'Osiris Educational'], ['OE to OR', 'Osiris Educational to Osiris Retreats']];
// Categories used before Finances had groups: [group, name].
const OLD = { rental: ['event', 'House rental'], stay: ['event', 'Stays'], 'venue hire': ['event', 'Venue hire'], events: ['event', 'Events and tickets'], retreats: ['event', 'Our retreats'], running: ['house', 'Running the house'], staff: ['house', 'Staff and helpers'], marketing: ['marketing', 'Marketing and listings'], 'platform fees': ['event', 'Platform fees'], suppliers: ['event', 'Event suppliers'], admin: ['admin', 'Admin and professional'], travel: ['travel', 'Travel'], development: ['development', 'Development (land)'], other: ['admin', 'Other'] };
const RENTALS = 'House rentals';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const today = () => new Date().toISOString().slice(0, 10);
const label = (list, k) => (list.find((x) => x[0] === k) || [k, k || ''])[1];
const opts = (list, v) => list.map(([k, l]) => `<option value="${esc(k)}"${String(k) === String(v ?? '') ? ' selected' : ''}>${esc(l)}</option>`).join('');
const fmt = (d) => { if (!d) return 'No date'; const x = new Date(String(d).slice(0, 10) + 'T12:00:00Z'); return isNaN(x) ? d : x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); };
const money = (n, dp) => { const v = Number(n) || 0, a = Math.abs(v).toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp }); return (v < 0 && /[1-9]/.test(a) ? '−' : '') + '€' + a; };
const eur = (n) => money(n, 0), eur2 = (n) => money(n, 2);
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const sum = (list, f = (r) => r.net) => list.reduce((a, r) => a + f(r), 0);
const all = async (env, sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;

const CSS = `<style>
.yr{display:flex;gap:6px;align-items:center}.yr select{font-size:18px;font-weight:700;padding:7px 10px}
.n{text-align:right!important;white-space:nowrap;font-variant-numeric:tabular-nums}.neg{color:#A73E46}.sm{font-size:13px;color:#4a4a42}
tr.tot td{font-weight:700;border-top:2px solid #cfc8a6}tr.big td{font-size:16px;font-weight:700;background:#f4efd8}
.two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:20px;align-items:start}.panel>h2{margin:0 0 8px}
.fin th.n{white-space:normal}.fin td.sm,.fin .sm{font-size:13px}.fin th{color:#FBF8EF}.fin .num{white-space:nowrap}.inv{white-space:nowrap}
@media(max-width:760px){.fin tr.big,.fin tr.tot{border-top:2px solid #cfc8a6;background:none}.fin tr.big td{background:none}}
</style>`;

// ---------- Reading ----------
export async function load(env) {
  const rows = await all(env, `SELECT m.*, e.title_en AS event_name, p.name AS project_name, b.title AS booking_name, b.kind AS booking_kind FROM money m
    LEFT JOIN events e ON e.id = m.event_id LEFT JOIN projects p ON p.id = m.project_id LEFT JOIN bookings b ON b.id = m.booking_id ORDER BY m.on_date, m.id`);
  const files = await all(env, 'SELECT id, money_id, filename, title, r2_key FROM files WHERE money_id IS NOT NULL');
  files.push(...await all(env, 'SELECT f.id, x.money_id, f.filename, f.title, f.r2_key FROM money_files x JOIN files f ON f.id = x.file_id'));
  const by = new Map();
  for (const f of files) { if (!by.has(f.money_id)) by.set(f.money_id, []); by.get(f.money_id).push(f); }
  for (const r of rows) {
    r.net = r2(r.amount_eur - (r.iva_eur || 0));
    r.year = String(r.on_date || '').slice(0, 4);
    r.files = by.get(r.id) || [];
    const old = OLD[r.category];
    r.cat = old && !r.grp ? old[1] : r.category || '';
    r.g = r.direction === 'in' ? 'income' : r.grp || (r.event_id ? 'event' : old ? old[0] : r.project_id ? 'development' : 'admin');
    r.act = r.event_id ? r.event_name || 'Deleted event' : r.activity || (['rental', 'stay'].includes(r.booking_kind) || ['rental', 'stay'].includes(r.category) ? RENTALS : r.booking_name || '');
    r.counts = r.type === 'normal';
    r.owed = r.counts && !r.paid && r.direction === 'out';
    r.coming = r.counts && !r.paid && r.direction === 'in';
    r.noInv = r.counts && r.direction === 'out' && r.net > 0 && !r.files.length;
  }
  return rows;
}
export function picture(rows) {
  const c = rows.filter((r) => r.counts);
  const g = Object.fromEntries(ALL_GROUPS.map(([k]) => [k, sum(c.filter((r) => r.g === k))]));
  const running = RUNNING.reduce((a, k) => a + g[k], 0);
  const before = g.income - g.event - running;
  return { g, running, before, after: before - g.development };
}

const tabs = (on, y) => tabBar('Finances', on, [['year', `/admin/finances?year=${y}`, 'The year'], ['running', `/admin/finances/running?year=${y}`, 'Running Costs'], ['projections', `/admin/finances/projections?year=${y}`, 'Projections'], ['suppliers', `/admin/finances/suppliers?year=${y}`, 'Suppliers'], ['lines', `/admin/finances/lines?year=${y}`, 'All lines']]);
function yearPicker(rows, y, path, withAll) {
  const now = today().slice(0, 4);
  const years = [...new Set([...rows.map((r) => r.year).filter((v) => /^\d{4}$/.test(v)), now, String(Number(now) + 1), ...(y === 'all' ? [] : [y])])].sort();
  const i = years.indexOf(y);
  const step = (v, a, l) => (v ? `<a class="btn2" href="${path}?year=${v}" aria-label="${l}">${a}</a>` : '');
  return `<form class="yr" method="get" action="${path}">${step(years[i - 1], '‹', 'Year before')}<select name="year" aria-label="Year" onchange="this.form.submit()">${opts([...years.map((v) => [v, v]), ...(withAll ? [['all', 'All years']] : [])], y)}</select>${i >= 0 ? step(years[i + 1], '›', 'Year after') : ''}</form>`;
}

const invLinks = (r) => (r.files.length ? r.files.map((f) => `<span class="inv"><a href="/admin/file/${f.id}" target="_blank" rel="noopener" title="${esc(f.title || f.filename || 'Invoice')}">Open</a> · <a href="/admin/file/${f.id}?download=1">Download</a></span>`).join('<br>') : r.direction === 'out' && r.counts ? '<span class="sm">None</span>' : '');
const flags = (r) => [r.owed ? '<span class="chip check">Not paid</span>' : '', r.coming ? '<span class="chip check">Not received</span>' : '', r.check_note ? `<span class="chip check" title="${esc(r.check_note)}">To check</span>` : '', r.counts ? '' : `<span class="chip hid">${esc(label(TYPES, r.type))}</span>`].filter(Boolean).join(' ');
const lineSub = (r, who = true) => [...new Set([who ? r.organisation : '', r.act, r.project_name].filter(Boolean))].join(' · ');
const linePop = (r) => popup({ id: r.id, title: r.description || '(no description)', sub: r.organisation || '', pills: r.owed || r.coming ? flags(r) : `${r.counts ? '<span class="chip pub">' + (r.direction === 'in' ? 'Received' : 'Paid') + '</span> ' : ''}${flags(r)}`, href: `/admin/finances/${r.id}`, open: 'Open the line', notes: r.notes, rows: [['Date', esc(fmt(r.on_date))], ['Group', r.counts ? esc(label(ALL_GROUPS, r.g)) : ''], ['Category', esc(r.cat || '')], ['Event or stay', esc(r.act || '')], ['Project', r.project_id ? `<a href="/admin/projects/${r.project_id}">${esc(r.project_name || 'See the project')}</a>` : ''], [r.direction === 'in' ? 'In, before IVA' : 'Out, before IVA', eur2(r.net)], ['IVA', r.iva_eur ? eur2(r.iva_eur) : ''], ['With IVA', eur2(r.amount_eur)], ['Company', esc(label(COMPANIES, r.company))], ['Account', esc(r.account || '')], ['Invoice number', esc(r.invoice_no || '')], ['Invoice', invLinks(r)], ['On the statement', esc(r.statement_text || '')], ['To check', esc(r.check_note || '')]] });
// The same table everywhere. heads: a name, or [name, 'n'] for figures. rows: { pop, href, name, sub, cells, cls }; a row with a pop opens its pop-up.
function table(heads, rows, empty = 'Nothing yet.') {
  const H = heads.map((h) => (Array.isArray(h) ? h : [h, '']));
  return `<div class="tablebox"><table class="list fin"><thead><tr>${H.map(([h, c]) => `<th${c ? ` class="${c}"` : ''}>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr${r.pop ? rowAttrs(r.pop) : ''}${r.cls ? ` class="${r.cls}"` : ''}${r.find ? ` data-n="${esc(r.find)}"` : ''}><td>${r.pop ? rowLink(r.pop, r.href, r.name) : `<b>${esc(r.name)}</b>`}${r.tag ? ' ' + r.tag : ''}${r.sub ? `<span class="sub">${esc(r.sub)}</span>` : ''}</td>${r.cells.map((c, i) => `<td${H[i + 1][1] ? ` class="${H[i + 1][1]}"` : ''} data-l="${esc(H[i + 1][0])}">${c}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${H.length}">${esc(empty)}</td></tr>`}</tbody></table></div>`;
}
const linesTable = (list, { who = true } = {}) => table(['What for', 'Date', 'Category', ['In', 'n'], ['Out', 'n'], ['IVA', 'n sm'], 'Invoice'], list.map((r) => ({ pop: r.id, href: `/admin/finances/${r.id}`, name: r.description || '(no description)', tag: flags(r), sub: lineSub(r, who), cells: [`<span class="num">${esc(fmt(r.on_date))}</span>`, `<span class="sm">${[r.counts ? label(ALL_GROUPS, r.g) : '', r.cat].filter(Boolean).map(esc).join('<br>')}</span>`, r.direction === 'in' ? eur2(r.net) : '', r.direction === 'out' ? eur2(r.net) : '', r.iva_eur ? eur2(r.iva_eur) : '', invLinks(r)] })), 'No lines.');
// Inside a pop-up: the biggest lines, each of which opens its own summary.
const biggest = (list, n = 8) => [...list].sort((a, b) => Math.abs(b.net) - Math.abs(a.net)).slice(0, n);
const someLines = (list, n = 8) => { const big = biggest(list, n); return `<div><h3>${list.length > n ? `The ${n} biggest of ${list.length} lines` : plural(list.length, 'line')}</h3>${table(['What for', 'Date', ['Before IVA', 'n']], big.map((r) => ({ pop: r.id, href: `/admin/finances/${r.id}`, name: r.description || r.organisation || '(no description)', tag: flags(r), sub: lineSub(r), cells: [`<span class="num">${esc(fmt(r.on_date))}</span>`, eur2(r.net)] })))}</div>`; };
// Totals by category, biggest first.
const byCat = (list, f = (r) => r.cat || 'No category') => { const k = [...new Set(list.map(f))].map((n) => [n, sum(list.filter((r) => f(r) === n)), list.filter((r) => f(r) === n).length]).sort((a, b) => b[1] - a[1]); return k; };
const catTable = (list, f, title = 'What it’s made of') => { const k = byCat(list, f); return k.length > 1 ? `<div><h3>${title}</h3>${table(['Category', ['Lines', 'n'], ['Before IVA', 'n']], k.map(([n, t, c]) => ({ name: n, cells: [c, eur(t)] })))}</div>` : ''; };

// ---------- Routes ----------
export async function financesRoutes({ env, request, url, parts, method, email, layout }) {
  const id = parts[2], sub = parts[3];
  // Old addresses keep working.
  if (parts[1] === 'money') {
    if (method !== 'GET') return html('This page has moved to Finances. Go back and reload.', 410);
    return redirect(id ? `/admin/finances/${id}` : url.search ? `/admin/finances/lines${url.search}` : '/admin/finances');
  }
  if (id === 'import') return importPage({ env, request, url, parts, method, email, layout });
  if (id === 'running' && method === 'POST') return runningPost({ env, request, sub });
  if (id === 'projections' && method === 'POST') return projectionsPost({ env, request, sub });
  if (id === 'suppliers' && method === 'POST') {
    const f = await request.formData();
    const from = String(f.get('from') || '').trim(), to = String(f.get('to') || '').trim();
    if (from && to) await env.DB.prepare('UPDATE money SET organisation = ? WHERE organisation = ?').bind(to, from).run();
    return redirect(`/admin/finances/suppliers?year=${encodeURIComponent(String(f.get('year') || ''))}&saved=1`);
  }
  if (id && !['lines', 'running', 'projections', 'suppliers', 'export', 'new'].includes(id) && !/^\d+$/.test(id)) return html('Not found', 404);
  if (method === 'POST' && id) return saveLine({ env, request, id, sub, fileId: parts[4] });

  const rows = await load(env);
  const yq = url.searchParams.get('year') || '';
  if (id === 'lines') return linesPage(rows, url, email, layout);
  const y = /^\d{4}$/.test(yq) ? yq : today().slice(0, 4);
  if (id === 'running') return runningPage({ env, rows, y, url, email, layout, tabs: tabs('running', y), picker: yearPicker(rows, y, '/admin/finances/running'), css: CSS });
  // Projections look ahead, so they open on next year from October.
  if (id === 'projections') { const py = yq === y ? y : String(Number(y) + (new Date().getMonth() >= 9 ? 1 : 0)); return projectionsPage({ env, y: py, url, email, layout, tabs: tabs('projections', py), picker: yearPicker(rows, py, '/admin/finances/projections'), css: CSS }); }
  if (id === 'suppliers') return suppliersPage(env, rows, yq === 'all' ? 'all' : y, url, email, layout);
  if (id === 'export') return exportYear(env, rows.filter((r) => r.year === y), y, url.searchParams.get('zip') === '1');
  if (id) return linePage(env, rows, id, url, email, layout);
  return yearPage(rows, y, email, layout);
}

function yearPage(rows, y, email, layout) {
  const mine = rows.filter((r) => r.year === y), last = String(Number(y) - 1);
  const prevRows = rows.filter((r) => r.year === last && r.counts);
  const P = picture(mine), Q = prevRows.length ? picture(prevRows) : null;
  const c = mine.filter((r) => r.counts);
  const lk = (o) => '/admin/finances/lines?' + new URLSearchParams({ year: y, ...o });
  const neg = (n) => (Math.round(n) < 0 ? ' neg' : '');
  const evMk = sum(c.filter((r) => r.g === 'event' && /^marketing/i.test(r.cat)));

  // Every line that can be opened from this page has one summary, whichever table it is opened from.
  const seen = new Map(), use = (l, n) => { (n ? biggest(l, n) : l).forEach((r) => seen.set(r.id, r)); return l; }, pops = [];
  const ev$ = (r) => r.g === 'income' ? 'Money in' : label(ALL_GROUPS, r.g);
  const row = (l, k, note = '') => {
    const list = use(c.filter((r) => r.g === k), 8), href = lk({ group: k }), was = Q ? Q.g[k] : null;
    pops.push(popup({ id: 'g-' + k, title: l, sub: `${y}, before IVA`, wide: true, href, open: 'See every line', rows: [[y, eur(P.g[k])], [last, Q ? eur(was) : ''], ['Change', Q && was ? `${P.g[k] >= was ? 'Up' : 'Down'} ${eur(Math.abs(P.g[k] - was))}` : ''], ['Average a month', eur(P.g[k] / 12)], ['Not paid yet', sum(list.filter((r) => r.owed)) ? eur(sum(list.filter((r) => r.owed))) : ''], ['Not received yet', sum(list.filter((r) => r.coming)) ? eur(sum(list.filter((r) => r.coming))) : '']], body: catTable(list) + someLines(list) }));
    return { pop: 'g-' + k, href, name: l, sub: note, cells: [eur(P.g[k]), ...(Q ? [eur(Q.g[k])] : [])] };
  };
  const tot = (l, a, b, cls = 'tot') => ({ name: l, cls, cells: [`<span class="${neg(a).trim()}">${eur(a)}</span>`, ...(Q ? [eur(b)] : [])] });
  const pic = `<section class="panel"><h2>Where the money went</h2>${table(['Before IVA', [y, 'n'], ...(Q ? [[last, 'n sm']] : [])], [row('Money in', 'income'), row('Events and stays, direct costs', 'event'), row('House running', 'house'), row('House set-up (one-off)', 'setup'), row('Marketing', 'marketing', evMk ? `${eur(P.g.marketing + evMk)} with event marketing included` : ''), row("Jordan's retainer", 'retainer'), row('Travel', 'travel'), row('Admin', 'admin'), tot('Result before development', P.before, Q && Q.before), row('Development', 'development'), tot('Result after development', P.after, Q && Q.after, 'big')])}</section>`;

  const names = [...new Set(c.filter((r) => r.g === 'income' || r.g === 'event').map((r) => r.act || ''))];
  const ev = names.map((n) => { const l = c.filter((r) => (r.act || '') === n && (r.g === 'income' || r.g === 'event')); const i = sum(l.filter((r) => r.g === 'income')), o = sum(l.filter((r) => r.g === 'event')); return { n, l, i, o, r: i - o }; }).sort((a, b) => b.r - a.r);
  const evRows = ev.map((e, x) => {
    const name = e.n || 'Not linked to an event', href = lk({ activity: e.n || 'none' }), id = (e.l.find((r) => r.event_id) || {}).event_id; use(e.l, 8);
    pops.push(popup({ id: 'e-' + x, title: name, sub: `${y}, before IVA`, pills: `<span class="chip ${e.r < -0.5 ? 'check' : 'pub'}">${e.r < -0.5 ? 'Loss' : 'Profit'}</span>`, wide: true, href, open: 'See every line', rows: [['Money in', eur(e.i)], ['Direct costs', eur(e.o)], ['Result', eur(e.r)], ['Kept from each €100', e.i > 0 && e.r > 0 ? eur(e.r / e.i * 100) : ''], ['Event', id ? `<a href="/admin/events/${id}">Open the event</a>` : '']], notes: e.n === RENTALS ? 'Cleaning and Mercedes are in House running.' : '', body: catTable(e.l.filter((r) => r.g === 'event'), undefined, 'What it cost') + someLines(e.l) }));
    return { pop: 'e-' + x, href, name, sub: e.n === RENTALS ? 'Cleaning and Mercedes are in House running' : '', cells: [eur(e.i), eur(e.o), `<b class="${neg(e.r).trim()}">${eur(e.r)}</b>`] };
  });
  const evAll = P.g.income - P.g.event;
  const events = `<section class="panel"><h2>Events & stays: profit or loss</h2>${table(['Event or stay', ['Money in', 'n'], ['Direct costs', 'n'], ['Result', 'n']], [...evRows, ...(ev.length ? [{ name: 'All events and stays', cls: 'tot', cells: [eur(P.g.income), eur(P.g.event), `<span class="${neg(evAll).trim()}">${eur(evAll)}</span>`] }] : [])])}${ev.length ? '<p class="sm" style="margin:8px 0 0">Marketing for an event counts in that event.</p>' : ''}</section>`;

  const dev = c.filter((r) => r.g === 'development');
  const pj = [...new Set(dev.map((r) => r.project_id || 0))].map((k) => { const l = dev.filter((r) => (r.project_id || 0) === k); return { k, l, n: k ? l[0].project_name || 'Deleted project' : 'No project', t: sum(l) }; }).sort((a, b) => b.t - a.t);
  const projects = `<section class="panel"><h2>Development by project</h2>${table(['Project', ['Lines', 'n'], ['Before IVA', 'n']], [...pj.map((p) => {
    const href = p.k ? lk({ project: p.k }) : lk({ group: 'development' }), owe = sum(p.l.filter((r) => r.owed)), ever = p.k ? sum(rows.filter((r) => r.counts && r.direction === 'out' && r.project_id === p.k)) : p.t; use(p.l, 8);
    pops.push(popup({ id: 'p-' + p.k, title: p.n, sub: `${y}, before IVA`, wide: true, href, open: 'See every line', rows: [['Spent in ' + y, eur(p.t)], ['Spent in all years', Math.round(ever) !== Math.round(p.t) ? eur(ever) : ''], ['Not paid yet', owe ? eur(owe) : ''], ['Share of development', P.g.development ? Math.round(p.t / P.g.development * 100) + '%' : ''], ['Project', p.k ? `<a href="/admin/projects/${p.k}">Open the project</a>` : '']], body: catTable(p.l, (r) => r.organisation || 'No supplier recorded', 'Who was paid') + someLines(p.l) }));
    return { pop: 'p-' + p.k, href, name: p.n, cells: [p.l.length, eur(p.t)] };
  }), ...(pj.length ? [{ name: 'All development', cls: 'tot', cells: [dev.length, eur(P.g.development)] }] : [])])}</section>`;

  // Bills are chased whatever year they fall in; the other checks follow the year on screen.
  const owed = rows.filter((r) => r.owed), coming = mine.filter((r) => r.coming), chk = mine.filter((r) => r.check_note && r.type !== 'aside').sort((a, b) => b.net - a.net), noInv = c.filter((r) => r.noInv).sort((a, b) => b.net - a.net);
  const ask = (title, list, head, side, note, all = '') => `<h3 style="margin:18px 0 8px">${title}</h3>${list.length ? table(['Who', [head, 'n']], use(list).map((r) => ({ pop: r.id, href: `/admin/finances/${r.id}`, name: r.organisation || r.description || 'Line', sub: note(r), cells: [side(r)] }))) : ''}${all}`;
  const every = (n, max, show) => (n > max ? `<p style="margin:8px 0 0"><a href="${esc(lk({ show }))}">See all ${n}</a></p>` : '');
  const check = `<section class="panel" id="check"><h2>Still to check</h2>${ask(`We owe ${owed.length ? eur2(sum(owed, (r) => r.amount_eur)) : 'nothing'}`, owed, 'With IVA', (r) => `<b>${eur2(r.amount_eur)}</b>`, (r) => r.description)}${coming.length ? ask('Still to come in', coming, 'With IVA', (r) => `<b>${eur2(r.amount_eur)}</b>`, (r) => r.description) : ''}${ask(`Questions (${chk.length})`, chk.slice(0, 5), 'Before IVA', (r) => eur2(r.net), (r) => r.check_note, every(chk.length, 5, 'check'))}${ask(`No invoice attached (${noInv.length})`, noInv.slice(0, 4), 'Before IVA', (r) => eur2(r.net), (r) => fmt(r.on_date), every(noInv.length, 4, 'noinvoice'))}</section>`;

  const month = table(['Month', ['In', 'n'], ['Costs', 'n'], ['Development', 'n'], ['Result', 'n']], MONTHS.flatMap((n, i) => {
    const mm = String(i + 1).padStart(2, '0'), l = mine.filter((r) => String(r.on_date).slice(5, 7) === mm && r.type !== 'aside'); if (!l.length) return [];
    const m = picture(l), k = l.filter((r) => r.counts), href = lk({ month: mm }); use(k, 10);
    pops.push(popup({ id: 'm-' + mm, title: `${n} ${y}`, sub: 'Before IVA', wide: true, href, open: 'See every line', rows: [['Money in', eur(m.g.income)], ['Event and stay costs', eur(m.g.event)], ['Running costs', eur(m.running)], ['Development', eur(m.g.development)], ['Result', `<b class="${neg(m.after).trim()}">${eur(m.after)}</b>`]], body: catTable(k.filter((r) => r.direction === 'out'), ev$, 'Where it went') + someLines(k, 10) }));
    return [{ pop: 'm-' + mm, href, name: n, cells: [eur(m.g.income), eur(m.g.event + m.running), eur(m.g.development), `<b class="${neg(m.after).trim()}">${eur(m.after)}</b>`] }];
  }));
  const undated = mine.length ? '' : `<section class="panel"><p style="margin:0">Nothing in ${y} yet. Add a line, or bring in a prepared year with <a href="/admin/finances/import">Bring in a year</a>.</p></section>`;
  const TN = { transfer: 'Transfers between our own accounts', deposit: 'Deposits held for later stays', unexplained: 'Money in that nobody has explained yet' };
  const out = Object.keys(TN).map((t) => [t, mine.filter((r) => r.type === t)]).filter(([, l]) => l.length);
  const notCounted = table(['What', ['Lines', 'n'], ['Total', 'n']], out.map(([t, l]) => { use(l, 8); pops.push(popup({ id: 't-' + t, title: TN[t], sub: `${y}, not counted in any total`, wide: true, href: lk({ type: t }), open: 'See every line', rows: [['Total', eur(sum(l))], ['Lines', l.length]], body: someLines(l) })); return { pop: 't-' + t, href: lk({ type: t }), name: TN[t], cells: [l.length, eur(sum(l))] }; }));

  return layout('Finances', 'finances', email, `${CSS}
${tabs('year', y)}
<div class="top"><div><h1>Finances</h1><p class="lead">What came in, what the house costs to run, and what each event and stay made. All figures are before IVA.</p></div><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><details style="position:relative"><summary class="btn2 i i-download" style="list-style:none">Export ${y}</summary><div class="panel" style="position:absolute;right:0;z-index:5;padding:12px 14px;margin-top:6px;width:230px;display:flex;flex-direction:column;gap:10px"><a href="/admin/finances/export?year=${y}">Spreadsheet of lines (CSV)</a><a href="/admin/finances/export?year=${y}&zip=1">Spreadsheet and invoices (zip)</a></div></details><a class="btn2 i i-upload" href="/admin/finances/import">Bring in a year</a><a class="btn i i-plus" href="/admin/finances/new">Add a line</a>${yearPicker(rows, y, '/admin/finances')}</div></div>
${undated}
<section class="keys"><div><b>${eur(P.g.income)}</b><span>Money in</span></div><div><b>${eur(P.g.event)}</b><span>Event and stay costs</span></div><div><b>${eur(P.running)}</b><span>Running costs</span></div><div><b class="${neg(P.before).trim()}">${eur(P.before)}</b><span>Result before development</span></div><div><b class="${neg(P.after).trim()}">${eur(P.after)}</b><span>Result after ${eur(P.g.development)} development</span></div></section>
<div class="two"><div style="display:flex;flex-direction:column;gap:20px">${pic}${projects}</div><div style="display:flex;flex-direction:column;gap:20px">${events}${check}</div></div>
<section class="panel"><h2>Month by month</h2>${month}</section>
${out.length ? `<section class="panel"><h2>Not counted above</h2>${notCounted}</section>` : ''}
${pops.join('')}${[...seen.values()].map(linePop).join('')}`);
}

function linesPage(rows, url, email, layout) {
  const q = (k) => url.searchParams.get(k) || '';
  const F = { month: /^\d\d$/.test(q('month')) ? q('month') : '', group: q('group'), type: q('type'), event: q('event'), project: q('project'), activity: q('activity'), who: q('who'), company: q('company'), show: q('show'), q: q('q').trim() };
  const narrow = F.event || F.project || F.who;
  const y = /^\d{4}$/.test(q('year')) ? q('year') : q('year') === 'all' || narrow ? 'all' : today().slice(0, 4);
  const low = F.q.toLowerCase();
  const list = rows.filter((r) => (y === 'all' || r.year === y) && (F.type ? r.type === F.type : r.type !== 'aside') && (!F.month || String(r.on_date).slice(5, 7) === F.month)
    && (!F.group || (r.counts && r.g === F.group)) && (!F.event || String(r.event_id) === F.event) && (!F.project || String(r.project_id) === F.project)
    && (!F.activity || (r.counts && ['income', 'event'].includes(r.g) && (F.activity === 'none' ? !r.act : r.act === F.activity)))
    && (!F.who || r.organisation === F.who) && (!F.company || r.company === F.company)
    && (!F.show || (F.show === 'noinvoice' ? r.noInv : F.show === 'unpaid' ? r.owed || r.coming : F.show === 'check' ? !!r.check_note : true))
    && (!low || [r.description, r.organisation, r.notes, r.statement_text, r.invoice_no, r.ref, r.cat, r.account, r.act, r.project_name].some((v) => String(v || '').toLowerCase().includes(low))));
  const c = list.filter((r) => r.counts), i = sum(c.filter((r) => r.direction === 'in')), o = sum(c.filter((r) => r.direction === 'out'));
  const about = F.group ? label(ALL_GROUPS, F.group) : F.type ? label(TYPES, F.type) : F.activity ? (F.activity === 'none' ? 'Not linked to an event' : F.activity) : F.project ? (rows.find((r) => String(r.project_id) === F.project) || {}).project_name || 'Project' : F.event ? (rows.find((r) => String(r.event_id) === F.event) || {}).event_name || 'Event' : F.who || { noinvoice: 'No invoice attached', unpaid: 'Not paid yet', check: 'To check' }[F.show] || (F.month ? MONTHS[Number(F.month) - 1] : 'All lines');
  const cats = F.group || F.activity || F.project || F.month ? [...new Set(c.map((r) => (r.g === 'income' ? 'Money in: ' : '') + (r.cat || 'No category')))].map((k) => { const l = c.filter((r) => (r.g === 'income' ? 'Money in: ' : '') + (r.cat || 'No category') === k); return [k, sum(l), l.length]; }).sort((a, b) => b[1] - a[1]) : [];
  const add = '/admin/finances/new' + (F.project ? '?project=' + encodeURIComponent(F.project) : F.event ? '?event=' + encodeURIComponent(F.event) : '');
  const hidden = ['event', 'project', 'activity', 'who'].filter((k) => F[k]).map((k) => `<input type="hidden" name="${k}" value="${esc(F[k])}">`).join('');
  const years = [...new Set([...rows.map((r) => r.year).filter((v) => /^\d{4}$/.test(v)), today().slice(0, 4), ...(y === 'all' ? [] : [y])])].sort();
  return layout('Finances: ' + about, 'finances_lines', email, `${CSS}
${tabs('lines', y === 'all' ? today().slice(0, 4) : y)}
<div class="top"><div><h1>${esc(about)}</h1><p class="lead">${y === 'all' ? 'All years' : y} · ${plural(list.length, 'line')} · before IVA</p></div><a class="btn i i-plus" href="${esc(add)}">Add a line</a></div>
${q('saved') ? '<div class="note" style="background:#dfe7d8">Saved.</div>' : ''}
<form class="panel" method="get" action="/admin/finances/lines" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;padding:14px">${hidden}<select name="year" aria-label="Year">${opts([...years.map((v) => [v, v]), ['all', 'All years']], y)}</select><select name="month" aria-label="Month">${opts([['', 'Every month'], ...MONTHS.map((n, k) => [String(k + 1).padStart(2, '0'), n])], F.month)}</select><select name="group" aria-label="Group">${opts([['', 'Every group'], ...ALL_GROUPS], F.group)}</select><select name="type" aria-label="Type">${opts([['', 'All types'], ['normal', 'Counted lines only'], ...TYPES.slice(2)], F.type)}</select><select name="company" aria-label="Company">${opts([['', 'Both companies'], ...COMPANIES], F.company)}</select><select name="show" aria-label="Show">${opts([['', 'Everything'], ['check', 'To check'], ['unpaid', 'Not paid yet'], ['noinvoice', 'No invoice attached']], F.show)}</select><input name="q" value="${esc(F.q)}" placeholder="Search" aria-label="Search" style="flex:1 1 140px"><button class="btn2" type="submit">Show</button>${Object.values(F).some(Boolean) ? '<a href="/admin/finances/lines" style="font-size:14px">Clear</a>' : ''}</form>
<section class="keys"><div><b>${eur(i)}</b><span>In</span></div><div><b>${eur(o)}</b><span>Out</span></div><div><b class="${i - o < -0.5 ? 'neg' : ''}">${eur(i - o)}</b><span>Difference</span></div></section>
${cats.length > 1 ? `<section class="panel"><h2>By category</h2>${table(['Category', ['Lines', 'n'], ['Before IVA', 'n']], cats.map(([k, t, n], x) => ({ pop: 'c-' + x, href: '#c' + x, name: k, cells: [n, eur(t)] })))}</section>${cats.map(([k, t, n], x) => popup({ id: 'c-' + x, title: k, sub: `${about}, before IVA`, wide: true, rows: [['Total', eur(t)], ['Lines', n], ['Average', eur(t / n)]], body: someLines(c.filter((r) => (r.g === 'income' ? 'Money in: ' : '') + (r.cat || 'No category') === k), 12) })).join('')}` : ''}
<section class="panel">${linesTable([...list].reverse())}</section>${list.map(linePop).join('')}`);
}

async function suppliersPage(env, rows, y, url, email, layout) {
  const list = rows.filter((r) => r.counts && r.direction === 'out' && (y === 'all' || r.year === y));
  const by = new Map();
  for (const r of list) { const k = r.organisation || 'No supplier recorded'; if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
  const people = await all(env, "SELECT id, name, organisation FROM people WHERE COALESCE(name, '') <> ''");
  const orgs = await all(env, 'SELECT id, name FROM organisations');
  const norm = (s) => String(s || '').toLowerCase().trim();
  const link = (n) => {
    const tries = [norm(n), norm(n.replace(/\s*\(.*\)\s*$/, '')), norm((/\(([^)]*)\)/.exec(n) || [])[1])].filter(Boolean);
    const p = people.find((x) => tries.includes(norm(x.name))); if (p) return `<a href="/admin/people/${p.id}">See in People</a>`;
    const o = orgs.find((x) => tries.includes(norm(x.name))); return o ? `<a href="/admin/organisations/${o.id}">See in Organisations</a>` : '';
  };
  const S = [...by].map(([n, l]) => ({ n, l, net: sum(l), paid: sum(l.filter((r) => r.paid), (r) => r.amount_eur), owed: sum(l.filter((r) => !r.paid), (r) => r.amount_eur), inv: l.filter((r) => r.files.length).length }));
  const sort = url.searchParams.get('sort') === 'name' ? 'name' : 'most';
  S.sort((a, b) => (sort === 'name' ? a.n.localeCompare(b.n) : b.owed - a.owed || b.net - a.net));
  const whoLk = (s) => '/admin/finances/lines?' + new URLSearchParams({ year: y, ...(s.l[0].organisation ? { who: s.n } : {}) });
  const here = (s) => `/admin/finances/suppliers?year=${y}${s === 'name' ? '&sort=name' : ''}`;
  return layout('Suppliers', 'finances_suppliers', email, `${CSS}
${tabs('suppliers', y === 'all' ? today().slice(0, 4) : y)}
<div class="top"><div><h1>Suppliers</h1><p class="lead">Everyone we paid, or still owe. Open one to see its lines and invoices. Transfers between our own accounts are left out.</p></div>${yearPicker(rows, y, '/admin/finances/suppliers', true)}</div>
${url.searchParams.get('saved') ? '<div class="note" style="background:#dfe7d8">Saved.</div>' : ''}
<section class="keys"><div><b>${S.length}</b><span>Suppliers</span></div><div><b>${eur(sum(S, (s) => s.paid))}</b><span>Paid, with IVA</span></div><div><b class="${sum(S, (s) => s.owed) > 0 ? 'neg' : ''}">${eur(sum(S, (s) => s.owed))}</b><span>Still owed, with IVA</span></div></section>
<section class="panel"><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:8px"><input id="sf" placeholder="Find a supplier" aria-label="Find a supplier" style="flex:1 1 200px"><div class="pfilters" style="margin:0"><a class="${sort === 'most' ? 'on' : ''}" href="${here('most')}" style="text-decoration:none">Owed, then most spent</a><a class="${sort === 'name' ? 'on' : ''}" href="${here('name')}" style="text-decoration:none">A to Z</a></div></div>
${table(['Supplier', ['Before IVA', 'n'], ['Paid with IVA', 'n'], ['Still owed', 'n']], S.map((s, x) => ({ pop: 's-' + x, href: whoLk(s), find: norm(s.n), name: s.n, sub: `${plural(s.l.length, 'line')}${s.inv ? ', ' + plural(s.inv, 'with an invoice', 'with invoices') : ''}`, cells: [eur(s.net), eur(s.paid), s.owed ? `<b class="neg">${eur(s.owed)}</b>` : ''] })), 'Nobody yet.')}
${S.map((s, x) => { const dates = s.l.map((r) => r.on_date).filter(Boolean).sort(); return popup({ id: 's-' + x, title: s.n, sub: y === 'all' ? 'All years' : y, pills: s.owed ? '<span class="chip check">Not all paid</span>' : '<span class="chip pub">All paid</span>', wide: true, href: whoLk(s), open: 'See every line', rows: [['Before IVA', eur2(s.net)], ['Paid, with IVA', eur2(s.paid)], ['Still owed, with IVA', s.owed ? eur2(s.owed) : ''], ['Last line', esc(fmt(dates[dates.length - 1]))], ['Lines with an invoice', `${s.inv} of ${s.l.length}`], ['Their details', link(s.n)]], body: `${catTable(s.l, (r) => [label(ALL_GROUPS, r.g), r.cat].filter(Boolean).join(': '), 'What it was for')}${someLines(s.l)}${s.l[0].organisation ? `<form method="post" action="/admin/finances/suppliers" class="go"><input type="hidden" name="from" value="${esc(s.n)}"><input type="hidden" name="year" value="${y}"><input name="to" value="${esc(s.n)}" list="sl" aria-label="New name" style="flex:1 1 200px"><button class="btn2" type="submit" title="Give two suppliers the same name to join them">Rename or join</button></form>` : ''}` }); }).join('')}${[...new Map(S.flatMap((s) => biggest(s.l)).map((r) => [r.id, r])).values()].map(linePop).join('')}
<datalist id="sl">${S.map((s) => `<option value="${esc(s.n)}">`).join('')}</datalist></section>
<script>document.getElementById('sf').addEventListener('input',function(){var v=this.value.toLowerCase().trim();document.querySelectorAll('tr[data-n]').forEach(function(d){d.style.display=d.dataset.n.indexOf(v)<0?'none':'';});});</script>`);
}

// ---------- One line ----------
async function linePage(env, rows, id, url, email, layout) {
  const isNew = id === 'new';
  const r = isNew ? { on_date: today(), direction: 'out', type: 'normal', company: 'OR', paid: 1, files: [], event_id: Number(url.searchParams.get('event')) || null, project_id: Number(url.searchParams.get('project')) || null } : rows.find((x) => String(x.id) === id);
  if (!r) return html('Not found', 404);
  if (isNew && r.project_id) r.g = 'development'; else if (isNew && r.event_id) r.g = 'event';
  const evs = await all(env, "SELECT id, title_en, status FROM events WHERE lower(title_en) <> 'test' ORDER BY COALESCE(starts_on, '0000') DESC, title_en");
  const projs = await all(env, 'SELECT id, name FROM projects ORDER BY lower(name)');
  const books = await all(env, 'SELECT id, title, start_date FROM bookings ORDER BY start_date DESC LIMIT 300');
  const msgs = isNew ? [] : await all(env, 'SELECT * FROM messages WHERE money_id = ? ORDER BY sent_at, id', id);
  const uniq = (f) => [...new Set(rows.map(f).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const dl = (n, l) => `<datalist id="${n}">${l.map((v) => `<option value="${esc(v)}">`).join('')}</datalist>`;
  const type = r.type === 'normal' ? r.direction : r.type;
  const others = [...new Map(rows.flatMap((x) => (x.id === r.id ? [] : x.files.map((f) => [f.id, `${x.organisation || x.description || ''} · ${fmt(x.on_date)} · ${f.filename || ''}`])))).entries()].filter(([fid]) => !r.files.some((f) => f.id === fid));
  const form = `<form class="edit panel" method="post" action="/admin/finances/${id}">
<label>Date<input name="on_date" type="date" value="${esc(r.on_date || '')}" required></label><label>Type<select name="type">${opts(TYPES, type)}</select></label>
<label>Before IVA (€)<input name="net" value="${esc(isNew ? '' : r.net)}" required inputmode="decimal"></label><label>IVA (€)<input name="iva" value="${esc(isNew ? '' : r.iva_eur || 0)}" inputmode="decimal" placeholder="0"></label>
<label class="wide">What for<input name="description" value="${esc(r.description || '')}" required></label>
<label>Who (supplier or payer)<input name="organisation" value="${esc(r.organisation || '')}" list="dl-w"></label><label>Company<select name="company">${opts(COMPANIES, r.company || 'OR')}</select></label>
<label>Group (for money out)<select name="grp"><option value=""></option>${opts(GROUPS, r.g)}</select></label><label>Category<input name="category" value="${esc(r.cat || '')}" list="dl-c"></label>
<label>Event or stays<select name="event"><option value=""></option><option value="rentals"${!r.event_id && r.activity === RENTALS ? ' selected' : ''}>${RENTALS}</option>${evs.map((e) => `<option value="${e.id}"${e.id === r.event_id ? ' selected' : ''}>${esc(e.title_en)}${e.status === 'cancelled' ? ' (cancelled)' : ''}</option>`).join('')}</select></label>
<label>Project<select name="project_id"><option value=""></option>${opts(projs.map((p) => [p.id, p.name]), r.project_id)}</select></label>
<label>Marketing campaign<select name="campaign_id">${await campaignOptions(env, r.campaign_id)}</select></label>
<label>Booking<select name="booking_id"><option value=""></option>${opts(books.map((b) => [b.id, `${b.title || ''} · ${fmt(b.start_date)}`]), r.booking_id)}</select></label><label>Account it went through<input name="account" value="${esc(r.account || '')}" list="dl-a"></label>
<label>Invoice number<input name="invoice_no" value="${esc(r.invoice_no || '')}"></label><label class="tick"><input class="checkbox" type="checkbox" name="paid" value="1"${r.paid === 0 ? '' : ' checked'}> Paid or received</label>
<label class="wide" style="background:#F1DDA9;padding:12px;border-radius:10px">To check: anything still to find out. Clear it once you know.<input name="check_note" value="${esc(r.check_note || '')}"></label>
<label class="wide">Notes<textarea name="notes" rows="3">${esc(r.notes || '')}</textarea></label>
<p class="wide sm" style="margin:0">For a refund, put a minus in front of the amount. Transfers, deposits held, unexplained money and lines set aside are not counted in the totals.</p>
<div class="wide" style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" type="submit">Save</button>${isNew ? '' : '<button class="btn-del i i-bin" type="submit" name="delete" value="1" formnovalidate onclick="return confirm(\'Delete this line and any invoice attached only to it? This cannot be undone.\')" style="margin-left:auto">Delete</button>'}</div></form>${dl('dl-w', uniq((x) => x.organisation))}${dl('dl-c', uniq((x) => x.cat))}${dl('dl-a', uniq((x) => x.account))}`;
  const back = backLink(`/admin/finances?year=${r.year || today().slice(0, 4)}`, `Finances ${r.year || today().slice(0, 4)}`);
  const err = url.searchParams.get('err') ? '<div class="note" style="background:#f3d6d8">Please add an amount.</div>' : '';
  if (isNew) return layout('Add a line', 'finances', email, `${CSS}${back}<div class="top"><div><h1>Add a line</h1><p class="lead">You can attach the invoice once it is saved.</p></div></div>${err}${form}`);
  return layout(r.description || 'Line', 'finances', email, `${CSS}
${back}
<div class="top"><div><h1 style="font-size:30px">${esc(r.description || 'Line')}</h1><p class="lead">${esc(r.organisation || '')}${r.organisation ? ' · ' : ''}${esc(fmt(r.on_date))} ${flags(r)}</p></div></div>
${url.searchParams.get('saved') ? '<div class="note" style="background:#dfe7d8">Saved.</div>' : ''}${err}${r.check_note ? `<div class="note"><b>To check:</b> ${esc(r.check_note)}</div>` : ''}
<section class="keys"><div><b>${eur2(r.net)}</b><span>Before IVA, ${r.direction}</span></div><div><b>${eur2(r.iva_eur)}</b><span>IVA</span></div><div><b>${eur2(r.amount_eur)}</b><span>With IVA</span></div></section>
<section class="panel" id="invoice"><h2>Invoice or receipt</h2>${r.files.map((f) => `<div style="display:flex;gap:14px;align-items:center;padding:7px 0;border-top:1px solid #e6e0c8"><span style="min-width:0;overflow-wrap:anywhere">${esc(f.title || f.filename || 'Invoice')}</span><a href="/admin/file/${f.id}" target="_blank" rel="noopener">Open</a><a href="/admin/file/${f.id}?download=1">Download</a><form method="post" action="/admin/finances/${id}/unlink/${f.id}" style="margin-left:auto"><button type="submit" onclick="return confirm('Take this invoice off this line? If no other line uses it, it is deleted.')" style="font:inherit;font-size:13px;background:none;border:0;color:#7a2a31;text-decoration:underline;cursor:pointer">Remove</button></form></div>`).join('') || '<p class="lead" style="margin:0 0 8px">None attached yet.</p>'}
<form method="post" action="/admin/finances/${id}/doc" enctype="multipart/form-data" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px"><input type="file" name="file" required style="max-width:100%"><button class="btn2" type="submit">Attach</button></form>
${others.length ? `<form method="post" action="/admin/finances/${id}/link" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px"><select name="file_id" aria-label="Invoice from another line" required style="flex:1 1 200px;min-width:0;max-width:100%"><option value="">Or use an invoice that is on another line</option>${opts(others)}</select><button class="btn2" type="submit">Use it here too</button></form>` : ''}</section>
${form}${r.statement_text || r.ref ? `<p class="sm" style="margin:0">${[r.statement_text ? 'On the statement: ' + esc(r.statement_text) : '', r.ref ? `Line ${esc(r.ref)}` : ''].filter(Boolean).join(' · ')}</p>` : ''}${msgs.length ? `${THREAD_CSS}<section class="panel"><h2>Emails</h2>${threadHtml(msgs, r.files)}</section>` : ''}`);
}

// Takes a file off one line. It moves to another line that uses it, stays if something else holds it, and is deleted otherwise.
async function unlinkFile(env, moneyId, fileId) {
  await env.DB.prepare('DELETE FROM money_files WHERE money_id = ? AND file_id = ?').bind(moneyId, fileId).run();
  const f = await env.DB.prepare('SELECT * FROM files WHERE id = ?').bind(fileId).first();
  if (!f || String(f.money_id) !== String(moneyId)) return;
  const next = await env.DB.prepare('SELECT money_id FROM money_files WHERE file_id = ? LIMIT 1').bind(fileId).first();
  if (next) {
    await env.DB.batch([env.DB.prepare('UPDATE files SET money_id = ? WHERE id = ?').bind(next.money_id, fileId), env.DB.prepare('DELETE FROM money_files WHERE money_id = ? AND file_id = ?').bind(next.money_id, fileId)]);
  } else if (['person_id', 'enquiry_id', 'message_id', 'review_item_id', 'listing_id', 'document_id', 'project_id'].some((k) => f[k])) {
    await env.DB.prepare('UPDATE files SET money_id = NULL WHERE id = ?').bind(fileId).run();
  } else {
    if (f.r2_key && f.r2_key.startsWith('private/')) await env.MEDIA.delete(f.r2_key);
    await env.DB.prepare('DELETE FROM files WHERE id = ?').bind(fileId).run();
  }
}

async function saveLine({ env, request, id, sub, fileId }) {
  const isNew = id === 'new';
  if (!/^\d+$/.test(id) && !isNew) return html('Not found', 404);
  if (!isNew && !(await env.DB.prepare('SELECT 1 FROM money WHERE id = ?').bind(id).first())) return html('Not found', 404);
  const f = await request.formData();
  const g = (k) => String(f.get(k) || '').trim() || null;
  if (sub && !isNew) {
    if (sub === 'doc') {
      const file = f.get('file');
      if (file && typeof file === 'object' && file.size) {
        const fid = await storeFile(env, await file.arrayBuffer(), { filename: file.name, mime: file.type, kind: 'invoice' });
        await env.DB.prepare('UPDATE files SET money_id = ? WHERE id = ?').bind(id, fid).run();
      }
    } else if (sub === 'link') {
      const x = await env.DB.prepare('SELECT id, money_id FROM files WHERE id = ? AND money_id IS NOT NULL').bind(Number(g('file_id')) || 0).first();
      if (x && String(x.money_id) !== id) await env.DB.prepare('INSERT OR IGNORE INTO money_files (money_id, file_id) VALUES (?, ?)').bind(id, x.id).run();
    } else if (sub === 'unlink' && /^\d+$/.test(fileId || '')) await unlinkFile(env, id, fileId);
    else return html('Not found', 404);
    return redirect(`/admin/finances/${id}#invoice`);
  }
  if (f.get('delete') && !isNew) {
    const fl = await all(env, 'SELECT id FROM files WHERE money_id = ? UNION SELECT file_id FROM money_files WHERE money_id = ?', id, id);
    for (const x of fl) await unlinkFile(env, id, x.id);
    await env.DB.batch([env.DB.prepare('UPDATE messages SET money_id = NULL WHERE money_id = ?').bind(id), env.DB.prepare('DELETE FROM money WHERE id = ?').bind(id)]);
    return redirect('/admin/finances/lines?saved=1');
  }
  const net = num(g('net')), iva = g('iva') ? num(g('iva')) : 0;
  if (net === null || iva === null) return redirect(`/admin/finances/${id}?err=1`);
  const t = TYPES.some((x) => x[0] === g('type')) ? g('type') : 'out';
  const dir = t === 'out' ? 'out' : 'in';
  const ev = g('event');
  const v = {
    on_date: g('on_date') || today(), type: ['in', 'out'].includes(t) ? 'normal' : t, amount_eur: r2(net + iva), iva_eur: r2(iva), description: g('description'), organisation: g('organisation'), company: g('company') || 'OR',
    grp: dir === 'out' && GROUPS.some((x) => x[0] === g('grp')) ? g('grp') : null, category: g('category'), event_id: Number(ev) || null, activity: ev === 'rentals' ? RENTALS : null,
    project_id: Number(g('project_id')) || null, campaign_id: Number(g('campaign_id')) || null, booking_id: Number(g('booking_id')) || null, account: g('account'), invoice_no: g('invoice_no'), paid: f.get('paid') ? 1 : 0, check_note: g('check_note'), notes: g('notes'),
  };
  // Setting a line aside keeps which way the money went.
  if (t !== 'aside' || isNew) v.direction = dir; else delete v.grp;
  const cols = Object.keys(v);
  let lid = id;
  if (isNew) lid = (await env.DB.prepare(`INSERT INTO money (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`).bind(...Object.values(v)).run()).meta.last_row_id;
  else await env.DB.prepare(`UPDATE money SET ${cols.map((c) => c + ' = ?').join(', ')} WHERE id = ?`).bind(...Object.values(v), id).run();
  if (v.organisation && v.type === 'normal') await ensureOrganisation(env, v.organisation);
  return redirect(`/admin/finances/${lid}?saved=1`);
}

// ---------- Bring in a prepared year ----------
// A zip with one .json list of lines (ref, date, group, category, what, who, event, project, company, account, net, iva, gross, paid, check,
// invoice_no, invoice_file, notes, statement_text) and the PDFs it names in invoices/. It is checked on screen before anything goes in.
const IN_GROUP = { 'money in': ['normal', 'in', null], transfer: ['transfer', 'in', null], 'deposit held': ['deposit', 'in', null], 'unexplained money in': ['unexplained', 'in', null], ...Object.fromEntries(GROUPS.map(([k, l]) => [l.toLowerCase(), ['normal', 'out', k]])) };
const PROJECT_NAMES = { Painting: 'Exterior and interior painting', 'Glamping - bell tents': 'Bell tents', 'Planting, spa levelling and pool drainage (Dec)': 'Planting, spa levelling and pool drainage' };
const DULL = /^(osiris|educational|retreats?|retreat|tickets?|festival|finca|transfer|deposit|materiales|excavaciones|construcciones|restaurante|building|supplies|buyers|guests?|family|christmas|participants|airport|parking|recorded|supplier|payment|jordan|space|unknown)$/;
const words = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length >= 5 && !DULL.test(w));

async function readPack(env, token) {
  const o = await env.MEDIA.get(`private/imports/${token}.zip`);
  if (!o) throw new Error('That upload is no longer there. Please choose the file again.');
  const zip = await readZip(await o.arrayBuffer());
  const name = zip.names.find((n) => /\.json$/i.test(n));
  if (!name) throw new Error('There is no list of lines (.json) in that zip.');
  let lines;
  try { lines = JSON.parse(new TextDecoder().decode(await zip.get(name))); } catch (e) { throw new Error('The list of lines could not be read.'); }
  if (!Array.isArray(lines) || !lines.length) throw new Error('The list of lines is empty.');
  const seen = new Set();
  lines.forEach((l, i) => {
    const at = `Line ${i + 1}${l && l.ref ? ` (${l.ref})` : ''}`;
    if (!l || !l.ref || seen.has(l.ref)) throw new Error(`${at} has no reference, or repeats one.`);
    seen.add(l.ref);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(l.date || '')) throw new Error(`${at} has no proper date.`);
    if (!IN_GROUP[String(l.group || '').toLowerCase()]) throw new Error(`${at} has a group Backstage does not know: ${l.group}.`);
    if (![l.net, l.iva, l.gross].every((n) => Number.isFinite(n)) || Math.abs(l.net + l.iva - l.gross) > 0.02) throw new Error(`${at}: before IVA and IVA do not add up to the total.`);
    if (l.invoice_file && !zip.names.includes('invoices/' + l.invoice_file)) throw new Error(`${at} names an invoice that is not in the zip: ${l.invoice_file}.`);
  });
  return { lines, zip };
}

async function importPage({ env, request, url, parts, method, email, layout }) {
  const show = (body) => layout('Bring in a year', 'finances', email, `${CSS}${backLink('/admin/finances', 'Finances')}<div class="top"><div><h1>Bring in a year</h1><p class="lead">For a year of figures prepared in a chat, with its invoices.</p></div></div>${body}`);
  const pick = (msg = '') => show(`${msg ? `<div class="note" style="background:#f3d6d8">${esc(msg)} Nothing has gone in.</div>` : ''}<form class="panel" method="post" action="/admin/finances/import" enctype="multipart/form-data"><h2>1. Choose the file</h2><p class="lead" style="margin:0 0 14px">Pick the zip the Finance chat gave you, for example finances_2026_import.zip. You'll see what is in it before anything goes in.</p><div style="display:flex;gap:10px;flex-wrap:wrap"><input type="file" name="file" accept=".zip" required style="max-width:100%"><button class="btn" type="submit">Check the file</button></div></form>`);
  if (method !== 'POST') return pick();
  const f = await request.formData();
  let token = String(f.get('token') || '');
  const go = !!token;
  if (go && !/^[0-9a-f-]{36}$/.test(token)) return pick('That upload was not recognised.');
  if (!go) {
    const file = f.get('file');
    if (!file || typeof file !== 'object' || !file.size) return pick('Please choose a file.');
    token = crypto.randomUUID();
    await env.MEDIA.put(`private/imports/${token}.zip`, await file.arrayBuffer());
  }
  let pack;
  try { pack = await readPack(env, token); } catch (e) {
    await env.MEDIA.delete(`private/imports/${token}.zip`);
    return pick(/^(Line|Th)/.test(e.message) ? e.message : 'That file could not be read as a zip.');
  }
  const { lines, zip } = pack;
  const had = new Set((await all(env, 'SELECT ref FROM money WHERE ref IS NOT NULL')).map((r) => r.ref));
  const fresh = lines.filter((l) => !had.has(l.ref));
  const years = [...new Set(lines.map((l) => l.date.slice(0, 4)))].sort();
  const existing = (await load(env)).filter((r) => !r.ref && r.type !== 'aside' && years.includes(r.year));

  if (!go) {
    const conv = lines.map((l) => { const [type, direction, grp] = IN_GROUP[l.group.toLowerCase()]; return { counts: type === 'normal', g: direction === 'in' ? 'income' : grp, net: l.net }; });
    const P = picture(conv);
    const known = new Set(lines.flatMap((l) => words(l.who)));
    const doubles = existing.map((r) => { const w = words(r.organisation || r.description).filter((x) => known.has(x)); return { r, twins: w.length ? lines.filter((l) => words(l.who).some((x) => w.includes(x))) : [] }; });
    const pdfs = new Set(lines.map((l) => l.invoice_file).filter(Boolean)).size;
    return show(`<form method="post" action="/admin/finances/import" style="display:flex;flex-direction:column;gap:20px" onsubmit="var b=this.querySelector('button[type=submit]');b.disabled=true;b.textContent='Bringing it in…'"><input type="hidden" name="token" value="${token}">
<section class="panel"><h2>2. What's in the file</h2><p class="lead" style="margin:0 0 10px">${plural(lines.length, 'line')} for ${years.join(', ')}, with ${plural(pdfs, 'invoice')}. ${had.size && fresh.length < lines.length ? `${lines.length - fresh.length} are already in Backstage and will be skipped.` : ''}</p>
<table><tbody>${ALL_GROUPS.map(([k, l]) => `<tr><td>${esc(l)}</td><td class="n">${eur2(P.g[k])}</td></tr>`).join('')}<tr class="tot"><td>Result before development</td><td class="n">${eur2(P.before)}</td></tr><tr class="big"><td>Result after development</td><td class="n">${eur2(P.after)}</td></tr></tbody></table></section>
<section class="panel"><h2>3. Lines already in Backstage</h2>${doubles.length ? `<p class="lead" style="margin:0 0 10px">Tick any that the file already covers, so nothing counts twice. Ticked lines are set aside, not deleted, and keep their emails and invoices. The rest stay in and are marked to check. I've ticked the ones where the supplier matches.</p><table><thead><tr><th>Set aside</th><th>Line</th><th>Date</th><th class="n">With IVA</th></tr></thead><tbody>${doubles.map(({ r, twins }) => `<tr><td><input class="checkbox" type="checkbox" name="aside" value="${r.id}" aria-label="Set aside ${esc(r.description || '')}"${twins.length ? ' checked' : ''}></td><td><a href="/admin/finances/${r.id}" target="_blank" rel="noopener">${esc(r.description || '(no description)')}</a><br><span class="sm">${esc([r.organisation, r.act].filter(Boolean).join(' · '))}</span>${twins.length ? `<br><span class="sm">In the file: ${esc(twins.slice(0, 4).map((l) => `${l.who} ${eur2(l.gross)}`).join(', '))}${twins.length > 4 ? ` and ${twins.length - 4} more` : ''}</span>` : ''}</td><td>${esc(fmt(r.on_date))}</td><td class="n">${eur2(r.amount_eur)} ${r.direction}</td></tr>`).join('')}</tbody></table>` : `<p class="lead" style="margin:0">None for ${years.join(', ')}.</p>`}</section>
<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><button class="btn" type="submit">${fresh.length ? `Bring in ${plural(fresh.length, 'line')}` : 'Finish'}</button><a class="btn2" href="/admin/finances">Cancel</a><span class="sm">This can take up to a minute.</span></div></form>`);
  }

  // Projects the lines belong to. Any that are not in Backstage yet are added as done: the money has been spent.
  const pname = (l) => (l.project ? PROJECT_NAMES[l.project] || l.project : '');
  let projs = await all(env, 'SELECT id, name FROM projects');
  const findP = (n) => projs.find((p) => p.name.toLowerCase() === n.toLowerCase());
  const missing = [...new Map(fresh.filter((l) => l.project && !findP(pname(l))).map((l) => [pname(l), l.date.slice(0, 4)])).entries()];
  if (missing.length) {
    await env.DB.prepare("INSERT INTO projects (name, status, year) SELECT json_extract(value, '$[0]'), 'done', json_extract(value, '$[1]') FROM json_each(?)").bind(JSON.stringify(missing)).run();
    projs = await all(env, 'SELECT id, name FROM projects');
  }
  // An event is matched with its year first ("The Cosmic Dance 2026"), then by name alone.
  const evs = await all(env, 'SELECT id, title_en FROM events');
  const findE = (l) => { const n = String(l.event || '').replace(/\s*\(cancelled\)\s*$/i, '').toLowerCase(); return n && n !== RENTALS.toLowerCase() ? evs.find((e) => e.title_en.toLowerCase() === `${n} ${l.date.slice(0, 4)}`) || evs.find((e) => e.title_en.toLowerCase() === n) : null; };
  const recs = fresh.map((l) => {
    const [type, direction, grp] = IN_GROUP[l.group.toLowerCase()], e = findE(l);
    return { ref: l.ref, on_date: l.date, type, direction, grp, amount_eur: l.gross, iva_eur: r2(l.gross - l.net), company: l.company || null, category: l.category || null, description: l.what || null, organisation: l.who || null, event_id: e ? e.id : null, activity: e ? null : String(l.event || '').trim() || null, project_id: l.project ? findP(pname(l)).id : null, account: l.account || null, paid: l.paid === 'No' ? 0 : 1, check_note: l.check || null, invoice_no: l.invoice_no || null, notes: l.notes || null, statement_text: l.statement_text && l.statement_text !== l.what ? l.statement_text : null };
  });
  const aside = f.getAll('aside').map(Number).filter((n) => existing.some((r) => r.id === n));
  const stay = existing.filter((r) => !aside.includes(r.id) && !r.check_note);
  const batch = [];
  if (recs.length) {
    const cols = Object.keys(recs[0]);
    // One statement for the whole list, so it goes in completely or not at all.
    batch.push(env.DB.prepare(`INSERT INTO money (${cols.join(', ')}) SELECT ${cols.map((c) => `json_extract(j.value, '$.${c}')`).join(', ')} FROM json_each(?) j WHERE NOT EXISTS (SELECT 1 FROM money m WHERE m.ref = json_extract(j.value, '$.ref'))`).bind(JSON.stringify(recs)));
  }
  if (aside.length) batch.push(env.DB.prepare("UPDATE money SET type = 'aside' WHERE id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(aside)));
  if (stay.length) batch.push(env.DB.prepare('UPDATE money SET check_note = ? WHERE id IN (SELECT value FROM json_each(?))').bind('This was in Backstage before the prepared figures came in. Is it counted twice?', JSON.stringify(stay.map((r) => r.id))));
  if (batch.length) await env.DB.batch(batch);

  // Invoices: only for lines that have none, so running this again picks up any that did not make it the first time.
  const now = await load(env);
  const need = new Map();
  for (const l of lines) if (l.invoice_file) { const r = now.find((x) => x.ref === l.ref); if (r && !r.files.length) { if (!need.has(l.invoice_file)) need.set(l.invoice_file, []); need.get(l.invoice_file).push(r.id); } }
  // Stored first, then recorded in two statements: one request may only make so many database calls.
  const put = [], extra = [];
  for (const [name, ids] of need) {
    const bytes = await zip.get('invoices/' + name), safe = safeName(name);
    const key = `private/${today().slice(0, 7)}/${crypto.randomUUID().slice(0, 8)}-${safe}`, mime = mimeFor(safe);
    await env.MEDIA.put(key, bytes, { httpMetadata: { contentType: mime } });
    put.push({ key, mime, name, size: bytes.byteLength, money: ids[0] });
    for (const m of ids.slice(1)) extra.push({ key, money: m });
  }
  if (put.length) await env.DB.batch([
    env.DB.prepare("INSERT INTO files (money_id, kind, filename, r2_key, mime, size) SELECT json_extract(value, '$.money'), 'invoice', json_extract(value, '$.name'), json_extract(value, '$.key'), json_extract(value, '$.mime'), json_extract(value, '$.size') FROM json_each(?)").bind(JSON.stringify(put)),
    env.DB.prepare("INSERT OR IGNORE INTO money_files (money_id, file_id) SELECT json_extract(j.value, '$.money'), f.id FROM json_each(?) j JOIN files f ON f.r2_key = json_extract(j.value, '$.key')").bind(JSON.stringify(extra)),
  ]);
  await env.MEDIA.delete(`private/imports/${token}.zip`);
  const P = picture(now.filter((r) => r.ref && lines.some((l) => l.ref === r.ref)));
  const y = years[years.length - 1];
  return show(`<section class="panel"><h2>Done</h2><p style="margin:0 0 10px">${plural(recs.length, 'line')} and ${plural(need.size, 'invoice')} are in. ${plural(aside.length, 'older line')} set aside${stay.length ? `, and ${plural(stay.length, 'older line')} kept and marked to check` : ''}.${missing.length ? ` ${plural(missing.length, 'finished project')} added to Projects.` : ''}</p>
<table><tbody><tr><td>Money in</td><td class="n">${eur2(P.g.income)}</td></tr><tr><td>Event and stay costs</td><td class="n">${eur2(P.g.event)}</td></tr><tr><td>Running costs</td><td class="n">${eur2(P.running)}</td></tr><tr><td>Development</td><td class="n">${eur2(P.g.development)}</td></tr><tr class="big"><td>Result after development</td><td class="n">${eur2(P.after)}</td></tr></tbody></table>
${stay.length ? '<p class="sm" style="margin:10px 0 0">The year page also counts the older lines you kept, so its totals will differ from these by that much.</p>' : ''}<p style="margin:16px 0 0"><a class="btn" href="/admin/finances?year=${y}">See ${y}</a></p></section>`);
}

// ---------- Export ----------
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b) => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };

async function exportYear(env, rows, y, zip) {
  const names = new Map(), used = new Set();
  for (const r of rows) for (const f of r.files) if (f.r2_key && !names.has(f.id)) {
    let n = String(f.filename || 'invoice').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-');
    if (used.has(n.toLowerCase())) n = `${f.id} ${n}`;
    used.add(n.toLowerCase()); names.set(f.id, n);
  }
  // Text that starts like a formula is quoted, so a spreadsheet shows it instead of running it.
  const cell = (v) => { let s = String(v ?? ''); if (typeof v === 'string' && /^[=+@\t\r-]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const head = ['Line', 'Date', 'Type', 'Group', 'Category', 'What for', 'Who', 'Event or stays', 'Project', 'Company', 'Account', 'In before IVA', 'Out before IVA', 'IVA', 'Total with IVA', 'Counted', 'Paid', 'To check', 'Invoice number', 'Invoice file', 'Notes', 'Statement text'];
  const body = rows.map((r) => [r.ref || 'B' + r.id, r.on_date, label(TYPES, r.type === 'normal' ? r.direction : r.type), r.counts && r.g !== 'income' ? label(GROUPS, r.g) : '', r.cat, r.description, r.organisation, r.act, r.project_name, r.company, r.account, r.direction === 'in' ? r.net : '', r.direction === 'out' ? r.net : '', r2(r.iva_eur), r2(r.amount_eur), r.counts ? 'Yes' : 'No', r.paid ? 'Yes' : 'No', r.check_note, r.invoice_no, r.files.map((f) => names.get(f.id)).filter(Boolean).join('; '), r.notes, r.statement_text]);
  const csv = '\uFEFF' + [head, ...body].map((l) => l.map(cell).join(',')).join('\r\n');
  const base = `finca-la-lola-finances-${y}`;
  if (!zip) return new Response(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'private, no-store', 'content-disposition': `attachment; filename="${base}.csv"` } });

  const keys = new Map(rows.flatMap((r) => r.files).map((f) => [f.id, f.r2_key]));
  const enc = new TextEncoder();
  // Written one file at a time, so a year with many invoices does not have to fit in memory.
  async function* chunks() {
    const central = []; let at = 0;
    const one = (name, data) => {
      const n = enc.encode(name), crc = crc32(data);
      const common = (dv, o) => { dv.setUint16(o, 20, true); dv.setUint16(o + 2, 0x0800, true); dv.setUint16(o + 4, 0, true); dv.setUint16(o + 6, 0, true); dv.setUint16(o + 8, 0x21, true); dv.setUint32(o + 10, crc, true); dv.setUint32(o + 14, data.length, true); dv.setUint32(o + 18, data.length, true); dv.setUint16(o + 22, n.length, true); };
      const h = new Uint8Array(30 + n.length), hv = new DataView(h.buffer); hv.setUint32(0, 0x04034b50, true); common(hv, 4); h.set(n, 30);
      const c = new Uint8Array(46 + n.length), cv = new DataView(c.buffer); cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); common(cv, 6); cv.setUint32(42, at, true); c.set(n, 46);
      central.push(c); at += h.length + data.length; return h;
    };
    const first = enc.encode(csv); yield one(`${base}.csv`, first); yield first;
    for (const [fid, n] of names) { const o = await env.MEDIA.get(keys.get(fid)); if (!o) continue; const d = new Uint8Array(await o.arrayBuffer()); yield one('invoices/' + n, d); yield d; }
    const size = central.reduce((a, c) => a + c.length, 0);
    for (const c of central) yield c;
    const e = new Uint8Array(22), v = new DataView(e.buffer); v.setUint32(0, 0x06054b50, true); v.setUint16(8, central.length, true); v.setUint16(10, central.length, true); v.setUint32(12, size, true); v.setUint32(16, at, true); yield e;
  }
  const it = chunks();
  const stream = new ReadableStream({ async pull(c) { const { value, done } = await it.next(); if (done) c.close(); else c.enqueue(value); } });
  return new Response(stream, { headers: { 'content-type': 'application/zip', 'cache-control': 'private, no-store', 'content-disposition': `attachment; filename="${base}.zip"` } });
}
