// The Enquiries table: Hot, Warm or Cold, predicted income and the pop-up summary. The full enquiry page is in people.js.
import { esc, redirect } from './lib.js';
import { STREAMS, STATUS } from './people.js';

export const WARMTH = [['hot', 'Hot'], ['warm', 'Warm'], ['cold', 'Cold']];
const HEAT = [...WARMTH, ['booked', 'Booked'], ['closed', 'Closed']];
// Chance of booking, in %. Starting guesses only: they are changed on the page and kept in settings.
const CHANCES = { hot: 50, warm: 20, cold: 5 };
const QUIET_DAYS = 60;

const label = (list, k) => (list.find((x) => x[0] === k) || [k, k || ''])[1];
const opts = (list, v) => list.map(([k, l]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(l)}</option>`).join('');
const euro = (n) => '€' + Math.round(Number(n) || 0).toLocaleString('en-GB');
const came = (r) => String(r.received_on || r.created_at || '').slice(0, 10);
export const dmy = (d) => { const s = String(d || '').slice(0, 10), x = new Date(s + 'T12:00:00Z'); return !s ? '' : isNaN(x) ? s : `${x.getUTCDate()} ${MONTHS[x.getUTCMonth()]} ${x.getUTCFullYear()}`; };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const ISO = /\b(20\d\d)-(\d\d)-(\d\d)\b/g;
const readable = (s) => String(s || '').replace(ISO, (d) => dmy(d));

// ---------- Short names ----------
const PRACTICE = [['Yoga', /\byoga|\byogui/i], ['Breathwork', /breath ?work|respiraci[oó]n/i], ['Meditation', /meditat|meditaci|mindful|vipassana/i], ['Qigong', /q[iu]i? ?gong|chi ?kung/i], ['Tai chi', /tai ?chi/i], ['Dance', /\bdanc|\bdanza|\bbaile|\btango|\bsalsa/i], ['Women’s', /\bwom[ae]n|\bmujeres/i], ['Men’s', /\bmen'?s\b/i], ['Writing', /\bwriting|\bwriters/i], ['Art', /\bpainting|\bart (retreat|week|holiday)/i], ['Music', /\bmusic|\bsinging/i], ['Fitness', /\bfitness|\bpilates|\bboot ?camp/i], ['Coaching', /\bcoach/i], ['Plant medicine', /ayahuasca|plant medicine|psilocyb/i], ['Wellness', /wellness|wellbeing|well-being|bienestar/i], ['Team', /corporate|\bteam\b|off-?site|empresa/i]];
const PARTY = [['Wedding', /wedding|\bboda/i], ['Birthday', /birthday|cumplea/i], ['Family', /\bfamil/i]];
const MONTH_WORDS = [/\bjan(uary)?\b|\benero\b/i, /\bfeb(ruary)?\b|\bfebrero\b/i, /\bmar(ch)?\b|\bmarzo\b/i, /\bapr(il)?\b|\babril\b/i, /\bmay\b|\bmayo\b/i, /\bjune?\b|\bjunio\b/i, /\bjuly?\b|\bjulio\b/i, /\baug(ust)?\b|\bagosto\b/i, /\bsept?(ember)?\b|\bseptiembre\b/i, /\boct(ober)?\b|\boctubre\b/i, /\bnov(ember)?\b|\bnoviembre\b/i, /\bdec(ember)?\b|\bdiciembre\b/i];
const SEASONS = [['Spring', /\bspring\b|\bprimavera\b/i], ['Summer', /\bsummer\b|\bverano\b/i], ['Autumn', /\bautumn\b|\bfall\b|\boto[nñ]o\b/i], ['Winter', /\bwinter\b|\binvierno\b/i]];
function whenOf(dates) {
  const s = String(dates || ''), iso = s.match(/\b(20\d\d)-(\d\d)/), num = s.match(/\b\d{1,2}[/.](\d{1,2})[/.](20\d\d|\d\d)\b/), year = (s.match(/\b20[23]\d\b/) || [''])[0];
  if (iso && LONG[iso[2] - 1]) return `${LONG[iso[2] - 1]} ${iso[1]}`;
  if (num && LONG[num[1] - 1]) return `${LONG[num[1] - 1]} ${num[2].length === 2 ? '20' + num[2] : num[2]}`;
  const found = MONTH_WORDS.map((re, i) => [s.search(re), LONG[i]]).filter(([at]) => at >= 0).sort((a, b) => a[0] - b[0])[0];
  const season = SEASONS.find(([, re]) => re.test(s));
  return [found ? found[1] : season ? season[0] : '', year].filter(Boolean).join(' ');
}
// Made only from words we recognise, so no email subject or message text ends up in the table.
export function shortName(r) {
  const known = [r.tags, r.topic].join(' '), pick = (list, s) => (list.find(([, re]) => re.test(s)) || [''])[0];
  const practice = pick(PRACTICE, known) || pick(PRACTICE, String(r.message || '')), party = pick(PARTY, known);
  const what = {
    venue_hire: `${practice} retreat`, flexible_retreat: `${practice} retreat`, exclusive_hire: practice ? `${practice} retreat` : party ? `${party} group` : 'Private group', holistic_holiday: 'Holistic holiday',
    stay: party === 'Family' ? 'Family stay' : 'Stay at the house', rental: party ? `${party} holiday` : 'Whole house', event: party && party !== 'Family' ? party : practice ? `${practice} event` : 'Private event', day_event: 'Tickets',
  }[r.stream] || (practice ? `${practice}` : party || 'General question');
  const w = what.trim();
  return `${w.charAt(0).toUpperCase()}${w.slice(1)}, ${whenOf(r.dates) || 'no dates yet'}`;
}

// ---------- Hot, Warm or Cold, and predicted income ----------
const daysAgo = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
export const suggestedWarmth = (r, lastMessage) => ([came(r), String(lastMessage || '').slice(0, 10)].sort().pop() < daysAgo(QUIET_DAYS) ? 'cold' : 'warm');
export function heatOf(r, lastMessage) {
  if (r.status === 'booked') return 'booked';
  if (r.status === 'lost' || r.status === 'closed') return 'closed';
  return WARMTH.some(([k]) => k === r.warmth) ? r.warmth : suggestedWarmth(r, lastMessage);
}
export async function chancesOf(env) {
  const row = await env.DB.prepare("SELECT value FROM settings WHERE key = 'enquiry_chances'").first();
  let saved = {}; try { saved = JSON.parse((row && row.value) || '{}') || {}; } catch (e) { saved = {}; }
  return Object.fromEntries(Object.entries(CHANCES).map(([k, v]) => [k, Number.isFinite(saved[k]) ? saved[k] : v]));
}
// Likely value x the chance of booking. Null when there is no value to work from.
export const predicted = (r, heat, chances) => (heat === 'closed' ? 0 : r.value_eur ? Number(r.value_eur) * (heat === 'booked' ? 1 : chances[heat] / 100) : null);
export const heatPill = (heat) => `<span class="hp ${heat}">${label(HEAT, heat)}</span>`;
export const statusPill = (status) => `<span class="hp s-${esc(status || 'new')}">${esc(label(STATUS, status || 'new'))}</span>`;

export const HEAT_CSS = `<style>
.hp{display:inline-block;font:inherit;font-size:13px;font-weight:600;border:1px solid transparent;border-radius:999px;padding:4px 11px;white-space:nowrap}
select.hp{cursor:pointer;padding:5px 8px;max-width:100%}
.hp.hot,.hp.s-new{background:#f8d9d5;color:#8a1c17;border-color:#e3aaa4}
.hp.warm,.hp.s-proposal{background:#fbe4b4;color:#6a4200;border-color:#e2c078}
.hp.cold,.hp.s-replied{background:#d8e6f3;color:#1c4870;border-color:#a9c4dd}
.hp.booked,.hp.s-booked{background:#d6e8d1;color:#22502a;border-color:#a6c79f}
.hp.closed,.hp.s-lost,.hp.s-closed{background:#e6e4da;color:#4a4a42;border-color:#c9c5b3}
.hp option{background:#fff;color:#191919}
</style>`;
const CSS = `${HEAT_CSS}<style>
.eq td,.eq th{padding:10px 7px}.eq td{cursor:pointer}.eq .sub{display:block;font-size:13px;color:#4a4a42;margin-top:2px}.eq .num{white-space:nowrap}
.eq tr:hover td{background:#f4efd8}.eq form{margin:0}
.eq-n{font:inherit;font-weight:700;color:#3B4E3E;text-align:left;background:none;border:0;padding:0;cursor:pointer;text-decoration:underline;text-underline-offset:2px}
.eq-add{font:inherit;font-size:13px;color:#3B4E3E;background:none;border:1px dashed #a39c7c;border-radius:8px;padding:3px 8px;cursor:pointer;white-space:nowrap}
.eq-n:focus-visible,.eq-add:focus-visible,.eq select:focus-visible{outline:3px solid #A73E46;outline-offset:2px}
.eqd{width:min(760px,calc(100vw - 24px));max-height:calc(100vh - 32px);max-height:calc(100dvh - 32px);border:0;border-radius:16px;padding:0;background:#fbfaf1;color:#191919;box-shadow:0 20px 60px rgba(25,25,25,.35)}
.eqd::backdrop{background:rgba(25,25,25,.5)}
.eqd .hd{position:sticky;top:0;z-index:1;background:#fbfaf1;display:flex;justify-content:space-between;gap:12px;align-items:flex-start;padding:18px 20px 12px;border-bottom:1px solid #e6e0c8}
.eqd h2{font-size:22px}.eqd h3{margin:0 0 6px;font-size:15px}.eqd .bd{padding:16px 20px 20px;display:flex;flex-direction:column;gap:18px}
.eqd dl{margin:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:12px 18px}.eqd dt{font-size:12px;color:#4a4a42}.eqd dd{margin:2px 0 0;overflow-wrap:anywhere}
.eqd .say{white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px;line-height:1.5;background:#F1EFDC;border-radius:10px;padding:10px 12px;max-height:220px;overflow:auto}.eqd .say.out{background:#e7ecdf}
.eqd .set{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:12px 16px;background:#fff;border:1px solid #e6e0c8;border-radius:12px;padding:14px}
.eqd .set label{display:flex;flex-direction:column;gap:5px;font-size:13px;font-weight:600;min-width:0}.eqd .set input,.eqd .set select{width:100%;box-sizing:border-box}
.eqd .go{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.eq-ch{display:flex;gap:12px 18px;flex-wrap:wrap;align-items:flex-end;margin-top:12px}.eq-ch label{font-size:13px;font-weight:600;display:flex;flex-direction:column;gap:5px}.eq-ch input{width:90px}
@media (max-width:760px){
.eq,.eq tbody{display:block}.eq thead{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.eq tr{display:grid;grid-template-columns:1fr 1fr;gap:10px 14px;padding:14px 0;border-bottom:1px solid #ddd8bd}.eq td{display:block;border:0;padding:0;min-width:0;overflow-wrap:anywhere}
.eq td:nth-child(1),.eq td.wide{grid-column:1/-1}.eq td[data-l]::before{content:attr(data-l);display:block;font-size:12px;color:#4a4a42;margin-bottom:2px}.eq tr:hover td{background:none}
}
</style>`;

// ---------- Saving from the table and the pop-up ----------
const back = (f) => redirect('/admin/enquiries' + (f.get('qs') ? '?' + f.get('qs') : ''));
export async function saveQuick(env, id, f) {
  const set = [], vals = [], put = (k, v) => { set.push(k + ' = ?'); vals.push(v); }, g = (k) => String(f.get(k) || '').trim();
  if (f.has('status') && STATUS.some(([k]) => k === g('status'))) put('status', g('status'));
  // An untouched suggestion is not saved as a choice, so it can still change by itself.
  if (f.has('warmth') && WARMTH.some(([k]) => k === g('warmth')) && g('warmth') !== g('suggested')) put('warmth', g('warmth'));
  if (f.has('title')) put('title', g('title').slice(0, 120) !== g('made') ? g('title').slice(0, 120) || null : null);
  if (f.has('value_eur')) put('value_eur', Math.max(0, Number(g('value_eur'))) || null);
  if (/^\d{4}-\d\d-\d\d$/.test(g('received_on'))) put('received_on', g('received_on'));
  if (f.has('next_step')) put('next_step', g('next_step') || null);
  if (f.has('next_step_on')) put('next_step_on', /^\d{4}-\d\d-\d\d$/.test(g('next_step_on')) ? g('next_step_on') : null);
  if (set.length) await env.DB.prepare(`UPDATE enquiries SET ${set.join(', ')} WHERE id = ?`).bind(...vals, id).run();
  return back(f);
}
export async function saveChances(env, f) {
  const now = await chancesOf(env), pc = (k) => { const s = String(f.get(k) || '').trim(), v = Number(s); return s !== '' && Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : now[k]; };
  await env.DB.prepare("INSERT INTO settings (key, value) VALUES ('enquiry_chances', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')").bind(JSON.stringify(Object.fromEntries(WARMTH.map(([k]) => [k, pc(k)])))).run();
  return back(f);
}

// ---------- The page ----------
// The words someone wrote, without the older emails quoted underneath.
function saidIn(body) {
  const s = String(body || '').replace(/\r/g, ''), cut = s.search(/\n\s*(>|On .{5,120}wrote:|El .{5,120}escribi[oó]:|-{2,} ?(Original|Forwarded)|From: .+\n|De: .+\n|_{10,})/);
  const own = (cut > 20 ? s.slice(0, cut) : s).replace(/\n{3,}/g, '\n\n').trim();
  return own.length > 700 ? own.slice(0, 690).trim() + '…' : own;
}
const site = (w) => { const u = /^https?:\/\//i.test(w) ? w : 'https://' + w; return `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(w)}</a>`; };

function popup(r, qs) {
  const name = r.pname || r.name || 'No name yet', mail = r.pemail || r.email, phone = r.pphone || r.phone, open = !['booked', 'closed'].includes(r.heat);
  const reach = [mail && `<a href="mailto:${esc(mail)}">${esc(mail)}</a>`, phone && `<a href="tel:${esc(String(phone).replace(/\(0\)/, '').replace(/[^+\d]/g, ''))}">${esc(phone)}</a>`, r.pweb && site(r.pweb), r.pinsta && 'Instagram: ' + esc(r.pinsta)].filter(Boolean);
  const from = [r.channel || r.source, r.campaign_tag && 'link tagged ' + r.campaign_tag].filter(Boolean).join(', ');
  const item = (l, v) => `<div><dt>${l}</dt><dd>${v || '<span style="color:#4a4a42">Not given</span>'}</dd></div>`;
  const said = (m, l, out) => `<div><h3>${l}${m ? `, ${dmy(m.sent_at)}` : ''}</h3>${m ? `${m.subject ? `<div style="font-size:13px;margin-bottom:5px">${esc(m.subject)}</div>` : ''}<div class="say${out ? ' out' : ''}" tabindex="0">${esc(saidIn(m.body)) || 'No text.'}</div>` : '<p class="lead" style="margin:0">Nothing stored yet.</p>'}</div>`;
  const theirs = r.lastIn || (r.message ? { sent_at: came(r), body: r.message } : null);
  return `<dialog class="eqd" id="eq-${r.id}" aria-labelledby="eqh-${r.id}"><div class="hd"><div><h2 id="eqh-${r.id}">${esc(label(STREAMS, r.stream) || 'Enquiry')}</h2><p class="lead">${esc(r.short)}</p><div class="go" style="margin-top:8px">${heatPill(r.heat)}${open ? statusPill(r.status) : ''}</div></div><form method="dialog"><button class="btn2">Close</button></form></div>
<div class="bd"><div><h3>Who</h3><b>${r.person_id ? `<a href="/admin/people/${r.person_id}">${esc(name)}</a>` : esc(name)}</b>${r.porg ? ' · ' + esc(r.porg) : ''}<div style="margin-top:4px;overflow-wrap:anywhere">${reach.join(' · ') || 'No contact details yet.'}</div></div>
<div><h3>What they asked for</h3>${r.topic ? `<p style="margin:0 0 10px;overflow-wrap:anywhere">${esc(r.topic)}</p>` : ''}<dl>${item('Dates', esc(readable(r.dates)))}${item('People', esc(r.people))}${item('Budget', esc(r.budget))}${item('Catering', esc(r.catering))}${item('Where they came from', esc(from))}${item('Came in', dmy(came(r)))}${item('Likely value', r.value_eur ? euro(r.value_eur) : '')}${item('Predicted income', r.heat === 'closed' ? 'None' : r.predicted === null ? 'Needs a value' : euro(r.predicted))}</dl></div>
<form class="set" method="post" action="/admin/enquiries/${r.id}" data-pop="${r.id}"><input type="hidden" name="quick" value="1"><input type="hidden" name="qs" value="${esc(qs)}"><input type="hidden" name="made" value="${esc(r.made)}">
<label>Short name<input name="title" value="${esc(r.short)}" maxlength="120"></label>${open ? `<label>Hot, Warm or Cold<select name="warmth">${opts(WARMTH, r.heat)}</select></label>${r.warmth ? '' : `<input type="hidden" name="suggested" value="${r.heat}">`}` : ''}<label>Status<select name="status">${opts(STATUS, r.status || 'new')}</select></label><label>Likely value (€, before IVA)<input name="value_eur" type="number" min="0" step="any" value="${esc(r.value_eur ?? '')}"></label><label>Came in<input name="received_on" type="date" value="${esc(came(r))}"></label><label>Next step<input name="next_step" value="${esc(r.next_step || '')}"></label><label>Next step by<input name="next_step_on" type="date" value="${esc(r.next_step_on || '')}"></label>
<div class="go" style="align-self:end"><button class="btn">Save</button><span class="eq-e" role="status" style="font-size:13px"></span></div></form>
${r.notes || r.lost_reason ? `<div><h3>Notes</h3>${r.lost_reason ? `<p style="margin:0 0 6px"><b>Why ${r.status === 'booked' ? 'it changed' : 'lost'}:</b> ${esc(r.lost_reason)}</p>` : ''}<div style="white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px">${esc(r.notes || '')}</div></div>` : ''}
${said(theirs, 'Last from them')}${said(r.lastOut, 'Last from us', true)}
<div class="go"><a class="btn" href="/admin/enquiries/${r.id}">Open the full enquiry</a><button class="btn2" type="button" data-close>Close</button></div></div></dialog>`;
}

export async function enquiriesPage(env, url, email, layout) {
  const q = url.searchParams, all = (await env.DB.prepare(`SELECT e.*, p.name AS pname, p.email AS pemail, p.phone AS pphone, p.organisation AS porg, p.website AS pweb, p.instagram AS pinsta
    FROM enquiries e LEFT JOIN people p ON p.id = e.person_id ORDER BY substr(COALESCE(e.received_on, e.created_at), 1, 10) DESC, e.id DESC`).all()).results;
  const last = (await env.DB.prepare(`SELECT enquiry_id, direction, sent_at, subject, substr(body, 1, 4000) AS body FROM (SELECT enquiry_id, direction, sent_at, subject, body,
    row_number() OVER (PARTITION BY enquiry_id, direction ORDER BY sent_at DESC, id DESC) AS n FROM messages WHERE enquiry_id IS NOT NULL) WHERE n = 1`).all()).results;
  const chances = await chancesOf(env), byId = new Map(all.map((r) => [r.id, r]));
  for (const m of last) { const r = byId.get(m.enquiry_id); if (r) r[m.direction === 'out' ? 'lastOut' : 'lastIn'] = m; }
  for (const r of all) {
    r.heat = heatOf(r, [r.lastIn, r.lastOut].map((m) => (m && m.sent_at) || '').sort().pop());
    r.predicted = predicted(r, r.heat, chances); r.made = shortName(r); r.short = r.title || r.made;
  }
  // What to show
  const heat = HEAT.some(([k]) => k === q.get('heat')) ? q.get('heat') : '', st = q.get('status') || (heat ? 'all' : 'open'), isOpen = (r) => !['booked', 'closed'].includes(r.heat);
  const tag = String(q.get('tag') || '').toLowerCase().trim(), chan = q.get('channel') || '', words = String(q.get('q') || '').trim(), find = words.toLowerCase();
  const shown = all.filter((r) => (st === 'all' || (st === 'open' ? isOpen(r) : (r.status || 'new') === st)) && (!heat || r.heat === heat)
    && (!tag || String(r.tags || '').toLowerCase().split(',').map((x) => x.trim()).includes(tag)) && (!chan || r.channel === chan)
    && (!find || [r.name, r.pname, r.porg, r.email, r.pemail, r.short, r.topic, r.message, r.tags, r.notes, r.dates].join(' ').toLowerCase().includes(find)));
  const extra = { tag, channel: chan, q: words }, qsOf = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v)).toString();
  const qs = qsOf({ status: st, heat, ...extra });
  const chip = (l, o, on) => `<a class="${on ? 'on' : ''}"${on ? ' aria-current="true"' : ''} href="/admin/enquiries?${esc(qsOf({ ...o, ...extra }))}" style="text-decoration:none">${l}</a>`;
  const count = (k) => all.filter((r) => r.heat === k).length;
  // Totals
  const open = all.filter(isOpen), sum = (list, k) => list.reduce((a, r) => a + (Number(r[k]) || 0), 0), blank = open.filter((r) => !r.value_eur).length;
  const plan = (await env.DB.prepare('SELECT targets FROM marketing_plans WHERE targets IS NOT NULL ORDER BY year DESC LIMIT 1').first()) || {};
  let rate = 15; try { rate = Number(JSON.parse(plan.targets).enquiries.rate) || 15; } catch (e) { rate = 15; }
  const value = sum(open, 'value_eur'), bookings = open.reduce((a, r) => a + chances[r.heat] / 100, 0), oneIn = (n) => `1 in ${Number(n.toFixed(n < 10 ? 1 : 0))}`;
  const compare = open.length ? `${bookings ? `These chances work out at about ${oneIn(open.length / bookings)} open enquiries booking.` : 'These chances expect no bookings.'} The marketing plan counts on ${oneIn(rate)}, which would make the prediction ${euro(value / rate)}.` : '';
  const chans = [...new Set(all.map((r) => r.channel).filter(Boolean))].sort();
  const hidden = `<input type="hidden" name="qs" value="${esc(qs)}">`;
  const row = (r) => {
    const quick = (k, inner) => `<form method="post" action="/admin/enquiries/${r.id}"><input type="hidden" name="quick" value="1">${hidden}${inner}<noscript><button>Save</button></noscript></form>`, who = esc(r.pname || r.name || r.pemail || r.email || 'No name yet');
    const add = `<button class="eq-add" type="button" data-open="${r.id}" data-focus="value_eur">Add value</button>`;
    return `<tr data-id="${r.id}"><td><button class="eq-n" type="button" data-open="${r.id}" aria-haspopup="dialog">${esc(label(STREAMS, r.stream) || 'Enquiry')}</button><span class="sub">${esc(r.short)}</span></td><td class="wide"><b>${who}</b>${r.porg ? `<span class="sub">${esc(r.porg)}</span>` : ''}</td><td class="num" data-l="Came in">${dmy(came(r))}</td><td data-l="Dates">${esc(readable(r.dates)) || '–'}</td><td data-l="People">${esc(r.people) || '–'}</td>
<td data-l="Hot, Warm or Cold">${isOpen(r) ? quick('warmth', `<select class="hp ${r.heat}" name="warmth" aria-label="Hot, Warm or Cold: ${who}">${opts(WARMTH, r.heat)}</select>`) : heatPill(r.heat)}</td><td class="num" data-l="Likely value">${r.value_eur ? euro(r.value_eur) : r.heat === 'closed' ? '–' : add}</td><td class="num" data-l="Predicted income">${r.heat === 'closed' ? '–' : r.predicted === null ? '<span class="sub" style="margin:0">Needs a value</span>' : `<b>${euro(r.predicted)}</b>`}</td>
<td class="wide" data-l="Next step">${esc(r.next_step || '') || '–'}${r.next_step_on ? `<span class="sub">by ${dmy(r.next_step_on)}</span>` : ''}</td><td data-l="Status">${quick('status', `<select class="hp s-${esc(r.status || 'new')}" name="status" aria-label="Status: ${who}">${opts(STATUS, r.status || 'new')}</select>`)}</td></tr>`;
  };
  const tile = (n, l) => `<div><b>${n}</b><span>${l}</span></div>`;
  return layout('Enquiries', 'enquiries', email, `${CSS}
<div class="top"><div><h1>Enquiries</h1><p class="lead">Click a line for a summary. Change Hot, Warm or Cold and the status here or in the pop-up.</p></div><a class="btn" href="/admin/enquiries/new">Add an enquiry</a></div>
${q.get('saved') ? '<div class="note" style="background:#dfe7d8">Saved.</div>' : ''}
<section class="keys">${tile(all.filter((r) => (r.status || 'new') === 'new').length, 'New')}${tile(open.length, 'Open')}${tile(count('booked'), 'Booked')}${tile(euro(value), 'Likely value, open')}${tile(euro(sum(open, 'predicted')), 'Predicted income, open')}</section>
<section class="panel"><div style="font-size:14px"><b>Predicted income</b> is the likely value times the chance of booking, before IVA: Hot ${chances.hot}%, Warm ${chances.warm}%, Cold ${chances.cold}%. ${blank ? `${blank} open ${blank === 1 ? 'enquiry has' : 'enquiries have'} no value yet, so ${blank === 1 ? 'it isn’t' : 'they aren’t'} counted. ` : ''}${compare}</div>
<details style="margin-top:8px"><summary style="cursor:pointer;font-weight:600;font-size:14px">Change the chances</summary><form class="eq-ch" method="post" action="/admin/enquiries/chances">${hidden}${WARMTH.map(([k, l]) => `<label>${l} (%)<input name="${k}" type="number" min="0" max="100" step="any" required value="${chances[k]}"></label>`).join('')}<button class="btn">Save</button></form><p class="lead">Until you choose, an open enquiry is Warm, or Cold when nothing has gone either way for ${QUIET_DAYS} days.</p></details></section>
<div class="pfilters" style="margin:0">${chip('All open', { status: 'open' }, st === 'open' && !heat)}${HEAT.map(([k, l]) => chip(`${l} (${count(k)})`, { heat: k }, heat === k)).join('')}${chip('All', { status: 'all' }, st === 'all' && !heat)}</div>
<form class="panel" method="get" action="/admin/enquiries" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">${heat ? `<input type="hidden" name="heat" value="${heat}">` : ''}<input name="q" value="${esc(words)}" placeholder="Search names, messages, dates" aria-label="Search" style="flex:1 1 220px"><select name="status" aria-label="Status">${opts([['open', 'Open'], ['all', 'Any status'], ...STATUS], st)}</select><input name="tag" value="${esc(tag)}" placeholder="Tag, e.g. yoga" aria-label="Tag"><select name="channel" aria-label="Channel"><option value="">Any channel</option>${chans.map((c) => `<option${c === chan ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select><button class="btn2" type="submit">Show</button>${tag || chan || find ? `<a href="/admin/enquiries?${esc(qsOf({ status: st, heat }))}" style="font-size:13px">Clear</a>` : ''}</form>
<div class="panel tablebox"><p id="eq-err" role="alert" style="margin:0;color:#8a1c17;font-weight:600"></p><table class="eq"><thead><tr>${['Enquiry', 'Who', 'Came in', 'Dates', 'People', 'Hot, Warm, Cold', 'Likely value', 'Predicted income', 'Next step', 'Status'].map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${shown.map(row).join('') || '<tr><td colspan="10" class="wide">Nothing here.</td></tr>'}</tbody></table></div>
${shown.map((r) => popup(r, qs)).join('')}
<script>${CLIENT}</script>`);
}

const CLIENT = String.raw`(function(){
var tb=document.querySelector('.eq');
function show(id,focus){var d=document.getElementById('eq-'+id);if(!d||d.open)return;d.showModal();if(focus){var f=d.querySelector('[name='+focus+']');if(f){f.focus();f.scrollIntoView({block:'center'})}}else d.scrollTop=0}
tb.addEventListener('click',function(e){var b=e.target.closest('[data-open]');if(b)return show(b.dataset.open,b.dataset.focus);if(e.target.closest('a,select,option,input,button,form,label'))return;var t=e.target.closest('tr[data-id]');if(t&&!String(getSelection()))show(t.dataset.id)});
// Save without leaving the place on the page. The page is then drawn again so the totals are right.
// The second request checks the answer came from Backstage and not from a sign-in page.
function save(f,said,again){return fetch(f.action,{method:'POST',body:new FormData(f),redirect:'manual'}).then(function(r){if(r.type!=='opaqueredirect')throw 0;return fetch('/admin/enquiries',{redirect:'manual'})}).then(function(r){if(!r.ok)throw 0;if(again)try{sessionStorage.setItem('eq',again)}catch(x){}location.reload()}).catch(function(){said.textContent='Not saved. Check the connection, reload the page and try again.'})}
tb.addEventListener('change',function(e){var s=e.target;if(s.tagName!=='SELECT')return;s.className='hp '+(s.name==='status'?'s-':'')+s.value;save(s.form,document.getElementById('eq-err'))});
document.querySelectorAll('.eqd').forEach(function(d){
d.addEventListener('click',function(e){if(e.target===d){var r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}else if(e.target.closest('[data-close]'))d.close()});
var f=d.querySelector('form.set');f.addEventListener('submit',function(e){e.preventDefault();var said=f.querySelector('.eq-e');said.textContent='Saving…';save(f,said,f.dataset.pop)})});
// After saving in the pop-up, open the same one again.
try{var again=sessionStorage.getItem('eq');sessionStorage.removeItem('eq');if(again){show(again);var d=document.getElementById('eq-'+again);if(d&&d.open)d.querySelector('.eq-e').textContent='Saved.'}}catch(x){}
})();`;
