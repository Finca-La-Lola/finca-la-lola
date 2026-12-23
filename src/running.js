// Finances > Running Costs: what the house, marketing and everything ongoing needs month by month.
// Past months come from the real lines. Each year can also have a plan to play with: costs that are planned, and ideas that can be switched on.
// A cost can belong to another section. Its amount is then changed there only, and copied here whenever that section saves (see syncListing).
import { esc, html, redirect } from './lib.js';

const SECTIONS = ['House', 'Marketing', 'Other ongoing'];
const PART = { house: 'House', marketing: 'Marketing', retainer: 'Other ongoing', travel: 'Other ongoing', admin: 'Other ongoing' };
const all = async (env, sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results;
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const months12 = (v) => (Array.isArray(v) && v.length === 12 && v.every((n) => Number.isFinite(n) && Math.abs(n) < 1e7) ? v.map(r2) : null);
const text = (v, max = 500) => String(v ?? '').trim().slice(0, max) || null;
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const thisYear = () => new Date().getFullYear();

// The real line in a few plain words.
function plain(r) {
  const who = String(r.organisation || '').replace(/\s*\(.*\)\s*$/, ''), cat = r.cat || '';
  if (r.g === 'retainer') return "Jordan's retainer";
  if (r.g === 'marketing') return who || cat;
  if (r.g === 'house') {
    if (/mercedes/i.test(cat + who)) return 'Mercedes';
    if (/fenie|electric/i.test(who + cat)) return 'Electricity';
    if (/starlink/i.test(who)) return 'Internet';
    if (/^utilities/i.test(cat)) return 'Gas and other utilities';
    if (/^repairs/i.test(cat)) return 'Repairs and hardware';
    if (/^grounds/i.test(cat)) return 'Garden';
    if (/^food/i.test(cat)) return 'Food and drink';
  }
  if (/flights/i.test(cat)) return 'Flights and other travel';
  const c = cat.replace(/^travel - /i, '').replace(/ & /g, ' and ').replace(/ - to identify/i, ', to identify');
  return c ? c[0].toUpperCase() + c.slice(1) : who || 'Other';
}

// ---------- Listings feed the plan ----------
function listingMonths(l, year, now) {
  const cost = r2(l.cost_eur);
  if (!cost || ['commission', 'free'].includes(l.cost_period)) return Array(12).fill(0);
  if (l.cost_period === 'month') return Array(12).fill(cost);
  let m = String(l.renews_on || '').startsWith(year + '-') ? Number(l.renews_on.slice(5, 7)) - 1 : (now || []).findIndex((n) => n);
  if (!(m >= 0 && m < 12)) m = 0;
  return Array.from({ length: 12 }, (_, i) => (i === m ? cost : 0));
}
// Called when a listing is saved: this year's and later plans follow it. Earlier years stay as they were.
export async function syncListing(env, id) {
  const l = await env.DB.prepare('SELECT * FROM listings WHERE id = ?').bind(id).first();
  const rows = await all(env, "SELECT id, year, months FROM running_costs WHERE source = 'listing' AND source_id = ? AND year >= ?", id, thisYear());
  if (!l || !rows.length) return;
  await env.DB.batch(rows.map((r) => env.DB.prepare('UPDATE running_costs SET months = ?, name = ? WHERE id = ?').bind(JSON.stringify(listingMonths(l, r.year, JSON.parse(r.months))), l.platform + ' listing', r.id)));
}
export const dropListing = (env, id) => env.DB.prepare("UPDATE running_costs SET source = NULL, source_id = NULL WHERE source = 'listing' AND source_id = ?").bind(id).run();
// The panel on a listing's own page.
export async function listingPlan(env, l) {
  const rows = await all(env, "SELECT year, state FROM running_costs WHERE source = 'listing' AND source_id = ? ORDER BY year", l.id);
  const y = thisYear() + (new Date().getMonth() >= 9 ? 1 : 0);
  const paid = l.cost_eur && !['commission', 'free'].includes(l.cost_period);
  return `<section class="panel"><h2>Running Costs</h2>${rows.map((r) => `<p style="margin:0 0 8px">In the <a href="/admin/finances/running?year=${r.year}">${r.year} plan</a> as ${r.state === 'idea' ? 'an idea' : 'planned'}. Change the cost here and the plan follows.</p>`).join('')}${rows.some((r) => r.year === y) ? '' : paid ? `<form method="post" action="/admin/finances/running/listing" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><input type="hidden" name="year" value="${y}"><input type="hidden" name="listing_id" value="${l.id}"><span>Not in the ${y} plan.</span><button class="btn2 i i-plus" name="state" value="idea">Add as an idea</button><button class="btn2 i i-plus" name="state" value="planned">Add as planned</button></form>` : `<p class="lead" style="margin:0">Add a yearly or monthly cost above and you can put it in the ${y} plan.</p>`}</section>`;
}

const pick = (r) => ({ id: r.id, section: r.section, name: r.name, months: JSON.parse(r.months), state: r.state, is_on: r.is_on ? 1 : 0, bundle: r.bundle || '', why: r.why || '', check_note: r.check_note || '', source: r.source || '', source_id: r.source_id });

// ---------- Saving ----------
export async function runningPost({ env, request, sub }) {
  if (sub === 'save' || sub === 'delete') {
    let d; try { d = await request.json(); } catch (e) { return json({ error: 'Not understood' }, 400); }
    const id = Number(d && d.id) || null;
    if (sub === 'delete') { await env.DB.prepare('DELETE FROM running_costs WHERE id = ? AND COALESCE(source, \'\') <> \'campaign\'').bind(id).run(); return json({ ok: 1 }); }
    let months = months12(d.months); const year = Number(d.year);
    if (!months || !SECTIONS.includes(d.section) || !(year > 2000 && year < 2100)) return json({ error: 'Please check the amounts' }, 400);
    let name = text(d.name, 200) || 'New cost';
    const old = id ? await env.DB.prepare('SELECT * FROM running_costs WHERE id = ?').bind(id).first() : null;
    if (id && !old) return json({ error: 'This cost has been removed' }, 404);
    if (old && old.source === 'listing') {
      const l = await env.DB.prepare('SELECT * FROM listings WHERE id = ?').bind(old.source_id).first();
      if (l) { months = listingMonths(l, old.year, months); name = old.name; }
    }
    // A campaign's cost is changed on the Marketing plan. Here it can only be switched on or made planned.
    if (old && old.source === 'campaign') { months = JSON.parse(old.months); name = old.name; d.bundle = old.bundle; d.section = old.section; }
    const v = [d.section, name, JSON.stringify(months), d.state === 'idea' ? 'idea' : 'planned', d.is_on ? 1 : 0, text(d.bundle, 200), text(d.why), text(d.check_note)];
    const row = id
      ? await env.DB.prepare('UPDATE running_costs SET section = ?, name = ?, months = ?, state = ?, is_on = ?, bundle = ?, why = ?, check_note = ? WHERE id = ? RETURNING *').bind(...v, id).first()
      : await env.DB.prepare('INSERT INTO running_costs (section, name, months, state, is_on, bundle, why, check_note, year) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *').bind(...v, year).first();
    return json(pick(row));
  }
  const f = await request.formData();
  const year = Number(f.get('year')) || 0;
  if (sub === 'listing') {
    const l = await env.DB.prepare('SELECT * FROM listings WHERE id = ?').bind(Number(f.get('listing_id')) || 0).first();
    if (l && year > 2000 && year < 2100) await env.DB.prepare("INSERT OR IGNORE INTO running_costs (year, section, name, months, state, is_on, why, source, source_id) VALUES (?, 'Marketing', ?, ?, ?, 0, ?, 'listing', ?)")
      .bind(year, l.platform + ' listing', JSON.stringify(listingMonths(l, year)), f.get('state') === 'planned' ? 'planned' : 'idea', 'From Listings', l.id).run();
    return redirect(`/admin/finances/running?year=${year}`);
  }
  if (sub === 'next') {
    const has = await env.DB.prepare('SELECT 1 FROM running_costs WHERE year = ?').bind(year + 1).first();
    if (!has) {
      await env.DB.prepare('INSERT INTO running_costs (year, section, name, months, state, is_on, bundle, why, check_note, source, source_id) SELECT year + 1, section, name, months, state, is_on, bundle, why, check_note, source, source_id FROM running_costs WHERE year = ? AND COALESCE(source, \'\') <> \'campaign\' ORDER BY id').bind(year).run();
    }
    return redirect(`/admin/finances/running?year=${year + 1}`);
  }
  if (sub === 'upload') {
    const bad = (m) => redirect(`/admin/finances/running?year=${year || thisYear()}&err=${encodeURIComponent(m)}`);
    const file = f.get('file');
    let d; try { d = JSON.parse(await file.text()); } catch (e) { return bad('That file could not be read. It should be the starting figures file, ending in .json.'); }
    const y = Number(d && d.year), items = d && d.items;
    if (!(y > 2000 && y < 2100) || !Array.isArray(items) || !items.length) return bad('That file has no year or no costs in it.');
    const wrong = items.find((i) => !i || !i.name || !SECTIONS.includes(i.section) || !months12(i.months));
    if (wrong) return bad(`"${(wrong && wrong.name) || 'A cost'}" does not have a known part and 12 amounts.`);
    const have = await all(env, 'SELECT name, source, source_id FROM running_costs WHERE year = ?', y);
    const names = new Set(have.map((r) => r.name.toLowerCase())), linked = new Set(have.filter((r) => r.source === 'listing').map((r) => r.source_id));
    const lists = await all(env, 'SELECT * FROM listings');
    const recs = [], fill = [];
    for (const i of items) {
      const name = text(i.name, 200);
      if (names.has(name.toLowerCase())) continue;
      names.add(name.toLowerCase());
      let months = months12(i.months), source = null;
      const l = i.section === 'Marketing' && /\blisting$/i.test(name) && lists.find((x) => x.platform.toLowerCase() === name.replace(/\s*listing$/i, '').toLowerCase());
      if (l && linked.has(l.id)) continue;
      if (l) {
        // The amount belongs to the listing. One that has no cost yet takes it from the file.
        if (l.cost_eur === null && months.some(Boolean)) {
          l.cost_eur = Math.max(...months); l.cost_period = months.every((n) => n === months[0]) ? 'month' : 'year';
          fill.push(env.DB.prepare('UPDATE listings SET cost_eur = ?, cost_period = ? WHERE id = ? AND cost_eur IS NULL').bind(l.cost_eur, l.cost_period, l.id));
        }
        months = listingMonths(l, y, months); source = l.id; linked.add(l.id);
      }
      recs.push([i.section, name, JSON.stringify(months), i.state === 'idea' ? 'idea' : 'planned', text(i.bundle, 200), text(i.why), text(i.check), source]);
    }
    if (recs.length) await env.DB.batch([...fill, env.DB.prepare(`INSERT INTO running_costs (year, section, name, months, state, is_on, bundle, why, check_note, source, source_id)
      SELECT ?, ${[0, 1, 2, 3].map((n) => `json_extract(value, '$[${n}]')`).join(', ')}, 0, ${[4, 5, 6].map((n) => `json_extract(value, '$[${n}]')`).join(', ')}, CASE WHEN json_extract(value, '$[7]') IS NULL THEN NULL ELSE 'listing' END, json_extract(value, '$[7]') FROM json_each(?)`).bind(y, JSON.stringify(recs))]);
    return redirect(`/admin/finances/running?year=${y}&added=${recs.length}`);
  }
  return html('Not found', 404);
}

// ---------- The page ----------
export async function runningPage({ env, rows, y, url, email, layout, tabs, picker, css }) {
  const items = (await all(env, 'SELECT * FROM running_costs WHERE year = ? ORDER BY id', y)).map(pick);
  const mine = rows.filter((r) => r.counts && r.direction === 'out' && r.year === y);
  const real = Array.from({ length: 12 }, () => ({})), ev = Array(12).fill(0);
  let any = false;
  for (const r of mine) {
    const m = Number(String(r.on_date).slice(5, 7)) - 1;
    if (r.g === 'event' && /^marketing/i.test(r.cat)) ev[m] = r2(ev[m] + r.net);
    const s = PART[r.g]; if (!s) continue;
    any = true;
    const k = plain(r), at = (real[m][s] = real[m][s] || {});
    at[k] = r2((at[k] || 0) + r.net);
  }
  const setup = r2(mine.filter((r) => r.g === 'setup').reduce((a, r) => a + r.net, 0));
  const linked = new Set(items.filter((i) => i.source === 'listing').map((i) => i.source_id));
  const lists = (await all(env, "SELECT id, platform, cost_eur FROM listings WHERE cost_eur > 0 AND COALESCE(cost_period, '') NOT IN ('commission', 'free') ORDER BY platform")).filter((l) => !linked.has(l.id));
  const plans = await all(env, 'SELECT DISTINCT year FROM running_costs');
  const has = (n) => plans.some((p) => p.year === n), yr = Number(y), future = yr > thisYear();
  const planning = items.length > 0 || future;
  const data = JSON.stringify({ year: yr, now: new Date().toISOString().slice(0, 7), items, real, ev, any, planning }).replace(/</g, '\\u003c');
  const post = (action, inner, attrs = '') => `<form method="post" action="/admin/finances/running/${action}"${attrs} style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:0">${inner}</form>`;
  const upload = post('upload', `<input type="hidden" name="year" value="${y}"><input type="file" name="file" accept=".json,application/json" required style="max-width:100%" aria-label="Starting figures file"><button class="btn2 i i-upload" type="submit">Load it</button>`, ' enctype="multipart/form-data"');
  const added = url.searchParams.get('added'), err = url.searchParams.get('err');
  return layout('Running Costs', 'finances_running', email, `${css}${CSS}
${tabs}
<div class="top"><div><h1>Running Costs</h1><p class="lead">${planning ? `What ${y} needs, month by month. Change anything and the totals move straight away.` : `What ${y} really cost to run, month by month.`} All before IVA.</p></div><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">${planning ? '' : `<a class="btn" href="/admin/finances/running?year=${yr + 1}">Plan ${yr + 1}</a>`}${picker}</div></div>
${err ? `<div class="note" style="background:#f3d6d8">${esc(err)} Nothing has gone in.</div>` : ''}${added ? `<div class="note" style="background:#dfe7d8">${Number(added) ? esc(Number(added)) + ' costs loaded.' : 'Nothing new to load.'} Any that were already here were left alone.</div>` : ''}
${planning && !items.length ? `<section class="panel"><h2>Start the ${y} plan</h2><p style="margin:0 0 12px">Load the starting figures file from the Finance chat, or add costs one at a time below.</p>${upload}${has(yr - 1) ? `<div style="margin-top:12px">${post('next', `<input type="hidden" name="year" value="${yr - 1}"><button class="btn2" type="submit">Start from the ${yr - 1} plan</button>`)}</div>` : ''}</section>` : ''}
<section class="panel" id="rc-tot"></section>
<section class="panel"><h2>Month by month</h2><p class="lead" style="margin:0 0 10px">${planning ? 'Open a month to see everything in it.' : 'What was spent, and on what. Open a month to see more.'}</p><div id="rc-mon"></div></section>
${planning ? `<section class="panel"><div class="top" style="align-items:center"><h2 style="margin:0">The plan</h2><button class="btn i i-plus" type="button" data-add="planned">Add a cost</button></div><div id="rc-plan"></div></section>
<section class="panel"><div class="top" style="align-items:center"><div><h2 style="margin:0">Ideas</h2><p class="lead" style="margin:4px 0 0">Switch one on to see what it does to the year. Ideas never change the planned total until you make them planned.</p></div><button class="btn2 i i-plus" type="button" data-add="idea">Add an idea</button></div><div id="rc-idea"></div></section>
${lists.length ? `<section class="panel"><h2>Listings not in this plan</h2>${lists.map((l) => `<div class="rc-l"><a href="/admin/listings/${l.id}">${esc(l.platform)}</a><span>€${esc(String(l.cost_eur))}</span>${post('listing', `<input type="hidden" name="year" value="${y}"><input type="hidden" name="listing_id" value="${l.id}"><button class="btn2 i i-plus" name="state" value="idea">Add as an idea</button>`)}</div>`).join('')}</section>` : ''}
<section class="panel"><div style="display:flex;gap:20px;flex-wrap:wrap;align-items:center;justify-content:space-between">${has(yr + 1) ? `<a class="btn2" href="/admin/finances/running?year=${yr + 1}">See the ${yr + 1} plan</a>` : items.length ? post('next', `<input type="hidden" name="year" value="${y}"><button class="btn2" type="submit">Start ${yr + 1} from this one</button>`) : ''}${items.length ? `<details><summary style="cursor:pointer;font-size:14px">Load a starting figures file</summary><div style="margin-top:10px">${upload}</div></details>` : ''}</div></section>
<div id="rc-bar" aria-live="polite"></div>` : ''}
<p class="sm" style="margin:0">${setup ? `One-off house set-up (€${esc(Math.round(setup).toLocaleString('en-GB'))} in ${y}), development` : 'One-off house set-up, development'} and event costs are not running costs, so they are not in these totals. ${planning ? 'The plan never changes the main Finances figures.' : ''}</p>
<datalist id="rc-b"></datalist><script id="rc-data" type="application/json">${data}</script><script>${CLIENT}</script>`);
}

const CSS = `<style>
.rc-m>summary{display:grid;grid-template-columns:18px 100px minmax(0,1fr) auto;gap:10px;align-items:start;padding:14px 6px;border-top:1px solid #e6e0c8;cursor:pointer;list-style:none}.rc-m>summary::-webkit-details-marker{display:none}
.rc-m>summary:before,.rc-i>summary:before{content:'▸';color:#4a4a42}.rc-m[open]>summary:before,.rc-i[open]>summary:before{content:'▾'}.rc-m[open]>summary,.rc-m>summary:hover{background:#f4efd8}
.rc-m .w{font-size:14px;line-height:1.55}.rc-m .a{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}.rc-m .a b{font-size:18px}.rc-in{padding:4px 6px 18px 34px;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:8px 28px}.rc-in h3{margin:10px 0 4px;font-size:15px}
.rc-l{display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-top:1px solid #e6e0c8;font-size:14px;align-items:center}.rc-l span:last-child{white-space:nowrap}
.rc-h{display:flex;justify-content:space-between;gap:12px;align-items:center;margin:18px 0 4px;flex-wrap:wrap}.rc-h h3{margin:0}
.rc-i{border-top:1px solid #e6e0c8}.rc-i>summary{display:grid;grid-template-columns:18px minmax(0,1fr) auto;gap:10px;padding:11px 6px;cursor:pointer;list-style:none;align-items:center}.rc-i>summary::-webkit-details-marker{display:none}.rc-i>summary:hover,.rc-i[open]>summary{background:#f4efd8}
.rc-w{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:start;gap:4px}.rc-w>.sw{padding:13px 6px 0 0;border-top:1px solid #e6e0c8;align-self:stretch}
.sw input{appearance:none;width:40px;height:22px;border-radius:99px;background:#cfc8a6;position:relative;cursor:pointer;margin:0;padding:0;border:0;transition:background .15s}.sw input:after{content:'';position:absolute;left:3px;top:3px;width:16px;height:16px;border-radius:50%;background:#fff;transition:left .15s}.sw input:checked{background:#3B4E3E}.sw input:checked:after{left:21px}.sw input:focus-visible{outline:2px solid #A73E46;outline-offset:2px}
.rc-e{padding:12px 6px 18px 34px}.rc-g{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px}.rc-g label,.rc-e .f label{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600}.rc-g input{padding:8px;text-align:right;width:100%;min-width:0}.rc-e .f{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px;margin:0 0 14px}.rc-e input.bad{border-color:#A73E46;background:#f3d6d8}
.rc-q{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 12px;font-size:14px}.rc-q input{width:110px}.rc-q select,.rc-q input{padding:8px}
#rc-bar{position:sticky;bottom:10px;z-index:6;background:#3B4E3E;color:#fff;border-radius:12px;padding:12px 18px;display:flex;gap:8px 26px;flex-wrap:wrap;align-items:baseline;box-shadow:0 4px 16px rgba(0,0,0,.2)}#rc-bar b{font-size:20px;font-variant-numeric:tabular-nums}#rc-bar .s{margin-left:auto;font-size:13px}#rc-bar button{font:inherit;font-size:13px;color:#fff;background:none;border:0;text-decoration:underline;cursor:pointer;padding:0}
@media(max-width:700px){.pm{display:none}#rc-tot td,#rc-tot th{padding-left:4px;padding-right:4px}.rc-m>summary{grid-template-columns:14px minmax(0,1fr) auto;gap:6px}.rc-m .w{grid-column:2/-1;grid-row:2}.rc-in,.rc-e{padding-left:6px}.rc-g{grid-template-columns:repeat(3,minmax(0,1fr))}#rc-bar{gap:4px 16px;padding:10px 14px}#rc-bar b{font-size:17px}}
</style>`;

// Runs in the browser. No backticks or dollar-braces in here: it sits inside a template string.
const CLIENT = String.raw`(function(){
var D=JSON.parse(document.getElementById('rc-data').textContent),I=D.items,P=['House','Marketing','Other ongoing'];
var M=['January','February','March','April','May','June','July','August','September','October','November','December'];
var $=function(i){return document.getElementById(i)},openM={},openI={},timers={},pending={},busy={},failed={};
function E(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return '&#'+c.charCodeAt(0)+';'})}
function eur(n){var a=Math.round(Math.abs(n)).toLocaleString('en-GB');return (Math.round(n)<0?'−':'')+'€'+a}
function sum(a){return a.reduce(function(x,y){return x+y},0)}
function yr(i){return sum(i.months)}
function parse(s){s=String(s).replace(/[€\s]/g,'');if(s==='')return 0;if(!/^\d[\d.,]*$/.test(s))return null;if(/^\d{1,3}([.,]\d{3})+$/.test(s))s=s.replace(/[.,]/g,'');else{var k=Math.max(s.lastIndexOf('.'),s.lastIndexOf(','));if(k>=0)s=s.slice(0,k).replace(/[.,]/g,'')+'.'+s.slice(k+1).replace(/[.,]/g,'')}var n=Number(s);return isFinite(n)&&n<1e7?Math.round(n*100)/100:null}
function planned(i){return i.state==='planned'}
function counted(i){return planned(i)||i.is_on}
function tot(f,p,m){return sum(I.filter(function(i){return f(i)&&(!p||i.section===p)}).map(function(i){return m==null?yr(i):i.months[m]}))}
function realOf(p,m){var a=[];(m==null?D.real:[D.real[m]]).forEach(function(x){P.forEach(function(q){if(!p||p===q)Object.keys(x[q]||{}).forEach(function(k){a.push(x[q][k])})})});return sum(a)}
function hasReal(m){return P.some(function(p){return D.real[m][p]})}
function pattern(i){var n=i.months.filter(Boolean);if(!n.length)return 'No amount yet';var same=n.every(function(x){return x===n[0]});
if(n.length===12)return same?eur(n[0])+' every month':'Changes by month, about '+eur(yr(i)/12);
var w=M.filter(function(_,k){return i.months[k]});if(n.length===1)return eur(n[0])+' in '+w[0];
return (same?eur(n[0])+' in ':eur(yr(i))+' over ')+(w.length>4?w.length+' months':w.map(function(x){return x.slice(0,3)}).join(', '))}
function once(i){return i.months.filter(Boolean).length===1}
function low(s){return /^(Electricity|Internet|Insurance|Butane|Repairs|Plants|Garden|Food|Gas|Travel|Flights|Car|Fuel|Parking|Meals|Software|Bank|Professional|Accountant|More|Summer|Accommodation|Clothing|Other|Research)/.test(s)?s[0].toLowerCase()+s.slice(1):s}
function short(s){return low(String(s).replace(/:.*$/,'').replace(/\s*\(.*\)$/,''))}
function words(list){var back=sum(list.map(function(x){return Math.min(0,x.n)}));list=list.filter(function(x){return Math.round(x.n)>0}).sort(function(a,b){return b.n-a.n});var t=list.slice(0,4),rest=list.slice(4);
var keep=rest.filter(function(x){return x.once});rest=rest.filter(function(x){return !x.once});
var s=t.concat(keep).map(function(x){return E(short(x.k))+' '+eur(x.n)+(x.once?' (once a year)':'')+(x.idea?' (idea)':'')}).join(', ');
return s+(rest.length?', and '+eur(sum(rest.map(function(x){return x.n})))+' of smaller things':'')+(Math.round(back)&&s?', less '+eur(-back)+' refunded':'')}
function monthList(p,m){if(D.planning)return I.filter(function(i){return i.section===p&&counted(i)&&i.months[m]}).map(function(i){return {k:i.name,n:i.months[m],once:once(i),idea:!planned(i),id:i.id}});
var r=D.real[m][p]||{};return Object.keys(r).map(function(k){return {k:k,n:r[k]}})}
function realList(p,m){var r=D.real[m][p]||{};return Object.keys(r).map(function(k){return {k:k,n:r[k]}}).sort(function(a,b){return b.n-a.n})}
function rows(list){return list.map(function(x){return '<div class="rc-l"><span>'+E(x.k)+(x.once?' <span class="sm">once a year</span>':'')+(x.idea?' <span class="chip check">Idea</span>':'')+'</span><span>'+eur(x.n)+'</span></div>'}).join('')}

function drawTot(){var h='',evT=sum(D.ev);
if(D.planning){var on=I.some(function(i){return !planned(i)&&i.is_on}),a=tot(planned),b=tot(counted);
h='<h2>'+D.year+' at a glance</h2><div class="tablebox"><table><thead><tr><th></th><th class="n">Planned</th><th class="n">With ideas</th><th class="n pm">Planned, a month</th>'+(D.any?'<th class="n">Spent so far</th>':'')+'</tr></thead><tbody>'+P.map(function(p){var pl=tot(planned,p),id=I.filter(function(i){return i.section===p&&!planned(i)}),off=sum(id.map(yr));
return '<tr><td><b>'+p+'</b>'+(id.length?'<br><span class="sm">'+id.length+(id.length===1?' idea':' ideas')+' worth '+eur(off)+'</span>':'')+'</td><td class="n">'+eur(pl)+'</td><td class="n">'+eur(tot(counted,p))+'</td><td class="n sm pm">'+eur(pl/12)+'</td>'+(D.any?'<td class="n">'+eur(realOf(p))+'</td>':'')+'</tr>'}).join('')+'<tr class="big"><td>The year</td><td class="n">'+eur(a)+'</td><td class="n">'+eur(b)+'</td><td class="n pm">'+eur(a/12)+'</td>'+(D.any?'<td class="n">'+eur(realOf())+'</td>':'')+'</tr></tbody></table></div>'+(!tot(planned,P[2])&&I.some(function(i){return i.section===P[2]})?'<div class="note" style="margin-top:12px"><b>Other ongoing is not in the planned total yet.</b> That is the retainer, travel and admin. They are all still ideas, worth '+eur(sum(I.filter(function(i){return i.section===P[2]}).map(yr)))+' for the year.</div>':'')+(on?'':'<p class="sm" style="margin:8px 0 0">No ideas are switched on, so both totals are the same.</p>');
bar(a,b)}
else{var n=D.real.filter(function(_,m){return hasReal(m)}).length||1;
h='<h2>'+D.year+' at a glance</h2><table><thead><tr><th></th><th class="n">Spent</th><th class="n">Average a month</th></tr></thead><tbody>'+P.map(function(p){var by={};D.real.forEach(function(x){Object.keys(x[p]||{}).forEach(function(k){by[k]=(by[k]||0)+x[p][k]})});
return '<tr><td><b>'+p+'</b><br><span class="sm">'+(words(Object.keys(by).map(function(k){return {k:k,n:by[k]}}))||'Nothing')+'</span></td><td class="n">'+eur(realOf(p))+'</td><td class="n sm">'+eur(realOf(p)/n)+'</td></tr>'}).join('')+'<tr class="big"><td>The year</td><td class="n">'+eur(realOf())+'</td><td class="n">'+eur(realOf()/n)+'</td></tr></tbody></table>'}
if(Math.round(evT))h+='<p class="sm" style="margin:10px 0 0">A further <b>'+eur(evT)+'</b> of marketing was spent on events. It counts in each event, not here.</p>';
$('rc-tot').innerHTML=h}

function drawMon(){$('rc-mon').innerHTML=M.map(function(name,m){var pl=tot(planned,null,m),id=tot(counted,null,m),rl=realOf(null,m),hr=hasReal(m);
if(!D.planning&&!hr&&!D.ev[m])return '';
var w=P.map(function(p){var l=monthList(p,m),t=sum(l.map(function(x){return x.n}));return l.length?'<div><b>'+p+' '+eur(t)+':</b> '+(words(l)||'refunds only')+'</div>':''}).join('')||'Nothing planned yet.';
if(!D.planning&&Math.round(D.ev[m]))w+='<div class="sm">Marketing for events: '+eur(D.ev[m])+', counted in the events</div>';
var a=D.planning?'<b>'+eur(pl)+'</b>'+(Math.round(id)!==Math.round(pl)?'<br><span class="sm">'+eur(id)+' with ideas</span>':'')+(hr?'<br><span class="sm">Spent '+eur(rl)+'</span><br><span class="sm'+(rl>pl?' neg':'')+'">'+eur(Math.abs(rl-pl))+(rl>pl?' over':' under')+'</span>':''):'<b>'+eur(rl)+'</b>';
var d=P.map(function(p){var l=monthList(p,m).sort(function(x,y){return y.n-x.n}),r=realList(p,m);if(!l.length&&!r.length)return '';return '<div><h3>'+p+'</h3>'+(D.planning&&hr?'<div class="sm">Planned '+eur(tot(planned,p,m))+', spent '+eur(realOf(p,m))+'</div>':'')+rows(l)+(D.planning&&r.length?'<div class="sm" style="margin-top:8px"><b>Spent on</b></div>'+rows(r):'')+'</div>'}).join('');
if(Math.round(D.ev[m]))d+='<div><h3>Marketing for events</h3><div class="sm">Counted in each event, not in the total</div>'+rows([{k:'Spent on events',n:D.ev[m]}])+'</div>';
if(hr)d+='<div style="align-self:end"><a class="sm" href="/admin/finances?year='+D.year+'">See the actual lines in The year</a></div>';
return '<details class="rc-m" data-m="'+m+'"'+(openM[m]?' open':'')+'><summary><b>'+name+'</b><div class="w">'+w+'</div><div class="a">'+a+'</div></summary><div class="rc-in">'+d+'</div></details>'}).join('')||'<p class="lead">Nothing yet.</p>'}

function head(i){return '<span><b>'+E(i.name)+'</b>'+(i.check_note?' <span class="chip check">To check</span>':'')+(i.source==='listing'?' <span class="chip pub">From Listings</span>':i.source==='campaign'?' <span class="chip pub">From the Marketing plan</span>':'')+'<br><span class="sm">'+(i.state==='idea'&&!i.bundle?E(i.section)+'. ':'')+E(pattern(i))+(i.why?'. '+E(i.why):'')+'</span></span><span class="n"><b>'+eur(yr(i))+'</b></span>'}
function editor(i){if(i.source==='campaign')return '<div class="rc-e"><p style="margin:0 0 12px;font-size:14px">'+(planned(i)&&i.bundle?'Part of '+E(i.bundle)+'. ':'')+'The name and amount are kept in the Marketing plan. <a href="/admin/marketing?year='+D.year+'#campaigns">Change them there</a> and they change here.</p><button class="btn2" type="button" data-do="flip">'+(planned(i)?'Make it an idea':'Make it planned')+'</button></div>';
var L=i.source==='listing',f=i.months.filter(Boolean),one=L&&f.length<12;
return '<div class="rc-e">'+(i.check_note?'<div class="note" style="margin-bottom:12px"><b>To check:</b> <span data-q>'+E(i.check_note)+'</span></div>':'')
+(L?'<p style="margin:0 0 12px;font-size:14px">The amount is kept in Listings. <a href="/admin/listings/'+i.source_id+'">Change it there</a> and it changes here.</p>'+(one?'<div class="rc-q"><label>Paid in <select data-lm>'+M.map(function(n,k){return '<option value="'+k+'"'+(i.months[k]?' selected':'')+'>'+n+'</option>'}).join('')+'</select></label><span class="sm">A renewal date in '+D.year+' on the listing sets this for you.</span></div>':'')
:'<div class="rc-q"><span>Quick fill: €</span><input data-qa inputmode="decimal" aria-label="Amount" value="'+(f.length?f[0]:'')+'"><select data-qh aria-label="How often"><option value="all">every month</option>'+M.map(function(n,k){return '<option value="'+k+'"'+(f.length===1&&i.months[k]?' selected':'')+'>once, in '+n+'</option>'}).join('')+'<option value="on">only in the months that have an amount</option></select><button class="btn2" type="button" data-do="fill">Fill</button></div>'
+'<div class="rc-g">'+M.map(function(n,k){return '<label>'+n.slice(0,3)+'<input data-mo="'+k+'" inputmode="decimal" value="'+i.months[k]+'"></label>'}).join('')+'</div>')
+'<div class="f" style="margin-top:14px">'+(L?'':'<label>Name<input data-k="name" value="'+E(i.name)+'"></label>')+'<label>Part<select data-k="section">'+P.map(function(p){return '<option'+(p===i.section?' selected':'')+'>'+p+'</option>'}).join('')+'</select></label><label>Why this amount<input data-k="why" value="'+E(i.why)+'"></label><label>Anything to check<input data-k="check_note" value="'+E(i.check_note)+'"></label>'+(planned(i)?'':'<label>Part of a bigger idea<input data-k="bundle" list="rc-b" placeholder="e.g. Autumn marketing plan" value="'+E(i.bundle)+'"></label>')+'</div>'
+'<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn'+(planned(i)?'2':'')+'" type="button" data-do="flip">'+(planned(i)?'Make it an idea':'Make it planned')+'</button><button class="btn2 i i-copy" type="button" data-do="copy">Copy</button><button class="btn-del i i-bin" type="button" data-do="del" style="margin-left:auto">Remove</button></div></div>'}
function row(i){var d='<details class="rc-i" data-id="'+i.id+'"'+(openI[i.id]?' open':'')+'><summary>'+head(i)+'</summary>'+editor(i)+'</details>';
return planned(i)?d:'<div class="rc-w"><label class="sw"><input type="checkbox" data-sw="'+i.id+'"'+(i.is_on?' checked':'')+' aria-label="Switch on '+E(i.name)+'"></label>'+d+'</div>'}
function drawList(){if(!D.planning)return;
$('rc-plan').innerHTML=P.map(function(p){var l=I.filter(function(i){return planned(i)&&i.section===p});return '<div class="rc-h"><h3>'+p+'</h3><b>'+eur(tot(planned,p))+'</b></div>'+(l.map(row).join('')||'<p class="lead" style="margin:0">Nothing planned here yet.</p>')}).join('');
var id=I.filter(function(i){return !planned(i)}),b=[];id.forEach(function(i){if(i.bundle&&b.indexOf(i.bundle)<0)b.push(i.bundle)});
$('rc-idea').innerHTML=(b.map(function(n,x){var l=id.filter(function(i){return i.bundle===n}),on=l.every(function(i){return i.is_on});return '<div class="rc-h"><span style="display:flex;gap:10px;align-items:center"><label class="sw" style="display:flex"><input type="checkbox" data-bsw="'+x+'"'+(on?' checked':'')+' aria-label="Switch on all of '+E(n)+'"></label><h3>'+E(n)+'</h3></span><span style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><b>'+eur(sum(l.map(yr)))+'</b><button class="btn2 i i-plus" type="button" data-badd="'+x+'">Add a cost to it</button><button class="btn2" type="button" data-bplan="'+x+'">Make it all planned</button></span></div>'+l.map(row).join('')}).join('')+(b.length&&id.some(function(i){return !i.bundle})?'<div class="rc-h"><h3>Single ideas</h3></div>':'<div style="height:12px"></div>')+id.filter(function(i){return !i.bundle}).map(row).join(''))||'';
if(!id.length)$('rc-idea').innerHTML='<p class="lead">No ideas yet.</p>';
B=b;$('rc-b').innerHTML=b.map(function(n){return '<option value="'+E(n)+'">'}).join('')}
var B=[];
function bar(a,b){var f=Object.keys(failed).length,w=Object.keys(pending).length+Object.keys(busy).length;$('rc-bar').innerHTML='<span>Planned <b>'+eur(a)+'</b></span><span>With ideas <b>'+eur(b)+'</b></span>'+(Math.round(b-a)?'<span>+'+eur(b-a)+'</span>':'')+'<span class="s">'+(f?'Not saved. <button type="button" data-retry>Try again</button>':w?'Saving…':'Saved')+'</span>'}
function totals(){drawTot();drawMon()}
function all(){totals();drawList()}
function get(id){return I.filter(function(i){return i.id===Number(id)})[0]}

function call(path,body,keep){return fetch('/admin/finances/running/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),keepalive:!!keep}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||'Not saved');return j})})}
function body(i){return {id:i.id,year:D.year,section:i.section,name:i.name,months:i.months,state:i.state,is_on:i.is_on,bundle:i.bundle,why:i.why,check_note:i.check_note}}
// Saves to one cost go one after another, so an older save can never land on top of a newer one.
function save(i,now){pending[i.id]=1;clearTimeout(timers[i.id]);timers[i.id]=setTimeout(function(){send(i)},now?0:600);bar(tot(planned),tot(counted))}
function send(i,keep){if(!keep&&busy[i.id])return;if(I.indexOf(i)<0)return;delete pending[i.id];busy[i.id]=1;
call('save',body(i),keep).then(function(){delete failed[i.id]},function(){failed[i.id]=1}).then(function(){delete busy[i.id];if(pending[i.id])send(i);bar(tot(planned),tot(counted))})}
function create(o){var n=Object.assign({year:D.year,section:'House',name:'New cost',months:M.map(function(){return 0}),state:'planned',is_on:0,bundle:'',why:'',check_note:''},o);
call('save',n).then(function(r){I.push(r);openI[r.id]=1;all();var el=document.querySelector('.rc-i[data-id="'+r.id+'"]');if(el){el.scrollIntoView({block:'center'});var q=el.querySelector('[data-k=name]');if(q){q.focus();q.select()}}},function(){alert('That could not be saved. Check your connection and try again.')})}
addEventListener('pagehide',function(){Object.keys(pending).forEach(function(id){var i=get(id);clearTimeout(timers[id]);if(i)send(i,true)})});
addEventListener('beforeunload',function(e){if(Object.keys(failed).length)e.preventDefault()});

document.addEventListener('toggle',function(e){var t=e.target;if(!t.classList)return;if(t.classList.contains('rc-m'))openM[t.dataset.m]=t.open;if(t.classList.contains('rc-i'))openI[t.dataset.id]=t.open},true);
function itemOf(el){var d=el.closest('.rc-i');return d&&get(d.dataset.id)}
function refresh(el,i){totals();el.closest('.rc-i').querySelector('summary').innerHTML=head(i);save(i)}
document.addEventListener('input',function(e){var t=e.target,i=itemOf(t);if(!i)return;
if(t.dataset.mo!=null){var n=parse(t.value);t.classList.toggle('bad',n===null);if(n!==null){i.months[t.dataset.mo]=n;refresh(t,i)}}
else if(t.dataset.k&&t.tagName==='INPUT'&&t.dataset.k!=='bundle'){i[t.dataset.k]=t.value;refresh(t,i)}});
document.addEventListener('change',function(e){var t=e.target,i;
if(t.dataset.sw){i=get(t.dataset.sw);i.is_on=t.checked?1:0;save(i,1);totals();return drawBundles()}
if(t.dataset.bsw!=null){I.filter(function(x){return !planned(x)&&x.bundle===B[t.dataset.bsw]}).forEach(function(x){x.is_on=t.checked?1:0;save(x,1)});return all()}
i=itemOf(t);if(!i)return;
if(t.dataset.lm!=null){var c=Math.max.apply(null,i.months);i.months=i.months.map(function(_,k){return k===Number(t.value)?c:0});refresh(t,i)}
if(t.dataset.k==='section'||t.dataset.k==='bundle'){i[t.dataset.k]=t.value.trim();save(i,1);all()}});
function drawBundles(){document.querySelectorAll('[data-bsw]').forEach(function(x){x.checked=I.filter(function(i){return !planned(i)&&i.bundle===B[x.dataset.bsw]}).every(function(i){return i.is_on})})}
document.addEventListener('click',function(e){var t=e.target.closest('button');if(!t)return;var i;
if(t.dataset.add)return create({state:t.dataset.add,is_on:t.dataset.add==='idea'?1:0});
if(t.dataset.badd!=null)return create({state:'idea',is_on:1,section:'Marketing',bundle:B[t.dataset.badd]});
if(t.dataset.bplan!=null){I.filter(function(x){return !planned(x)&&x.bundle===B[t.dataset.bplan]}).forEach(function(x){x.state='planned';save(x,1)});return all()}
if(t.dataset.retry!=null){Object.keys(failed).forEach(function(id){delete failed[id];var x=get(id);if(x)save(x,1)});return}
if(!t.dataset.do)return;i=itemOf(t);if(!i)return;var box=t.closest('.rc-i');
if(t.dataset.do==='fill'){var q=box.querySelector('[data-qa]'),n=parse(q.value),h=box.querySelector('[data-qh]').value;q.classList.toggle('bad',n===null);if(n===null)return;
i.months=i.months.map(function(v,k){return h==='all'?n:h==='on'?(v?n:0):k===Number(h)?n:0});box.querySelectorAll('[data-mo]').forEach(function(x){x.value=i.months[x.dataset.mo];x.classList.remove('bad')});refresh(t,i)}
if(t.dataset.do==='flip'){i.state=planned(i)?'idea':'planned';if(i.state==='idea')i.is_on=0;save(i,1);all()}
if(t.dataset.do==='copy')create(Object.assign(body(i),{id:null,name:i.name+' (copy)',months:i.months.slice()}));
if(t.dataset.do==='del'&&confirm('Remove "'+i.name+'" from the '+D.year+' plan?')){clearTimeout(timers[i.id]);call('delete',{id:i.id}).then(function(){I.splice(I.indexOf(i),1);delete pending[i.id];delete failed[i.id];all()},function(){alert('That could not be removed. Check your connection and try again.')})}});
all();
})();`;
