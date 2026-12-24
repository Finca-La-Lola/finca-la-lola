// Finances > Projections: try different numbers of retreats, events and stays, and see the year month by month.
// It reads confirmed bookings and the Running Costs plan, and changes neither. Every figure is before IVA.
import { esc, redirect } from './lib.js';
import { CSS as RC_CSS, KIT } from './running.js';

const all = async (env, sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results;
const parse = (s, d) => { try { return JSON.parse(s) ?? d; } catch (e) { return d; } };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const str = (v, n) => String(v ?? '').trim().slice(0, n);
const num = (v, lo = 0, hi = 1e7) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : 0; };
const KINDS = ['stay', 'rental', 'venue_hire', 'flexible_retreat', 'exclusive_hire', 'retreat', 'event', 'day_event', 'holistic_holiday', 'festival', 'other'];
// Which version is the low, middle and high estimate in the marketing plan. It stays with the version when it's renamed.
// Versions from before this was kept are told by the names they came with.
export const BANDS = [['low', 'Low', /^careful$/i], ['mid', 'Middle', /^marketing targets$/i], ['high', 'High', /^hopeful$/i]];
function withBands(list) {
  const used = new Set();
  const out = list.map((s) => { const b = BANDS.some(([k]) => k === s.band) && !used.has(s.band) ? s.band : ''; if (b) used.add(b); return { ...s, band: b, asked: s.band !== undefined }; });
  for (const s of out) { const b = !s.asked && BANDS.find(([k, , was]) => !used.has(k) && was.test(String(s.name || '').trim())); if (b) { s.band = b[0]; used.add(b[0]); } delete s.asked; }
  return out;
}
const okYear = (y) => y > 2000 && y < 2100;

// Only known fields are kept, whether they come from the page or from a file.
function clean(d) {
  if (!d || !Array.isArray(d.types) || !Array.isArray(d.scenarios) || d.types.length > 60 || d.scenarios.length > 20) return null;
  const line = (l) => ({ name: str(l && l.name, 120), amount: num(l && l.amount), per: str(l && l.per, 80) || 'booking', ...(l && l.includes_iva ? { includes_iva: true } : {}), ...(l && l.share_input ? { share_input: str(l.share_input, 80) } : {}), ...(l && l.note ? { note: str(l.note, 300) } : {}) });
  const keys = new Set(), types = [];
  for (const t of d.types) {
    const key = str(t && t.key, 40); if (!/^\w+$/.test(key) || keys.has(key)) return null; keys.add(key);
    const p = t.payment || {}, kind = ['retreat', 'after', 'before', 'same'].includes(p.kind) ? p.kind : 'same';
    types.push({ key, name: str(t.name, 120) || 'New type', unit: str(t.unit, 40) || 'bookings', inputs: Object.fromEntries(Object.entries(t.inputs || {}).slice(0, 20).map(([k, v]) => [str(k, 80), num(v)]).filter(([k]) => k)), income: (t.income || []).slice(0, 30).map(line), costs: (t.costs || []).slice(0, 40).map(line), payment: { kind, ...(kind === 'retreat' ? { booked_months_ahead: num(p.booked_months_ahead, 0, 24), deposit: num(p.deposit) } : kind === 'after' ? { months_after: num(p.months_after, 0, 12) } : kind === 'before' ? { months_before: num(p.months_before, 0, 12) } : {}) }, weeks_used: num(t.weeks_used, 0, 5), check: str(t.check, 400), matches: (Array.isArray(t.matches) ? t.matches : []).filter((m) => KINDS.includes(m)) });
  }
  const twelve = (a) => Array.from({ length: 12 }, (_, i) => Math.round(num(a && a[i], 0, 99)));
  const byKey = (o) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => keys.has(k)).map(([k, a]) => [k, twelve(a)]));
  const scenarios = withBands(d.scenarios.map((s) => ({ name: str(s && s.name, 80) || 'Version', note: str(s && s.note, 400), counts: byKey(s && s.counts), ...(s && s.band !== undefined ? { band: s.band } : {}) })));
  return scenarios.length ? { types, scenarios, ...(d.seen ? { seen: byKey(d.seen) } : {}) } : null;
}

const banded = (d) => (d && Array.isArray(d.scenarios) ? { ...d, scenarios: withBands(d.scenarios) } : d);

// The low, middle and high estimates for a year, for the marketing plan. The same sums as in CLIENT below: change both together.
export async function estimates(env, y) {
  const [row, books, run] = await Promise.all([
    env.DB.prepare('SELECT data FROM projections WHERE year = ?').bind(y).first(),
    all(env, "SELECT kind, start_date, end_date, guests, value_eur FROM bookings WHERE status IN ('confirmed', 'completed') AND substr(start_date, 1, 4) = ?", String(y)),
    all(env, 'SELECT name, months, state, is_on FROM running_costs WHERE year = ?', y),
  ]);
  const d = row && banded(parse(row.data, null)); if (!d || !Array.isArray(d.types) || !d.scenarios) return null;
  const sum = (a) => a.reduce((x, n) => x + (Number(n) || 0), 0);
  const line = (l, t, inc, own) => {
    const i = t.inputs || {}, g = (k) => (own && own[k] ? own[k] : Number(i[k]) || 0);
    const n = { booking: 1, night: g('nights'), guest: g('guests'), 'guest night': g('nights') * g('guests'), 'room night': g('nights') * g('rooms'), changeover: g('changeovers'), '% of income': inc / 100, '% of price with IVA': (inc * 1.1) / 100 }[l.per] ?? (Number(i[l.per]) || 0);
    return ((l.amount * n) / (l.includes_iva ? 1.1 : 1)) * (l.share_input ? (Number(i[l.share_input]) || 0) / 100 : 1);
  };
  const each = (t, own) => { const inc = own ? own.value : sum((t.income || []).map((l) => line(l, t, 0))); return { inc, cost: sum((t.costs || []).map((l) => line(l, t, inc, own))) }; };
  const booked = books.map((b) => {
    const t = d.types.find((x) => (x.matches || []).includes(b.kind) || (b.kind === 'event' && (x.matches || []).includes('festival')));
    const own = { nights: b.end_date ? Math.max(0, Math.round((Date.parse(b.end_date) - Date.parse(b.start_date)) / 864e5)) : 0, guests: b.guests || 0, value: Number(b.value_eur) || 0 };
    return { type: t || null, n: 1, ...(t ? each(t, own) : { inc: own.value, cost: 0 }) };
  });
  const on = run.filter((c) => c.state === 'planned' || c.is_on).map((c) => ({ name: c.name, n: sum(parse(c.months, [])) }));
  const bands = BANDS.map(([key, label]) => { const v = d.scenarios.find((s) => s.band === key); return v && { key, label, counts: v.counts || {}, rows: [...booked, ...d.types.map((t) => { const n = sum((v.counts || {})[t.key] || []), e = each(t); return { type: t, n, inc: n * e.inc, cost: n * e.cost }; }).filter((r) => r.n)] }; }).filter(Boolean);
  return bands.length ? { types: d.types, bands, booked: books.length, running: sum(on.map((c) => c.n)), own: sum(on.filter((c) => /retainer|travel/i.test(c.name)).map((c) => c.n)) } : null;
}

export async function projectionsPost({ env, request, sub }) {
  if (sub === 'save') {
    const b = await request.json().catch(() => null), year = Number(b && b.year), d = clean(b && b.data);
    if (!d || !okYear(year)) return json({ error: 'Please check the figures' }, 400);
    const r = await env.DB.prepare("UPDATE projections SET data = ?, rev = rev + 1, updated_at = datetime('now') WHERE year = ? AND rev = ? RETURNING rev").bind(JSON.stringify(d), year, Number(b.rev) || 0).first();
    return r ? json({ rev: r.rev }) : json({ error: 'These projections were changed in another window. Reload the page to carry on from there.' }, 409);
  }
  const f = await request.formData(), y = Number(f.get('year')) || 0, back = (to, q = '') => redirect(`/admin/finances/projections?year=${to}${q}`);
  if (sub === 'next' || sub === 'blank') {
    const from = sub === 'next' && await env.DB.prepare('SELECT data FROM projections WHERE year = ?').bind(y - 1).first(), d = from ? parse(from.data, null) : { types: [], scenarios: [{ name: 'Version 1', note: '', counts: {} }] };
    if (d) delete d.seen;
    if (d && okYear(y)) await env.DB.prepare('INSERT OR IGNORE INTO projections (year, data) VALUES (?, ?)').bind(y, JSON.stringify(d)).run();
    return back(y);
  }
  if (sub === 'upload') {
    const bad = (m) => back(y, '&err=' + encodeURIComponent(m));
    const raw = parse(await f.get('file').text().catch(() => ''), null), year = Number(raw && raw.year), d = raw && raw.type === 'projections_start' ? clean(raw) : null;
    if (!d || !okYear(year)) return bad('That isn’t a projections file. It should be the one from the Finance chat, ending in .json.');
    const was = await env.DB.prepare('SELECT 1 FROM projections WHERE year = ?').bind(year).first();
    if (was && f.get('replace') !== '1') return bad(`There are already projections for ${year}. Tick “Replace what’s here” to start again from the file.`);
    await env.DB.prepare("INSERT INTO projections (year, data) VALUES (?, ?) ON CONFLICT (year) DO UPDATE SET data = excluded.data, rev = rev + 1, updated_at = datetime('now')").bind(year, JSON.stringify(d)).run();
    return back(year, '&loaded=1');
  }
  return new Response('Not found', { status: 404 });
}

// A booking's payments include IVA. Here the IVA comes off the last ones, because that is when it is paid.
function beforeIva(b) {
  const list = parse(b.payments, []).filter((p) => Array.isArray(p) && Number(p[2]) > 0).map(([, on, n, got]) => ({ on: String(got || on || ''), n: Number(n), got: !!got }));
  let over = Math.round((list.reduce((a, p) => a + p.n, 0) - (Number(b.value_eur) || 0)) * 100) / 100;
  for (let i = list.length - 1; i >= 0 && over > 0; i--) { const cut = Math.min(over, list[i].n); list[i].n = Math.round((list[i].n - cut) * 100) / 100; over = Math.round((over - cut) * 100) / 100; }
  return list.every((p) => /^\d{4}-\d\d/.test(p.on)) ? list : [];
}

export async function projectionsPage({ env, y, url, email, layout, tabs, picker, css }) {
  const yr = Number(y), [row, books, costs, last] = await Promise.all([
    env.DB.prepare('SELECT data, rev FROM projections WHERE year = ?').bind(yr).first(),
    all(env, "SELECT id, kind, title, organisation, start_date, end_date, guests, value_eur, payments FROM bookings WHERE status IN ('confirmed', 'completed') AND substr(start_date, 1, 4) = ? ORDER BY start_date", y),
    all(env, 'SELECT name, section, months, state, is_on FROM running_costs WHERE year = ?', yr),
    env.DB.prepare('SELECT 1 FROM projections WHERE year = ?').bind(yr - 1).first(),
  ]);
  const on = costs.filter((c) => c.state === 'planned' || c.is_on).map((c) => ({ name: c.name, section: c.section, months: parse(c.months, []), idea: c.state !== 'planned' }));
  const bookings = books.map((b) => ({ id: b.id, kind: b.kind || 'other', title: b.title || b.organisation || 'Booking', start: b.start_date, end: b.end_date || '', nights: b.end_date ? Math.max(0, Math.round((Date.parse(b.end_date) - Date.parse(b.start_date)) / 864e5)) : 0, guests: b.guests || 0, value: Number(b.value_eur) || 0, pay: beforeIva(b) }));
  const post = (action, inner, attrs = '') => `<form method="post" action="/admin/finances/projections/${action}"${attrs} style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:0"><input type="hidden" name="year" value="${y}">${inner}</form>`;
  const upload = (rep) => post('upload', `<input type="file" name="file" accept=".json,application/json" required aria-label="Projections file"><button class="btn2 i i-upload">Load it</button>${rep ? '<label style="display:flex;gap:6px;align-items:center;font-size:14px"><input type="checkbox" name="replace" value="1"> Replace what’s here</label>' : ''}`, ' enctype="multipart/form-data"');
  const err = url.searchParams.get('err'), data = row && JSON.stringify({ year: yr, rev: row.rev, d: banded(parse(row.data, {})), bookings, costs: on, planned: costs.length > 0 }).replace(/</g, '\\u003c');
  return layout('Projections', 'finances_projections', email, `${css}${RC_CSS}${CSS}
${tabs}
<div class="top"><div><h1>Projections</h1><p class="lead">Try different numbers of retreats, events and stays, and see how ${y} would go. Nothing here changes bookings, Running Costs or the other Finances pages. All before IVA.</p></div>${picker}</div>
${err ? `<div class="note" style="background:#f3d6d8" role="alert">${esc(err)}</div>` : ''}${url.searchParams.get('loaded') ? '<div class="note" style="background:#dfe7d8" role="status">Loaded. Change anything you like, it saves by itself.</div>' : ''}
${row ? `<nav id="pj-tabs" class="pfilters" aria-label="Versions" style="margin:0"></nav><div id="pj-ask"></div>
<section class="keys" id="pj-keys"></section>
<section class="panel"><div class="top" style="align-items:center"><div><h2 style="margin:0">How many, month by month</h2><p class="lead" style="margin:4px 0 0">Your extra ones, on top of what’s already booked.</p></div><div id="pj-ver" class="ebar"></div></div><div id="pj-count"></div></section>
<section class="panel"><div class="top" style="align-items:center"><h2 style="margin:0">Month by month</h2><div class="pfilters" id="pj-when" style="margin:0" role="group" aria-label="When money counts"></div></div><div id="pj-mon"></div></section>
<section class="panel"><div class="top" style="align-items:center"><div><h2 style="margin:0">What each one brings in and costs</h2><p class="lead" style="margin:4px 0 0">Every version uses these. Open one to change its price or costs.</p></div><button class="btn2 i i-plus" type="button" data-do="newtype">Add a type</button></div><div id="pj-types"></div></section>
<section class="panel"><h2>Compare the versions</h2><div id="pj-cmp"></div></section>
<section class="panel"><h2>Good to know</h2><ul style="margin:0;padding-left:20px;display:grid;gap:6px;font-size:14px"><li>Costs for each booking are old estimates that still need checking.</li><li>Running costs already include a little cleaning and electricity from stays, so a few costs may count twice. That makes the figures slightly cautious.</li><li>Projects on the land and corporation tax aren’t included.</li><li>Weeks used is a rough check. It doesn’t look for clashes between dates.</li></ul></section>
<section class="panel"><details><summary style="cursor:pointer;font-size:14px">Load a projections file</summary><div style="margin-top:10px">${upload(true)}</div></details></section>
<div id="rc-bar" aria-live="polite"></div><script id="pj-data" type="application/json">${data}</script><script>${CLIENT}</script>`
    : `<section class="panel"><h2>Start the ${y} projections</h2><p style="margin:0 0 12px">Load the projections file from the Finance chat. It brings in the prices, the costs and three versions to play with.</p>${upload(false)}<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px">${last ? post('next', `<button class="btn2">Start from ${yr - 1}</button>`) : ''}${post('blank', '<button class="btn2">Start with nothing in it</button>')}</div></section>`}`);
}

const CSS = `<style>
.panel>.top{margin-bottom:14px}.pj{border-collapse:separate;border-spacing:0;min-width:1000px}.pj td,.pj th{padding:8px 3px;text-align:center;vertical-align:middle}.pj td:first-child,.pj th:first-child{position:sticky;left:0;z-index:1;text-align:left;padding-left:10px;min-width:170px;background:#fbfaf1}.pj thead th:first-child{background:#3B4E3E}.pj th:last-child,.pj td:last-child{padding-right:10px;font-weight:700}
.st{display:inline-flex;align-items:center;border:1px solid #cfc8a6;border-radius:8px;background:#fff;overflow:hidden}.st button{font:inherit;font-size:16px;line-height:1;width:21px;height:30px;border:0;background:none;color:#3B4E3E;cursor:pointer;padding:0}.st button:hover{background:#e7ecdf}.st button:focus-visible{outline:2px solid #F0A33A;outline-offset:-2px}.st output{min-width:17px;text-align:center;font-size:14px;color:#6b6a5e}.st.on{background:#d6e8d1;border-color:#a6c79f}.st.on output{font-weight:700;color:#191919}
.pj .off td{color:#6b6a5e}.pj td.warn{background:#fbe4b4;font-weight:700}#pj-mpick{display:none;margin:10px 0}
.pl{display:grid;gap:8px}.pl .ln{display:grid;grid-template-columns:minmax(0,1.6fr) 100px minmax(0,1fr) auto;gap:8px;align-items:center}.pl .ln.head{font-size:12px;font-weight:600}.pl input,.pl select{width:100%;min-width:0;padding:8px}.pl .ln .nt{grid-column:1/-1;margin-top:-4px;font-size:12px;color:#4a4a42}.pl label.iva{display:flex;gap:6px;align-items:center;font-size:12px;grid-column:1/-1;margin-top:-2px}.pl label.iva input{width:auto}.pl .x{border:0;background:none;font:inherit;font-size:20px;color:#7a2a31;cursor:pointer;padding:2px 8px}
.pl input.bad{border-color:#A73E46;background:#f3d6d8}
@media(max-width:760px){#pj-mpick{display:flex;gap:8px;align-items:center}.pj{min-width:0}.pj [data-m]:not(.now){display:none}.pj td:first-child,.pj th:first-child{min-width:0}.st button{width:44px;height:42px;font-size:20px}.st output{min-width:34px;font-size:17px}.pl .ln{grid-template-columns:84px minmax(0,1fr) auto}.pl .ln>:first-child{grid-column:1/-1}}
</style>`;

// Runs in the browser, after the shared helpers. No backticks or dollar-braces in here: it sits inside a template string.
const CLIENT = '(function(){' + KIT + String.raw`
var X=JSON.parse(document.getElementById('pj-data').textContent),S=X.d,T=S.types,YR=X.year,at=0,when='happens',pickM=0,rev=X.rev;
try{at=Math.min(S.scenarios.length-1,Number(localStorage.getItem('pj-v'))||0);when=localStorage.getItem('pj-w')==='arrives'?'arrives':'happens'}catch(e){}
var $=function(i){return document.getElementById(i)},N0=function(){return M.map(function(){return 0})},S3=function(m){return M[m].slice(0,3)};
function r2(n){return Math.round(n*100)/100}
function type(k){return T.filter(function(t){return t.key===k})[0]}
function add(a,b){return a.map(function(x,i){return x+b[i]})}

// ---- The sums ----
// One line of income or cost, for one booking. own: a real booking's nights, guests and price.
function line(l,t,inc,own){var i=t.inputs,g=function(k){return own&&own[k]?own[k]:Number(i[k])||0},n=1,p=l.per;
if(p==='night')n=g('nights');else if(p==='guest')n=g('guests');else if(p==='guest night')n=g('nights')*g('guests');else if(p==='room night')n=g('nights')*g('rooms');else if(p==='changeover')n=g('changeovers');else if(p==='% of income')n=inc/100;else if(p==='% of price with IVA')n=inc*1.1/100;else if(p!=='booking')n=Number(i[p])||0;
var a=l.amount*n;if(l.includes_iva)a/=1.1;if(l.share_input)a*=(Number(i[l.share_input])||0)/100;return a}
function each(t,own){var inc=own?own.value:sum(t.income.map(function(l){return line(l,t,0)})),c=t.costs.map(function(l){return {k:l.name,n:line(l,t,inc,own)}});return {inc:inc,cost:sum(c.map(function(x){return x.n})),lines:c}}
// When the money for one booking in month m arrives: 12 months, and what falls after December.
function arrive(t,m,inc){var o=N0(),late=0,p=t?t.payment:{kind:'same'},put=function(k,n){if(k>11)late+=n;else o[Math.max(0,k)]+=n};
if(p.kind==='retreat'){var b=Math.max(0,m-p.booked_months_ahead),d=Math.min(p.deposit,inc),h=Math.min(inc/2,inc-d);put(b,d);put(Math.max(b,m-6),h);put(Math.max(b,m-1),inc-d-h)}
else put(p.kind==='after'?m+p.months_after:p.kind==='before'?m-p.months_before:m,inc);return {o:o,late:late}}
function typeOf(b){return T.filter(function(t){return t.matches.indexOf(b.kind)>=0||b.kind==='event'&&t.matches.indexOf('festival')>=0})[0]}
var RUN=N0().map(function(_,m){return sum(X.costs.map(function(c){return Number(c.months[m])||0}))}),NOT=sum(X.costs.filter(function(c){return /retainer|travel/i.test(c.name)}).map(function(c){return sum(c.months)}));
function booked(){return X.bookings.map(function(b){var t=typeOf(b),m=Number(b.start.slice(5,7))-1,e=t?each(t,b):{inc:b.value,cost:0,lines:[]},o=N0(),late=0,early=0;
if(b.pay.length)b.pay.forEach(function(p){var y=Number(p.on.slice(0,4));if(y<YR)early+=p.n;else if(y>YR)late+=p.n;else o[Number(p.on.slice(5,7))-1]+=p.n});else{var a=arrive(t,m,b.value);o=a.o;late=a.late}
return {b:b,t:t,m:m,e:e,o:o,late:late,early:early}})}
function aug(b){return (b.end||b.start)>=YR+'-08-16'&&b.start<=YR+'-08-29'}
function work(s){var w={inc:N0(),cost:N0(),arr:N0(),late:0,early:0,weeks:N0(),parts:M.map(function(){return []}),books:booked()};
w.books.forEach(function(x){w.inc[x.m]+=x.b.value;w.cost[x.m]+=x.e.cost;w.arr=add(w.arr,x.o);w.late+=x.late;w.early+=x.early;w.weeks[x.m]+=x.t?x.t.weeks_used:0;w.parts[x.m].push({name:x.b.title,real:x,n:1,inc:x.b.value,cost:x.e.cost})});
T.forEach(function(t){var c=s.counts[t.key]||N0(),e=each(t);c.forEach(function(n,m){if(!n)return;w.inc[m]+=n*e.inc;w.cost[m]+=n*e.cost;w.weeks[m]+=n*t.weeks_used;var a=arrive(t,m,e.inc);w.arr=add(w.arr,a.o.map(function(x){return x*n}));w.late+=a.late*n;w.parts[m].push({name:t.name,t:t,n:n,inc:n*e.inc,cost:n*e.cost})})});
w.res=M.map(function(_,m){return w.inc[m]-w.cost[m]-RUN[m]});w.cash=M.map(function(_,m){return w.arr[m]-w.cost[m]-RUN[m]});
var roll=function(a){var t=0;return a.map(function(x){return t+=x})};w.rr=roll(w.res);w.cr=roll(w.cash);
w.I=sum(w.inc);w.C=sum(w.cost);w.R=sum(RUN);w.L=w.I-w.C-w.R;w.low=Math.min.apply(null,w.cr);w.lowM=w.cr.indexOf(w.low);return w}

// ---- Drawing ----
function red(n){return Math.round(n)<0?'<span class="neg">'+eur(n)+'</span>':eur(n)}
function limit(m){return m===7?2:4}
function lowSay(w){return w.low<0?red(w.low)+' in '+M[w.lowM]:'Never below zero'}
function draw(){var s=S.scenarios[at],w=work(s);
$('pj-tabs').innerHTML=S.scenarios.map(function(x,i){return '<button type="button" data-v="'+i+'"'+(i===at?' class="on" aria-pressed="true"':' aria-pressed="false"')+'>'+E(x.name)+'</button>'}).join('')+'<button type="button" data-do="newv">+ New version</button>';
$('pj-keys').innerHTML=[[eur(w.I),'Money in'],[eur(w.C),'Booking costs'],[eur(w.R),'Running costs'],[eur(w.L),'What’s left',w.L],[eur(w.L+NOT),'Left without the retainer and travel',w.L+NOT],[w.low<0?eur(w.low):'€0',w.low<0?'Lowest point as money arrives, in '+M[w.lowM]:'Never goes below zero',w.low]].map(function(x){return '<div><b'+(Math.round(x[2]||0)<0?' class="neg"':'')+'>'+x[0]+'</b><span>'+x[1]+'</span></div>'}).join('');
$('pj-ver').innerHTML='<a class="rowlink btn2" href="#version" data-pop="pjv">Rename, copy or delete “'+E(s.name)+'”</a>'+pop('pjv',s.name,'A version of '+YR,'<div class="pl" data-ver><label>Name<input data-vk="name" value="'+E(s.name)+'"></label><label>What it assumes<input data-vk="note" value="'+E(s.note)+'"></label><label>Estimate in the marketing plan<select data-vk="band">'+[['','Not used'],['low','Low'],['mid','Middle'],['high','High']].map(function(o){return '<option value="'+o[0]+'"'+((s.band||'')===o[0]?' selected':'')+'>'+o[1]+'</option>'}).join('')+'</select></label></div><div class="go"><button class="btn2 i i-copy" type="button" data-do="copyv">Copy it</button>'+(S.scenarios.length>1?'<button class="btn-del i i-bin" type="button" data-do="delv">Delete it</button>':'')+'</div>');
drawCount(s,w);drawMon(w);drawTypes();
$('pj-cmp').innerHTML=table([['Version'],['Money in','n'],['What’s left','n'],['Without the retainer and travel','n'],['Lowest point','n']],S.scenarios.map(function(x,i){var q=work(x);return {name:x.name,tag:i===at?' <span class="chip pub">Open now</span>':'',sub:E(x.note),cells:[eur(q.I),'<b>'+red(q.L)+'</b>',red(q.L+NOT),lowSay(q)]}}));
bar(w)}
function drawCount(s,w){var h='<div id="pj-mpick"><button class="btn2" type="button" data-step="-1" aria-label="Month before">‹</button><select data-mp aria-label="Month">'+M.map(function(n,m){return '<option value="'+m+'"'+(m===pickM?' selected':'')+'>'+n+'</option>'}).join('')+'</select><button class="btn2" type="button" data-step="1" aria-label="Month after">›</button></div>';
var td=function(m,x,c){return '<td data-m="'+m+'" class="'+(m===pickM?'now ':'')+(c||'')+'">'+x+'</td>'},bk=N0();w.books.forEach(function(x){bk[x.m]++});
h+='<div class="tablebox"><table class="pj"><thead><tr><th>Type</th>'+M.map(function(n,m){return '<th data-m="'+m+'"'+(m===pickM?' class="now"':'')+'>'+n.slice(0,3)+'</th>'}).join('')+'<th>Year</th></tr></thead><tbody>';
h+='<tr><td>'+(w.books.length?'<a class="rowlink" href="#booked" data-pop="pjb">Already booked</a>':'<b>Already booked</b>')+'<span class="sub sm" style="display:block">Always counted</span></td>'+bk.map(function(n,m){return td(m,n||'·')}).join('')+'<td>'+w.books.length+'</td></tr>';
h+=T.map(function(t){var c=s.counts[t.key]||N0(),e=each(t);return '<tr><td><a class="rowlink" href="#type" data-pop="pjt-'+t.key+'">'+E(t.name)+'</a><span class="sm" style="display:block">'+(e.inc?eur(e.inc-e.cost)+' left from each':'No price yet')+'</span></td>'+c.map(function(n,m){var a=E(t.name)+', '+M[m];return td(m,'<span class="st'+(n?' on':'')+'" role="group" aria-label="'+a+'"><button type="button" data-c="-1" data-k="'+t.key+'" data-n="'+m+'" aria-label="One less, '+a+'">−</button><output>'+n+'</output><button type="button" data-c="1" data-k="'+t.key+'" data-n="'+m+'" aria-label="One more, '+a+'">+</button></span>')}).join('')+'<td>'+sum(c)+'</td></tr>'}).join('');
var full=[];h+='<tr class="off"><td>Weeks used<span class="sm" style="display:block">A rough check</span></td>'+w.weeks.map(function(n,m){if(n>limit(m))full.push(m);return td(m,r2(n)||'·',n>limit(m)?'warn':'')}).join('')+'<td>'+r2(sum(w.weeks))+'</td></tr></tbody></table></div>';
var fam=X.bookings.filter(aug);
if(full.length)h+='<div class="note" style="margin-top:12px">'+full.map(function(m){return m===7?'August has '+r2(w.weeks[7])+' weeks in it, and 16 to 29 August is kept for family.':M[m]+' has '+r2(w.weeks[m])+' weeks in it, which won’t fit.'}).join(' ')+'</div>';
if(fam.length)h+='<div class="note" style="margin-top:12px">'+fam.map(function(b){return E(b.title)}).join(' and ')+(fam.length>1?' are':' is')+' booked in the family fortnight, 16 to 29 August.</div>';
if(w.books.length)h+=pop('pjb','Already booked','Confirmed bookings in '+YR+', before IVA',table([['Booking'],['When'],['Price','n'],['Costs','n']],w.books.map(function(x){return {name:x.b.title,sub:x.t?'Costs from '+E(x.t.name):'No matching type, so no costs are counted',cells:['<a href="/admin/bookings/'+x.b.id+'">'+Number(x.b.start.slice(8,10))+' '+M[x.m]+'</a>',x.b.value?eur(x.b.value):'No price yet',eur(x.e.cost)]}})));
var foc=document.activeElement,key=foc&&foc.dataset&&foc.dataset.c?'[data-c="'+foc.dataset.c+'"][data-k="'+foc.dataset.k+'"][data-n="'+foc.dataset.n+'"]':'',box=$('pj-count').querySelector('.tablebox'),left=box?box.scrollLeft:0;
$('pj-count').innerHTML=h;box=$('pj-count').querySelector('.tablebox');if(box)box.scrollLeft=left;if(key){var q=$('pj-count').querySelector(key);if(q)q.focus({preventScroll:true})}}
function drawMon(w){var arr=when==='arrives',inn=arr?w.arr:w.inc,res=arr?w.cash:w.res,run=arr?w.cr:w.rr,t='';
$('pj-when').innerHTML=[['happens','When it happens'],['arrives','When the money arrives']].map(function(x){return '<button type="button" data-w="'+x[0]+'" class="'+(when===x[0]?'on':'')+'" aria-pressed="'+(when===x[0])+'">'+x[1]+'</button>'}).join('');
var rows=M.map(function(n,m){var ps=w.parts[m].slice().sort(function(a,b){return b.inc-a.inc}),rc=X.costs.filter(function(c){return Number(c.months[m])}).sort(function(a,b){return b.months[m]-a.months[m]});
t+=pop('pjm-'+m,n+' '+YR,E(S.scenarios[at].name)+', before IVA',facts([['Money in',eur(w.inc[m])],['Money arriving',eur(w.arr[m])],['Booking costs',eur(w.cost[m])],['Running costs',eur(RUN[m])],['Result',red(w.res[m])],['Running total, as money arrives',red(w.cr[m])]])+(ps.length?'<div><h3>What happens</h3>'+table([['What'],['Money in','n'],['Costs','n'],['Leaves','n']],ps.map(function(p){return {pop:p.t?'pjt-'+p.t.key:'',name:(p.n>1?p.n+' × ':'')+p.name,tag:p.real?' <span class="chip pub">Booked</span>':'',cells:[p.inc?eur(p.inc):'No price yet',eur(p.cost),red(p.inc-p.cost)]}}))+'</div>':'')+(rc.length?'<div><h3>Running costs</h3>'+table([['Cost'],['Amount','n']],rc.map(function(c){return {name:c.name,tag:c.idea?' <span class="chip check">Idea</span>':'',cells:[eur(c.months[m])]}}))+'<p style="margin:8px 0 0"><a class="sm" href="/admin/finances/running?year='+YR+'">Change these in Running Costs</a></p></div>':''));
return {pop:'pjm-'+m,name:n,sub:ps.map(function(p){return (p.n>1?p.n+' × ':'')+E(p.name)}).join(', '),cells:[eur(inn[m]),eur(w.cost[m]),eur(RUN[m]),'<b>'+red(res[m])+'</b>',red(run[m])]}});
rows.push({name:'The year',cls:'big',cells:[eur(sum(inn)),eur(w.C),eur(w.R),red(sum(res)),'']});
$('pj-mon').innerHTML=table([['Month'],[arr?'Money arriving':'Money in','n'],['Booking costs','n'],['Running costs','n'],['Result','n'],['Running total','n']],rows)+(arr&&Math.round(w.late)?'<p class="sm" style="margin:8px 0 0">Another <b>'+eur(w.late)+'</b> arrives next year.</p>':'')+(arr&&Math.round(w.early)?'<p class="sm" style="margin:8px 0 0"><b>'+eur(w.early)+'</b> had already arrived before '+YR+', so it isn’t in this table.</p>':'')+(X.planned?'':'<div class="note" style="margin-top:12px">There’s no Running Costs plan for '+YR+' yet, so running costs are €0 here. <a href="/admin/finances/running?year='+YR+'">Start one</a>.</div>')+t}

// ---- One type ----
var PER=['booking','night','guest','guest night','room night','changeover','% of income','% of price with IVA'],PAY=[['retreat','Deposit, half, then the rest'],['after','Some months after'],['before','Some months before'],['same','The same month']];
function per(t,l,cost){var o=(cost?PER:PER.slice(0,6)).concat(Object.keys(t.inputs).filter(function(k){return ['nights','guests','rooms','changeovers'].indexOf(k)<0&&!/%/.test(k)}));if(o.indexOf(l.per)<0)o.push(l.per);return o.map(function(p){return '<option value="'+E(p)+'"'+(p===l.per?' selected':'')+'>'+(p[0]==='%'?p:'for each '+E(p[0].toLowerCase()+p.slice(1).replace(/s$/,'')))+'</option>'}).join('')}
function lineRows(t,w){return t[w].map(function(l,i){var d=' data-l="'+w+'" data-i="'+i+'"';return '<div class="ln"><input'+d+' data-f="name" value="'+E(l.name)+'" aria-label="Name"><input'+d+' data-f="amount" inputmode="decimal" value="'+l.amount+'" aria-label="Amount for '+E(l.name)+'"><select'+d+' data-f="per" aria-label="How '+E(l.name)+' is counted">'+per(t,l,w==='costs')+'</select><button class="x" type="button" data-do="delline"'+d+' aria-label="Take out '+E(l.name)+'">×</button>'+(w==='income'?'<label class="iva"><input type="checkbox"'+d+' data-f="includes_iva"'+(l.includes_iva?' checked':'')+'> This price includes IVA</label>':'')+(l.note||l.share_input?'<span class="nt">'+E([l.share_input?'Times: '+l.share_input:'',l.note||''].filter(Boolean).join('. '))+'</span>':'')+'</div>'}).join('')}
function eachSay(t){var e=each(t);return e.inc?'<b>One of these brings in '+eur(e.inc)+', costs '+eur(e.cost)+', and leaves '+red(e.inc-e.cost)+'.</b>':'<b>No price yet'+(e.cost?', and one costs '+eur(e.cost):'')+'.</b>'}
function editor(t){var p=t.payment,num=function(k,v,l){return '<label>'+l+'<input data-p="'+k+'" inputmode="decimal" value="'+v+'"></label>'};
return '<div data-t="'+t.key+'" style="display:flex;flex-direction:column;gap:18px"><div class="note" data-say style="margin:0">'+eachSay(t)+'</div>'+(t.check?'<div class="note" style="margin:0"><b>To check:</b> '+E(t.check)+'</div>':'')
+'<div class="set"><label>Name<input data-tk="name" value="'+E(t.name)+'"></label>'+Object.keys(t.inputs).map(function(k){return '<label>'+E(k[0].toUpperCase()+k.slice(1))+'<input data-in="'+E(k)+'" inputmode="decimal" value="'+t.inputs[k]+'"></label>'}).join('')+'<label>Weeks it uses<input data-tk="weeks_used" inputmode="decimal" value="'+t.weeks_used+'"></label></div>'
+[['income','Money in','Add a price'],['costs','What it costs','Add a cost']].map(function(w){return '<div class="pl"><h3 style="margin:0">'+w[1]+'</h3>'+lineRows(t,w[0])+'<div><button class="btn2 i i-plus" type="button" data-do="addline" data-l="'+w[0]+'">'+w[2]+'</button></div></div>'}).join('')
+'<div class="set"><label>When the money arrives<select data-p="kind">'+PAY.map(function(x){return '<option value="'+x[0]+'"'+(x[0]===p.kind?' selected':'')+'>'+x[1]+'</option>'}).join('')+'</select></label>'+(p.kind==='retreat'?num('booked_months_ahead',p.booked_months_ahead,'Months ahead they book')+num('deposit',p.deposit,'Deposit'):p.kind==='after'?num('months_after',p.months_after,'Months after'):p.kind==='before'?num('months_before',p.months_before,'Months before'):'')+'<label>Anything to check<input data-tk="check" value="'+E(t.check)+'"></label></div>'
+'<div class="go"><button class="btn2 i i-copy" type="button" data-do="copytype">Copy it</button><button class="btn-del i i-bin" type="button" data-do="deltype">Remove it</button></div><p class="sm" role="status" data-saved style="margin:0">Changes save by themselves, and every version uses them.</p></div>'}
function sizes(t){return Object.keys(t.inputs).filter(function(k){return !/%/.test(k)&&t.inputs[k]}).map(function(k){return t.inputs[k]+' '+E(k)}).join(', ')}
function drawTypes(){$('pj-types').innerHTML=table([['Type'],['Size'],['Brings in','n'],['Costs','n'],['Leaves','n']],T.map(function(t){var e=each(t);return {pop:'pjt-'+t.key,name:t.name,tag:t.check?' <span class="chip check">To check</span>':'',sub:E(t.check),cells:[sizes(t),e.inc?eur(e.inc):'No price yet',eur(e.cost),'<b>'+red(e.inc-e.cost)+'</b>']}}),'No types yet.')+T.map(function(t){return pop('pjt-'+t.key,t.name,'For '+YR+', before IVA',editor(t))}).join('')}

// ---- Saving: one save at a time, always the latest ----
var timer,busy=0,dirty=0,bad='',B='';
function bar(w){if(w)B='<span>What’s left <b>'+eur(w.L)+'</b></span><span>Lowest point <b>'+(w.low<0?eur(w.low)+'</b> in '+M[w.lowM]:'€0</b>')+'</span>';var say=bad?E(bad)+' <button type="button" data-do="retry">Try again</button>':busy||dirty?'Saving…':'Saved';
$('rc-bar').innerHTML=B+'<span class="s">'+say+'</span>';document.querySelectorAll('dialog [data-saved]').forEach(function(x){x.textContent=bad||(busy||dirty?'Saving…':'Saved. Every version uses this.')})}
function save(){dirty=1;clearTimeout(timer);timer=setTimeout(send,500);bar()}
function send(keep){if(busy)return;clearTimeout(timer);dirty=0;busy=1;bad='';
fetch('/admin/finances/projections/save',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({year:YR,rev:rev,data:S}),keepalive:keep===1}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error);rev=j.rev})}).catch(function(e){dirty=1;bad=/another window/.test(e.message)?e.message:'Not saved. Check the connection.'}).then(function(){busy=0;if(dirty&&!bad)send();bar()})}
addEventListener('pagehide',function(){if(dirty&&!bad)send(1)});addEventListener('beforeunload',function(e){if(bad)e.preventDefault()});

// ---- A booking that is new since last time ----
function news(){var now={};T.forEach(function(t){now[t.key]=N0()});booked().forEach(function(x){if(x.t)now[x.t.key][x.m]++});
if(!S.seen){S.seen=now;save();return}
var ask=[];T.forEach(function(t){var was=S.seen[t.key]||N0();now[t.key].forEach(function(n,m){if(n<=was[m]){if(n<was[m]){was[m]=n;S.seen[t.key]=was;save()}return}
var c=[t].concat(T.filter(function(x){return x!==t&&x.unit===t.unit})).filter(function(x){return S.scenarios.some(function(s){return (s.counts[x.key]||N0())[m]})})[0];
if(c)ask.push({t:t.key,c:c,m:m,more:n-was[m],n:n});else{was[m]=n;S.seen[t.key]=was;save()}})});
var one={retreats:'retreat',events:'event',festivals:'festival',days:'day'};
$('pj-ask').innerHTML=ask.map(function(a){return '<div class="note" style="display:flex;gap:10px 14px;flex-wrap:wrap;align-items:center;margin-bottom:8px"><span style="flex:1 1 280px">'+a.more+' more '+(a.c.unit==='bookings'?'“'+E(a.c.name)+'”':E(a.more===1&&one[a.c.unit]||a.c.unit))+(a.more===1?' is':' are')+' now booked in '+M[a.m]+'. Take '+(a.more===1?'one':a.more)+' off your extra ones, in every version?</span>'+[['take','btn','Yes, take '+(a.more===1?'it':'them')+' off'],['keep','btn2','No, keep them']].map(function(b){return '<button class="'+b[1]+'" type="button" data-do="'+b[0]+'" data-k="'+a.t+'" data-x="'+a.c.key+'" data-n="'+a.m+'" data-more="'+a.more+'" data-now="'+a.n+'">'+b[2]+'</button>'}).join('')+'</div>'}).join('')}

// ---- What the buttons and boxes do ----
function changed(){draw();save()}
function key(){return 't'+Date.now().toString(36)}
document.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;var d=b.dataset,s=S.scenarios[at];
if(d.v!=null){at=Number(d.v);try{localStorage.setItem('pj-v',at)}catch(x){}return draw()}
if(d.w){when=d.w;try{localStorage.setItem('pj-w',when)}catch(x){}return draw()}
if(d.step){pickM=(pickM+Number(d.step)+12)%12;return draw()}
if(d.c){var c=s.counts[d.k]||(s.counts[d.k]=N0()),n=Math.max(0,Math.min(99,c[d.n]+Number(d.c)));if(n===c[d.n])return;c[d.n]=n;return changed()}
if(!d.do)return;var box=b.closest('[data-t]'),t=box&&type(box.dataset.t);
if(d.do==='retry')return send();
if(d.do==='newv'||d.do==='copyv'){S.scenarios.push(d.do==='newv'?{name:'Version '+(S.scenarios.length+1),note:'',band:'',counts:{}}:JSON.parse(JSON.stringify(Object.assign({},s,{name:s.name+' (copy)',band:''}))));at=S.scenarios.length-1;changed();return openPop('pjv')}
if(d.do==='delv'){if(!confirm('Delete the version "'+s.name+'"?'))return;S.scenarios.splice(at,1);at=0;shut();return changed()}
if(d.do==='newtype'||d.do==='copytype'){var k=key();T.push(t?Object.assign(JSON.parse(JSON.stringify(t)),{key:k,name:t.name+' (copy)',matches:[]}):{key:k,name:'New type',unit:'bookings',inputs:{nights:1,guests:10},income:[{name:'Price',amount:0,per:'night'}],costs:[],payment:{kind:'same'},weeks_used:1,check:'',matches:[]});changed();return openPop('pjt-'+k)}
if(d.do==='deltype'){if(!confirm('Remove "'+t.name+'" from every version?'))return;T.splice(T.indexOf(t),1);S.scenarios.forEach(function(x){delete x.counts[t.key]});shut();return changed()}
if(d.do==='addline'){t[d.l].push({name:'',amount:0,per:'booking'});changed();openPop('pjt-'+t.key);var q=document.querySelectorAll('dialog [data-l="'+d.l+'"][data-f="name"]');return q[q.length-1].focus()}
if(d.do==='delline'){t[d.l].splice(Number(d.i),1);changed();return openPop('pjt-'+t.key)}
if(d.do==='take'||d.do==='keep'){if(d.do==='take')S.scenarios.forEach(function(x){var c=x.counts[d.x];if(c)c[d.n]=Math.max(0,c[d.n]-Number(d.more))});(S.seen[d.k]=S.seen[d.k]||N0())[d.n]=Number(d.now);changed();return news()}});
function edit(e){var x=e.target,d=x.dataset,box=x.closest('[data-t]'),v=x.value,n;
if(d.mp!=null){pickM=Number(v);return draw()}
if(d.vk){if(d.vk==='band'&&v)S.scenarios.forEach(function(x){if(x.band===v)x.band=''});S.scenarios[at][d.vk]=v;var hh=x.closest('dialog');if(hh&&d.vk==='name')hh.querySelector('#pop-h').textContent=v;return changed()}
if(!box)return;var t=type(box.dataset.t);if(!t)return;
var isNum=d.in!=null||d.f==='amount'||d.tk==='weeks_used'||(d.p&&d.p!=='kind');if(isNum){n=parse(v);x.classList.toggle('bad',n===null);if(n===null)return;v=n}
if(d.in!=null)t.inputs[d.in]=v;else if(d.tk)t[d.tk]=v;else if(d.l)t[d.l][d.i][d.f]=d.f==='includes_iva'?x.checked:v;
else if(d.p==='kind'){if(v!==t.payment.kind){t.payment={kind:v};if(v==='retreat')Object.assign(t.payment,{booked_months_ahead:6,deposit:500});if(v==='after')t.payment.months_after=1;if(v==='before')t.payment.months_before=1;changed();return openPop('pjt-'+t.key)}return}
else if(d.p)t.payment[d.p]=v;else return;
box.querySelector('[data-say]').innerHTML=eachSay(t);if(d.tk==='name'){var h=x.closest('dialog');if(h)h.querySelector('#pop-h').textContent=v}changed()}
document.addEventListener('input',function(e){if(e.target.tagName!=='SELECT'&&e.target.type!=='checkbox')edit(e)});
document.addEventListener('change',function(e){if(e.target.tagName==='SELECT'||e.target.type==='checkbox')edit(e)});
draw();news();
})();`;
