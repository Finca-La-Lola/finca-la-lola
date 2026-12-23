// Confirming a booking: the final price, dates, people and payments, checked before an enquiry becomes Booked.
import { esc, html, redirect } from './lib.js';
import { BOARD, YESNO, eventName } from './brief.js';
import { OVER_LIMIT, USUAL_LIMIT } from './contract.js';
import { clashNote, inTheWay, spanOf, taken } from './clash.js';
import { ensureOrganisation, KINDS } from './bookings.js';
import { loadEnquiries, oneEnquiry } from './enquiries.js';
import { addTimeline, upsertPerson } from './people.js';
import { campaignOptions } from './plan.js';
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
  ['times', 'Arrival and leaving times', 'e.g. from 4pm, out by 11am'], ['max_people', 'Most people overnight', '20 unless you agree more'], ['team', 'Leaders or staff', 'How many of the group'],
  ['hiring', 'What they’re hiring', 'House, tents, spaces', 1], ['included', 'What the price includes', '', 1], ['food', 'Food', '', 1], ['activities', 'Activities', ''], ['transfers', 'Airport transfers', ''], ['equipment', 'Equipment', ''],
  ['invoice', 'Invoice name, address and tax number', '', 1], ['contract_sent', 'Contract sent', '', 0, 'date'], ['contract_signed', 'Contract signed', '', 0, 'date'], ['commission', 'Commission', 'e.g. none, or 15%'],
];
export const paymentsOf = (b) => parse(b.payments, []);
// What is owed, with IVA. Older bookings paid exactly their value are counted as paid in full.
export function owing(b) { const v = Number(b.value_eur) || 0, paid = Number(b.paid_eur) || 0; return !v || b.status === 'cancelled' ? 0 : !b.confirmed_at && Math.abs(paid - v) < 0.01 ? 0 : Math.max(0, cents(v * 1.1 - paid)); }
const toAgree = (b) => { const d = parse(b.details, {}); return [...FIELDS.filter(([k]) => !d[k]).map(([, l]) => l), ...(b.source ? [] : ['Who brought the booking'])]; };
const CANCEL = [['replied', 'Move it back to Replied'], ['lost', 'Mark it as Lost'], ['closed', 'Mark it as Closed'], ['keep', 'Leave it as it is for now']];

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
  const guess = { team: w.team, hiring: (d.spaces || []).map((s) => s.name).join(', ') || w.spaces, included: d.included, food: d.food || [w.board && label(BOARD, w.board), r && r.catering].filter(Boolean).join('. '), activities: [...(w.activities || []), w.activities_note].filter(Boolean).join(', '), transfers: w.transfers && label(YESNO, w.transfers), equipment: w.equipment };
  Object.assign(v, { source: (b && b.source) || (r ? r.channel || (r.source === 'website' ? 'Website' : 'Direct') : ''), ref: (b && b.ref) || '', campaign_id: (b && b.campaign_id) || (r && r.campaign_id) || null, paid: b && !paymentsOf(b).some((p) => p[3]) ? b.paid_eur ?? '' : '', email: '' });
  v.details = b && b.confirmed_at ? was : { ...Object.fromEntries(Object.entries(guess).filter(([, y]) => y)), ...was };
  const plan = { start: v.start, lines: [['', v.price]] };
  v.pay = b && paymentsOf(b).length ? paymentsOf(b) : d.pay && d.pay.length && Math.abs(totals(d).net - v.price) < 0.01 ? d.pay.map((p) => [...p, '']) : r ? payPlan(plan, 'en').map((p) => [...p, '']) : [];
  return v;
}

export const AGREED_CSS = `.cparts{display:grid;gap:10px;align-content:start}.cparts .epart{margin:0}.cpart{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding:12px 15px}.cpart>div{min-width:0}.cpart>div>span{display:block;font-size:14px;color:#4a4a42;margin-top:2px;white-space:pre-line;overflow-wrap:anywhere}.cpart>.btn2{flex:none;font-size:13px;padding:6px 13px}`;
const CSS = `fieldset:target,label:target{outline:3px solid #F0A33A;outline-offset:3px;border-radius:10px;scroll-margin-top:20px}.csum{display:flex;gap:10px 30px;flex-wrap:wrap;background:#F1DDA9;border-radius:10px;padding:12px 16px;font-size:14px}.csum b{display:block;font-size:20px}.cpay{display:grid;grid-template-columns:minmax(0,1.6fr) 110px 150px 150px;gap:8px}.cpay span{font-size:12px;font-weight:600}@media(max-width:700px){.cpay{grid-template-columns:1fr 1fr;padding-bottom:12px;border-bottom:1px solid #e6e0c8}.cpay.hd{display:none}}`;

function formPage({ v, at, back, r, b, maybe, way, msg, css, chosen, isNew, camps, free }) {
  const f = (l, k, extra = '') => `<label>${l}<input name="${k}" value="${esc(v[k] ?? '')}"${extra}></label>`, opt = (list, val) => list.map(([k, l]) => `<option value="${esc(k)}"${String(k) === String(val ?? '') ? ' selected' : ''}>${esc(l)}</option>`).join('');
  const linked = !!(b && r && b.enquiry_id === r.id), pay = [...v.pay]; while (pay.length < 3) pay.push(['', '', '', '']); if (v.pay.length >= 3) pay.push(['', '', '', '']);
  const known = b && Number(b.paid_eur) > 0 && !v.pay.some((p) => p[3]);
  return `<style>${css}${CSS}</style>${backLink(back[0], back[1])}
<div class="top"><div><h1>${isNew ? 'Add a booking' : b && b.confirmed_at ? 'Change the booking' : 'Confirm the booking'}</h1><p class="lead">${isNew ? 'Fill in what you know. It counts as confirmed details once it has a price and the number of people.' : `Check what was agreed with ${esc(v.name || 'them')}. ${r && r.status !== 'booked' ? 'The enquiry only becomes Booked when you save.' : r ? 'The enquiry shows the same details, so you only change them here.' : 'Save when it’s right.'}`}</p></div></div>
${msg ? `<div class="note" role="alert">${esc(msg)}</div>` : ''}${clashNote(way)}
${isNew && free.length ? `<label class="panel" style="display:grid;grid-template-columns:minmax(0,1fr);gap:6px;font-size:14px;font-weight:600">Is it from an enquiry we already have?<select id="fromenq" style="width:100%;min-width:0"><option value="">No, or I don’t know</option>${opt(free, '')}</select></label>` : ''}
<form class="ef" id="conf" method="post" action="${at}">
${b && (linked || !r) ? `<input type="hidden" name="booking" value="${b.id}">` : maybe.length ? `<fieldset><legend>Which booking is this?</legend><label class="w">There ${maybe.length === 1 ? 'is a booking that looks' : 'are bookings that look'} like the same one. This updates it, so you don’t get two.<select name="booking" id="which">${opt([...maybe.map((m) => [m.id, `${m.title || 'Booking'}${m.start_date ? ', ' + dmy(m.start_date) : ''}`]), ['new', 'None of these: make a new booking']], chosen)}</select></label></fieldset>` : '<input type="hidden" name="booking" value="new">'}
<fieldset id="s-who"><legend>Who, what and when</legend>${f('Name', 'name', (b && b.person_id) || (r && r.person_id) ? ' readonly' : r ? ' required' : '')}${isNew ? f('Email', 'email', ' type="email"') : ''}${f('Business', 'org')}<label>Type<select name="kind">${opt(KINDS, v.kind)}</select></label>${f('Title', 'title', ' required')}${f('Arrive', 'start', ' type="date" required')}${f('Leave', 'end', ' type="date" required')}${f('How many people', 'guests', ' type="number" min="1"' + (r ? ' required' : ''))}<label>Confirmed or a hold<select name="status">${opt([['confirmed', 'Confirmed'], ['provisional', 'Provisional hold'], ...(!r || v.status === 'completed' || (v.end && v.end < today()) ? [['completed', 'Completed']] : []), ...(b && b.status === 'cancelled' ? [['cancelled', 'Cancelled']] : [])], v.status)}</select></label><p class="w emiss" id="cover" role="status" hidden data-max="${USUAL_LIMIT}">${OVER_LIMIT}</p></fieldset>
<fieldset id="s-price"><legend>Final price</legend>${f('Price before IVA (€)', 'price', ' inputmode="decimal"' + (r ? ' required' : ''))}<div class="csum" style="grid-column:span 2" aria-live="polite"><div>IVA at 10%<b id="civa"></b></div><div>Total<b id="ctot"></b></div></div>${r && r.x.est ? `<p class="w enote">The price list gave ${cash(r.x.est.total)} before IVA.</p>` : ''}</fieldset>
<fieldset id="s-pay"><legend>Payments, with IVA</legend><div class="w" style="display:grid;gap:8px"><p class="enote">${r ? 'Filled in from our terms. Change anything you agreed differently.' : 'Add each payment, or start from our usual terms.'}${known ? ` <b>${cash(b.paid_eur)} is already down as paid:</b> put the date on the payment it was for.` : ''}</p><div class="cpay hd"><span>Payment</span><span>Amount (€)</span><span>Due</span><span>Paid on</span></div>${pay.map(([l, on, n, got], i) => `<div class="cpay"><input name="pay_l" value="${esc(l)}" aria-label="Payment ${i + 1}" placeholder="Add a payment"><input name="pay_n" value="${esc(n)}" inputmode="decimal" aria-label="Amount of payment ${i + 1}" placeholder="€"><input name="pay_d" type="date" value="${esc(on)}" aria-label="Payment ${i + 1} due"><input name="pay_p" type="date" value="${esc(got || '')}" aria-label="Payment ${i + 1} paid on"></div>`).join('')}<div class="ebar"><span id="csay" role="status" style="font-size:14px;font-weight:600"></span><button class="btn2" type="button" id="cterm">Use our usual terms</button><button class="btn2" type="button" id="cfix" hidden>Put the difference on the last unpaid one</button></div></div>${f('Paid so far (€), if you don’t know the dates', 'paid', ' inputmode="decimal"')}</fieldset>
<fieldset id="s-det"><legend>The details</legend><p class="w enote">Leave anything blank that’s still to agree, and it stays on a list on the booking. If something doesn’t apply, write “None”.</p>${FIELDS.map(([k, l, ph, wide, type]) => `<label${wide ? ' class="w"' : ''} id="d-${k}">${l}${wide ? `<textarea name="d_${k}" rows="2" placeholder="${ph}">${esc(v.details[k] || '')}</textarea>` : `<input name="d_${k}" value="${esc(v.details[k] || '')}" placeholder="${ph}"${type ? ` type="${type}"` : ''}>`}</label>`).join('')}</fieldset>
<fieldset id="s-from"><legend>Where it came from</legend>${f('Who brought the booking', 'source', ' placeholder="Direct, Airbnb, an agency…"')}${f('Reference', 'ref')}<label>Marketing campaign<select name="campaign_id">${camps}</select></label><label class="w">Notes<textarea name="notes" rows="3">${esc(v.notes)}</textarea></label></fieldset>
<div class="ebar"><button class="btn">Save the booking</button><a class="btn2" href="${back[0]}">Cancel</a></div></form>
<script>${JS}</script>`;
}
const JS = String.raw`(function(){var f=document.getElementById('conf'),N=function(s){s=String(s).replace(/[€\s]/g,'');s=/,\d{1,2}$/.test(s)?s.replace(/\./g,'').replace(',','.'):/^\d{1,3}(\.\d{3})+$/.test(s)?s.replace(/\./g,''):s.replace(/,/g,'');var n=Number(s);return isNaN(n)?0:n},R=function(n){return Math.round(n*100)/100},E=function(n){n=R(n);return '€'+Math.abs(n).toLocaleString('en-GB',{minimumFractionDigits:n%1?2:0,maximumFractionDigits:2})},q=function(n){return [].slice.call(f.querySelectorAll('[name='+n+']'))},gap=0;
function sum(){var p=N(f.elements.price.value),t=R(p+R(p*.1)),s=0;q('pay_n').forEach(function(i){s+=N(i.value)});gap=R(t-s);document.getElementById('civa').textContent=E(p*.1);document.getElementById('ctot').textContent=E(t);document.getElementById('csay').textContent=!p||!s?'':Math.abs(gap)<.01?'The payments add up to the total.':gap>0?'The payments are '+E(gap)+' short of the total.':'The payments are '+E(gap)+' over the total.';document.getElementById('cfix').hidden=!p||!s||Math.abs(gap)<.01}
var over=function(){var c=document.getElementById('cover');c.hidden=!(Math.max(parseInt(f.elements.guests.value)||0,parseInt(f.elements.d_max_people.value)||0)>Number(c.dataset.max))};f.addEventListener('input',over);over();f.addEventListener('input',sum);sum();document.getElementById('cfix').addEventListener('click',function(){var a=q('pay_n'),d=q('pay_p'),l=q('pay_l'),k=-1;a.forEach(function(i,n){if(i.value&&!d[n].value)k=n});if(k<0){a.forEach(function(i,n){if(k<0&&!i.value)k=n});if(k<0)return}var v=R(N(a[k].value)+gap);if(v<0)return;a[k].value=v;if(!l[k].value)l[k].value='Balance';sum()});
document.getElementById('cterm').addEventListener('click',function(){var a=q('pay_n'),d=q('pay_p'),l=q('pay_l'),u=q('pay_d'),net=N(f.elements.price.value),t=R(net*1.1),st=f.elements.start.value,say=document.getElementById('csay');if(!t||!st){say.textContent='Add the price and the arrival date first.';return}if(d.some(function(i){return i.value})){say.textContent='Some payments are already marked paid, so change the rest by hand.';return}
var on=function(m,n){var x=new Date(st+'T12:00:00Z'),y=x.getUTCDate();if(m){x.setUTCDate(1);x.setUTCMonth(x.getUTCMonth()-m);x.setUTCDate(Math.min(y,new Date(Date.UTC(x.getUTCFullYear(),x.getUTCMonth()+1,0)).getUTCDate()))}x.setUTCDate(x.getUTCDate()-n);return x.toISOString().slice(0,10)},soon=new Date(Date.now()+12096e5).toISOString().slice(0,10),h=on(6,0),z=on(0,28),left=t,out=[];
var add=function(b,c,n){n=Math.min(left,R(n));if(n>0){out.push([b,c,n]);left=R(left-n)}};add('To hold your dates','',500);if(z>soon){add(h>soon?'Six months before':'Half the price, before IVA',h>soon?h:'',net/2);add('Four weeks before you arrive',z,left)}else add('The balance, to confirm','',left);a.forEach(function(i,n){var o=out[n]||['','',''];l[n].value=o[0];u[n].value=o[1];i.value=o[2]});sum()});
var e=document.getElementById('fromenq');if(e)e.addEventListener('change',function(){if(e.value)location.href='/admin/enquiries/'+e.value+'/confirm'});
var w=document.getElementById('which');if(w)w.addEventListener('change',function(){location.search='?booking='+w.value})})();`;

// at /admin/enquiries/:id/confirm, or /admin/bookings/:id/confirm for one with no enquiry.
export async function confirmRoute({ env, request, url, id, from, method, email, layout, css }) {
  const isNew = from === 'bookings' && id === 'new', start = isNew ? { status: 'confirmed', kind: 'stay' } : from === 'bookings' ? await one(env, 'SELECT b.*, p.name AS who FROM bookings b LEFT JOIN people p ON p.id = b.person_id WHERE b.id = ?', Number(id) || 0) : null;
  if (from === 'bookings' && !start) return html('Not found', 404);
  const r = isNew ? null : await oneEnquiry(env, start ? start.enquiry_id : id); if (!start && !r) return html('Not found', 404);
  const { linked, maybe } = start ? { linked: start, maybe: [] } : await bookingsFor(env, r), back = isNew ? ['/admin/bookings', 'All bookings'] : start ? [`/admin/bookings/${start.id}`, 'Back to the booking'] : [`/admin/enquiries/${r.id}`, 'Back to the enquiry'];
  const f = method === 'POST' ? await request.formData() : null, pick = String((f ? f.get('booking') : url.searchParams.get('booking')) || (maybe[0] && maybe[0].id) || 'new'), b = linked || maybe.find((m) => String(m.id) === pick) || null;
  const g = (k, n = 300) => String(f.get(k) || '').replace(/\r/g, '').trim().slice(0, n), all = (k) => f.getAll(k).map((x) => String(x).trim());
  let msg = '', v;
  if (f) {
    const L = all('pay_l'), D = all('pay_d'), N = all('pay_n'), P = all('pay_p'), kind = KINDS.some(([k]) => k === g('kind')) ? g('kind') : 'other', price = num(g('price'));
    const pay = L.map((l, i) => [l.slice(0, 120) || 'Payment', isDate(D[i]) ? D[i] : '', cents(num(N[i] || '')), isDate(P[i]) ? P[i] : '']).filter((p) => p[2] > 0);
    v = { name: g('name'), org: g('org'), kind, title: g('title'), start: g('start'), end: g('end'), guests: Number(g('guests')) || '', status: ['provisional', 'completed'].includes(g('status')) || (g('status') === 'cancelled' && b && b.status === 'cancelled') ? g('status') : 'confirmed', price: price ?? '', email: g('email'), source: g('source'), ref: g('ref'), campaign_id: Number(g('campaign_id')) || null, paid: num(g('paid')) ?? '', notes: g('notes', 4000), pay, details: Object.fromEntries(FIELDS.map(([k]) => [k, g('d_' + k, 1500)]).filter(([, x]) => x)) };
    msg = !v.title || (r && !v.name) ? 'Add a name and a title.' : !isDate(v.start) || !isDate(v.end) ? 'Add both dates.' : v.end < v.start ? 'The leaving date is before the arrival date.' : r && !(v.guests > 0) ? 'Add how many people.' : r && !(price > 0) ? 'Add the final price.' : '';
    if (!msg) {
      let pid = (b && b.person_id) || (r && r.person_id) || null;
      if (!pid && (v.name || v.email)) pid = await upsertPerson(env, { name: v.name, email: (r && r.email) || v.email, roles: 'guest', source: 'booking' });
      const got = cents(pay.filter((p) => p[3]).reduce((a, p) => a + p[2], 0)), paid = got || (v.paid === '' ? null : v.paid), sure = v.guests > 0 && price > 0 ? 1 : 0, vals = [v.kind, v.title, pid, r ? r.id : null, v.org || null, v.start, v.end, v.guests || null, v.status, price === null || price === undefined ? null : cents(price), paid, v.notes || null, v.source || null, v.ref || null, v.campaign_id, JSON.stringify(v.details), JSON.stringify(pay)];
      let bid = b && b.id;
      if (bid) await env.DB.prepare("UPDATE bookings SET kind=?, title=?, person_id=?, enquiry_id=COALESCE(?, enquiry_id), organisation=?, start_date=?, end_date=?, guests=?, status=?, value_eur=?, paid_eur=?, notes=?, source=?, ref=?, campaign_id=?, details=?, payments=?, confirmed_at=COALESCE(confirmed_at, CASE WHEN ? = 1 THEN datetime('now') END), updated_at=datetime('now') WHERE id=?").bind(...vals, sure, bid).run();
      else bid = (await env.DB.prepare("INSERT INTO bookings (kind, title, person_id, enquiry_id, organisation, start_date, end_date, guests, status, value_eur, paid_eur, notes, source, ref, campaign_id, details, payments, confirmed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CASE WHEN ? = 1 THEN datetime('now') END)").bind(...vals, sure).run()).meta.last_row_id;
      if (r && v.status !== 'cancelled') await env.DB.prepare("UPDATE enquiries SET status = 'booked' WHERE id = ?").bind(r.id).run();
      if (v.org) await ensureOrganisation(env, v.org);
      if (!b || !b.confirmed_at) await addTimeline(env, { person_id: pid, enquiry_id: r ? r.id : null, kind: 'booking', happened_at: today(), summary: `${isNew ? 'Booking added' : 'Booking confirmed'}: ${v.title}, ${dmy(v.start)} to ${dmy(v.end)}` });
      return redirect(`/admin/bookings/${bid}?saved=1`);
    }
  } else {
    const prop = r ? await one(env, "SELECT data FROM proposals WHERE enquiry_id = ? ORDER BY status = 'sent' DESC, version DESC LIMIT 1", r.id) : null;
    v = prefill(r, b, prop);
  }
  const way = isDate(v.start) ? inTheWay(await taken(env), { type: 'booking', id: b ? b.id : 0, kind: v.kind, names: [v.title, v.org, v.name].join(' '), enquiry: r ? r.id : null, ...spanOf(v.start, v.end) }) : [];
  const free = isNew ? (await loadEnquiries(env)).all.filter((e) => !e.booking && e.heat !== 'closed').map((e) => [e.id, `${e.pname || e.name || 'No name'}: ${e.short}`]) : [], camps = await campaignOptions(env, v.campaign_id);
  return layout('Confirm the booking', from, email, formPage({ v, at: `/admin/${from}/${id}/confirm`, back, r, b, maybe, way, msg, css, chosen: b && b.id ? b.id : 'new', isNew, camps, free }));
}

// ---------- What was agreed, on the booking and the enquiry ----------
const payTable = (b) => { const list = paymentsOf(b), v = cents(Number(b.value_eur) * 1.1), sum = cents(list.reduce((a, p) => a + p[2], 0)), t = today(); return `<table class="eprice"><tbody>${list.map(([l, on, n, got]) => `<tr><td>${esc(l)}<br><small>${got ? `Paid ${dmy(got)}` : on ? `Due ${dmy(on)}` : 'No date yet'}</small></td><td>${cash(n)}<br>${got ? pill('good', 'Paid') : on && on < t ? pill('act', 'Late') : pill('wait', 'To pay')}</td></tr>`).join('')}<tr class="tot"><td>Total with IVA</td><td>${cash(v)}</td></tr></tbody></table>${list.length && Math.abs(sum - v) > 0.01 ? `<p class="enote"><b>The payments add up to ${cash(sum)}, not ${cash(v)}.</b></p>` : ''}`; };
// The same sections as Change the details on an enquiry, read from the booking. Each Edit opens that part of the form.
export function agreedPanel(b, look = false) {
  const at = `/admin/bookings/${b.id}/confirm`, d = parse(b.details, {}), left = b.confirmed_at ? toAgree(b) : [], say = (k, l) => d[k] && `${l}: ${isDate(d[k]) ? dmy(d[k]) : d[k]}`;
  const n = b.start_date && b.end_date ? Math.round((Date.parse(b.end_date) - Date.parse(b.start_date)) / 864e5) : 0;
  const part = (title, to, list) => `<div class="epart cpart"><div><b>${title}</b>${list.filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join('') || '<span>Nothing yet</span>'}</div>${look ? '' : `<a class="btn2" href="${at}#${to}" aria-label="Edit ${esc(title.toLowerCase())}">Edit</a>`}</div>`;
  const ask = b.confirmed_at || ['cancelled', 'completed'].includes(b.status) ? '' : `<div class="emiss"><span><b>The final details aren’t confirmed yet:</b> price, payments and what’s included.</span><a class="btn" href="${at}">Confirm the details</a></div>`;
  return `<div class="ec cag"><div class="ebar" style="justify-content:space-between"><h2 style="margin:0">${b.confirmed_at ? 'What was agreed' : 'The details'}</h2>${look ? '' : `<a class="btn2 i i-edit" href="${at}">Change</a>`}</div>${ask}${left.length ? `<div class="emiss"><span><b>Still to agree:</b> ${left.map((l) => esc(l.toLowerCase().replace(/iva/, 'IVA'))).join(', ')}.</span></div>` : ''}
<div class="ecols"><div class="cparts">${part('Dates and people', 's-who', [b.start_date && `${dmy(b.start_date)}${b.end_date ? ' to ' + dmy(b.end_date) : ''}${n ? `, ${n} night${n === 1 ? '' : 's'}` : ''}`, d.times, b.guests && `${b.guests} ${Number(b.guests) === 1 ? 'person' : 'people'}`, say('max_people', 'Most allowed'), say('team', 'Leaders or staff')])}${part('Sleeping and spaces', 'd-hiring', [d.hiring, say('included', 'Price includes')])}${part('Food', 'd-food', [d.food])}${part('Activities', 'd-activities', [d.activities, say('transfers', 'Airport transfers'), say('equipment', 'Equipment')])}</div>
<div class="cparts"><div class="epart cpart"><div style="flex:1"><b>Money</b>${b.value_eur ? payTable(b) : '<span>No price yet</span>'}</div>${look ? '' : `<a class="btn2" href="${at}#s-price" aria-label="Edit the money">Edit</a>`}</div>${part('Invoice and contract', 'd-invoice', [d.invoice, say('contract_sent', 'Contract sent'), say('contract_signed', 'Contract signed')])}${part('Where it came from', 's-from', [b.source, b.ref && `Reference: ${b.ref}`, say('commission', 'Commission')])}</div></div></div>`;
}
// Cancelling or deleting asks what the enquiry should become, and never changes it silently.
export function endForm(b, r) {
  const live = b.status !== 'cancelled', ask = r && r.status === 'booked' ? `<label>What should happen to the enquiry?<select name="enquiry" required><option value="">Choose</option>${CANCEL.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label>` : '';
  return `<details class="panel ec"><summary style="cursor:pointer;font-weight:600">${live ? 'Cancel or delete this booking' : 'Delete this booking'}</summary><form class="ef" method="post" action="/admin/bookings/${b.id}/end" style="margin-top:12px">${ask ? `<div class="efs">${ask}<label>Why, if you know<input name="why" placeholder="e.g. couldn’t fill the retreat"></label></div>` : ''}<div class="ebar">${live ? '<button class="btn" name="do" value="cancel">Cancel the booking</button>' : ''}<button class="btn-del i i-bin" name="do" value="delete" onclick="return confirm('Delete this booking? This can’t be undone.')">Delete</button></div>${live ? '<p class="enote">Cancelling keeps the record and frees the dates. Delete is for bookings added by mistake.</p>' : ''}</form></details>`;
}
export async function endBooking(env, request, id) {
  const f = await request.formData(), b = await one(env, 'SELECT * FROM bookings WHERE id = ?', id), to = f.get('enquiry'), why = String(f.get('why') || '').trim().slice(0, 300);
  if (!b) return html('Not found', 404);
  const e = b.enquiry_id ? await one(env, 'SELECT id, status FROM enquiries WHERE id = ?', b.enquiry_id) : null;
  if (e && e.status === 'booked' && !CANCEL.some(([k]) => k === to)) return html('Go back and choose what should happen to the enquiry.', 400);
  if (e && e.status === 'booked' && to !== 'keep') await env.DB.prepare('UPDATE enquiries SET status = ?, lost_reason = COALESCE(?, lost_reason) WHERE id = ?').bind(to, why || null, e.id).run();
  if (f.get('do') === 'delete') {
    await env.DB.prepare('UPDATE testimonials SET booking_id = NULL WHERE booking_id = ?').bind(b.id).run(); await env.DB.prepare('DELETE FROM bookings WHERE id = ?').bind(b.id).run();
    return redirect('/admin/bookings');
  }
  await env.DB.prepare("UPDATE bookings SET status = 'cancelled', updated_at = datetime('now') WHERE id = ?").bind(b.id).run();
  await addTimeline(env, { person_id: b.person_id, enquiry_id: b.enquiry_id, kind: 'booking', happened_at: today(), summary: `Booking cancelled: ${b.title || 'Booking'}${why ? '. ' + why : ''}` });
  return redirect(`/admin/bookings/${b.id}?saved=1`);
}
export function bookedStrip(r) {
  const b = r.booking;
  if (r.status !== 'booked') return b ? `<div class="emiss"><span><b>This enquiry isn’t marked Booked, but it still has a booking.</b> Cancel the booking if it’s off.</span><a class="btn2" href="/admin/bookings/${b.id}">Open the booking</a></div>` : '';
  if (!b && r.cancelled) return `<div class="emiss"><span><b>The booking for this enquiry was cancelled.</b> Change the status below, or book it again.</span><a class="btn2" href="/admin/bookings/${r.cancelled}">See the booking</a><a class="btn2" href="/admin/enquiries/${r.id}/confirm">Book it again</a></div>`;
  if (!b || !b.confirmed_at) return `<div class="emiss"><span><b>Booked, but the final details aren’t confirmed yet:</b> price, payments and what’s included.</span><a class="btn" href="/admin/enquiries/${r.id}/confirm">Confirm the details</a></div>`;
  const left = toAgree(b).length;
  return `<div class="emiss" style="background:#d6e8d1"><span><b>${b.status === 'provisional' ? 'Provisional hold' : 'Booked'}:</b> ${esc([b.start_date && dmy(b.start_date), b.end_date && dmy(b.end_date)].filter(Boolean).join(' to '))}, ${esc(b.guests)} people, ${cash(b.value_eur)} plus IVA. ${owing(b) ? `${cash(owing(b))} still to pay.` : 'Paid in full.'}${left ? ` ${left} ${left === 1 ? 'thing' : 'things'} still to agree.` : ''}</span><a class="btn2" href="/admin/bookings/${b.id}">Open the booking</a></div>`;
}
