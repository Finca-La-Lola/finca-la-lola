// Confirming a booking: the final price, dates, people and payments, checked before an enquiry becomes Booked.
import { esc, html, redirect } from './lib.js';
import { BOARD, YESNO, eventName } from './brief.js';
import { clashNote, inTheWay, spanOf, taken } from './clash.js';
import { ensureOrganisation, KINDS } from './bookings.js';
import { oneEnquiry } from './enquiries.js';
import { addTimeline, upsertPerson } from './people.js';
import { num } from './projects.js';
import { payPlan, totals } from './proposals.js';
import { backLink, dmy, pill } from './ui.js';

const rows = async (env, sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results;
const one = (env, sql, ...b) => env.DB.prepare(sql).bind(...b).first();
const parse = (s, or) => { try { return JSON.parse(s) || or; } catch (e) { return or; } };
const isDate = (s) => /^\d{4}-\d\d-\d\d$/.test(s || '') && !isNaN(new Date(s + 'T12:00:00Z'));
const cents = (n) => Math.round((Number(n) || 0) * 100) / 100;
export const cash = (n) => { const v = cents(n), whole = Number.isInteger(v); return (v < 0 ? '−€' : '€') + Math.abs(v).toLocaleString('en-GB', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }); };
const today = () => new Date().toISOString().slice(0, 10);
const label = (list, k) => (list.find((x) => x[0] === k) || ['', ''])[1];

// Blank ones show as "Still to agree" on the booking until they're filled in.
const FIELDS = [
  ['times', 'Arrival and leaving times', 'e.g. from 4pm, out by 11am'], ['max_people', 'Most people allowed', ''], ['team', 'Leaders or staff', 'How many of the group'],
  ['hiring', 'What they’re hiring', 'House, tents, spaces', 1], ['included', 'What the price includes', '', 1], ['food', 'Food', '', 1], ['activities', 'Activities', ''], ['transfers', 'Airport transfers', ''], ['equipment', 'Equipment', ''],
  ['invoice', 'Invoice name, address and tax number', '', 1], ['contract_sent', 'Contract sent', '', 0, 'date'], ['contract_signed', 'Contract signed', '', 0, 'date'], ['brought_by', 'Who brought the booking', 'e.g. direct, an agency'], ['commission', 'Commission', 'e.g. none, or 15%'],
];
export const paymentsOf = (b) => parse(b.payments, []);
// What is owed, with IVA. Older bookings paid exactly their value are counted as paid in full.
export function owing(b) { const v = Number(b.value_eur) || 0, paid = Number(b.paid_eur) || 0; return !v || b.status === 'cancelled' ? 0 : !b.confirmed_at && Math.abs(paid - v) < 0.01 ? 0 : Math.max(0, cents(v * 1.1 - paid)); }
const toAgree = (b) => { const d = parse(b.details, {}); return FIELDS.filter(([k]) => !d[k]).map(([, l]) => l); };

// The booking already in Backstage for an enquiry, so there is never a second one.
async function bookingsFor(env, r) {
  const linked = await rows(env, "SELECT * FROM bookings WHERE enquiry_id = ? AND COALESCE(status, '') <> 'cancelled' ORDER BY confirmed_at IS NULL, id DESC", r.id);
  if (linked.length) return { linked: linked[0], maybe: [] };
  const first = String(r.pname || r.name || '').trim(), org = String(r.porg || '').trim();
  const maybe = (await rows(env, "SELECT b.*, p.name AS who FROM bookings b LEFT JOIN people p ON p.id = b.person_id WHERE b.enquiry_id IS NULL AND COALESCE(b.status, '') NOT IN ('cancelled', 'completed') ORDER BY b.start_date")).filter((b) => {
    const text = [b.title, b.organisation, b.who].join(' ').toLowerCase(), hit = (s) => s.length > 2 && text.includes(s.toLowerCase());
    return (r.person_id && b.person_id === r.person_id) || hit(first) || hit(org) || (first.split(/\s+/)[0].length > 3 && hit(first.split(/\s+/)[0]) && b.start_date === r.x.from);
  });
  return { linked: null, maybe };
}

function prefill(r, b, prop) {
  const d = prop ? parse(prop.data, {}) : {}, x = r ? r.x : { b: {} }, w = x.b || {}, was = b ? parse(b.details, {}) : {}, kinds = KINDS.map(([k]) => k);
  const v = {
    name: r ? r.pname || r.name || '' : (b && b.who) || '', org: (b && b.organisation) || d.org || (r && r.porg) || '', kind: (b && b.kind) || (r && kinds.includes(r.stream) ? r.stream : 'other'), title: (b && b.title) || (r && (r.title || [eventName(x), r.pname || r.name].filter(Boolean).join(', '))) || '',
    start: (b && b.start_date) || d.start || x.from || '', end: (b && b.end_date) || d.end || x.to || '', guests: (b && b.guests) || parseInt(d.people || (r && r.people)) || '', status: (b && b.status) || 'confirmed',
    price: (b && b.value_eur) || (d.lines && d.lines.length ? totals(d).net : r && r.x.worth && r.x.sure !== 'rough' ? r.x.worth : ''), notes: (b && b.notes) || '',
  };
  const guess = { team: w.team, hiring: (d.spaces || []).map((s) => s.name).join(', ') || w.spaces, included: d.included, food: d.food || [w.board && label(BOARD, w.board), r && r.catering].filter(Boolean).join('. '), activities: [...(w.activities || []), w.activities_note].filter(Boolean).join(', '), transfers: w.transfers && label(YESNO, w.transfers), equipment: w.equipment, brought_by: r && (r.channel || r.source) };
  v.details = b && b.confirmed_at ? was : { ...Object.fromEntries(Object.entries(guess).filter(([, y]) => y)), ...was };
  const plan = { start: v.start, lines: [['', v.price]] };
  v.pay = b && paymentsOf(b).length ? paymentsOf(b) : d.pay && d.pay.length && Math.abs(totals(d).net - v.price) < 0.01 ? d.pay.map((p) => [...p, '']) : payPlan(plan, 'en').map((p) => [...p, '']);
  return v;
}

const CSS = `.csum{display:flex;gap:10px 30px;flex-wrap:wrap;background:#F1DDA9;border-radius:10px;padding:12px 16px;font-size:14px}.csum b{display:block;font-size:20px}.cpay{display:grid;grid-template-columns:minmax(0,1.6fr) 110px 150px 150px;gap:8px}.cpay span{font-size:12px;font-weight:600}@media(max-width:700px){.cpay{grid-template-columns:1fr 1fr;padding-bottom:12px;border-bottom:1px solid #e6e0c8}.cpay.hd{display:none}}.cdl{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:12px 20px;margin:0}.cdl dt{font-size:12px;color:#4a4a42}.cdl dd{margin:0;font-weight:600;font-size:14px;white-space:pre-line;overflow-wrap:anywhere}`;

function formPage({ v, at, back, r, b, maybe, way, msg, css, chosen }) {
  const f = (l, k, extra = '') => `<label>${l}<input name="${k}" value="${esc(v[k] ?? '')}"${extra}></label>`, opt = (list, val) => list.map(([k, l]) => `<option value="${esc(k)}"${String(k) === String(val ?? '') ? ' selected' : ''}>${esc(l)}</option>`).join('');
  const linked = !!(b && r && b.enquiry_id === r.id), pay = [...v.pay]; while (pay.length < 3) pay.push(['', '', '', '']); if (v.pay.length >= 3) pay.push(['', '', '', '']);
  const known = b && Number(b.paid_eur) > 0 && !v.pay.some((p) => p[3]);
  return `<style>${css}${CSS}</style>${backLink(back[0], back[1])}
<div class="top"><div><h1>Confirm the booking</h1><p class="lead">Check what was agreed with ${esc(v.name || 'them')}. ${r && r.status !== 'booked' ? 'The enquiry only becomes Booked when you save.' : 'Save when it’s right.'}</p></div></div>
${msg ? `<div class="note" role="alert">${esc(msg)}</div>` : ''}${clashNote(way)}
<form class="ef" id="conf" method="post" action="${at}">
${b && (linked || !r) ? `<input type="hidden" name="booking" value="${b.id}">` : maybe.length ? `<fieldset><legend>Which booking is this?</legend><label class="w">There ${maybe.length === 1 ? 'is a booking that looks' : 'are bookings that look'} like the same one. This updates it, so you don’t get two.<select name="booking" id="which">${opt([...maybe.map((m) => [m.id, `${m.title || 'Booking'}${m.start_date ? ', ' + dmy(m.start_date) : ''}`]), ['new', 'None of these: make a new booking']], chosen)}</select></label></fieldset>` : '<input type="hidden" name="booking" value="new">'}
<fieldset><legend>Who, what and when</legend>${f('Name', 'name', (b && b.person_id) || (r && r.person_id) ? ' readonly' : ' required')}${f('Business', 'org')}<label>Type<select name="kind">${opt(KINDS, v.kind)}</select></label>${f('Title', 'title', ' required')}${f('Arrive', 'start', ' type="date" required')}${f('Leave', 'end', ' type="date" required')}${f('How many people', 'guests', ' type="number" min="1" required')}<label>Confirmed or a hold<select name="status">${opt([['confirmed', 'Confirmed'], ['provisional', 'Provisional hold'], ...(v.status === 'completed' ? [['completed', 'Completed']] : [])], v.status)}</select></label></fieldset>
<fieldset><legend>Final price</legend>${f('Price before IVA (€)', 'price', ' inputmode="decimal" required')}<div class="csum" style="grid-column:span 2" aria-live="polite"><div>IVA at 10%<b id="civa"></b></div><div>Total<b id="ctot"></b></div></div>${r && r.x.est ? `<p class="w enote">The price list gave ${cash(r.x.est.total)} before IVA.</p>` : ''}</fieldset>
<fieldset><legend>Payments, with IVA</legend><div class="w" style="display:grid;gap:8px"><p class="enote">Filled in from our terms. Change anything you agreed differently.${known ? ` <b>${cash(b.paid_eur)} is already down as paid:</b> put the date on the payment it was for.` : ''}</p><div class="cpay hd"><span>Payment</span><span>Amount (€)</span><span>Due</span><span>Paid on</span></div>${pay.map(([l, on, n, got], i) => `<div class="cpay"><input name="pay_l" value="${esc(l)}" aria-label="Payment ${i + 1}" placeholder="Add a payment"><input name="pay_n" value="${esc(n)}" inputmode="decimal" aria-label="Amount of payment ${i + 1}" placeholder="€"><input name="pay_d" type="date" value="${esc(on)}" aria-label="Payment ${i + 1} due"><input name="pay_p" type="date" value="${esc(got || '')}" aria-label="Payment ${i + 1} paid on"></div>`).join('')}<div class="ebar"><span id="csay" role="status" style="font-size:14px;font-weight:600"></span><button class="btn2" type="button" id="cfix" hidden>Put the difference on the last unpaid one</button></div></div></fieldset>
<fieldset><legend>The details</legend><p class="w enote">Leave anything blank that’s still to agree, and it stays on a list on the booking. If something doesn’t apply, write “None”.</p>${FIELDS.map(([k, l, ph, wide, type]) => `<label${wide ? ' class="w"' : ''}>${l}${wide ? `<textarea name="d_${k}" rows="2" placeholder="${ph}">${esc(v.details[k] || '')}</textarea>` : `<input name="d_${k}" value="${esc(v.details[k] || '')}" placeholder="${ph}"${type ? ` type="${type}"` : ''}>`}</label>`).join('')}<label class="w">Notes<textarea name="notes" rows="3">${esc(v.notes)}</textarea></label></fieldset>
<div class="ebar"><button class="btn">Save the booking</button><a class="btn2" href="${back[0]}">Cancel</a></div></form>
<script>${JS}</script>`;
}
const JS = String.raw`(function(){var f=document.getElementById('conf'),N=function(s){s=String(s).replace(/[€\s]/g,'');s=/,\d{1,2}$/.test(s)?s.replace(/\./g,'').replace(',','.'):/^\d{1,3}(\.\d{3})+$/.test(s)?s.replace(/\./g,''):s.replace(/,/g,'');var n=Number(s);return isNaN(n)?0:n},R=function(n){return Math.round(n*100)/100},E=function(n){n=R(n);return '€'+Math.abs(n).toLocaleString('en-GB',{minimumFractionDigits:n%1?2:0,maximumFractionDigits:2})},q=function(n){return [].slice.call(f.querySelectorAll('[name='+n+']'))},gap=0;
function sum(){var p=N(f.elements.price.value),t=R(p+R(p*.1)),s=0;q('pay_n').forEach(function(i){s+=N(i.value)});gap=R(t-s);document.getElementById('civa').textContent=E(p*.1);document.getElementById('ctot').textContent=E(t);document.getElementById('csay').textContent=!p?'':Math.abs(gap)<.01?'The payments add up to the total.':gap>0?'The payments are '+E(gap)+' short of the total.':'The payments are '+E(gap)+' over the total.';document.getElementById('cfix').hidden=!p||Math.abs(gap)<.01}
f.addEventListener('input',sum);sum();document.getElementById('cfix').addEventListener('click',function(){var a=q('pay_n'),d=q('pay_p'),l=q('pay_l'),k=-1;a.forEach(function(i,n){if(i.value&&!d[n].value)k=n});if(k<0){a.forEach(function(i,n){if(k<0&&!i.value)k=n});if(k<0)return}var v=R(N(a[k].value)+gap);if(v<0)return;a[k].value=v;if(!l[k].value)l[k].value='Balance';sum()});
var w=document.getElementById('which');if(w)w.addEventListener('change',function(){location.search='?booking='+w.value})})();`;

// at /admin/enquiries/:id/confirm, or /admin/bookings/:id/confirm for one with no enquiry.
export async function confirmRoute({ env, request, url, id, from, method, email, layout, css }) {
  const start = from === 'bookings' ? await one(env, 'SELECT b.*, p.name AS who FROM bookings b LEFT JOIN people p ON p.id = b.person_id WHERE b.id = ?', Number(id) || 0) : null;
  if (from === 'bookings' && !start) return html('Not found', 404);
  const r = await oneEnquiry(env, start ? start.enquiry_id : id); if (!start && !r) return html('Not found', 404);
  const { linked, maybe } = start ? { linked: start, maybe: [] } : await bookingsFor(env, r), back = start ? [`/admin/bookings/${start.id}`, 'Back to the booking'] : [`/admin/enquiries/${r.id}`, 'Back to the enquiry'];
  const f = method === 'POST' ? await request.formData() : null, pick = String((f ? f.get('booking') : url.searchParams.get('booking')) || (maybe[0] && maybe[0].id) || 'new'), b = linked || maybe.find((m) => String(m.id) === pick) || null;
  const g = (k, n = 300) => String(f.get(k) || '').replace(/\r/g, '').trim().slice(0, n), all = (k) => f.getAll(k).map((x) => String(x).trim());
  let msg = '', v;
  if (f) {
    const L = all('pay_l'), D = all('pay_d'), N = all('pay_n'), P = all('pay_p'), kind = KINDS.some(([k]) => k === g('kind')) ? g('kind') : 'other', price = num(g('price'));
    const pay = L.map((l, i) => [l.slice(0, 120) || 'Payment', isDate(D[i]) ? D[i] : '', cents(num(N[i] || '')), isDate(P[i]) ? P[i] : '']).filter((p) => p[2] > 0);
    v = { name: g('name'), org: g('org'), kind, title: g('title'), start: g('start'), end: g('end'), guests: Number(g('guests')) || '', status: ['provisional', 'completed'].includes(g('status')) ? g('status') : 'confirmed', price: price ?? '', notes: g('notes', 4000), pay, details: Object.fromEntries(FIELDS.map(([k]) => [k, g('d_' + k, 1500)]).filter(([, x]) => x)) };
    msg = !v.name || !v.title ? 'Add a name and a title.' : !isDate(v.start) || !isDate(v.end) ? 'Add both dates.' : v.end < v.start ? 'The leaving date is before the arrival date.' : !(v.guests > 0) ? 'Add how many people.' : !(price > 0) ? 'Add the final price.' : '';
    if (!msg) {
      let pid = (b && b.person_id) || (r && r.person_id) || null;
      if (!pid) pid = await upsertPerson(env, { name: v.name, email: (r && r.email) || '', roles: 'guest', source: 'booking' });
      const got = cents(pay.filter((p) => p[3]).reduce((a, p) => a + p[2], 0)), paid = got || (b ? b.paid_eur : null), vals = [v.kind, v.title, pid, r ? r.id : null, v.org || null, v.start, v.end, v.guests, v.status, cents(price), paid, v.notes || null, JSON.stringify(v.details), JSON.stringify(pay)];
      let bid = b && b.id;
      if (bid) await env.DB.prepare("UPDATE bookings SET kind=?, title=?, person_id=?, enquiry_id=COALESCE(?, enquiry_id), organisation=?, start_date=?, end_date=?, guests=?, status=?, value_eur=?, paid_eur=?, notes=?, details=?, payments=?, confirmed_at=COALESCE(confirmed_at, datetime('now')), updated_at=datetime('now') WHERE id=?").bind(...vals, bid).run();
      else bid = (await env.DB.prepare("INSERT INTO bookings (kind, title, person_id, enquiry_id, organisation, start_date, end_date, guests, status, value_eur, paid_eur, notes, details, payments, confirmed_at, source, campaign_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), ?, ?)").bind(...vals, r ? r.channel || (r.source === 'website' ? 'Website' : 'Direct') : 'Direct', r ? r.campaign_id : null).run()).meta.last_row_id;
      if (r) await env.DB.prepare("UPDATE enquiries SET status = 'booked' WHERE id = ?").bind(r.id).run();
      if (v.org) await ensureOrganisation(env, v.org);
      if (!b || !b.confirmed_at) await addTimeline(env, { person_id: pid, enquiry_id: r ? r.id : null, kind: 'booking', happened_at: today(), summary: `Booking confirmed: ${v.title}, ${dmy(v.start)} to ${dmy(v.end)}` });
      return redirect(`/admin/bookings/${bid}?saved=1`);
    }
  } else {
    const prop = r ? await one(env, "SELECT data FROM proposals WHERE enquiry_id = ? ORDER BY status = 'sent' DESC, version DESC LIMIT 1", r.id) : null;
    v = prefill(r, b, prop);
  }
  const way = isDate(v.start) ? inTheWay(await taken(env), { type: 'booking', id: b ? b.id : 0, kind: v.kind, names: [v.title, v.org, v.name].join(' '), enquiry: r ? r.id : null, ...spanOf(v.start, v.end) }) : [];
  return layout('Confirm the booking', from, email, formPage({ v, at: `/admin/${from}/${id}/confirm`, back, r, b, maybe, way, msg, css, chosen: b ? b.id : 'new' }));
}

// ---------- What was agreed, on the booking and the enquiry ----------
const payTable = (b) => { const list = paymentsOf(b), v = cents(Number(b.value_eur) * 1.1), sum = cents(list.reduce((a, p) => a + p[2], 0)), t = today(); return `<table class="eprice"><tbody>${list.map(([l, on, n, got]) => `<tr><td>${esc(l)}<br><small>${got ? `Paid ${dmy(got)}` : on ? `Due ${dmy(on)}` : 'No date yet'}</small></td><td>${cash(n)}<br>${got ? pill('good', 'Paid') : on && on < t ? pill('act', 'Late') : pill('wait', 'To pay')}</td></tr>`).join('')}<tr class="tot"><td>Total with IVA</td><td>${cash(v)}</td></tr></tbody></table>${list.length && Math.abs(sum - v) > 0.01 ? `<p class="enote"><b>The payments add up to ${cash(sum)}, not ${cash(v)}.</b></p>` : ''}`; };
export function agreedPanel(b) {
  const at = `/admin/bookings/${b.id}/confirm`, d = parse(b.details, {});
  if (!b.confirmed_at) return ['cancelled', 'completed'].includes(b.status) ? '' : `<div class="emiss"><span><b>The final details aren’t confirmed yet:</b> price, payments and what’s included.</span><a class="btn" href="${at}">Confirm the details</a></div>`;
  const left = toAgree(b);
  return `<style>${CSS}</style><section class="panel ec"><div class="ebar" style="justify-content:space-between"><h2 style="margin:0">What was agreed</h2><a class="btn2 i i-edit" href="${at}">Change</a></div>${left.length ? `<div class="emiss"><span><b>Still to agree:</b> ${left.map((l) => esc(l.toLowerCase().replace(/iva/, 'IVA'))).join(', ')}.</span></div>` : ''}<div class="ecols"><dl class="cdl">${FIELDS.filter(([k]) => d[k]).map(([k, l]) => `<div><dt>${l}</dt><dd>${esc(isDate(d[k]) ? dmy(d[k]) : d[k])}</dd></div>`).join('') || '<div><dd>Nothing else filled in yet.</dd></div>'}</dl><div>${payTable(b)}</div></div></section>`;
}
export function bookedStrip(r) {
  const b = r.booking;
  if (r.status !== 'booked') return '';
  if (!b || !b.confirmed_at) return `<div class="emiss"><span><b>Booked, but the final details aren’t confirmed yet:</b> price, payments and what’s included.</span><a class="btn" href="/admin/enquiries/${r.id}/confirm">Confirm the details</a></div>`;
  const left = toAgree(b).length;
  return `<div class="emiss" style="background:#d6e8d1"><span><b>${b.status === 'provisional' ? 'Provisional hold' : 'Booked'}:</b> ${esc([b.start_date && dmy(b.start_date), b.end_date && dmy(b.end_date)].filter(Boolean).join(' to '))}, ${esc(b.guests)} people, ${cash(b.value_eur)} plus IVA. ${owing(b) ? `${cash(owing(b))} still to pay.` : 'Paid in full.'}${left ? ` ${left} ${left === 1 ? 'thing' : 'things'} still to agree.` : ''}</span><a class="btn2" href="/admin/bookings/${b.id}">Open the booking</a></div>`;
}
