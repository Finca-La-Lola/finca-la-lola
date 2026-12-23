// Home "Waiting on you", Calendar, Listings and Documents. Money lives in finances.js.
import { esc, html, redirect } from './lib.js';
import { ensureOrganisation, KINDS } from './bookings.js';
import { EVENT_KINDS } from './events.js';
import { typeIcon } from './icons.js';
import { syncListing, dropListing, listingPlan } from './running.js';
import { backLink, pill, popup, rowAttrs, rowLink, webLink } from './ui.js';
import { storeFile, threadHtml, THREAD_CSS } from './correspondence.js';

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
  const tasks = await q1(env, "SELECT t.id, t.title, t.due_on, t.person_id, p.name FROM tasks t LEFT JOIN people p ON p.id = t.person_id WHERE t.done = 0 AND COALESCE(t.area, '') NOT IN ('marketing', 'admin') AND t.due_on IS NOT NULL AND t.due_on <= ? ORDER BY t.due_on LIMIT 12", in7);
  const steps = await q1(env, "SELECT e.id, e.next_step, e.next_step_on, COALESCE(p.name, e.name) AS name FROM enquiries e LEFT JOIN people p ON p.id = e.person_id WHERE e.status NOT IN ('booked','lost','closed') AND COALESCE(e.next_step,'') <> '' AND e.next_step_on IS NOT NULL AND e.next_step_on <= ? ORDER BY e.next_step_on LIMIT 12", in7);
  const miles = await q1(env, "SELECT s.title, s.due_on, p.id, p.name FROM project_steps s JOIN projects p ON p.id = s.project_id WHERE s.done = 0 AND s.due_on IS NOT NULL AND s.due_on <= ? AND p.status IN ('quoting','approved','underway') ORDER BY s.due_on LIMIT 12", in7);
  const unanswered = await q1(env, "SELECT e.id, e.topic, e.stream, COALESCE(e.received_on, e.created_at) AS came, COALESCE(p.name, e.name) AS name FROM enquiries e LEFT JOIN people p ON p.id = e.person_id WHERE e.status = 'new' AND COALESCE(e.received_on, e.created_at) <= ? ORDER BY came DESC LIMIT 12", ago2 + ' 23:59');
  const coming = await q1(env, "SELECT id, title, start_date, end_date, guests, source FROM bookings WHERE status <> 'cancelled' AND start_date >= ? AND start_date <= ? ORDER BY start_date", t, in30);
  const listings = await q1(env, "SELECT id, platform, status, renews_on FROM listings WHERE status = 'expired' OR (renews_on IS NOT NULL AND renews_on <= ? AND status <> 'not listed') ORDER BY renews_on", in30);
  const row = (href, main, side, late) => `<a href="${href}" style="display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-top:1px solid #e6e0c8;text-decoration:none;color:inherit"><span>${main}</span><span style="font-size:13px;white-space:nowrap;${late ? 'color:#A73E46;font-weight:600' : ''}">${side}</span></a>`;
  const box = (title, href, items, empty) => `<section class="panel" style="margin:0"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px"><h2 style="margin:0 0 6px">${title}</h2><a href="${href}" style="font-size:13px">See all</a></div>${items.join('') || `<p class="lead" style="margin:0">${empty}</p>`}</section>`;
  return `<section style="margin-bottom:18px"><h2 style="margin:0 0 10px">Waiting on you</h2>
${keys([[review, 'To review'], [tasks.length + steps.length + miles.length, 'Tasks and next steps due this week'], [unanswered.length, 'Enquiries with no reply'], [coming.length, 'Bookings in the next 30 days'], [listings.length, 'Listings to renew']])}
<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px">
${box('Due this week', '/admin/tasks', [...steps.map((e) => row(`/admin/enquiries/${e.id}`, `${esc(e.next_step)} · ${esc(e.name || '')}`, fmt(e.next_step_on), e.next_step_on < t)), ...tasks.map((x) => row(x.person_id ? `/admin/people/${x.person_id}#tasks` : '/admin/tasks', `${esc(x.title)}${x.name ? ' · ' + esc(x.name) : ''}`, fmt(x.due_on), x.due_on < t)), ...miles.map((x) => row(`/admin/projects/${x.id}#milestones`, `${esc(x.title)} · ${esc(x.name)}`, fmt(x.due_on), x.due_on < t))], 'Nothing due this week.')}
${box('No reply yet', '/admin/enquiries?status=new', unanswered.map((e) => row(`/admin/enquiries/${e.id}`, `${esc(e.name || '')} · ${esc(String(e.topic || e.stream || '').slice(0, 50))}`, fmt(e.came), true)), 'Every enquiry has had a reply.')}
${box('Coming up', '/admin/calendar', coming.map((b) => row(`/admin/bookings/${b.id}`, `${esc(b.title || '')}${b.guests ? ' · ' + b.guests + ' guests' : ''}`, fmt(b.start_date))), 'No bookings in the next 30 days.')}
${box('Listings', '/admin/listings', listings.map((l) => row(`/admin/listings/${l.id}`, esc(l.platform), l.status === 'expired' ? 'Expired ' + fmt(l.renews_on) : 'Renews ' + fmt(l.renews_on), l.status === 'expired')), 'No listings to renew this month.')}
</div></section>`;
}

const LSTATUS = [['live', 'Live'], ['applied', 'Applied or setting up'], ['approached', 'Approached'], ['to_try', 'To try'], ['paused', 'Paused'], ['expired', 'Expired'], ['blocked', 'Blocked'], ['declined', 'Decided against']];
const PERIODS = [['', ''], ['year', 'A year'], ['month', 'A month'], ['one-off', 'One-off'], ['commission', 'Commission'], ['free', 'Free']];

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
      .forEach((b) => items.push({ kind: b.kind, type: label(KINDS, b.kind), href: `/admin/bookings/${b.id}`, title: b.title, from: b.start_date, to: b.end_date && b.end_date > b.start_date ? addDays(b.end_date, -1) : b.start_date, cls: b.status === 'cancelled' ? 'cx' : b.status === 'provisional' ? 'prov' : ['rental', 'stay'].includes(b.kind) ? 'stay' : 'hire' }));
    (await q1(env, "SELECT id, title_en, kind, starts_on, ends_on, status FROM events WHERE starts_on IS NOT NULL AND starts_on <= ? AND COALESCE(ends_on, starts_on) >= ?", gridEnd, gridStart))
      .forEach((e) => items.push({ kind: e.kind, type: EVENT_KINDS[e.kind] || 'Event', href: `/admin/events/${e.id}`, title: e.title_en, from: e.starts_on, to: e.ends_on || e.starts_on, cls: 'ev' }));
    const prev = new Date(Date.parse(first + 'T12:00:00Z')); prev.setUTCMonth(prev.getUTCMonth() - 1);
    const next = new Date(Date.parse(first + 'T12:00:00Z')); next.setUTCMonth(next.getUTCMonth() + 1);
    const mk = (d) => d.toISOString().slice(0, 7);
    const t = today();
    let cells = '';
    for (let i = 0; i < 42; i++) {
      const d = addDays(gridStart, i);
      const here = items.filter((x) => x.from <= d && x.to >= d);
      cells += `<div class="cal-d${d.slice(0, 7) !== m ? ' out' : ''}${d === t ? ' today' : ''}"><div class="cal-n">${Number(d.slice(8))}</div>${here.map((x) => `<a class="cal-i ${x.cls}" href="${x.href}" title="${esc([x.title, x.type].filter(Boolean).join(', '))}">${typeIcon(x.kind)}${esc(x.title || '')}</a>`).join('')}</div>`;
    }
    const types = [...new Map(items.map((x) => [x.kind, x.type]))];
    const mName = new Date(first + 'T12:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    return layout('Calendar', 'calendar', email, `<style>
.cal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}.cal-h{font-size:12px;font-weight:600;color:#4a4a42;padding:4px}
.cal-d{background:#fff;border:1px solid #e6e0c8;border-radius:8px;min-height:92px;padding:4px;overflow:hidden}.cal-d.out{opacity:.45}.cal-d.today{border-color:#A73E46;border-width:2px}
.cal-n{font-size:12px;font-weight:600;margin-bottom:2px}.cal-i{display:block;font-size:11.5px;line-height:1.3;border-radius:4px;padding:2px 4px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-decoration:none;color:#191919}
.cal-i.stay{background:#dfe7d8}.cal-i.hire{background:#3B4E3E;color:#fff}.cal-i.ev{background:#F1DDA9}.cal-i.prov{background:#fff;border:1px dashed #3B4E3E}.cal-i.cx{background:#eee;text-decoration:line-through;color:#777}
.cal-key{display:flex;gap:6px 14px;flex-wrap:wrap;font-size:13px;margin:0}.cal-key .i{margin-right:-5px}.cal-key span{display:inline-flex;align-items:center;gap:5px}.cal-key i{display:inline-block;width:14px;height:10px;border-radius:3px}
@media(max-width:700px){.cal-d{min-height:64px}.cal-i{font-size:10px}}</style>
<div class="top"><div><h1>Calendar</h1><p class="lead">Every booking, provisional hold and event. Check a week is free before replying to an enquiry.</p></div><a class="btn i i-plus" href="/admin/bookings/new">Add a booking or hold</a></div>
<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><a class="btn2" href="/admin/calendar?m=${mk(prev)}${showCancelled ? '&cancelled=1' : ''}">‹ ${esc(prev.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }))}</a><h2 style="margin:0;min-width:180px;text-align:center">${esc(mName)}</h2><a class="btn2" href="/admin/calendar?m=${mk(next)}${showCancelled ? '&cancelled=1' : ''}">${esc(next.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }))} ›</a><a href="/admin/calendar" style="font-size:13px">Today</a><a href="/admin/calendar?m=${m}${showCancelled ? '' : '&cancelled=1'}" style="font-size:13px;margin-left:auto">${showCancelled ? 'Hide' : 'Show'} cancelled</a></div>
<div class="cal-key"><span><i style="background:#dfe7d8"></i>Stays and rentals</span><span><i style="background:#3B4E3E"></i>Hire and retreats</span><span><i style="background:#F1DDA9"></i>Events</span><span><i style="border:1px dashed #3B4E3E"></i>Provisional hold</span></div>
${types.length ? `<div class="cal-key">${types.map(([k, l]) => `<span>${typeIcon(k)}${esc(l)}</span>`).join('')}</div>` : ''}
<div class="cal">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => `<div class="cal-h">${d}</div>`).join('')}${cells}</div>`);
  }

  // ---------- Listings ----------
  if (section === 'listings') {
    const kindQ = url.searchParams.get('kind') === 'press' ? 'press' : 'listing';
    if (method === 'POST' && id && parts[3] === 'doc') {
      const f = await request.formData(); const file = f.get('file');
      if (file && typeof file === 'object' && file.size) {
        const fid = await storeFile(env, await file.arrayBuffer(), { filename: file.name, mime: file.type, kind: 'attachment', title: String(f.get('title') || '') || null });
        await env.DB.prepare('UPDATE files SET listing_id = ? WHERE id = ?').bind(id, fid).run();
      }
      return redirect(`/admin/listings/${id}#documents`);
    }
    if (method === 'POST' && id) {
      const f = await request.formData(); const g = (k) => String(f.get(k) || '').trim() || null;
      if (f.get('quick')) {
        if (LSTATUS.some(([k]) => k === g('status'))) { await env.DB.prepare('UPDATE listings SET status = ? WHERE id = ?').bind(g('status'), id).run(); await syncListing(env, id); }
        return redirect('/admin/listings' + (g('kind') === 'press' ? '?kind=press' : ''));
      }
      if (f.get('delete') && id !== 'new') { await env.DB.prepare('DELETE FROM listings WHERE id = ?').bind(id).run(); await env.DB.prepare('UPDATE messages SET listing_id = NULL WHERE listing_id = ?').bind(id).run(); await dropListing(env, id); return redirect('/admin/listings'); }
      const kind = g('kind') === 'press' ? 'press' : 'listing';
      const vals = [g('platform') || 'New', g('url'), g('status') || 'to_try', g('renews_on'), num(g('cost_eur')), g('cost_period'), g('match_words'), g('notes'), kind, g('based_in'), g('specialty'), g('audience'), g('website'), g('contact')];
      let lid = id;
      if (id === 'new') lid = (await env.DB.prepare('INSERT INTO listings (platform, url, status, renews_on, cost_eur, cost_period, match_words, notes, kind, based_in, specialty, audience, website, contact) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(...vals).run()).meta.last_row_id;
      else await env.DB.prepare('UPDATE listings SET platform=?, url=?, status=?, renews_on=?, cost_eur=?, cost_period=?, match_words=?, notes=?, kind=?, based_in=?, specialty=?, audience=?, website=?, contact=? WHERE id=?').bind(...vals, id).run();
      await syncListing(env, lid);
      await ensureOrganisation(env, vals[0]);
      await env.DB.prepare('UPDATE organisations SET kind = COALESCE(kind, ?) WHERE lower(name) = lower(?)').bind(kind === 'press' ? 'media' : 'platform', vals[0]).run();
      return redirect(f.get('__back') ? `/admin/listings${kind === 'press' ? '?kind=press' : ''}` : `/admin/listings/${lid}?saved=1`);
    }
    const all = await q1(env, 'SELECT * FROM listings ORDER BY platform');
    const enq = await q1(env, "SELECT id, lower(COALESCE(topic,'') || ' ' || COALESCE(message,'') || ' ' || COALESCE(source,'') || ' ' || COALESCE(notes,'')) AS txt, lower(COALESCE(channel,'')) AS ch, status, COALESCE(received_on, created_at) AS came FROM enquiries");
    const count = (l) => { const w = String(l.match_words || l.platform).toLowerCase().split('|').map((x) => x.trim()).filter(Boolean); const pl = String(l.platform || '').toLowerCase(); const hit = enq.filter((e) => (e.ch && e.ch === pl) || w.some((x) => e.txt.includes(x) || (e.ch && e.ch.includes(x)))); return { n: hit.length, booked: hit.filter((e) => e.status === 'booked').length, last: hit.map((e) => e.came).sort().pop() }; };
    const TONE = { live: 'good', applied: 'wait', approached: 'wait', to_try: 'info', expired: 'act', blocked: 'act' };
    const statusChip = (s) => pill(TONE[s] || 'off', label(LSTATUS, s));
    const ext = (u) => { const x = String(u || '').trim(); return x ? (/^https?:/.test(x) ? x : 'https://' + x) : ''; };
    if (id) {
      const l = id === 'new' ? { status: 'to_try', kind: kindQ } : all.find((x) => String(x.id) === id);
      if (!l) return html('Not found', 404);
      const c = id === 'new' ? { n: 0 } : count(l);
      const isPress = l.kind === 'press';
      const msgs = id === 'new' ? [] : await q1(env, 'SELECT * FROM messages WHERE listing_id = ? ORDER BY sent_at, id', id);
      const lfiles = id === 'new' ? [] : await q1(env, 'SELECT * FROM files WHERE listing_id = ? ORDER BY id DESC', id);
      return layout(l.platform || 'New', 'listings' + (isPress ? '_press' : ''), email, `${THREAD_CSS}
${backLink('/admin/listings' + (isPress ? '?kind=press' : ''), isPress ? 'All press & promotion' : 'All listings')}
<div class="top"><div><h1>${esc(l.platform || (isPress ? 'New press or promotion contact' : 'New listing'))}</h1><p class="lead">${id === 'new' ? '' : `${statusChip(l.status)} ${l.specialty ? esc(l.specialty) + ' · ' : ''}${c.n} enquir${c.n === 1 ? 'y' : 'ies'} traced${c.last ? ', last ' + fmt(c.last) : ''}${c.booked ? ` · ${c.booked} booked` : ''}`}</p></div><div style="display:flex;gap:8px;flex-wrap:wrap">${l.website ? `<a class="btn2" href="${esc(ext(l.website))}" target="_blank" rel="noopener">Their site</a>` : ''}${l.url ? `<a class="btn2" href="${esc(ext(l.url))}" target="_blank" rel="noopener">${isPress ? 'Our article or ad' : 'Our listing'}</a>` : ''}</div></div>
${url.searchParams.get('saved') ? '<div class="note" style="background:#dfe7d8">Saved.</div>' : ''}
<form class="edit panel" method="post" action="/admin/listings/${id}">
<label>Name<input name="platform" value="${esc(l.platform || '')}" required></label><label>Status<select name="status">${opts(LSTATUS, l.status)}</select></label>
<label>Section<select name="kind">${opts([['listing', 'Listings & platforms'], ['press', 'Press & promotion']], l.kind || 'listing')}</select></label><label>What they specialise in<input name="specialty" value="${esc(l.specialty || '')}" placeholder="${isPress ? 'e.g. expat news, Costa del Sol' : 'e.g. yoga retreat venues, corporate offsites'}"></label>
<label>Based in<input name="based_in" value="${esc(l.based_in || '')}" placeholder="e.g. UK, Spain, Netherlands"></label><label>${isPress ? 'Readership or audience' : 'Audience or reach'} (best guess)<input name="audience" value="${esc(l.audience || '')}" placeholder="e.g. 1.2M visits a month"></label>
<label>Their website<input name="website" value="${esc(l.website || '')}" placeholder="example.com"></label><label>${isPress ? 'Our article or ad (link)' : 'Our listing (link)'}<input name="url" value="${esc(l.url || '')}" placeholder="https://…"></label>
<label>Contact<input name="contact" value="${esc(l.contact || '')}" placeholder="name and email"></label><label>Renews or expires on<input name="renews_on" type="date" value="${esc(l.renews_on || '')}"></label>
<label>Cost (€)<input name="cost_eur" value="${esc(l.cost_eur ?? '')}"></label><label>Cost is<select name="cost_period">${opts(PERIODS, l.cost_period || '')}</select></label>
<label class="wide">Words that mark its enquiries (| between)<input name="match_words" value="${esc(l.match_words || '')}"></label>
<label class="wide">Notes<textarea name="notes" rows="4">${esc(l.notes || '')}</textarea></label>
<div class="wide" style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" type="submit" name="__back" value="1">Save and back</button><button class="btn2" type="submit">Save and keep editing</button>${id !== 'new' ? '<button class="btn-del i i-bin" type="submit" name="delete" value="1" onclick="return confirm(\'Delete this?\')" style="margin-left:auto">Delete</button>' : ''}</div></form>
${id !== 'new' ? `${await listingPlan(env, l)}<section class="panel" id="emails"><h2 style="margin:0 0 8px">Emails</h2>${msgs.length ? threadHtml(msgs, lfiles) : '<p class="lead" style="margin:0">No emails filed here yet.</p>'}</section>
<section class="panel" id="documents"><h2 style="margin:0 0 8px">Documents</h2>${lfiles.filter((x) => !x.message_id).map((x) => `<div style="padding:4px 0"><a href="/admin/file/${x.id}" target="_blank" rel="noopener">${esc(x.title || x.filename || 'Document')}</a></div>`).join('') || '<p class="lead" style="margin:0 0 8px">None yet.</p>'}
<form method="post" action="/admin/listings/${id}/doc" enctype="multipart/form-data" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px"><input type="file" name="file" required><input name="title" placeholder="Title (optional)"><button class="btn2 i i-upload" type="submit">Upload</button></form></section>` : ''}`);
    }
    const t = today();
    const rows = all.filter((l) => (l.kind || 'listing') === kindQ).map((l) => ({ ...l, ...count(l) }));
    const GROUPS = kindQ === 'press'
      ? [['Running now', ['live']], ['Talking to them', ['applied', 'approached', 'paused']], ['Ideas to try', ['to_try']], ['Finished or said no', ['expired', 'blocked', 'declined']]]
      : [['Live & bringing enquiries', ['live']], ['Setting up or talking to them', ['applied', 'approached', 'paused']], ['Expired or blocked', ['expired', 'blocked']], ['To try', ['to_try']], ['Decided against', ['declined']]];
    const cost = (l) => [l.cost_eur ? eur(l.cost_eur) : '', l.cost_period ? esc(label(PERIODS, l.cost_period)) : ''].filter(Boolean).join(' ');
    const table = (list) => `<div class="tablebox"><table class="list"><thead><tr><th>Name</th><th>Based in</th><th>${kindQ === 'press' ? 'Readership' : 'Audience'}</th><th>Cost</th>${kindQ === 'press' ? '' : '<th>Enquiries</th>'}<th>Renews</th><th>Status</th></tr></thead><tbody>${list.map((l) => `<tr${rowAttrs(l.id)}><td>${rowLink(l.id, `/admin/listings/${l.id}`, l.platform)}${l.specialty ? `<span class="sub">${esc(l.specialty)}</span>` : ''}</td><td>${esc(l.based_in || '')}</td><td>${esc(l.audience || '')}</td><td>${cost(l)}</td>${kindQ === 'press' ? '' : `<td>${l.n || ''}${l.booked ? ` <span class="sub">${l.booked} booked</span>` : ''}${l.last ? `<span class="sub">last ${esc(fmt(l.last))}</span>` : ''}</td>`}<td class="num">${esc(fmt(l.renews_on))}</td><td>${statusChip(l.status)}</td></tr>`).join('')}</tbody></table></div>`;
    const pop = (l) => popup({ id: l.id, title: l.platform, sub: l.specialty || '', pills: statusChip(l.status), href: `/admin/listings/${l.id}`, notes: l.notes, rows: [['Contact', esc(l.contact || '')], ['Their website', webLink(l.website)], [kindQ === 'press' ? 'Our article or ad' : 'Our listing', webLink(l.url, 'Open it')], ['Based in', esc(l.based_in || '')], [kindQ === 'press' ? 'Readership' : 'Audience', esc(l.audience || '')], ['Cost', cost(l)], ['Renews', esc(fmt(l.renews_on))], ['Enquiries traced', l.n ? `${l.n}${l.booked ? `, ${l.booked} booked` : ''}${l.last ? `, last ${esc(fmt(l.last))}` : ''}` : '']],
      body: `<form class="set" method="post" action="/admin/listings/${l.id}" data-quick><input type="hidden" name="quick" value="1"><input type="hidden" name="kind" value="${kindQ}"><label>Status<select name="status">${opts(LSTATUS, l.status)}</select></label><div class="go" style="align-self:end"><button class="btn">Save</button><span role="status" style="font-size:13px"></span></div></form>` });
    const isPress = kindQ === 'press';
    return layout(isPress ? 'Press & promotion' : 'Listings & platforms', isPress ? 'listings_press' : 'listings', email, `
<div class="top"><div><h1>${isPress ? 'Press & promotion' : 'Listings & platforms'}</h1><p class="lead">${isPress ? 'Magazines, papers, newsletters and promoters: who they reach, what they cost and where we stand with each.' : 'Where enquiries come from. The ones we are live on, the ones we are setting up, and a long list of others to try.'}</p></div><a class="btn i i-plus" href="/admin/listings/new?kind=${kindQ}">Add ${isPress ? 'a contact' : 'a platform'}</a></div>
${isPress ? keys([[rows.filter((l) => l.status === 'live').length, 'Running now'], [rows.filter((l) => ['applied', 'approached'].includes(l.status)).length, 'Talking to them'], [rows.filter((l) => l.status === 'to_try').length, 'Ideas to try']]) : keys([[rows.filter((l) => l.status === 'live').length, 'Live'], [rows.filter((l) => ['applied', 'approached'].includes(l.status)).length, 'Setting up'], [rows.filter((l) => l.status === 'to_try').length, 'To try'], [rows.filter((l) => l.renews_on && l.renews_on >= t && l.renews_on <= addDays(t, 60)).length, 'Renewing in 60 days'], [rows.reduce((a, l) => a + l.n, 0), 'Enquiries traced']])}
${GROUPS.map(([h, sts]) => { const list = rows.filter((l) => sts.includes(l.status)).sort((a, b) => (b.n || 0) - (a.n || 0) || String(a.platform).localeCompare(b.platform)); return list.length ? `<section class="panel"><h2 style="margin:0 0 8px">${esc(h)} <span style="font-size:15px;color:#4a4a42">(${list.length})</span></h2>${table(list)}</section>` : ''; }).join('')}${rows.map(pop).join('')}`);
  }

  // ---------- Admin documents ----------
  if (section === 'documents') {
    const DCATS = [['company', 'Company documents'], ['visa', 'Visa & residency'], ['contracts', 'Contracts & templates'], ['policies', 'Policies & T&Cs'], ['licences', 'Licences & permits'], ['insurance', 'Insurance'], ['finance', 'Finance & tax'], ['other', 'Other']];
    if (method === 'POST' && id && parts[3] === 'file') {
      const f = await request.formData(); const file = f.get('file');
      if (file && typeof file === 'object' && file.size) {
        const fid = await storeFile(env, await file.arrayBuffer(), { filename: file.name, mime: file.type, kind: 'other', title: String(f.get('title') || '') || null });
        await env.DB.prepare('UPDATE files SET document_id = ? WHERE id = ?').bind(id, fid).run();
      }
      return redirect(`/admin/documents/${id}`);
    }
    if (method === 'POST' && id) {
      const f = await request.formData(); const g = (k) => String(f.get(k) || '').trim() || null;
      if (f.get('delete') && id !== 'new') {
        const fl = await q1(env, 'SELECT id, r2_key FROM files WHERE document_id = ?', id);
        for (const x of fl) { if (x.r2_key && x.r2_key.startsWith('private/')) await env.MEDIA.delete(x.r2_key); await env.DB.prepare('DELETE FROM files WHERE id = ?').bind(x.id).run(); }
        await env.DB.prepare('DELETE FROM documents WHERE id = ?').bind(id).run();
        return redirect('/admin/documents');
      }
      const vals = [g('category') || 'other', g('title') || 'Untitled', g('company'), g('renews_on'), g('link'), g('notes')];
      let did = id;
      if (id === 'new') did = (await env.DB.prepare('INSERT INTO documents (category, title, company, renews_on, link, notes, updated_at) VALUES (?, ?, ?, ?, ?, ?, datetime(\'now\'))').bind(...vals).run()).meta.last_row_id;
      else await env.DB.prepare('UPDATE documents SET category=?, title=?, company=?, renews_on=?, link=?, notes=?, updated_at=datetime(\'now\') WHERE id=?').bind(...vals, id).run();
      const file = f.get('file');
      if (file && typeof file === 'object' && file.size) {
        const fid = await storeFile(env, await file.arrayBuffer(), { filename: file.name, mime: file.type, kind: 'other' });
        await env.DB.prepare('UPDATE files SET document_id = ? WHERE id = ?').bind(did, fid).run();
      }
      return redirect(`/admin/documents/${did}?saved=1`);
    }
    const docs = await q1(env, 'SELECT d.*, (SELECT count(*) FROM files f WHERE f.document_id = d.id) AS n_files, (SELECT min(f.id) FROM files f WHERE f.document_id = d.id) AS first_file FROM documents d ORDER BY lower(d.title)');
    const COS = [['', ''], ['OR', 'Osiris Retreats'], ['OE', 'Osiris Educational'], ['personal', 'Personal (Jordan)']];
    if (id) {
      const d = id === 'new' ? { category: url.searchParams.get('category') || 'company' } : docs.find((x) => String(x.id) === id);
      if (!d) return html('Not found', 404);
      const fl = id === 'new' ? [] : await q1(env, 'SELECT * FROM files WHERE document_id = ? ORDER BY id DESC', id);
      const dmsgs = id === 'new' ? [] : await q1(env, 'SELECT * FROM messages WHERE document_id = ? ORDER BY sent_at, id', id);
      return layout(d.title || 'New document', 'documents', email, `
${backLink('/admin/documents', 'All documents')}
<div class="top"><div><h1>${esc(d.title || 'New document')}</h1><p class="lead">${esc(label(DCATS, d.category))}${d.renews_on ? ' · renews or expires ' + esc(fmt(d.renews_on)) : ''}</p></div></div>
${url.searchParams.get('saved') ? '<div class="note" style="background:#dfe7d8">Saved.</div>' : ''}
${id !== 'new' ? `<section class="panel"><h2 style="margin:0 0 8px">Files</h2>${fl.map((x) => `<div style="padding:4px 0"><a href="/admin/file/${x.id}" target="_blank" rel="noopener">${esc(x.title || x.filename || 'File')}</a> <span style="font-size:13px;color:#4a4a42">${esc(String(x.created_at || '').slice(0, 10))}</span></div>`).join('') || '<p class="lead" style="margin:0 0 8px">No files yet.</p>'}
<form method="post" action="/admin/documents/${id}/file" enctype="multipart/form-data" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px"><input type="file" name="file" required><input name="title" placeholder="Title or version (optional)"><button class="btn2 i i-upload" type="submit">Upload</button></form></section>` : ''}
<form class="edit panel" method="post" action="/admin/documents/${id}" enctype="multipart/form-data">
<label>Title<input name="title" value="${esc(d.title || '')}" required></label><label>Section<select name="category">${opts(DCATS, d.category)}</select></label>
<label>For<select name="company">${opts(COS, d.company || '')}</select></label><label>Renews or expires on<input name="renews_on" type="date" value="${esc(d.renews_on || '')}"></label>
<label class="wide">Link (if it lives somewhere else, e.g. Google Drive)<input name="link" value="${esc(d.link || '')}" placeholder="https://…"></label>
<label class="wide">Notes (reference numbers, what it's for, who to contact)<textarea name="notes" rows="5">${esc(d.notes || '')}</textarea></label>
${id === 'new' ? '<label class="wide">File (optional)<input type="file" name="file"></label>' : ''}
<div class="wide" style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" type="submit">Save</button>${id !== 'new' ? '<button class="btn-del i i-bin" type="submit" name="delete" value="1" onclick="return confirm(\'Delete this document and its files? This cannot be undone.\')" style="margin-left:auto">Delete</button>' : ''}</div></form>
${dmsgs.length ? `${THREAD_CSS}<section class="panel"><h2 style="margin:0 0 8px">Emails</h2>${threadHtml(dmsgs, fl)}</section>` : ''}`);
    }
    const t = today(), renews = (d) => (d.renews_on ? pill(d.renews_on < t ? 'act' : d.renews_on <= addDays(t, 90) ? 'wait' : 'off', (d.renews_on < t ? 'Was due ' : 'Renews ') + fmt(d.renews_on)) : '');
    return layout('Documents', 'documents', email, `
<div class="top"><div><h1>Documents</h1><p class="lead">Company papers, the visa application, contract templates, policies, licences and insurance, in one private place. Files are only ever served through Backstage.</p></div><a class="btn i i-plus" href="/admin/documents/new">Add a document</a></div>
${keys([[docs.length, 'Documents'], [docs.filter((d) => d.renews_on && d.renews_on >= t && d.renews_on <= addDays(t, 90)).length, 'Renewing in 90 days'], [docs.filter((d) => d.renews_on && d.renews_on < t).length, 'Past their date']])}
${DCATS.map(([k, l]) => { const list = docs.filter((d) => d.category === k); return `<section class="panel"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h2 style="margin:0">${esc(l)}</h2><a href="/admin/documents/new?category=${k}" style="font-size:13px">Add</a></div>${list.length ? `<div class="tablebox" style="margin-top:8px"><table class="list"><thead><tr><th>Document</th><th>For</th><th>Renews</th><th>File</th></tr></thead><tbody>${list.map((d) => `<tr${rowAttrs(d.id)}><td>${rowLink(d.id, `/admin/documents/${d.id}`, d.title)}${d.notes ? `<span class="sub">${esc(String(d.notes).slice(0, 110))}</span>` : ''}</td><td>${esc(label(COS, d.company || ''))}</td><td>${renews(d)}</td><td>${d.first_file ? `<a href="/admin/file/${d.first_file}" target="_blank" rel="noopener">Open</a>${d.n_files > 1 ? ` <span style="font-size:13px">+${d.n_files - 1}</span>` : ''}` : d.link ? `<a href="${esc(d.link)}" target="_blank" rel="noopener">Link</a>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="lead" style="margin:6px 0 0;font-size:14px">Nothing here yet.</p>'}</section>`; }).join('')}${docs.map((d) => popup({ id: d.id, title: d.title, sub: label(DCATS, d.category), pills: renews(d), href: `/admin/documents/${d.id}`, open: 'Open the document page', notes: d.notes, rows: [['For', esc(label(COS, d.company || ''))], ['Files', d.first_file ? `<a href="/admin/file/${d.first_file}" target="_blank" rel="noopener">Open the first file</a>${d.n_files > 1 ? `, ${d.n_files} in all` : ''}` : ''], ['Link', webLink(d.link, 'Open the link')]] })).join('')}`);
  }

  return null;
}
