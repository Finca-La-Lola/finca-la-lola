// Organisations and Bookings.
import { clashList, clashNote, clashPill, inTheWay, pairs, spanOf, taken } from './clash.js';
import { BRIEF_CSS } from './brief.js';
import { firstName, letterBox, lettersFor } from './letters.js';
import { backLink, pill, popup, rowAttrs, rowLink, reach, webLink } from './ui.js';
import { typeIcon, withBadge } from './icons.js';
import { esc, html, redirect } from './lib.js';
import { upsertPerson, addTimeline } from './people.js';
import { campaignOptions } from './plan.js';
import { testimonialLinks } from './testimonials.js';

export const KINDS = [['stay', 'Stay (rooms or tents)'], ['rental', 'Whole-Finca rental'], ['venue_hire', 'Retreat venue hire'], ['flexible_retreat', 'Flexible Retreat'], ['exclusive_hire', 'Exclusive hire'], ['retreat', 'Our own retreat'], ['event', 'Event or festival'], ['day_event', 'Day event'], ['other', 'Other']];
const STATUS = [['provisional', 'Provisional hold'], ['confirmed', 'Confirmed'], ['completed', 'Completed'], ['cancelled', 'Cancelled']];
export const ORG_KINDS = [['retreat business', 'Retreat business or school'], ['platform', 'Platform or listing'], ['agency', 'Agency or travel advisor'], ['supplier', 'Supplier'], ['media', 'Media'], ['collective', 'Collective or band'], ['partner', 'Local partner'], ['other', 'Other']];
const label = (list, k) => (list.find((x) => x[0] === k) || [k, k || ''])[1];
const opts = (list, v) => list.map(([k, l]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(l)}</option>`).join('');
const eur = (n) => (n || n === 0 ? '€' + Math.round(n).toLocaleString('en-GB') : '');
const nights = (a, b) => (a && b ? Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 86400000)) : 0);
const fmt = (d) => { if (!d) return ''; const x = new Date(d + 'T12:00:00Z'); return isNaN(x) ? d : x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); };
const keys = (pairs) => `<section class="keys">${pairs.map(([n, l]) => `<div><b>${n}</b><span>${l}</span></div>`).join('')}</section>`;
const chip = (s) => pill({ cancelled: 'off', provisional: 'wait', completed: 'info' }[s] || 'good', label(STATUS, s));

// Dates from exports: 2026-08-01, 01/08/2026, 01.08.26, 1-8-2026
export function isoDate(s) {
  s = String(s || '').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/);
  if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
  return '';
}
const num = (s) => { const t = String(s ?? '').replace(/[€£\s]/g, ''); if (!t) return null; const n = Number(t.includes(',') && !t.includes('.') ? t.replace(',', '.') : t.replace(/,/g, '')); return isNaN(n) ? null : n; };

// One row from a CSV (ours or a Smoobu / Booking.com export): tolerant of column names.
export async function importBookingRow(env, r) {
  const pick = (...names) => { for (const n of names) { const k = Object.keys(r).find((h) => h.replace(/[^a-z]/g, '') === n.replace(/[^a-z]/g, '')); if (k && String(r[k]).trim()) return String(r[k]).trim(); } return ''; };
  const start = isoDate(pick('start_date', 'arrival', 'check-in', 'checkin', 'llegada'));
  const end = isoDate(pick('end_date', 'departure', 'check-out', 'checkout', 'salida'));
  const name = pick('name', 'guest name', 'guest', 'guestname', 'huesped');
  const title = pick('title') || name;
  if (!start && !title) return null;
  const ref = pick('ref', 'booking id', 'reservation id', 'id', 'booking number', 'confirmation number');
  const statusRaw = pick('status').toLowerCase();
  const status = /cancel/.test(statusRaw) ? 'cancelled' : /provis|hold|option/.test(statusRaw) ? 'provisional' : /complet|past|checked out/.test(statusRaw) ? 'completed' : (end && end < new Date().toISOString().slice(0, 10) ? 'completed' : 'confirmed');
  const src = pick('source', 'portal', 'channel', 'platform') || 'Direct';
  const email = pick('email', 'guest email');
  let pid = null;
  if (name && (email || pick('kind') !== 'event')) pid = await upsertPerson(env, { name, email, phone: pick('phone', 'telephone'), roles: 'guest', source: src });
  const vals = [pick('kind') || (/(booking|airbnb|vrbo|expedia)/i.test(src) ? 'rental' : 'stay'), title, pid, pick('organisation'), src, ref || null, start || null, end || null,
    num(pick('guests', 'adults', 'persons', 'people')), status, num(pick('value_eur', 'total price', 'price', 'total', 'amount')), num(pick('paid_eur', 'paid')), pick('notes', 'note', 'comments') || null];
  const ex = ref ? await env.DB.prepare('SELECT id FROM bookings WHERE ref = ?').bind(ref).first()
    : await env.DB.prepare('SELECT id FROM bookings WHERE lower(title) = lower(?) AND start_date IS ?').bind(title, start || null).first();
  if (ex) {
    await env.DB.prepare("UPDATE bookings SET kind=?, title=?, person_id=COALESCE(?, person_id), organisation=?, source=?, ref=?, start_date=?, end_date=?, guests=?, status=?, value_eur=?, paid_eur=?, notes=COALESCE(?, notes), updated_at=datetime('now') WHERE id=?").bind(...vals, ex.id).run();
    return 'updated';
  }
  const r2 = await env.DB.prepare('INSERT INTO bookings (kind, title, person_id, organisation, source, ref, start_date, end_date, guests, status, value_eur, paid_eur, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(...vals).run();
  if (pid) await addTimeline(env, { person_id: pid, kind: 'booking', happened_at: start || undefined, summary: `Booking: ${label(KINDS, vals[0])}${start ? ', ' + fmt(start) + (end ? ' to ' + fmt(end) : '') : ''} (${src})${status === 'cancelled' ? ', cancelled' : ''}` });
  return r2.meta.last_row_id ? 'added' : 'added';
}

export async function ensureOrganisation(env, name) {
  const n = String(name || '').trim();
  if (n) await env.DB.prepare('INSERT INTO organisations (name) SELECT ? WHERE NOT EXISTS (SELECT 1 FROM organisations WHERE lower(name) = lower(?))').bind(n, n).run();
}

export async function bookingsRoutes({ env, request, url, parts, method, email, layout }) {
  const section = parts[1], id = parts[2];

  // ---------- Organisations ----------
  if (section === 'organisations') {
    if (method === 'POST' && id) {
      const f = await request.formData(); const g = (k) => String(f.get(k) || '').trim() || null;
      let oid = id;
      if (id === 'new') {
        if (!g('name')) return redirect('/admin/organisations');
        const ex = await env.DB.prepare('SELECT id FROM organisations WHERE lower(name) = lower(?)').bind(g('name')).first();
        if (ex) return redirect(`/admin/organisations/${ex.id}`);
        oid = (await env.DB.prepare('INSERT INTO organisations (name) VALUES (?)').bind(g('name')).run()).meta.last_row_id;
      }
      const old = await env.DB.prepare('SELECT name FROM organisations WHERE id = ?').bind(oid).first();
      await env.DB.prepare('UPDATE organisations SET name = ?, kind = ?, website = ?, email = ?, notes = ? WHERE id = ?').bind(g('name') || old.name, g('kind'), g('website'), g('email'), g('notes'), oid).run();
      if (old && g('name') && g('name') !== old.name) await env.DB.prepare('UPDATE people SET organisation = ? WHERE lower(organisation) = lower(?)').bind(g('name'), old.name).run();
      if (g('add_person')) await env.DB.prepare('UPDATE people SET organisation = ? WHERE id = ?').bind(g('name') || old.name, Number(g('add_person'))).run();
      return redirect(`/admin/organisations/${oid}?saved=1`);
    }
    if (id) {
      const o = id === 'new' ? {} : await env.DB.prepare('SELECT * FROM organisations WHERE id = ?').bind(id).first();
      if (!o) return html('Not found', 404);
      const people = id === 'new' ? [] : (await env.DB.prepare('SELECT id, name, email, roles FROM people WHERE lower(trim(organisation)) = lower(?) ORDER BY name').bind(o.name).all()).results;
      const enq = id === 'new' ? [] : (await env.DB.prepare(`SELECT e.id, e.stream, e.status, e.topic, COALESCE(e.received_on, e.created_at) AS came, p.name FROM enquiries e JOIN people p ON p.id = e.person_id WHERE lower(trim(p.organisation)) = lower(?) ORDER BY came DESC`).bind(o.name).all()).results;
      const bks = id === 'new' ? [] : (await env.DB.prepare('SELECT b.* FROM bookings b LEFT JOIN people p ON p.id = b.person_id WHERE lower(trim(b.organisation)) = lower(?) OR lower(trim(p.organisation)) = lower(?) ORDER BY b.start_date DESC').bind(o.name, o.name).all()).results;
      const everyone = id === 'new' ? [] : (await env.DB.prepare("SELECT id, name, email FROM people WHERE COALESCE(name,'') <> '' ORDER BY name").all()).results;
      return layout(o.name || 'New organisation', 'organisations', email, `
${backLink('/admin/organisations', 'All organisations')}
<div class="top"><div><h1>${esc(o.name || 'New organisation')}</h1><p class="lead">${esc(label(ORG_KINDS, o.kind) || '')}${o.website ? ` · <a href="${esc(/^https?:/.test(o.website) ? o.website : 'https://' + o.website)}" target="_blank" rel="noopener">${esc(o.website)}</a>` : ''}</p></div></div>
${url.searchParams.get('saved') ? '<div class="note" style="background:#dfe7d8">Saved.</div>' : ''}
${id === 'new' ? '' : `<section class="panel"><h2 style="margin:0 0 8px">People</h2>${people.map((p) => `<div style="padding:6px 0;border-top:1px solid #e6e0c8"><a href="/admin/people/${p.id}"><b>${esc(p.name || p.email)}</b></a> <span style="font-size:13px">${esc(p.email || '')}</span></div>`).join('') || '<p class="lead">No one linked yet.</p>'}
<form method="post" action="/admin/organisations/${id}" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><input type="hidden" name="name" value="${esc(o.name)}"><input type="hidden" name="kind" value="${esc(o.kind || '')}"><input type="hidden" name="website" value="${esc(o.website || '')}"><input type="hidden" name="email" value="${esc(o.email || '')}"><input type="hidden" name="notes" value="${esc(o.notes || '')}"><select name="add_person"><option value="">Link a person…</option>${everyone.map((p) => `<option value="${p.id}">${esc(p.name)}${p.email ? ' (' + esc(p.email) + ')' : ''}</option>`).join('')}</select><button class="btn2" type="submit">Link</button></form></section>
${enq.length ? `<section class="panel"><h2 style="margin:0 0 8px">Enquiries</h2>${enq.map((e) => `<div style="padding:6px 0;border-top:1px solid #e6e0c8"><a href="/admin/enquiries/${e.id}">${esc(e.topic || e.stream || 'Enquiry')}</a> · ${esc(e.name || '')} · ${esc(fmt(String(e.came || '').slice(0, 10)))} · ${esc(e.status || '')}</div>`).join('')}</section>` : ''}
${bks.length ? `<section class="panel"><h2 style="margin:0 0 8px">Bookings</h2>${bks.map((b) => `<div style="padding:6px 0;border-top:1px solid #e6e0c8"><a href="/admin/bookings/${b.id}">${esc(b.title || '')}</a> · ${esc(fmt(b.start_date))} · ${chip(b.status)}</div>`).join('')}</section>` : ''}`}
<form class="edit panel" method="post" action="/admin/organisations/${id}">
<label>Name<input name="name" value="${esc(o.name || '')}" required></label><label>Kind<select name="kind"><option value=""></option>${opts(ORG_KINDS, o.kind)}</select></label>
<label>Website<input name="website" value="${esc(o.website || '')}"></label><label>Email<input name="email" value="${esc(o.email || '')}"></label>
<label class="wide">Notes<textarea name="notes" rows="3">${esc(o.notes || '')}</textarea></label>
<div class="wide"><button class="btn" type="submit">Save</button></div></form>`);
    }
    const q = String(url.searchParams.get('q') || '').toLowerCase(), kind = url.searchParams.get('kind') || '';
    let { results } = await env.DB.prepare(`SELECT o.*, (SELECT count(*) FROM people p WHERE lower(trim(p.organisation)) = lower(o.name)) AS n_people,
      (SELECT count(*) FROM enquiries e JOIN people p ON p.id = e.person_id WHERE lower(trim(p.organisation)) = lower(o.name)) AS n_enq FROM organisations o ORDER BY lower(o.name)`).all();
    if (kind) results = results.filter((o) => o.kind === kind);
    if (q) results = results.filter((o) => [o.name, o.notes, o.website].join(' ').toLowerCase().includes(q));
    const contacts = {};
    for (const c of (await env.DB.prepare("SELECT name, email, organisation FROM people WHERE COALESCE(email,'') <> '' AND COALESCE(organisation,'') <> ''").all()).results) (contacts[c.organisation.trim().toLowerCase()] ||= []).push(c);
    const mails = [...new Set(results.flatMap((o) => [o.email, ...(contacts[o.name.toLowerCase()] || []).map((c) => c.email)]).filter(Boolean))];
    return layout('Organisations', 'organisations', email, `
<div class="top"><div><h1>Organisations</h1><p class="lead">The businesses, schools, platforms and suppliers that people belong to. A person's Organisation field links them here.</p></div><form method="post" action="/admin/organisations/new" style="display:flex;gap:8px"><input name="name" placeholder="New organisation" required><button class="btn i i-plus" type="submit">Add</button></form></div>
<form class="panel" method="get" action="/admin/organisations" style="display:flex;gap:10px;flex-wrap:wrap"><input name="q" value="${esc(q)}" placeholder="Search" style="flex:1 1 240px"><select name="kind"><option value="">All kinds</option>${opts(ORG_KINDS, kind)}</select><button class="btn2" type="submit">Show</button></form>
<div class="panel tablebox"><table class="list"><thead><tr><th>Name</th><th>Kind</th><th>People</th><th>Enquiries</th><th>Contacts</th><th>Website</th></tr></thead><tbody>${results.map((o) => `<tr${rowAttrs(o.id)}><td>${rowLink(o.id, `/admin/organisations/${o.id}`, o.name)}</td><td>${esc(label(ORG_KINDS, o.kind) || '')}</td><td>${o.n_people || ''}</td><td>${o.n_enq || ''}</td><td style="font-size:13px">${[o.email, ...(contacts[o.name.toLowerCase()] || []).map((c) => c.name + ' ' + c.email)].filter(Boolean).map(esc).join('<br>')}</td><td>${webLink(o.website)}</td></tr>`).join('') || '<tr><td colspan="6">None yet.</td></tr>'}</tbody></table></div>
${results.map((o) => popup({ id: o.id, title: o.name, sub: label(ORG_KINDS, o.kind) || '', href: `/admin/organisations/${o.id}`, open: 'Open the organisation', notes: o.notes, rows: [['How to reach them', reach({ email: o.email, website: o.website })], ['People linked', o.n_people], ['Enquiries', o.n_enq], ['Contacts', (contacts[o.name.toLowerCase()] || []).map((c) => `${esc(c.name || '')} ${reach({ email: c.email })}`).join('<br>')]] })).join('')}
${kind && mails.length ? `<details class="panel"><summary><b>Email addresses for this list (${mails.length})</b></summary><p class="lead" style="font-size:14px">Copy these into Bcc for a group email. Check they're happy to hear from you before any newsletter-style send.</p><textarea readonly rows="4" style="width:100%">${esc(mails.join(', '))}</textarea></details>` : ''}`);
  }

  // ---------- Bookings ----------
  if (section === 'bookings') {
    if (method === 'POST' && id) {
      const f = await request.formData(); const g = (k) => String(f.get(k) || '').trim() || null;
      if (f.get('delete') && id !== 'new') { await env.DB.prepare('UPDATE testimonials SET booking_id = NULL WHERE booking_id = ?').bind(id).run(); await env.DB.prepare('DELETE FROM bookings WHERE id = ?').bind(id).run(); return redirect('/admin/bookings'); }
      let pid = Number(g('person_id')) || null;
      if (!pid && (g('name') || g('email'))) pid = await upsertPerson(env, { name: g('name'), email: g('email'), roles: 'guest', source: g('source') || 'added by hand' });
      const vals = [g('kind') || 'stay', g('title') || g('name'), pid, Number(g('enquiry_id')) || null, g('organisation'), g('source'), g('ref'), g('start_date'), g('end_date'), Number(g('guests')) || null, g('status') || 'confirmed', num(g('value_eur')), num(g('paid_eur')), g('notes'), Number(g('campaign_id')) || null];
      let bid = id;
      if (id === 'new') {
        bid = (await env.DB.prepare('INSERT INTO bookings (kind, title, person_id, enquiry_id, organisation, source, ref, start_date, end_date, guests, status, value_eur, paid_eur, notes, campaign_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(...vals).run()).meta.last_row_id;
        if (pid) await addTimeline(env, { person_id: pid, enquiry_id: vals[3], kind: 'booking', happened_at: vals[7] || undefined, summary: `Booking: ${label(KINDS, vals[0])}${vals[7] ? ', ' + fmt(vals[7]) : ''}` });
        if (vals[3]) await env.DB.prepare("UPDATE enquiries SET status = 'booked' WHERE id = ?").bind(vals[3]).run();
      } else {
        await env.DB.prepare("UPDATE bookings SET kind=?, title=?, person_id=?, enquiry_id=?, organisation=?, source=?, ref=?, start_date=?, end_date=?, guests=?, status=?, value_eur=?, paid_eur=?, notes=?, campaign_id=?, updated_at=datetime('now') WHERE id=?").bind(...vals, id).run();
      }
      if (vals[4]) await ensureOrganisation(env, vals[4]);
      return redirect(f.get('__back') ? '/admin/bookings?saved=1' : `/admin/bookings/${bid}?saved=1`);
    }
    if (id) {
      let b = id === 'new' ? { status: 'confirmed', kind: 'stay' } : await env.DB.prepare('SELECT * FROM bookings WHERE id = ?').bind(id).first();
      if (!b) return html('Not found', 404);
      if (id === 'new' && url.searchParams.get('enquiry')) {
        const e = await env.DB.prepare('SELECT * FROM enquiries WHERE id = ?').bind(url.searchParams.get('enquiry')).first();
        if (e) b = { ...b, campaign_id: e.campaign_id, enquiry_id: e.id, person_id: e.person_id, kind: ['venue_hire', 'flexible_retreat', 'exclusive_hire', 'rental', 'stay', 'event', 'day_event'].includes(e.stream) ? e.stream : 'other', title: e.topic || e.name, guests: parseInt(e.people) || null, value_eur: e.value_eur, notes: e.dates ? 'Dates asked for: ' + e.dates : '', source: e.source === 'website' ? 'Direct' : e.source };
      }
      const p = b.person_id ? await env.DB.prepare('SELECT id, name, email, organisation, lang FROM people WHERE id = ?').bind(b.person_id).first() : null;
      const n = nights(b.start_date, b.end_date), way = b.start_date && !['cancelled', 'completed'].includes(b.status) ? inTheWay(await taken(env), { type: 'booking', id: b.id, kind: b.kind, names: [b.title, b.organisation, p && p.name].join(' '), enquiry: b.enquiry_id, ...spanOf(b.start_date, b.end_date) }) : [];
      return layout('Booking', 'bookings', email, `
${backLink('/admin/bookings', 'All bookings')}
<div class="top"><div><h1>${esc(b.title || 'New booking')}</h1><p class="lead">${typeIcon(b.kind)}${esc(label(KINDS, b.kind))}${b.start_date ? ' · ' + esc(fmt(b.start_date)) + (b.end_date ? ' to ' + esc(fmt(b.end_date)) : '') + (n ? ` (${n} night${n === 1 ? '' : 's'})` : '') : ''}${p ? ` · <a href="/admin/people/${p.id}">${esc(p.name || p.email)}</a>` : ''}${b.enquiry_id ? ` · <a href="/admin/enquiries/${b.enquiry_id}">the enquiry</a>` : ''}</p></div></div>
${url.searchParams.get('saved') ? '<div class="note" style="background:#dfe7d8">Saved.</div>' : ''}
${clashNote(way)}
${id === 'new' ? '' : keys([[chip(b.status), 'Status'], [b.guests || '–', 'Guests'], [eur(b.value_eur) || '–', 'Value (before IVA)'], [eur(b.paid_eur) || '–', 'Paid'], [b.value_eur ? eur((b.value_eur || 0) - (b.paid_eur || 0)) : '–', 'Still to pay']])}
<form class="edit panel" method="post" action="/admin/bookings/${id}">
<input type="hidden" name="person_id" value="${esc(b.person_id || '')}"><input type="hidden" name="enquiry_id" value="${esc(b.enquiry_id || '')}">
<label>What<select name="kind">${opts(KINDS, b.kind)}</select></label><label>Status<select name="status">${opts(STATUS, b.status)}</select></label>
<label class="wide">Title<input name="title" value="${esc(b.title || '')}" placeholder="e.g. Moving with the Tao, or the guest's name"></label>
${p ? '' : '<label>Guest or organiser name<input name="name"></label><label>Their email<input name="email" type="email"></label>'}
<label>From<input name="start_date" type="date" value="${esc(b.start_date || '')}"></label><label>To<input name="end_date" type="date" value="${esc(b.end_date || '')}"></label>
<label>Guests<input name="guests" type="number" value="${esc(b.guests ?? '')}"></label><label>Booked through<input name="source" value="${esc(b.source || '')}" placeholder="Booking.com, Airbnb, Direct, Venue Retreat…"></label>
<label>Marketing campaign<select name="campaign_id">${await campaignOptions(env, b.campaign_id)}</select></label>
<label>Organisation<input name="organisation" value="${esc(b.organisation || (p && p.organisation) || '')}"></label><label>Reference<input name="ref" value="${esc(b.ref || '')}"></label>
<label>Value (€, before IVA)<input name="value_eur" value="${esc(b.value_eur ?? '')}"></label><label>Paid so far (€)<input name="paid_eur" value="${esc(b.paid_eur ?? '')}"></label>
<label class="wide">Notes<textarea name="notes" rows="4">${esc(b.notes || '')}</textarea></label>
<div class="wide" style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" type="submit" name="__back" value="1">Save and back</button><button class="btn2" type="submit">Save and keep editing</button>${id !== 'new' ? '<button class="btn-del i i-bin" type="submit" name="delete" value="1" onclick="return confirm(\'Delete this booking?\')" style="margin-left:auto">Delete</button>' : ''}</div></form>${id === 'new' ? '' : `<style>${BRIEF_CSS}</style>${letterBox(await lettersFor(env, ['booking', 'other'], { 'first name': firstName(p && p.name), dates: b.start_date ? fmt(b.start_date) + (b.end_date && b.end_date !== b.start_date ? ' to ' + fmt(b.end_date) : '') : '', 'arrival date': b.start_date ? fmt(b.start_date) : '', people: b.guests, price: b.value_eur ? eur(b.value_eur) : '' }, !!p && p.lang === 'es'), p && p.email)}`}${id === 'new' ? '' : await testimonialLinks(env, 'booking_id', id)}`);
    }
    const year = url.searchParams.get('year') || String(new Date().getFullYear());
    const st = url.searchParams.get('status') || '';
    const { results: all } = await env.DB.prepare('SELECT b.*, p.name AS pname, p.email AS pemail, p.phone AS pphone FROM bookings b LEFT JOIN people p ON p.id = b.person_id ORDER BY b.start_date, b.id').all();
    const years = [...new Set(all.map((b) => String(b.start_date || '').slice(0, 4)).filter(Boolean))].sort();
    if (year !== 'all' && !years.includes(year)) years.push(year);
    let rows = year === 'all' ? all : all.filter((b) => String(b.start_date || '').startsWith(year));
    const live = rows.filter((b) => b.status !== 'cancelled');
    if (st) rows = rows.filter((b) => b.status === st);
    const clashes = pairs(await taken(env)), hit = new Set(clashes.flat().filter((x) => x.type === 'booking').map((x) => x.id));
    const months = {};
    rows.forEach((b) => { const k = String(b.start_date || '').slice(0, 7) || 'No date'; (months[k] = months[k] || []).push(b); });
    const mName = (k) => (k === 'No date' ? k : new Date(k + '-01T12:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }));
    return layout('Bookings', 'bookings', email, `
<div class="top"><div><h1>Bookings</h1><p class="lead">Every stay, rental, retreat and event: dates, who, how it was booked, and the money.</p></div><a class="btn i i-plus" href="/admin/bookings/new">Add a booking</a></div>
${url.searchParams.get('saved') ? '<div class="note" style="background:#dfe7d8">Saved.</div>' : ''}
${clashList(clashes)}
${keys([[live.length, 'Bookings (not cancelled)'], [live.reduce((a, b) => a + nights(b.start_date, b.end_date), 0), 'Nights'], [eur(live.reduce((a, b) => a + (Number(b.value_eur) || 0), 0)) || '€0', 'Value (before IVA)'], [rows.filter((b) => b.status === 'cancelled').length, 'Cancelled']])}
<div class="pfilters">${[...years, 'all'].map((y) => `<a class="${y === year ? 'on' : ''}" href="/admin/bookings?year=${y}${st ? '&status=' + st : ''}" style="text-decoration:none">${y === 'all' ? 'All years' : y}</a>`).join('')} &nbsp; ${[['', 'Any status'], ...STATUS].map(([k, l]) => `<a class="${k === st ? 'on' : ''}" href="/admin/bookings?year=${year}${k ? '&status=' + k : ''}" style="text-decoration:none">${esc(l)}</a>`).join('')}</div>
${Object.keys(months).sort().map((k) => `<section class="panel"><h2 style="margin:0 0 8px">${esc(mName(k))}</h2><div class="tablebox"><table class="list"><thead><tr><th>What</th><th>Who</th><th>Dates</th><th>Guests</th><th>Through</th><th>Value</th><th>Status</th></tr></thead><tbody>${months[k].map((b) => `<tr${rowAttrs(b.id)}${b.status === 'cancelled' ? ' style="opacity:.6"' : ''}><td>${withBadge(b.kind, `${rowLink(b.id, `/admin/bookings/${b.id}`, b.title || label(KINDS, b.kind))}<span class="sub">${esc(label(KINDS, b.kind))}</span>`)}</td><td class="wide">${b.pname ? `<b>${esc(b.pname)}</b>` : ''}${b.organisation ? `<span class="sub">${esc(b.organisation)}</span>` : ''}</td><td class="num">${esc(fmt(b.start_date))}${b.end_date ? `<span class="sub">to ${esc(fmt(b.end_date))}</span>` : ''}</td><td>${esc(b.guests ?? '')}</td><td>${esc(b.source || '')}</td><td class="num">${eur(b.value_eur)}</td><td>${chip(b.status)}${hit.has(b.id) ? ' ' + clashPill() : ''}</td></tr>`).join('')}</tbody></table></div></section>`).join('') || '<div class="panel"><p class="lead" style="margin:0">No bookings for this year yet. Add one, or import a list (Import a list › Straight into Bookings).</p></div>'}
${rows.map((b) => { const n = nights(b.start_date, b.end_date), left = (b.value_eur || 0) - (b.paid_eur || 0); return popup({ id: b.id, icon: typeIcon(b.kind), title: b.title || label(KINDS, b.kind), sub: label(KINDS, b.kind), pills: chip(b.status), href: `/admin/bookings/${b.id}`, open: 'Open the booking', notes: b.notes, rows: [['Who', [b.person_id ? `<a href="/admin/people/${b.person_id}">${esc(b.pname || 'See the person')}</a>` : '', esc(b.organisation || '')].filter(Boolean).join(' · ')], ['How to reach them', reach({ email: b.pemail, phone: b.pphone })], ['Dates', b.start_date ? esc(fmt(b.start_date) + (b.end_date ? ' to ' + fmt(b.end_date) : '')) : ''], ['Nights', n || ''], ['Guests', b.guests], ['Booked through', esc(b.source || '')], ['Reference', esc(b.ref || '')], ['Value, before IVA', eur(b.value_eur)], ['Paid', eur(b.paid_eur)], ['Still to pay', b.value_eur && b.status !== 'cancelled' ? eur(left) : ''], ['Enquiry', b.enquiry_id ? `<a href="/admin/enquiries/${b.enquiry_id}">See the enquiry</a>` : '']] }); }).join('')}`);
  }
  return null;
}
