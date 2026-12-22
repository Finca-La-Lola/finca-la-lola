// Home "Waiting on you", Calendar, Listings and Money.
import { esc, html, redirect } from './lib.js';
import { ensureOrganisation } from './bookings.js';

const today = () => new Date().toISOString().slice(0, 10);
const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const fmt = (d) => { if (!d) return ''; const x = new Date(String(d).slice(0, 10) + 'T12:00:00Z'); return isNaN(x) ? d : x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); };
const eur = (n) => '€' + Math.round(Number(n) || 0).toLocaleString('en-GB');
const opts = (list, v) => list.map(([k, l]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(l)}</option>`).join('');
const label = (list, k) => (list.find((x) => x[0] === k) || [k, k || ''])[1];
const keys = (pairs) => `<section class="keys">${pairs.map(([n, l]) => `<div><b>${n}</b><span>${l}</span></div>`).join('')}</section>`;
const num = (s) => { const t = String(s ?? '').replace(/[€£\s]/g, ''); if (!t) return null; const n = Number(t.includes(',') && !t.includes('.') ? t.replace(',', '.') : t.replace(/,/g, '')); return isNaN(n) ? null : n; };
const q1 = async (env, sql, ...b) => (await env.DB.prepare(sql).bind(...b).all().catch(() => ({ results: [] }))).results;

// ---------- Home: Waiting on you ----------
export async function waitingPanel(env) {
  const t = today(), in7 = addDays(t, 7), in30 = addDays(t, 30), ago2 = addDays(t, -2);
  const review = (await env.DB.prepare("SELECT count(*) AS n FROM review_items WHERE status = 'pending'").first().catch(() => ({ n: 0 }))).n;
  const tasks = await q1(env, 'SELECT t.id, t.title, t.due_on, t.person_id, p.name FROM tasks t LEFT JOIN people p ON p.id = t.person_id WHERE t.done = 0 AND t.due_on IS NOT NULL AND t.due_on <= ? ORDER BY t.due_on LIMIT 12', in7);
  const steps = await q1(env, "SELECT e.id, e.next_step, e.next_step_on, COALESCE(p.name, e.name) AS name FROM enquiries e LEFT JOIN people p ON p.id = e.person_id WHERE e.status NOT IN ('booked','lost','closed') AND COALESCE(e.next_step,'') <> '' AND e.next_step_on IS NOT NULL AND e.next_step_on <= ? ORDER BY e.next_step_on LIMIT 12", in7);
  const unanswered = await q1(env, "SELECT e.id, e.topic, e.stream, COALESCE(e.received_on, e.created_at) AS came, COALESCE(p.name, e.name) AS name FROM enquiries e LEFT JOIN people p ON p.id = e.person_id WHERE e.status = 'new' AND COALESCE(e.received_on, e.created_at) <= ? ORDER BY came DESC LIMIT 12", ago2 + ' 23:59');
  const coming = await q1(env, "SELECT id, title, start_date, end_date, guests, source FROM bookings WHERE status <> 'cancelled' AND start_date >= ? AND start_date <= ? ORDER BY start_date", t, in30);
  const listings = await q1(env, "SELECT id, platform, status, renews_on FROM listings WHERE status = 'expired' OR (renews_on IS NOT NULL AND renews_on <= ? AND status <> 'not listed') ORDER BY renews_on", in30);
  const row = (href, main, side, late) => `<a href="${href}" style="display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-top:1px solid #e6e0c8;text-decoration:none;color:inherit"><span>${main}</span><span style="font-size:13px;white-space:nowrap;${late ? 'color:#A73E46;font-weight:600' : ''}">${side}</span></a>`;
  const box = (title, href, items, empty) => `<section class="panel" style="margin:0"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px"><h2 style="margin:0 0 6px">${title}</h2><a href="${href}" style="font-size:13px">See all</a></div>${items.join('') || `<p class="lead" style="margin:0">${empty}</p>`}</section>`;
  return `<section style="margin-bottom:18px"><h2 style="margin:0 0 10px">Waiting on you</h2>
${keys([[review, 'To review'], [tasks.length + steps.length, 'Tasks and next steps due this week'], [unanswered.length, 'Enquiries with no reply'], [coming.length, 'Bookings in the next 30 days'], [listings.length, 'Listings to renew']])}
<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px">
${box('Due this week', '/admin/tasks', [...steps.map((e) => row(`/admin/enquiries/${e.id}`, `${esc(e.next_step)} · ${esc(e.name || '')}`, fmt(e.next_step_on), e.next_step_on < t)), ...tasks.map((x) => row(x.person_id ? `/admin/people/${x.person_id}#tasks` : '/admin/tasks', `${esc(x.title)}${x.name ? ' · ' + esc(x.name) : ''}`, fmt(x.due_on), x.due_on < t))], 'Nothing due this week.')}
${box('No reply yet', '/admin/enquiries?status=new', unanswered.map((e) => row(`/admin/enquiries/${e.id}`, `${esc(e.name || '')} · ${esc(String(e.topic || e.stream || '').slice(0, 50))}`, fmt(e.came), true)), 'Every enquiry has had a reply.')}
${box('Coming up', '/admin/calendar', coming.map((b) => row(`/admin/bookings/${b.id}`, `${esc(b.title || '')}${b.guests ? ' · ' + b.guests + ' guests' : ''}`, fmt(b.start_date))), 'No bookings in the next 30 days.')}
${box('Listings', '/admin/listings', listings.map((l) => row(`/admin/listings/${l.id}`, esc(l.platform), l.status === 'expired' ? 'Expired ' + fmt(l.renews_on) : 'Renews ' + fmt(l.renews_on), l.status === 'expired')), 'No listings to renew this month.')}
</div></section>`;
}

const LSTATUS = [['live', 'Live'], ['applied', 'Applied or setting up'], ['expired', 'Expired'], ['paused', 'Paused'], ['blocked', 'Blocked'], ['not listed', 'Not listed']];
const PERIODS = [['', ''], ['year', 'A year'], ['month', 'A month'], ['one-off', 'One-off'], ['commission', 'Commission'], ['free', 'Free']];
const CATS = [['rental', 'House rental'], ['stay', 'Stays'], ['venue hire', 'Venue hire'], ['events', 'Events and tickets'], ['retreats', 'Our retreats'], ['running', 'Running the house'], ['staff', 'Staff and helpers'], ['marketing', 'Marketing and listings'], ['platform fees', 'Platform fees'], ['suppliers', 'Event suppliers'], ['admin', 'Admin and professional'], ['travel', 'Travel'], ['development', 'Development (land)'], ['other', 'Other']];
const COMPANIES = [['OR', 'Osiris Retreats'], ['OE', 'Osiris Educational']];

export async function opsRoutes({ env, request, url, parts, method, email, layout }) {
  const section = parts[1], id = parts[2];

  // ---------- Calendar ----------
  if (section === 'calendar') {
    const m = /^\d{4}-\d{2}$/.test(url.searchParams.get('m') || '') ? url.searchParams.get('m') : today().slice(0, 7);
    const showCancelled = url.searchParams.get('cancelled') === '1';
    const first = m + '-01';
    const startDow = (new Date(first + 'T12:00:00Z').getUTCDay() + 6) % 7; // Monday first
    const gridStart = addDays(first, -startDow);
    const gridEnd = addDays(gridStart, 41);
    const items = [];
    (await q1(env, 'SELECT id, title, kind, status, start_date, end_date, guests FROM bookings WHERE start_date <= ? AND COALESCE(end_date, start_date) >= ?', gridEnd, gridStart))
      .filter((b) => showCancelled || b.status !== 'cancelled')
      .forEach((b) => items.push({ href: `/admin/bookings/${b.id}`, title: b.title, from: b.start_date, to: b.end_date && b.end_date > b.start_date ? addDays(b.end_date, -1) : b.start_date, cls: b.status === 'cancelled' ? 'cx' : b.status === 'provisional' ? 'prov' : ['rental', 'stay'].includes(b.kind) ? 'stay' : 'hire' }));
    (await q1(env, "SELECT id, title_en, starts_on, ends_on, status FROM events WHERE starts_on IS NOT NULL AND starts_on <= ? AND COALESCE(ends_on, starts_on) >= ?", gridEnd, gridStart))
      .forEach((e) => items.push({ href: `/admin/events/${e.id}`, title: e.title_en, from: e.starts_on, to: e.ends_on || e.starts_on, cls: 'ev' }));
    const prev = new Date(Date.parse(first + 'T12:00:00Z')); prev.setUTCMonth(prev.getUTCMonth() - 1);
    const next = new Date(Date.parse(first + 'T12:00:00Z')); next.setUTCMonth(next.getUTCMonth() + 1);
    const mk = (d) => d.toISOString().slice(0, 7);
    const t = today();
    let cells = '';
    for (let i = 0; i < 42; i++) {
      const d = addDays(gridStart, i);
      const here = items.filter((x) => x.from <= d && x.to >= d);
      cells += `<div class="cal-d${d.slice(0, 7) !== m ? ' out' : ''}${d === t ? ' today' : ''}"><div class="cal-n">${Number(d.slice(8))}</div>${here.map((x) => `<a class="cal-i ${x.cls}" href="${x.href}" title="${esc(x.title || '')}">${esc(x.title || '')}</a>`).join('')}</div>`;
    }
    const mName = new Date(first + 'T12:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    return layout('Calendar', 'calendar', email, `<style>
.cal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}.cal-h{font-size:12px;font-weight:600;color:#4a4a42;padding:4px}
.cal-d{background:#fff;border:1px solid #e6e0c8;border-radius:8px;min-height:92px;padding:4px;overflow:hidden}.cal-d.out{opacity:.45}.cal-d.today{border-color:#A73E46;border-width:2px}
.cal-n{font-size:12px;font-weight:600;margin-bottom:2px}.cal-i{display:block;font-size:11.5px;line-height:1.3;border-radius:4px;padding:2px 4px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-decoration:none;color:#191919}
.cal-i.stay{background:#dfe7d8}.cal-i.hire{background:#3B4E3E;color:#fff}.cal-i.ev{background:#F1DDA9}.cal-i.prov{background:#fff;border:1px dashed #3B4E3E}.cal-i.cx{background:#eee;text-decoration:line-through;color:#777}
.cal-key{display:flex;gap:12px;flex-wrap:wrap;font-size:13px;margin:8px 0 12px}.cal-key span{display:inline-flex;align-items:center;gap:5px}.cal-key i{display:inline-block;width:14px;height:10px;border-radius:3px}
@media(max-width:700px){.cal-d{min-height:64px}.cal-i{font-size:10px}}</style>
<div class="top"><div><h1>Calendar</h1><p class="lead">Every booking, provisional hold and event. Check a week is free before replying to an enquiry.</p></div><a class="btn" href="/admin/bookings/new">Add a booking or hold</a></div>
<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><a class="btn2" href="/admin/calendar?m=${mk(prev)}${showCancelled ? '&cancelled=1' : ''}">‹ ${esc(prev.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }))}</a><h2 style="margin:0;min-width:180px;text-align:center">${esc(mName)}</h2><a class="btn2" href="/admin/calendar?m=${mk(next)}${showCancelled ? '&cancelled=1' : ''}">${esc(next.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }))} ›</a><a href="/admin/calendar" style="font-size:13px">Today</a><a href="/admin/calendar?m=${m}${showCancelled ? '' : '&cancelled=1'}" style="font-size:13px;margin-left:auto">${showCancelled ? 'Hide' : 'Show'} cancelled</a></div>
<div class="cal-key"><span><i style="background:#dfe7d8"></i>Stays and rentals</span><span><i style="background:#3B4E3E"></i>Hire and retreats</span><span><i style="background:#F1DDA9"></i>Events</span><span><i style="border:1px dashed #3B4E3E"></i>Provisional hold</span></div>
<div class="cal">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => `<div class="cal-h">${d}</div>`).join('')}${cells}</div>`);
  }

  // ---------- Listings ----------
  if (section === 'listings') {
    if (method === 'POST' && id) {
      const f = await request.formData(); const g = (k) => String(f.get(k) || '').trim() || null;
      if (f.get('delete') && id !== 'new') { await env.DB.prepare('DELETE FROM listings WHERE id = ?').bind(id).run(); return redirect('/admin/listings'); }
      const vals = [g('platform') || 'New listing', g('url'), g('status') || 'live', g('renews_on'), num(g('cost_eur')), g('cost_period'), g('match_words'), g('notes')];
      let lid = id;
      if (id === 'new') lid = (await env.DB.prepare('INSERT INTO listings (platform, url, status, renews_on, cost_eur, cost_period, match_words, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(...vals).run()).meta.last_row_id;
      else await env.DB.prepare('UPDATE listings SET platform=?, url=?, status=?, renews_on=?, cost_eur=?, cost_period=?, match_words=?, notes=? WHERE id=?').bind(...vals, id).run();
      await ensureOrganisation(env, vals[0]);
      await env.DB.prepare("UPDATE organisations SET kind = COALESCE(kind, 'platform') WHERE lower(name) = lower(?)").bind(vals[0]).run();
      return redirect(f.get('__back') ? '/admin/listings' : `/admin/listings/${lid}?saved=1`);
    }
    const all = await q1(env, 'SELECT * FROM listings ORDER BY platform');
    const enq = await q1(env, "SELECT id, lower(COALESCE(topic,'') || ' ' || COALESCE(message,'') || ' ' || COALESCE(source,'') || ' ' || COALESCE(notes,'')) AS txt, status, COALESCE(received_on, created_at) AS came FROM enquiries");
    const count = (l) => { const w = String(l.match_words || l.platform).toLowerCase().split('|').map((x) => x.trim()).filter(Boolean); const hit = enq.filter((e) => w.some((x) => e.txt.includes(x))); return { n: hit.length, booked: hit.filter((e) => e.status === 'booked').length, last: hit.map((e) => e.came).sort().pop() }; };
    if (id) {
      const l = id === 'new' ? { status: 'live' } : all.find((x) => String(x.id) === id);
      if (!l) return html('Not found', 404);
      const c = id === 'new' ? { n: 0 } : count(l);
      return layout(l.platform || 'New listing', 'listings', email, `
<div class="top"><div><h1>${esc(l.platform || 'New listing')}</h1><p class="lead">${id === 'new' ? '' : `${c.n} enquir${c.n === 1 ? 'y' : 'ies'} found${c.last ? ', last ' + fmt(c.last) : ''}${c.booked ? ` · ${c.booked} booked` : ''}`}</p></div><a class="btn2" href="/admin/listings">All listings</a></div>
${url.searchParams.get('saved') ? '<div class="note" style="background:#dfe7d8">Saved.</div>' : ''}
<form class="edit panel" method="post" action="/admin/listings/${id}">
<label>Platform<input name="platform" value="${esc(l.platform || '')}" required></label><label>Status<select name="status">${opts(LSTATUS, l.status)}</select></label>
<label class="wide">Our listing (link)<input name="url" value="${esc(l.url || '')}" placeholder="https://…"></label>
<label>Renews or expires on<input name="renews_on" type="date" value="${esc(l.renews_on || '')}"></label><label>Cost (€)<input name="cost_eur" value="${esc(l.cost_eur ?? '')}"></label>
<label>Cost is<select name="cost_period">${opts(PERIODS, l.cost_period || '')}</select></label><label>Words that mark its enquiries (| between)<input name="match_words" value="${esc(l.match_words || '')}"></label>
<label class="wide">Notes<textarea name="notes" rows="4">${esc(l.notes || '')}</textarea></label>
<div class="wide" style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" type="submit" name="__back" value="1">Save and back</button><button class="btn2" type="submit">Save and keep editing</button>${id !== 'new' ? '<button class="btn2" type="submit" name="delete" value="1" onclick="return confirm(\'Delete this listing?\')" style="margin-left:auto">Delete</button>' : ''}</div></form>`);
    }
    const t = today();
    const rows = all.map((l) => ({ ...l, ...count(l) }));
    return layout('Listings', 'listings', email, `
<div class="top"><div><h1>Listings</h1><p class="lead">Every platform the Finca is listed on: whether it's live, when it renews, what it costs and how many enquiries it brings.</p></div><a class="btn" href="/admin/listings/new">Add a listing</a></div>
${keys([[rows.filter((l) => l.status === 'live').length, 'Live'], [rows.filter((l) => l.status === 'expired').length, 'Expired'], [rows.filter((l) => l.renews_on && l.renews_on >= t && l.renews_on <= addDays(t, 60)).length, 'Renewing in 60 days'], [rows.reduce((a, l) => a + l.n, 0), 'Enquiries traced to a listing']])}
<div class="panel tablebox"><table><thead><tr><th>Platform</th><th>Status</th><th>Renews</th><th>Cost</th><th>Enquiries</th><th>Last enquiry</th></tr></thead><tbody>${rows.sort((a, b) => b.n - a.n).map((l) => `<tr><td><a href="/admin/listings/${l.id}"><b>${esc(l.platform)}</b></a>${l.notes ? '<br><span style="font-size:13px">' + esc(String(l.notes).slice(0, 90)) + '</span>' : ''}</td><td><span class="chip ${l.status === 'live' ? 'pub' : l.status === 'expired' || l.status === 'blocked' ? 'check' : 'hid'}">${esc(label(LSTATUS, l.status))}</span></td><td>${esc(fmt(l.renews_on))}</td><td>${l.cost_eur ? eur(l.cost_eur) : ''}${l.cost_period ? ' <span style="font-size:13px">' + esc(label(PERIODS, l.cost_period)) + '</span>' : ''}</td><td>${l.n || ''}${l.booked ? ` (${l.booked} booked)` : ''}</td><td>${esc(fmt(l.last))}</td></tr>`).join('')}</tbody></table></div>`);
  }

  // ---------- Money ----------
  if (section === 'money') {
    if (method === 'POST' && id) {
      const f = await request.formData(); const g = (k) => String(f.get(k) || '').trim() || null;
      if (f.get('delete') && id !== 'new') { await env.DB.prepare('DELETE FROM money WHERE id = ?').bind(id).run(); return redirect('/admin/money'); }
      const amt = num(g('amount_eur'));
      if (amt === null) return redirect(id === 'new' ? '/admin/money?err=1' : `/admin/money/${id}?err=1`);
      const vals = [g('on_date') || today(), g('direction') === 'in' ? 'in' : 'out', Math.abs(amt), g('company') || 'OR', g('category'), g('description'), Number(g('booking_id')) || null, g('organisation'), f.get('paid') ? 1 : 0, g('notes')];
      if (id === 'new') await env.DB.prepare('INSERT INTO money (on_date, direction, amount_eur, company, category, description, booking_id, organisation, paid, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(...vals).run();
      else await env.DB.prepare('UPDATE money SET on_date=?, direction=?, amount_eur=?, company=?, category=?, description=?, booking_id=?, organisation=?, paid=?, notes=? WHERE id=?').bind(...vals, id).run();
      if (vals[7]) await ensureOrganisation(env, vals[7]);
      return redirect('/admin/money?saved=1');
    }
    const bookings = await q1(env, "SELECT id, title, start_date FROM bookings ORDER BY start_date DESC LIMIT 200");
    const form = (r, action) => `<form class="edit panel" method="post" action="${action}">
<label>Date<input name="on_date" type="date" value="${esc(r.on_date || today())}"></label><label>Money<select name="direction">${opts([['in', 'In'], ['out', 'Out']], r.direction || 'out')}</select></label>
<label>Amount (€)<input name="amount_eur" value="${esc(r.amount_eur ?? '')}" required></label><label>Company<select name="company">${opts(COMPANIES, r.company || 'OR')}</select></label>
<label>Category<select name="category"><option value=""></option>${opts(CATS, r.category)}</select></label><label>Who (organisation or supplier)<input name="organisation" value="${esc(r.organisation || '')}"></label>
<label class="wide">What for<input name="description" value="${esc(r.description || '')}"></label>
<label>Booking<select name="booking_id"><option value=""></option>${bookings.map((b) => `<option value="${b.id}"${String(b.id) === String(r.booking_id) ? ' selected' : ''}>${esc(b.title || '')} · ${esc(fmt(b.start_date))}</option>`).join('')}</select></label>
<label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="paid"${r.paid === 0 ? '' : ' checked'}> Paid or received</label>
<label class="wide">Notes<input name="notes" value="${esc(r.notes || '')}"></label>
<div class="wide" style="display:flex;gap:10px"><button class="btn" type="submit">Save</button>${r.id ? '<button class="btn2" type="submit" name="delete" value="1" onclick="return confirm(\'Delete this entry?\')" style="margin-left:auto">Delete</button>' : ''}</div></form>`;
    if (id) {
      const r = await env.DB.prepare('SELECT * FROM money WHERE id = ?').bind(id).first();
      if (!r) return html('Not found', 404);
      return layout('Money', 'money', email, `<div class="top"><div><h1>${esc(r.description || 'Entry')}</h1></div><a class="btn2" href="/admin/money">All money</a></div>${form(r, '/admin/money/' + id)}`);
    }
    const year = url.searchParams.get('year') || today().slice(0, 4);
    const co = url.searchParams.get('company') || '';
    const all = await q1(env, 'SELECT m.*, b.title AS btitle FROM money m LEFT JOIN bookings b ON b.id = m.booking_id ORDER BY m.on_date DESC, m.id DESC');
    const years = [...new Set([...all.map((r) => String(r.on_date || '').slice(0, 4)), today().slice(0, 4)].filter(Boolean))].sort();
    const rows = all.filter((r) => (year === 'all' || String(r.on_date || '').startsWith(year)) && (!co || r.company === co));
    const tot = (c, d) => rows.filter((r) => r.company === c && r.direction === d).reduce((a, r) => a + r.amount_eur, 0);
    return layout('Money', 'money', email, `
<div class="top"><div><h1>Money</h1><p class="lead">A simple list of money in and out, by company. A starting point: the finance chat will shape it once the 2027 plan is settled.</p></div></div>
${url.searchParams.get('saved') ? '<div class="note" style="background:#dfe7d8">Saved.</div>' : ''}${url.searchParams.get('err') ? '<div class="note" style="background:#f3d6d8">Please add an amount.</div>' : ''}
${keys([[eur(tot('OR', 'in')), 'Osiris Retreats in'], [eur(tot('OR', 'out')), 'Osiris Retreats out'], [eur(tot('OR', 'in') - tot('OR', 'out')), 'Osiris Retreats net'], [eur(tot('OE', 'out') - tot('OE', 'in')), 'Osiris Educational net cost']])}
<div class="pfilters">${[...years, 'all'].map((y) => `<a class="${y === year ? 'on' : ''}" href="/admin/money?year=${y}${co ? '&company=' + co : ''}" style="text-decoration:none">${y === 'all' ? 'All years' : y}</a>`).join('')} &nbsp; ${[['', 'Both companies'], ...COMPANIES].map(([k, l]) => `<a class="${k === co ? 'on' : ''}" href="/admin/money?year=${year}${k ? '&company=' + k : ''}" style="text-decoration:none">${esc(l)}</a>`).join('')}</div>
<details class="panel" style="padding:12px 16px"><summary style="cursor:pointer;font-weight:600">Add money in or out</summary><div style="margin-top:12px">${form({}, '/admin/money/new')}</div></details>
<div class="panel tablebox"><table><thead><tr><th>Date</th><th>What for</th><th>Company</th><th>Category</th><th>In</th><th>Out</th><th></th></tr></thead><tbody>${rows.map((r) => `<tr><td>${esc(fmt(r.on_date))}</td><td><a href="/admin/money/${r.id}"><b>${esc(r.description || '(no description)')}</b></a>${r.organisation ? '<br><span style="font-size:13px">' + esc(r.organisation) + '</span>' : ''}${r.btitle ? `<br><a style="font-size:13px" href="/admin/bookings/${r.booking_id}">${esc(r.btitle)}</a>` : ''}</td><td>${esc(r.company || '')}</td><td>${esc(label(CATS, r.category))}</td><td>${r.direction === 'in' ? eur(r.amount_eur) : ''}</td><td>${r.direction === 'out' ? eur(r.amount_eur) : ''}</td><td>${r.paid ? '' : '<span class="chip check">Not paid yet</span>'}</td></tr>`).join('') || '<tr><td colspan="7">Nothing yet.</td></tr>'}</tbody></table></div>`);
  }
  return null;
}
