// The Enquiries table: Hot, Warm or Cold, predicted income and the pop-up summary. The full enquiry page is in people.js.
import { esc, redirect } from './lib.js';
import { typeIcon, withBadge } from './icons.js';
import { dmy, popup as pop, reach, rowAttrs, rowLink } from './ui.js';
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

const CSS = `<style>
.eq td,.eq th{padding-left:7px;padding-right:7px}
.eq-add{font:inherit;font-size:13px;color:#3B4E3E;background:none;border:1px dashed #a39c7c;border-radius:8px;padding:3px 8px;cursor:pointer;white-space:nowrap}
.eq-add:focus-visible,.eq select:focus-visible{outline:3px solid #F0A33A;outline-offset:2px}
.eq-ch{display:flex;gap:12px 18px;flex-wrap:wrap;align-items:flex-end;margin-top:12px}.eq-ch label{font-size:13px;font-weight:600;display:flex;flex-direction:column;gap:5px}.eq-ch input{width:90px}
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
function popup(r, qs) {
  const name = r.pname || r.name || 'No name yet', open = !['booked', 'closed'].includes(r.heat);
  const contact = reach({ email: r.pemail || r.email, phone: r.pphone || r.phone, website: r.pweb, instagram: r.pinsta });
  const none = '<span style="color:#4a4a42">Not given</span>', from = [r.channel || r.source, r.campaign_tag && 'link tagged ' + r.campaign_tag].filter(Boolean).join(', ');
  const said = (m, l, out) => `<div><h3>${l}${m ? `, ${dmy(m.sent_at)}` : ''}</h3>${m ? `${m.subject ? `<div style="font-size:13px;margin-bottom:5px">${esc(m.subject)}</div>` : ''}<div class="say${out ? ' out' : ''}" tabindex="0">${esc(saidIn(m.body)) || 'No text.'}</div>` : '<p class="lead" style="margin:0">Nothing stored yet.</p>'}</div>`;
  const theirs = r.lastIn || (r.message ? { sent_at: came(r), body: r.message } : null);
  return pop({ id: r.id, icon: typeIcon(r.stream), title: label(STREAMS, r.stream) || 'Enquiry', sub: r.short, pills: heatPill(r.heat) + (open ? statusPill(r.status) : ''), href: `/admin/enquiries/${r.id}`, open: 'Open the full enquiry',
    rows: [['Who', `<b>${r.person_id ? `<a href="/admin/people/${r.person_id}">${esc(name)}</a>` : esc(name)}</b>${r.porg ? '<br>' + esc(r.porg) : ''}`], ['How to reach them', contact || none], ['What they asked for', esc(r.topic || '') || none], ['Dates', esc(readable(r.dates)) || none], ['People', esc(r.people || '') || none], ['Budget', esc(r.budget || '') || none], ['Catering', esc(r.catering || '') || none], ['Where they came from', esc(from) || none], ['Came in', dmy(came(r))], ['Likely value', r.value_eur ? euro(r.value_eur) : none], ['Predicted income', r.heat === 'closed' ? 'None' : r.predicted === null ? 'Needs a value' : euro(r.predicted)]],
    body: `<form class="set" method="post" action="/admin/enquiries/${r.id}" data-quick><input type="hidden" name="quick" value="1"><input type="hidden" name="qs" value="${esc(qs)}"><input type="hidden" name="made" value="${esc(r.made)}">
<label>Short name<input name="title" value="${esc(r.short)}" maxlength="120"></label>${open ? `<label>Hot, Warm or Cold<select name="warmth">${opts(WARMTH, r.heat)}</select></label>${r.warmth ? '' : `<input type="hidden" name="suggested" value="${r.heat}">`}` : ''}<label>Status<select name="status">${opts(STATUS, r.status || 'new')}</select></label><label>Likely value (€, before IVA)<input name="value_eur" type="number" min="0" step="any" value="${esc(r.value_eur ?? '')}"></label><label>Came in<input name="received_on" type="date" value="${esc(came(r))}"></label><label>Next step<input name="next_step" value="${esc(r.next_step || '')}"></label><label>Next step by<input name="next_step_on" type="date" value="${esc(r.next_step_on || '')}"></label>
<div class="go" style="align-self:end"><button class="btn">Save</button><span role="status" style="font-size:13px"></span></div></form>
${r.notes || r.lost_reason ? `<div><h3>Notes</h3>${r.lost_reason ? `<p style="margin:0 0 6px"><b>Why ${r.status === 'booked' ? 'it changed' : 'lost'}:</b> ${esc(r.lost_reason)}</p>` : ''}<div class="txt">${esc(r.notes || '')}</div></div>` : ''}
${said(theirs, 'Last from them')}${said(r.lastOut, 'Last from us', true)}` });
}

// Every enquiry, newest first, with its warmth, predicted income and last message each way.
async function loadEnquiries(env) {
  const all = (await env.DB.prepare(`SELECT e.*, p.name AS pname, p.email AS pemail, p.phone AS pphone, p.organisation AS porg, p.website AS pweb, p.instagram AS pinsta
    FROM enquiries e LEFT JOIN people p ON p.id = e.person_id ORDER BY substr(COALESCE(e.received_on, e.created_at), 1, 10) DESC, e.id DESC`).all()).results;
  const last = (await env.DB.prepare(`SELECT enquiry_id, direction, sent_at, subject, substr(body, 1, 4000) AS body FROM (SELECT enquiry_id, direction, sent_at, subject, body,
    row_number() OVER (PARTITION BY enquiry_id, direction ORDER BY sent_at DESC, id DESC) AS n FROM messages WHERE enquiry_id IS NOT NULL) WHERE n = 1`).all()).results;
  const chances = await chancesOf(env), byId = new Map(all.map((r) => [r.id, r]));
  for (const m of last) { const r = byId.get(m.enquiry_id); if (r) r[m.direction === 'out' ? 'lastOut' : 'lastIn'] = m; }
  for (const r of all) {
    r.heat = heatOf(r, [r.lastIn, r.lastOut].map((m) => (m && m.sent_at) || '').sort().pop());
    r.predicted = predicted(r, r.heat, chances); r.made = shortName(r); r.short = r.title || r.made;
  }
  return { all, chances };
}
const isOpen = (r) => !['booked', 'closed'].includes(r.heat);

// ---------- The funnel ----------
const STAGES = [['new', 'New'], ['replied', 'Replied'], ['proposal', 'Proposal sent'], ['booked', 'Booked']];
const FUNNEL_CSS = `<style>
.fun{display:flex;flex-direction:column;gap:3px;max-width:460px;margin:0 auto}.fun a{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;min-height:66px;padding:6px 0;color:#fff;text-decoration:none;text-align:center;line-height:1.3}
.fun a:hover b,.fun a:focus-visible b{text-decoration:underline}.fun a:focus-visible{outline:3px solid #F0A33A;outline-offset:-5px}.fun b{font-size:16px}.fun span{font-size:13px}
.fun a:nth-child(1){background:#5a7360;clip-path:polygon(0 0,100% 0,94% 100%,6% 100%)}.fun a:nth-child(2){background:#4b6250;clip-path:polygon(6% 0,94% 0,88% 100%,12% 100%)}.fun a:nth-child(3){background:#3B4E3E;clip-path:polygon(12% 0,88% 0,82% 100%,18% 100%)}.fun a:nth-child(4){background:#26372a;clip-path:polygon(18% 0,82% 0,76% 100%,24% 100%)}
.funs{font-size:13px;color:#4a4a42;text-align:center;margin:10px 0 0;line-height:1.5}
</style>`;
// The shape is a picture only: every stage says its own number and value.
function funnel(all) {
  const add = (list, k) => list.reduce((a, r) => a + (Number(r[k]) || 0), 0), open = all.filter(isOpen), blank = open.filter((r) => !r.value_eur).length;
  return `${FUNNEL_CSS}<div class="fun">${STAGES.map(([k, l]) => {
    const list = all.filter((r) => (r.status || 'new') === k), none = list.filter((r) => !r.value_eur).length;
    return `<a href="/admin/enquiries?status=${k}"><b>${l}: ${list.length}</b><span>${list.length ? (none < list.length ? euro(add(list, 'value_eur')) : 'No values yet') : '–'}</span>${none && none < list.length ? `<span>${none} with no value</span>` : ''}</a>`;
  }).join('')}</div><p class="funs"><b>${euro(add(open, 'value_eur'))}</b> in open enquiries, <b>${euro(add(open, 'predicted'))}</b> predicted, before IVA.${blank ? ` ${blank} open ${blank === 1 ? 'has' : 'have'} no value yet.` : ''} ${all.filter((r) => r.heat === 'closed').length} lost or closed.</p>`;
}

// ---------- For the dashboard ----------
// Who is waiting to hear from us: new ones, and people who wrote last in the past six weeks. Hot first, then the newest.
export async function enquiryDesk(env, max = 6) {
  const { all } = await loadEnquiries(env), at = (m) => (m && m.sent_at) || '', from = daysAgo(42), order = { hot: 0, warm: 1, cold: 2 };
  const wait = all.filter((r) => isOpen(r) && ((r.status || 'new') === 'new' || (at(r.lastIn) > at(r.lastOut) && at(r.lastIn) >= from)))
    .map((r) => ({ ...r, on: [came(r), at(r.lastIn).slice(0, 10)].sort().pop() })).sort((a, b) => order[a.heat] - order[b.heat] || b.on.localeCompare(a.on));
  const line = (r) => {
    const isNew = (r.status || 'new') === 'new', who = r.pname || r.name || 'No name yet';
    return `<div class="tk" data-pop="${r.id}"><div><a class="rowlink" data-pop="${r.id}" href="/admin/enquiries/${r.id}" aria-haspopup="dialog">${esc(who)}</a><span class="more">${esc(r.short)}${r.value_eur ? ', ' + euro(r.value_eur) : ''}</span><span class="more">${isNew ? 'Came in' : 'Wrote back'} ${dmy(r.on)}</span></div><div class="end">${heatPill(r.heat)}${isNew ? `<form method="post" action="/admin/enquiries/${r.id}" data-quick><input type="hidden" name="quick" value="1"><input type="hidden" name="status" value="replied"><button class="btn2 dn" aria-label="Mark as replied: ${esc(who)}">Replied</button></form>` : ''}</div></div>`;
  };
  const shown = wait.slice(0, max);
  return { count: wait.length, lines: shown.map(line), pops: shown.map((r) => popup(r, '')).join(''), funnel: funnel(all) };
}

export async function enquiriesPage(env, url, email, layout) {
  const q = url.searchParams, { all, chances } = await loadEnquiries(env);
  // What to show
  const heat = HEAT.some(([k]) => k === q.get('heat')) ? q.get('heat') : '', st = q.get('status') || (heat ? 'all' : 'open');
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
    const quick = (k, inner) => `<form method="post" action="/admin/enquiries/${r.id}" data-auto><input type="hidden" name="quick" value="1">${hidden}${inner}<noscript><button>Save</button></noscript></form>`, who = esc(r.pname || r.name || r.pemail || r.email || 'No name yet');
    const add = `<button class="eq-add" type="button" data-pop="${r.id}" data-focus="value_eur">Add value</button>`;
    return `<tr${rowAttrs(r.id)}><td>${withBadge(r.stream, `${rowLink(r.id, `/admin/enquiries/${r.id}`, label(STREAMS, r.stream) || 'Enquiry')}<span class="sub">${esc(r.short)}</span>`)}</td><td class="wide"><b>${who}</b>${r.porg ? `<span class="sub">${esc(r.porg)}</span>` : ''}</td><td class="num">${dmy(came(r))}</td><td>${esc(readable(r.dates)) || '–'}</td><td>${esc(r.people) || '–'}</td>
<td>${isOpen(r) ? quick('warmth', `<select class="hp ${r.heat}" name="warmth" aria-label="Hot, Warm or Cold: ${who}">${opts(WARMTH, r.heat)}</select>`) : heatPill(r.heat)}</td><td class="num">${r.value_eur ? euro(r.value_eur) : r.heat === 'closed' ? '–' : add}</td><td class="num">${r.heat === 'closed' ? '–' : r.predicted === null ? '<span class="sub" style="margin:0">Needs a value</span>' : `<b>${euro(r.predicted)}</b>`}</td>
<td class="wide">${esc(r.next_step || '') || '–'}${r.next_step_on ? `<span class="sub">by ${dmy(r.next_step_on)}</span>` : ''}</td><td>${quick('status', `<select class="hp s-${esc(r.status || 'new')}" name="status" aria-label="Status: ${who}">${opts(STATUS, r.status || 'new')}</select>`)}</td></tr>`;
  };
  const tile = (n, l) => `<div><b>${n}</b><span>${l}</span></div>`;
  return layout('Enquiries', 'enquiries', email, `${CSS}
<div class="top"><div><h1>Enquiries</h1><p class="lead">Click a line for a summary. Change Hot, Warm or Cold and the status here or in the pop-up.</p></div><a class="btn i i-plus" href="/admin/enquiries/new">Add an enquiry</a></div>
${q.get('saved') ? '<div class="note" style="background:#dfe7d8">Saved.</div>' : ''}
<section class="keys">${tile(all.filter((r) => (r.status || 'new') === 'new').length, 'New')}${tile(open.length, 'Open')}${tile(count('booked'), 'Booked')}${tile(euro(value), 'Likely value, open')}${tile(euro(sum(open, 'predicted')), 'Predicted income, open')}</section>
<section class="panel"><details data-keep="enquiry-funnel" open><summary style="cursor:pointer;font-weight:600;margin-bottom:12px">Where they are</summary>${funnel(all)}</details></section>
<section class="panel"><div style="font-size:14px"><b>Predicted income</b> is the likely value times the chance of booking, before IVA: Hot ${chances.hot}%, Warm ${chances.warm}%, Cold ${chances.cold}%. ${blank ? `${blank} open ${blank === 1 ? 'enquiry has' : 'enquiries have'} no value yet, so ${blank === 1 ? 'it isn’t' : 'they aren’t'} counted. ` : ''}${compare}</div>
<details style="margin-top:8px"><summary style="cursor:pointer;font-weight:600;font-size:14px">Change the chances</summary><form class="eq-ch" method="post" action="/admin/enquiries/chances">${hidden}${WARMTH.map(([k, l]) => `<label>${l} (%)<input name="${k}" type="number" min="0" max="100" step="any" required value="${chances[k]}"></label>`).join('')}<button class="btn">Save</button></form><p class="lead">Until you choose, an open enquiry is Warm, or Cold when nothing has gone either way for ${QUIET_DAYS} days.</p></details></section>
<div class="pfilters" style="margin:0">${chip('All open', { status: 'open' }, st === 'open' && !heat)}${HEAT.map(([k, l]) => chip(`${l} (${count(k)})`, { heat: k }, heat === k)).join('')}${chip('All', { status: 'all' }, st === 'all' && !heat)}</div>
<form class="panel" method="get" action="/admin/enquiries" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">${heat ? `<input type="hidden" name="heat" value="${heat}">` : ''}<input name="q" value="${esc(words)}" placeholder="Search names, messages, dates" aria-label="Search" style="flex:1 1 220px"><select name="status" aria-label="Status">${opts([['open', 'Open'], ['all', 'Any status'], ...STATUS], st)}</select><input name="tag" value="${esc(tag)}" placeholder="Tag, e.g. yoga" aria-label="Tag"><select name="channel" aria-label="Channel"><option value="">Any channel</option>${chans.map((c) => `<option${c === chan ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select><button class="btn2" type="submit">Show</button>${tag || chan || find ? `<a href="/admin/enquiries?${esc(qsOf({ status: st, heat }))}" style="font-size:13px">Clear</a>` : ''}</form>
<div class="panel tablebox"><table class="eq list"><thead><tr>${['Enquiry', 'Who', 'Came in', 'Dates', 'People', 'Hot, Warm, Cold', 'Likely value', 'Predicted income', 'Next step', 'Status'].map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${shown.map(row).join('') || '<tr><td colspan="10" class="wide">Nothing here.</td></tr>'}</tbody></table></div>
${shown.map((r) => popup(r, qs)).join('')}`);
}
