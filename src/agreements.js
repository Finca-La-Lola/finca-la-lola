// Bookings > Agreements: a hire agreement filled in from a booking, for Jordan to check, save as a PDF and send. Nothing is sent from here.
import { esc, html, redirect, FONTS } from './lib.js';
import { CANCEL_SHORT, EXTRAS, OVER_LIMIT, PARTS, TERMS, USUAL_LIMIT } from './contract.js';
import { cash, paymentsOf } from './confirm.js';
import { addTimeline } from './people.js';
import { backLink, dmy, pill } from './ui.js';

const rows = async (env, sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results;
const one = (env, sql, ...b) => env.DB.prepare(sql).bind(...b).first();
const parse = (s, or) => { try { return JSON.parse(s) || or; } catch (e) { return or; } };
const isDate = (s) => /^\d{4}-\d\d-\d\d$/.test(s || '');
const today = () => new Date().toISOString().slice(0, 10);
const ENTITY = 'Osiris Retreats S.L.';
export const HIRES = ['venue_hire', 'exclusive_hire', 'flexible_retreat', 'retreat', 'event', 'other'];

// ---------- The wording, kept in one place ----------
const PAYERS = [['supplier', 'The supplier'], ['us', 'Us, on the final invoice']];
const cleanExtras = (l) => (Array.isArray(l) ? l : []).map(([n, w]) => [String(n || '').trim().slice(0, 300), w === 'us' ? 'us' : 'supplier']).filter(([n]) => n);
export async function wording(env) {
  const s = await one(env, "SELECT value, updated_at FROM settings WHERE key = 'agreement_wording'"), w = s ? parse(s.value, {}) : {};
  // Wording saved before 23 December may still hold the old first versions of these two, which the new ones replace.
  if (/will be included within the final balance invoice/.test(w.services || '')) delete w.services;
  if (Array.isArray(w.terms)) w.terms = w.terms.map((x) => (/maximum overnight guest capacity of Finca La Lola is 20/.test(x[1]) ? TERMS.find((y) => y[0] === 'Guest numbers') : x));
  return { terms: Array.isArray(w.terms) && w.terms.length ? w.terms : TERMS, ...Object.fromEntries(Object.keys(PARTS).map((k) => [k, w[k] ?? PARTS[k]])), extras: Array.isArray(w.extras) ? cleanExtras(w.extras) : EXTRAS, short_en: w.short_en || CANCEL_SHORT.en, short_es: w.short_es || CANCEL_SHORT.es, signer: w.signer || '', changed: s ? s.updated_at : '' };
}
const FILL = ['organiser', 'company', 'address', 'email', 'phone', 'notes', 'checkin', 'checkout', 'signer', 'dated'], WORDS = ['included', 'excluded', 'services', 'iva', 'pay'];

// Dates, people, price and payments always come from the booking, so they are changed there. A sent agreement is a full copy and stays as it was.
async function build(env, a) {
  const d = parse(a.data, {}); if (a.status !== 'draft') return d;
  const b = await one(env, 'SELECT b.*, p.name AS who, p.email AS pemail, p.phone AS pphone FROM bookings b LEFT JOIN people p ON p.id = b.person_id WHERE b.id = ?', a.booking_id); if (!b) return null;
  const w = await wording(env), c = await one(env, "SELECT group_concat(key || '=' || value_en, char(10)) AS t FROM facts WHERE key IN ('address', 'email', 'phone')"), f = Object.fromEntries(String((c && c.t) || '').split('\n').map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)])), x = parse(b.details, {});
  const own = { organiser: b.who || '', company: b.organisation || '', address: x.invoice || '', email: b.pemail || '', phone: b.pphone || '', notes: '', checkin: '3:00 PM (or as agreed in advance)', checkout: '11:00 AM (or as agreed in advance)', signer: w.signer, dated: '' };
  return { ...own, ...Object.fromEntries(WORDS.filter((k) => k !== 'pay').map((k) => [k, w[k]])), pay_note: w.pay, extras: w.extras, ...d, terms: w.terms, title: b.title || '', start: b.start_date || '', end: b.end_date || '', guests: b.guests || '', limit: parseInt(x.max_people) || USUAL_LIMIT, price: Number(b.value_eur) || 0, pay: paymentsOf(b).map(([l, on, n]) => [l, on, n]), confirmed: !!b.confirmed_at, times: x.times || '', from: { address: f.address || '', email: f.email || '', phone: f.phone || '' } };
}
const nights = (d) => (isDate(d.start) && isDate(d.end) ? Math.round((Date.parse(d.end) - Date.parse(d.start)) / 864e5) : 0);
function checks(d) {
  const total = Math.round(d.price * 110) / 100, sum = Math.round(d.pay.reduce((a, p) => a + Number(p[2]), 0) * 100) / 100, half = d.pay.find((p) => /six months|half/i.test(p[0]));
  return [!d.confirmed && 'The final details of the booking aren’t confirmed yet.', !d.organiser && 'There’s no name for the organiser.', !d.address && 'There’s no address for the organiser.', !d.email && 'There’s no email for the organiser.', (!d.start || !d.end) && 'The dates aren’t set.', d.end && d.start && d.end < d.start && 'The end date is before the start date.', !d.guests && 'We don’t know how many guests.', d.guests > d.limit && `There are ${d.guests} guests, but the agreement says ${d.limit} at most can stay overnight. If you’ve agreed more, change Most people overnight on the booking.`, d.limit > USUAL_LIMIT && OVER_LIMIT, !d.price && 'There’s no price.', !d.pay.length ? 'There are no payments on the booking.' : Math.abs(sum - total) > 0.01 && `The payments add up to ${cash(sum)}, but the total with IVA is ${cash(total)}.`, half && Math.abs(half[2] - d.price / 2) > 0.01 && `The six-month payment is ${cash(half[2])}. The terms say half the fee before IVA, which is ${cash(d.price / 2)}.`, !d.signer && 'Add who signs for the Finca.', /yoga barn/i.test([d.included, d.services, d.notes].join(' ')) && 'It mentions the Yoga Barn, which is only a project.', /\[[^\]]+\]/.test([d.notes, d.included, d.services].join(' ')) && 'There’s still something in [square brackets] to fill in.'].filter(Boolean);
}

// ---------- The document ----------
const CSS = `*{box-sizing:border-box}body{margin:0;background:#e9e3cd;color:#191919;font:15px/1.55 Figtree,system-ui,sans-serif}.sheet{max-width:820px;margin:24px auto;background:#fff;padding:60px 68px;box-shadow:0 2px 14px rgba(25,25,25,.13)}
.hd{text-align:center;border-bottom:4px solid #F0A33A;padding-bottom:22px;margin-bottom:30px}.hd img{width:104px;height:104px}h1{font:400 30px/1.2 'Cinzel Decorative',serif;color:#A73E46;margin:10px 0 4px}.hd p{margin:0;color:#444}h2{font-size:18px;color:#A73E46;margin:32px 0 10px;break-after:avoid}h3{font-size:15px;margin:18px 0 6px;break-after:avoid}p{margin:0 0 10px}ul{margin:0 0 12px;padding-left:22px}li{margin:3px 0}
table{width:100%;border-collapse:collapse;margin:0 0 14px}td,th{text-align:left;vertical-align:top;padding:8px 12px;border-bottom:1px solid #e3dcc0}tr{break-inside:avoid}.kv td:first-child{width:34%;font-weight:600;background:#FBF8EF}thead th{background:#A73E46;color:#fff}.n{text-align:right;white-space:nowrap}.tot td{font-weight:700;border-top:2px solid #A73E46}.sm{font-size:13px;color:#444}.sig td{height:42px}.sig .big td{height:78px}.sign{break-inside:avoid}.terms{break-before:page}.ft{margin-top:36px;border-top:1px solid #d9d2b0;padding-top:12px;text-align:center;font-size:13px;color:#444}.pre{white-space:pre-line}
.bar{text-align:center;padding:18px 0 0}.bar button{font:600 15px Figtree,sans-serif;background:#3B4E3E;color:#fff;border:0;border-radius:8px;padding:11px 20px;cursor:pointer}@media(max-width:640px){.sheet{margin:0;padding:30px 20px}}@media print{*{-webkit-print-color-adjust:exact;print-color-adjust:exact}@page{size:A4;margin:16mm 16mm}body{background:#fff;font-size:12.5px}.sheet{margin:0;padding:0;max-width:none;box-shadow:none}.bar{display:none}h2{margin-top:22px}}`;
export const text = (s) => String(s || '').split(/\n\s*\n/).map((p) => { const out = []; for (const l of p.split('\n')) { const li = /^\s*-\s+/.test(l), last = out[out.length - 1]; if (li && last && last.li) last.t.push(l); else out.push({ li, t: [l] }); } return out.map((o) => (o.li ? `<ul>${o.t.map((l) => `<li>${esc(l.replace(/^\s*-\s+/, ''))}</li>`).join('')}</ul>` : `<p>${esc(o.t[0])}</p>`)).join(''); }).join('');
export const shell = (title, body) => `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title>${FONTS}<style>${CSS}</style></head><body><div class="bar"><button type="button" onclick="print()">Save as PDF or print</button></div><div class="sheet">${body}</div></body></html>`;
export const head = (h, sub) => `<div class="hd"><img src="/logo-160.png" alt="Finca La Lola"><h1>${h}</h1><p>${sub}</p></div>`;
const termsHtml = (terms, limit) => terms.map(([h, t], i) => `<h3>${i + 1}. ${esc(h)}</h3>${text(t.replaceAll('{limit}', `${limit || USUAL_LIMIT} guests`))}`).join('');
export const foot = (f) => `<div class="ft">Finca La Lola is operated by ${ENTITY}<br>${esc([f.address, f.email, f.phone].filter(Boolean).join(' · '))}</div>`;
const extrasHtml = (l) => [['supplier', 'Paid directly to the supplier', 'These are booked with local suppliers. You pay them directly, on their terms.'], ['us', 'Added to our final invoice', 'You pay us for these with the final balance.']].map(([k, h, t]) => { const mine = (l || []).filter((x) => x[1] === k); return mine.length ? `<h3>${h}</h3><p>${t}</p><ul>${mine.map((x) => `<li>${esc(x[0])}</li>`).join('')}</ul>` : ''; }).join('');
export function agreementHtml(d) {
  const kv = (list) => `<table class="kv"><tbody>${list.map(([l, v]) => `<tr><td>${l}</td><td class="pre">${esc(v) || '&nbsp;'}</td></tr>`).join('')}</tbody></table>`, n = nights(d), iva = d.price * 0.1, f = d.from || {};
  const sig = (who, name, dated) => `<div class="sign"><h3>${who}</h3><table class="kv sig"><tbody><tr><td>Name</td><td>${esc(name) || '&nbsp;'}</td></tr><tr class="big"><td>Signature</td><td></td></tr><tr><td>Date</td><td>${esc(dated)}</td></tr></tbody></table></div>`;
  return shell(`Venue Hire Agreement, ${d.organiser || d.title}`, `${head('Retreat Venue Hire Agreement', `Operated by ${ENTITY}`)}
<h2>1. Parties</h2><h3>Venue</h3>${kv([['Trading name', 'Finca La Lola'], ['Legal entity', ENTITY], ['Address', f.address], ['Contact', [f.email, f.phone].filter(Boolean).join(' | ')]])}
<h3>Retreat Organiser</h3>${kv([['Name', d.organiser], ['Company (if applicable)', d.company || 'N/A'], ['Address', d.address], ['Email', d.email], ['Phone', d.phone]])}
<h2>2. Retreat details</h2>${kv([['Retreat name', d.title], ['Start date', dmy(d.start)], ['End date', dmy(d.end)], ['Number of nights', n], ['Number of guests', d.guests], ['Total fee, before 10% IVA', cash(d.price)], ['Notes and requirements', d.notes || 'N/A']])}
<h2>3. Fees and payment schedule</h2><p>The hire fee is <b>${cash(d.price)}</b>${n ? ` for ${n} ${n === 1 ? 'night' : 'nights'}` : ''}, exclusive of IVA. IVA at 10% (subject to confirmation with the Spanish tax authority) is ${cash(iva)}, which makes a total of <b>${cash(d.price + iva)}</b>.</p>
<table><thead><tr><th>Payment</th><th>Due date</th><th class="n">Amount</th></tr></thead><tbody>${d.pay.map(([l, on, a]) => `<tr><td>${esc(l)}</td><td>${on ? dmy(on) : 'On signing this agreement'}</td><td class="n">${cash(a)}</td></tr>`).join('')}<tr class="tot"><td>Total with IVA</td><td></td><td class="n">${cash(d.price + iva)}</td></tr></tbody></table>
<div class="sm">${text(d.iva)}</div>${text(d.pay_note)}
<h2>4. What’s included</h2><p>The hire fee includes exclusive use of the following for the duration of the retreat:</p><ul>${String(d.included || '').split('\n').map((l) => l.replace(/^\s*-\s+/, '').trim()).filter(Boolean).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>${text(d.excluded)}
<h2>5. Additional services</h2>${text(d.services)}${extrasHtml(d.extras)}
<h2>6. Check-in and check-out</h2>${kv([['Check-in time', d.checkin], ['Check-out time', d.checkout]])}<p>Early check-in or late check-out may be available on request and is subject to availability. Any variations must be agreed in writing in advance.</p>
<h2>7. Agreement and signatures</h2><p>By signing below, both parties confirm that they have read, understood and agreed to this Venue Hire Agreement and the Terms and Conditions set out in Section 8.</p>${sig(`For Finca La Lola / ${ENTITY}`, d.signer, isDate(d.dated) ? dmy(d.dated) : '')}${sig('For the Retreat Organiser', d.organiser, '')}
<div class="terms"><h2>8. Terms and Conditions: Retreat Venue Hire</h2><p>These Terms and Conditions form part of and are incorporated into the Venue Hire Agreement above.</p>${termsHtml(d.terms, d.limit)}</div>${foot(f)}`);
}

// ---------- In Backstage ----------
const state = (a) => (a.signed_on ? pill('good', `Signed ${dmy(a.signed_on)}`) : a.status === 'sent' ? pill('info', `Sent ${dmy(a.sent_on)}`) : pill('wait', 'Draft'));
// The line on a booking.
export async function agreementStrip(env, b) {
  if (b.status === 'cancelled' || !HIRES.includes(b.kind)) return '';
  const a = await one(env, 'SELECT * FROM agreements WHERE booking_id = ? ORDER BY version DESC, id DESC LIMIT 1', b.id);
  return `<section class="panel ec"><div class="ebar" style="justify-content:space-between"><div><h2 style="margin:0 0 4px">Hire agreement ${a ? state(a) : ''}</h2><p class="enote">${a ? 'Dates, people, price and payments come from this booking until you mark it as sent.' : 'Makes the agreement and its terms from this booking, ready to check and save as a PDF.'}</p></div>${a ? `<a class="btn2" href="/admin/agreements/${a.id}">Open the agreement</a>` : `<form method="post" action="/admin/agreements" style="margin:0"><input type="hidden" name="booking" value="${b.id}"><button class="btn">Make the agreement</button></form>`}</div></section>`;
}
const extraRows = (l) => `<div class="w exs"><b style="font-size:13px">Extras, and who guests pay</b>${[...l, ['', 'supplier']].map(([n, w], i) => `<div class="exr"><input name="ex_n" value="${esc(n)}" aria-label="Extra ${i + 1}" placeholder="Add an extra"><select name="ex_w" aria-label="Who guests pay for extra ${i + 1}">${PAYERS.map(([k, t]) => `<option value="${k}"${k === w ? ' selected' : ''}>${t}</option>`).join('')}</select></div>`).join('')}<span class="enote">Clear a line to take it out.</span></div>`;
const extrasFrom = (f) => { const W = f.getAll('ex_w'); return cleanExtras(f.getAll('ex_n').map((n, i) => [n, W[i]])); };
const area = (l, k, v, n, extra = '') => `<label class="w">${l}<textarea name="${k}" rows="${n}">${esc(v || '')}</textarea>${extra}</label>`;
const UI = `.exs{display:grid;gap:8px}.exr{display:grid;grid-template-columns:minmax(0,1fr) 190px;gap:8px}@media(max-width:600px){.exr{grid-template-columns:minmax(0,1fr)}}.agw{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:22px;align-items:start}.agw iframe{width:100%;height:calc(100vh - 110px);min-height:520px;border:1px solid #d9d2b0;border-radius:14px;background:#fff}.agv{position:sticky;top:16px}@media(max-width:1100px){.agw{grid-template-columns:minmax(0,1fr)}.agv{position:static}}.trm{display:grid;gap:8px;border-top:1px solid #e6e0c8;padding-top:14px}`;

async function editPage(env, a, url, email, layout, css) {
  const d = await build(env, a), at = `/admin/agreements/${a.id}`, msg = url.searchParams.get('msg'); if (!d) return html('The booking for this agreement has been deleted.', 404);
  const draft = a.status === 'draft', todo = draft ? checks(d) : [], f = (l, k, extra = '') => `<label>${l}<input name="${k}" value="${esc(d[k] ?? '')}"${extra}></label>`, act = (v, l, cls = 'btn2', more = '') => `<form method="post" action="${at}" style="margin:0"><input type="hidden" name="do" value="${v}"><button class="${cls}"${more}>${l}</button></form>`;
  const form = `<form class="ef" method="post" action="${at}"><input type="hidden" name="do" value="save">
<fieldset><legend>From the booking</legend><div class="w"><p>${esc(d.title)}<br>${esc([dmy(d.start), dmy(d.end)].filter(Boolean).join(' to '))}, ${esc(d.guests || 'no')} guests<br>${cash(d.price)} before IVA, in ${d.pay.length} ${d.pay.length === 1 ? 'payment' : 'payments'}</p><a class="btn2 i i-edit" href="/admin/bookings/${a.booking_id}/confirm">Change these on the booking</a></div></fieldset>
<fieldset><legend>The organiser</legend>${f('Name', 'organiser')}${f('Company', 'company')}${f('Email', 'email')}${f('Phone', 'phone')}${area('Address', 'address', d.address, 2)}</fieldset>
<fieldset><legend>This retreat</legend>${f('Check-in', 'checkin')}${f('Check-out', 'checkout')}${d.times ? `<p class="w enote">The booking says: ${esc(d.times)}</p>` : ''}${area('Notes and requirements', 'notes', d.notes, 2)}${area('What’s included, one on each line', 'included', d.included, 9)}${area('What isn’t included', 'excluded', d.excluded, 3)}${area('Additional services', 'services', d.services, 4)}${extraRows(d.extras)}${area('Note about IVA', 'iva', d.iva, 3)}${area('How they pay', 'pay_note', d.pay_note, 2)}</fieldset>
<fieldset><legend>Signing for the Finca</legend>${f('Name', 'signer')}${f('Date', 'dated', ' type="date"')}</fieldset>
<div class="ebar"><button class="btn">Save and update the preview</button><a href="/admin/agreements/wording" style="font-size:13px">Change the terms</a></div></form>`;
  const next = `<section class="panel ec"><h2 style="margin:0 0 6px">${draft ? 'Sending it' : a.signed_on ? 'Signed' : 'Waiting for their signature'}</h2><p class="enote">${draft ? 'Open the full page, save it as a PDF and attach it to an email. Backstage doesn’t send anything. Marking it as sent locks this version.' : 'This version is locked, so it stays as they saw it.'}</p><div class="ebar"><a class="btn2 i i-out" href="${at}/preview" target="_blank" rel="noopener">Open the full page</a>${draft ? act('sent', 'I’ve sent it', 'btn') : `${a.signed_on ? '' : act('signed', 'They’ve signed it', 'btn')}${act('version', 'Make a new version')}`}${draft ? act('delete', 'Delete this draft', 'btn-del', ' onclick="return confirm(\'Delete this draft?\')"') : ''}</div></section>`;
  return layout('Hire agreement', 'agreements', email, `<style>${css}${UI}</style>${backLink(`/admin/bookings/${a.booking_id}`, 'Back to the booking')}
<div class="top"><div><h1>Hire agreement</h1><p class="lead">${state(a)} For ${esc(d.organiser || 'no name yet')}. Version ${a.version}</p></div></div>
${msg ? `<div class="note" role="status" style="background:#dfe7d8">${esc(msg)}</div>` : ''}${todo.length ? `<div class="note"><b>Check before you send it</b><ul style="margin:6px 0 0;padding-left:20px;font-size:14px">${todo.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
<div class="agw"><div style="display:grid;gap:18px;min-width:0">${draft ? form : ''}${next}</div><div class="agv"><iframe src="${at}/preview" title="Preview of the agreement"></iframe></div></div>`);
}
async function wordingPage(env, url, email, layout, css) {
  const w = await wording(env);
  return layout('Agreement wording', 'agreements', email, `<style>${css}${UI}</style>${backLink('/admin/policies', 'Policies and terms')}
<div class="top"><div><h1>Agreement wording</h1><p class="lead">The terms and standard text for every new agreement. Drafts follow your changes. Agreements already sent stay as they were.</p></div><a class="btn2 i i-out" href="/admin/agreements/terms" target="_blank" rel="noopener">See the terms on their own</a></div>
${url.searchParams.get('saved') ? '<div class="note" role="status" style="background:#dfe7d8">Saved.</div>' : ''}
<form class="ef" method="post" action="/admin/agreements/wording"><fieldset><legend>Terms and Conditions</legend><p class="w enote">Start a line with “- ” for a bullet. Leave a blank line between paragraphs. To take a clause out, clear its heading and text, then check any clause numbers mentioned elsewhere. {limit} fills in the most people overnight from the booking: 20 unless you’ve agreed more.</p>${[...w.terms, ['', '']].map(([h, t], i) => `<div class="w trm"><label>Clause ${i + 1}<input name="t_h" value="${esc(h)}" placeholder="Add a clause"></label><label>Text<textarea name="t_t" rows="${h ? Math.min(14, 2 + Math.ceil(t.length / 95) + t.split('\n').length) : 3}">${esc(t)}</textarea></label></div>`).join('')}</fieldset>
<fieldset><legend>Standard text</legend>${area('What’s included, one on each line', 'included', w.included, 11)}${area('What isn’t included', 'excluded', w.excluded, 3)}${area('Additional services', 'services', w.services, 4)}${extraRows(w.extras)}${area('Note about IVA', 'iva', w.iva, 3)}${area('How they pay', 'pay', w.pay, 2, '<span class="enote">Don’t put bank details here.</span>')}<label>Who signs for the Finca<input name="signer" value="${esc(w.signer)}"></label></fieldset>
<fieldset id="short"><legend>Cancellation terms, short version</legend><p class="w enote">New proposals show this. Keep it saying the same as the clause above.</p>${area('English', 'short_en', w.short_en, 5)}${area('Spanish', 'short_es', w.short_es, 5)}</fieldset>
<div class="ebar esave"><button class="btn">Save the wording</button></div></form>`);
}
async function listPage(env, email, layout, css) {
  const list = await rows(env, 'SELECT a.*, b.title, b.start_date, b.end_date, p.name AS who FROM agreements a LEFT JOIN bookings b ON b.id = a.booking_id LEFT JOIN people p ON p.id = b.person_id ORDER BY a.id DESC');
  return layout('Agreements', 'agreements', email, `<style>${css}</style><div class="top"><div><h1>Agreements</h1><p class="lead">Hire agreements made from bookings. To make one, open a booking and press Make the agreement.</p></div><div class="ebar"><a class="btn2" href="/admin/agreements/wording">Change the wording</a><a class="btn" href="/admin/bookings">Choose a booking</a></div></div>
${list.length ? `<section class="panel tablebox"><table class="list"><thead><tr><th>For</th><th>Booking</th><th>Dates</th><th>Status</th></tr></thead><tbody>${list.map((a) => `<tr><td><a class="rowlink" href="/admin/agreements/${a.id}">${esc(a.who || 'No name yet')}</a><span class="sub">Version ${a.version}</span></td><td><a href="/admin/bookings/${a.booking_id}">${esc(a.title || 'Booking')}</a></td><td>${esc([dmy(a.start_date), dmy(a.end_date)].filter(Boolean).join(' to '))}</td><td>${state(a)}</td></tr>`).join('')}</tbody></table></section>` : '<section class="panel"><p class="lead">No agreements yet.</p></section>'}`);
}

const SAFE = { 'x-robots-tag': 'noindex' };
export async function agreementRoutes({ env, request, url, parts, method, email, layout, css }) {
  const id = parts[2], sub = parts[3], go = (n, msg) => redirect(`/admin/agreements/${n}${msg ? '?msg=' + encodeURIComponent(msg) : ''}`);
  const add = async (booking, version, data) => (await env.DB.prepare('INSERT INTO agreements (booking_id, version, data) VALUES (?, ?, ?)').bind(booking, version, JSON.stringify(data)).run()).meta.last_row_id;
  if (!id) {
    if (method !== 'POST') return listPage(env, email, layout, css);
    const b = await one(env, 'SELECT id FROM bookings WHERE id = ?', Number((await request.formData()).get('booking')) || 0); if (!b) return redirect('/admin/bookings');
    const had = await one(env, 'SELECT id FROM agreements WHERE booking_id = ? ORDER BY version DESC, id DESC LIMIT 1', b.id);
    return go(had ? had.id : await add(b.id, 1, {}), had ? '' : 'Made from the booking. Check each part, then save.');
  }
  if (id === 'terms') { const w = await wording(env), f = Object.fromEntries((await rows(env, "SELECT key, value_en FROM facts WHERE key IN ('address', 'email', 'phone')")).map((x) => [x.key, x.value_en || ''])); return html(shell('Terms and Conditions, Finca La Lola', `${head('Terms and Conditions', 'Retreat venue hire')}${termsHtml(w.terms)}${foot(f)}`), 200, SAFE); }
  if (id === 'wording') {
    if (method !== 'POST') return wordingPage(env, url, email, layout, css);
    const f = await request.formData(), t = (v, n) => String(v || '').replace(/\r/g, '').trim().slice(0, n), H = f.getAll('t_h'), T = f.getAll('t_t');
    const terms = H.map((h, i) => [t(h, 160), t(T[i], 6000)]).filter(([h, x]) => h || x);
    await env.DB.prepare("INSERT INTO settings (key, value) VALUES ('agreement_wording', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')").bind(JSON.stringify({ terms, ...Object.fromEntries(Object.keys(PARTS).map((k) => [k, t(f.get(k), 6000)])), extras: extrasFrom(f), short_en: t(f.get('short_en'), 3000), short_es: t(f.get('short_es'), 3000), signer: t(f.get('signer'), 120) })).run();
    return redirect('/admin/agreements/wording?saved=1');
  }
  const a = await one(env, 'SELECT * FROM agreements WHERE id = ?', Number(id) || 0); if (!a) return html('Not found', 404);
  if (sub === 'preview') { const d = await build(env, a); return d ? html(agreementHtml(d), 200, SAFE) : html('Not found', 404); }
  if (method !== 'POST') return editPage(env, a, url, email, layout, css);
  const f = await request.formData(), what = f.get('do'), draft = a.status === 'draft', set = (sql, ...b) => env.DB.prepare(`UPDATE agreements SET ${sql}, updated_at = datetime('now') WHERE id = ?`).bind(...b, a.id);
  const mark = async (key, on) => { const b = await one(env, 'SELECT id, person_id, enquiry_id, title, details FROM bookings WHERE id = ?', a.booking_id); if (!b) return; await env.DB.prepare('UPDATE bookings SET details = ? WHERE id = ?').bind(JSON.stringify({ ...parse(b.details, {}), [key]: on }), b.id).run(); await addTimeline(env, { person_id: b.person_id, enquiry_id: b.enquiry_id, kind: 'booking', happened_at: on, summary: `Hire agreement ${key === 'contract_sent' ? 'sent' : 'signed'}: ${b.title || 'Booking'}` }); };
  if (what === 'save' && draft) {
    // Only what differs from the booking and the standard wording is kept, so later changes to those still come through.
    const base = await build(env, { ...a, data: '{}' }), own = {};
    for (const k of [...FILL, ...WORDS.filter((x) => x !== 'pay'), 'pay_note']) { const v = String(f.get(k) || '').replace(/\r/g, '').trim().slice(0, 6000); if (f.has(k) && v !== String(base[k] ?? '').trim()) own[k] = v; }
    const ex = extrasFrom(f); if (f.has('ex_n') && JSON.stringify(ex) !== JSON.stringify(base.extras)) own.extras = ex;
    await set('data = ?', JSON.stringify(own)).run(); return go(a.id, 'Saved.');
  }
  if (what === 'sent' && draft) { const d = await build(env, a); if (!d) return html('Not found', 404); await set("status = 'sent', sent_on = ?, data = ?", today(), JSON.stringify(d)).run(); await mark('contract_sent', today()); return go(a.id, 'Marked as sent, and added to the booking.'); }
  if (what === 'signed' && !draft && !a.signed_on) { await set('signed_on = ?', today()).run(); await mark('contract_signed', today()); return go(a.id, 'Marked as signed, and added to the booking.'); }
  if (what === 'version' && !draft) { const d = parse(a.data, {}), top = await one(env, 'SELECT max(version) AS n FROM agreements WHERE booking_id = ?', a.booking_id); return go(await add(a.booking_id, top.n + 1, Object.fromEntries([...FILL, 'included', 'excluded', 'services', 'extras', 'iva', 'pay_note'].filter((k) => k !== 'dated' && d[k] !== undefined).map((k) => [k, d[k]]))), 'A new version. It takes the latest dates, price and payments from the booking.'); }
  if (what === 'delete' && draft) { await env.DB.prepare('DELETE FROM agreements WHERE id = ?').bind(a.id).run(); return redirect(`/admin/bookings/${a.booking_id}`); }
  return go(a.id);
}
