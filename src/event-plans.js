// Events > a plan for each event: the feel, timetable, people, tickets, costs, break-even and open questions. A series can have one for what its events share.
// Plans have their own table and only Backstage reads it, so nothing here can show on the website.
import { esc, html, redirect } from './lib.js';
import { backLink, dmy, pill, popup, rowAttrs, rowLink, tabBar, webLink } from './ui.js';
import { eventDates } from './events.js';

const all = async (env, sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results;
const one = (env, sql, ...b) => env.DB.prepare(sql).bind(...b).first();
const parse = (s, d) => { try { return JSON.parse(s) ?? d; } catch (e) { return d; } };
const str = (v, n = 4000) => String(v ?? '').replace(/\r/g, '').trim().slice(0, n);
const PEOPLE = [['idea', 'In mind', 'off'], ['asked', 'Asked', 'wait'], ['agreed', 'Agreed', 'good'], ['no', 'Said no', 'act']];
const PER = [['event', 'for the event'], ['ticket', 'for each ticket'], ['% of ticket price', '% of the ticket price']];
const WORDS = [['tagline', 'In one line', 1], ['feel', 'The feel', 3], ['who_for', 'Who it’s for', 2], ['spaces', 'Spaces', 2], ['food', 'Food and drink', 2], ['bring', 'What to bring', 2], ['take_home', 'What people take home', 2], ['rain_plan', 'If it rains', 2]];
const money = (n, dp = 0) => { const a = Math.abs(Number(n) || 0).toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp }); return (n < 0 && /[1-9]/.test(a) ? '−' : '') + '€' + a; };
const exact = (n) => money(n, Number.isInteger(Number(n)) ? 0 : 2);
const red = (n) => (Math.round(n) < 0 ? `<span class="neg">${money(n)}</span>` : money(n));
const seriesKey = (s) => 'series:' + s;
const seriesHref = (s) => '/admin/events/series/' + encodeURIComponent(s);

function num(v, hi = 1e6) {
  let s = String(v ?? '').replace(/[€%\s]/g, '');
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, ''); else s = s.replace(',', '.');
  const n = Number(s); return Number.isFinite(n) ? Math.min(hi, Math.max(0, n)) : 0;
}
// Only known fields are kept, whether they come from the page or from a file.
function clean(d) {
  const list = (v, f, keep, n = 60) => (Array.isArray(v) ? v : []).filter((x) => x && typeof x === 'object').slice(0, n).map(f).filter(keep);
  return {
    ...Object.fromEntries(WORDS.map(([k]) => [k, str(d[k])])), notes: str(d.notes, 12000),
    timetable: list(d.timetable, (x) => ({ day: str(x.day, 60), time: str(x.time, 30), what: str(x.what, 400), who: str(x.who, 120) }), (x) => x.what || x.time, 150),
    people: list(d.people, (x) => ({ name: str(x.name, 120), role: str(x.role, 120), status: PEOPLE.some((s) => s[0] === x.status) ? x.status : 'idea', pay: str(x.pay, 300), notes: str(x.notes, 600) }), (x) => x.name || x.role),
    places: Math.round(num(d.places, 5000)), iva_rate: num(d.iva_rate, 30),
    tickets: list(d.tickets, (x) => ({ name: str(x.name, 80) || 'Ticket', price: num(x.price), includes: str(x.includes, 300), expected: Math.round(num(x.expected, 5000)) }), (x) => x.price > 0 || x.includes || x.expected || x.name !== 'Ticket', 12),
    costs: list(d.costs, (x) => ({ name: str(x.name, 120), amount: num(x.amount), per: PER.some((p) => p[0] === x.per) ? x.per : 'event', only_ticket: str(x.only_ticket, 80), could_skip: !!x.could_skip, note: str(x.note, 300) }), (x) => x.name || x.amount),
    questions: list(d.questions, (x) => ({ text: str(x.text, 800), done: !!x.done, answer: str(x.answer, 800) }), (x) => x.text),
    kit: list(d.kit && d.kit.map ? d.kit.map((x) => (typeof x === 'string' ? { text: x } : x)) : [], (x) => ({ text: str(x.text, 300), done: !!x.done }), (x) => x.text, 80),
    jobs: list(d.jobs, (x) => ({ title: str(x.title, 300), due_on: /^\d{4}-\d\d-\d\d$/.test(x.due_on || '') ? x.due_on : '', done: !!x.done, ...(Number(x.task_id) ? { task_id: Number(x.task_id) } : {}) }), (x) => x.title, 80),
    links: list(d.links, (x) => ({ name: str(x.name, 120), url: str(x.url, 500) }), (x) => /^https:\/\//i.test(x.url), 20),
  };
}
// The money, all before IVA. It is also sent to the page as it is, so the totals move while Jordan types: plain JavaScript, no helpers from outside.
function sums(p) {
  const T = p.tickets.filter((t) => t.price > 0), plenty = T.some((t) => t.expected > 0), r = { any: T.length > 0, set: 0, setMin: 0, left: 0, leftMin: 0, tickets: [] };
  for (const c of p.costs) if (c.per === 'event') { r.set += c.amount; if (!c.could_skip) r.setMin += c.amount; }
  let w = 0;
  for (const t of T) {
    let a = t.price / (1 + p.iva_rate / 100), b = a;
    for (const c of p.costs) {
      if (c.per === 'event' || (c.only_ticket && c.only_ticket !== t.name)) continue;
      const n = c.per === 'ticket' ? c.amount : t.price * c.amount / 100; a -= n; if (!c.could_skip) b -= n;
    }
    const k = plenty ? t.expected : 1; w += k; r.left += k * a; r.leftMin += k * b; r.tickets.push({ name: t.name, left: a });
  }
  if (w) { r.left /= w; r.leftMin /= w; }
  r.even = r.left > 0 ? Math.ceil(r.set / r.left - 1e-9) : null; r.evenMin = r.leftMin > 0 ? Math.ceil(r.setMin / r.leftMin - 1e-9) : null;
  r.skips = r.setMin < r.set || r.leftMin > r.left + 1e-9; r.half = p.places / 2 * r.left - r.set; r.full = p.places * r.left - r.set;
  return r;
}
const evenSay = (s, p, n = s.even) => (!s.any ? 'No price yet' : n === null ? 'Never: each ticket costs more than it brings in' : `${n} ticket${n === 1 ? '' : 's'}${p.places && n > p.places ? `, more than the ${p.places} places` : ''}`);
const today = () => new Date().toISOString().slice(0, 10);
const late = (p) => p.jobs.filter((j) => !j.done && j.due_on && j.due_on < today()).length;
const openQ = (p) => p.questions.filter((q) => !q.done).length;
const plural = (n, a, b = a + 's') => `${n} ${n === 1 ? a : b}`;

// For the Events list: which events have a plan, in a line or two.
export async function planNotes(env) {
  const M = new Map();
  for (const r of await all(env, "SELECT key, data FROM event_plans WHERE key NOT LIKE 'series:%'")) { const p = clean(parse(r.data, {})), s = sums(p); M.set(Number(r.key), { open: openQ(p), late: late(p), even: evenSay(s, p), any: s.any, places: p.places, full: s.any && p.places ? money(s.full) : '' }); }
  return M;
}
export const eventTabs = (id, on) => tabBar('This event', on, [['details', `/admin/events/${id}`, 'Details and website'], ['plan', `/admin/events/${id}/plan`, 'The plan'], ['proposal', `/admin/events/${id}/proposal`, 'Teacher proposal']]);

const CSS = `<style>
.neg{color:#A73E46}.n{text-align:right!important;white-space:nowrap;font-variant-numeric:tabular-nums}.sm{font-size:13px;color:#4a4a42}
.plan{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:22px;align-items:start}.plan>div{display:flex;flex-direction:column;gap:22px;min-width:0}.panel>h2{margin:0 0 10px}
.tag{font-size:19px;font-style:italic;margin:0 0 12px}.pdl{margin:0;display:grid;gap:12px}.pdl dt{font-size:13px;font-weight:700;color:#3B4E3E}.pdl dd{margin:2px 0 0;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.5}
.tt{list-style:none;margin:0;padding:0}.tt li{display:grid;grid-template-columns:62px minmax(0,1fr);gap:12px;padding:9px 0;border-top:1px solid #e6e0c8}.tt li:first-child{border-top:0}.tt b{color:#A73E46;font-variant-numeric:tabular-nums}.tt .day{display:block;font-weight:700;padding-top:14px}
.qs{list-style:none;margin:0;padding:0}.qs li{border-top:1px solid #e6e0c8;padding:9px 0}.qs li:first-child{border-top:0}.qs label{display:grid;grid-template-columns:20px minmax(0,1fr);gap:10px;align-items:start;cursor:pointer}.qs input{width:18px;height:18px;margin:2px 0 0}.qs .done{color:#6b6a5e;text-decoration:line-through}
tr.tot td{font-weight:700;border-top:2px solid #cfc8a6}
.rows{display:grid;gap:8px;grid-column:1/-1}.rw{display:grid;gap:8px;align-items:center}.rw input,.rw select{width:100%;min-width:0}.rw input[type=checkbox]{width:18px;height:18px;justify-self:center}.rw.hd{font-size:12px;font-weight:600}
.r-time{grid-template-columns:110px 84px minmax(0,2fr) minmax(0,1fr)}.r-people{grid-template-columns:minmax(0,1fr) minmax(0,1fr) 120px minmax(0,1.3fr) minmax(0,1.3fr)}.r-tick{grid-template-columns:minmax(0,1fr) 100px minmax(0,1.6fr) 130px}.r-cost{grid-template-columns:minmax(0,1.3fr) 90px 150px minmax(0,1fr) 76px minmax(0,1.2fr)}.r-ask{grid-template-columns:30px minmax(0,1.6fr) minmax(0,1fr)}.r-link{grid-template-columns:minmax(0,1fr) minmax(0,2fr)}.r-job{grid-template-columns:30px minmax(0,1fr) 160px}.r-kit{grid-template-columns:30px minmax(0,1fr)}
.lk{border:0;background:none;padding:0;font:inherit;font-size:13px;color:#3B4E3E;text-decoration:underline;cursor:pointer}.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
#ep-bar{position:sticky;bottom:10px;z-index:6;background:#3B4E3E;color:#fff;border-radius:12px;padding:10px 16px;display:flex;gap:8px 24px;flex-wrap:wrap;align-items:center;box-shadow:0 4px 16px rgba(0,0,0,.2)}#ep-bar b{font-variant-numeric:tabular-nums}#ep-bar .btn{margin-left:auto;background:#fbf8ef;color:#191919}
@media(max-width:900px){.plan{grid-template-columns:minmax(0,1fr)}.rw.hd{display:none}.rw{border:1px solid #e6e0c8;border-radius:10px;padding:10px}.rw input::placeholder{color:#6b6a5e}.r-time,.r-link{grid-template-columns:1fr 1fr}.r-people,.r-tick,.r-cost{grid-template-columns:1fr 1fr}.r-ask{grid-template-columns:30px minmax(0,1fr)}.r-job{grid-template-columns:30px minmax(0,1fr)}.r-job :nth-child(3){grid-column:2}.r-ask :nth-child(3),.r-time :nth-child(3){grid-column:1/-1}}
@media print{.ebar,#ep-bar,.lk{display:none}.plan{display:block}.panel{break-inside:avoid;border:0;padding:0 0 14px}}
</style>`;

const table = (heads, rows) => `<div class="tablebox"><table class="list"><thead><tr>${heads.map(([h, c]) => `<th${c ? ` class="${c}"` : ''}>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr${r.pop ? rowAttrs(r.pop) : ''}${r.cls ? ` class="${r.cls}"` : ''}>${r.cells.map((c, i) => `<td${heads[i][1] ? ` class="${heads[i][1]}"` : ''}${i ? ` data-l="${esc(heads[i][0])}"` : ''}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const wordsPart = (p) => `${p.tagline ? `<p class="tag">${esc(p.tagline)}</p>` : ''}<dl class="pdl">${WORDS.slice(1).filter(([k]) => p[k]).map(([k, l]) => `<div><dt>${l}</dt><dd>${esc(p[k])}</dd></div>`).join('')}</dl>`;
// Lists that are ticked off on the plan itself. A job can also be sent to Tasks, and then the two are ticked together.
const ticks = (part, href, list, line) => `<form method="post" action="${href}/ticks" data-auto><input type="hidden" name="part" value="${part}"><ul class="qs">${list.map((x, i) => ({ x, i })).sort((a, b) => a.x.done - b.x.done).map(({ x, i }) => `<li><label><input type="checkbox" name="q" value="${i}"${x.done ? ' checked' : ''}><span>${line(x, i)}</span></label></li>`).join('')}</ul></form>`;
const struck = (x, t) => `<span class="${x.done ? 'done' : ''}">${esc(t)}</span>`;
const jobsPart = (p, href) => (p.jobs.length ? `<section class="panel" id="jobs"><h2>Jobs${late(p) ? ` ${pill('act', `${late(p)} late`)}` : ''}</h2>${ticks('jobs', href, p.jobs, (j, i) => `${struck(j, j.title)}<br><span class="sm">${j.due_on ? `By ${dmy(j.due_on)} ` : ''}${!j.done && j.due_on && j.due_on < today() ? pill('act', 'Late') + ' ' : ''}</span>${j.task_id ? '<a class="sm" href="/admin/tasks">In Tasks</a>' : j.done ? '' : `<button class="lk" type="submit" formaction="${href}/totask" name="i" value="${i}">Send to Tasks<span class="sr">: ${esc(j.title)}</span></button>`}`)}</section>` : '');
const kitPart = (p, href) => (p.kit.length ? `<section class="panel"><h2>Kit list</h2>${ticks('kit', href, p.kit, (k) => struck(k, k.text))}</section>` : '');
const ask = (p, href) => (p.questions.length ? `<section class="panel" id="questions"><h2>${openQ(p) ? `Still to sort out (${openQ(p)})` : 'All sorted'}</h2>${ticks('questions', href, p.questions, (q) => `${struck(q, q.text)}${q.answer ? `<br><span class="sm">${esc(q.answer)}</span>` : ''}`)}</section>` : '');
const extras = (p) => `${p.notes ? `<section class="panel"><h2>Notes</h2><div style="white-space:pre-wrap;line-height:1.5;overflow-wrap:anywhere">${esc(p.notes)}</div></section>` : ''}${p.links.length ? `<section class="panel"><h2>Links</h2>${p.links.map((l) => `<div style="padding:4px 0">${webLink(l.url, l.name || l.url)}</div>`).join('')}</section>` : ''}`;
const tools = (href, r) => `<div class="ebar"><a class="btn i i-edit" href="${href}?edit=1">Edit the plan</a><button class="btn2 i i-print" type="button" onclick="print()">Print</button>${r && r.before ? `<form method="post" action="${href}/undo" style="margin:0"><button class="btn2">Undo the last change</button></form>` : ''}</div>`;
const saidNote = (url) => ({ 1: 'Saved.', undo: 'Put back as it was.', task: 'Sent to Tasks. Ticking it off here ticks it off there too.', loaded: 'Loaded.' }[url.searchParams.get('saved')] || '');
const banner = (url) => (saidNote(url) ? `<div class="note" role="status" style="background:#dfe7d8">${saidNote(url)}</div>` : '');

function moneyPart(p, real) {
  const s = sums(p); if (!p.tickets.length && !p.costs.length) return '';
  const per = (c) => (c.per === 'event' ? exact(c.amount) : c.per === 'ticket' ? `${exact(c.amount)} a ticket` : `${c.amount}% of the price`), many = p.tickets.length > 1;
  return `<section class="panel"><h2>Money</h2>${p.tickets.length ? table([['Ticket'], ['Price, with IVA', 'n'], ['Hope to sell', 'n']], p.tickets.map((t) => ({ cells: [`<b>${esc(t.name)}</b>${t.includes ? `<span class="sub">${esc(t.includes)}</span>` : ''}`, t.price ? exact(t.price) : 'Not set', t.expected || '']}))) : '<p class="lead">No ticket price yet.</p>'}
${s.any ? `<dl class="pdl" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin:16px 0"><div><dt>Breaks even at</dt><dd><b>${evenSay(s, p)}</b></dd></div>${s.skips ? `<div><dt>Without the extras we could skip</dt><dd><b>${evenSay(s, p, s.evenMin)}</b></dd></div>` : ''}${p.places ? `<div><dt>Half full, ${Math.round(p.places / 2)} people</dt><dd><b>${red(s.half)}</b></dd></div><div><dt>Full, ${p.places} people</dt><dd><b>${red(s.full)}</b></dd></div>` : ''}<div><dt>Each ticket leaves</dt><dd><b>${money(s.left, 2)}</b></dd></div></dl>${s.tickets.length > 1 ? `<p class="sm" style="margin:0 0 14px">${s.tickets.map((t) => `If everyone bought “${esc(t.name)}”, it breaks even at ${t.left > 0 ? Math.ceil(s.set / t.left - 1e-9) : 'no number of'} tickets.`).join(' ')}</p>` : ''}` : ''}
${p.costs.length ? table([['Cost, before IVA'], ['Amount', 'n']], [...p.costs.map((c) => ({ cells: [`<b>${esc(c.name)}</b>${c.could_skip ? ' ' + pill('info', 'Could skip') : ''}${c.only_ticket || c.note ? `<span class="sub">${esc([c.only_ticket && `Only for ${c.only_ticket}`, c.note].filter(Boolean).join('. '))}</span>` : ''}`, per(c)] })), { cls: 'tot', cells: ['Set costs, however many come', money(s.set)] }]) : ''}
<p class="sm" style="margin:10px 0 0">Results are before IVA, taking ${p.iva_rate}% off each ticket.${many ? ' They assume tickets sell in the mix you hope for.' : ''} Jordan’s time isn’t counted.</p>${real}</section>`;
}

function viewPage({ e, p, r, real, shared }) {
  const href = `/admin/events/${e.id}/plan`;
  if (!r) return `<section class="panel"><h2>No plan yet</h2><p style="margin:0 0 14px">Write down the feel, the timetable, who’s involved, tickets and costs. La Casera works out how many tickets it takes to break even. Nothing here shows on the website.</p><div class="ebar"><a class="btn" href="${href}?edit=1">Start the plan</a><a class="btn2" href="/admin/events/plans">Load plans from a file</a></div></section>`;
  let day = null;
  const tt = p.timetable.length ? `<section class="panel"><h2>Timetable</h2><ol class="tt">${p.timetable.map((x) => { const h = x.day && x.day !== day ? `<span class="day">${esc(x.day)}</span>` : ''; day = x.day || day; return `${h ? `<li style="display:block;border:0;padding:0">${h}</li>` : ''}<li><b>${esc(x.time)}</b><span>${esc(x.what)}${x.who ? `<span class="sm"> · ${esc(x.who)}</span>` : ''}</span></li>`; }).join('')}</ol></section>` : '';
  const people = `<section class="panel"><h2>People</h2>${p.people.length ? table([['Who'], ['Status'], ['Pay']], p.people.map((x) => ({ cells: [`<b>${esc(x.name || 'Nobody yet')}</b><span class="sub">${esc([x.role, x.notes].filter(Boolean).join('. '))}</span>`, x.name ? pill(PEOPLE.find((s) => s[0] === x.status)[2], PEOPLE.find((s) => s[0] === x.status)[1]) : pill('act', 'To find'), esc(x.pay)] }))) : '<p class="lead" style="margin:0">Nobody added yet.</p>'}<p style="margin:10px 0 0"><a href="/admin/people?event=${encodeURIComponent(e.title_en)}">See People linked to this event</a></p></section>`;
  const words = WORDS.some(([k]) => p[k]);
  return `<div class="plan"><div>${words ? `<section class="panel"><h2>The idea</h2>${wordsPart(p)}</section>` : ''}${tt}${people}${kitPart(p, href)}${extras(p)}</div><div>${ask(p, href)}${jobsPart(p, href)}${moneyPart(p, real)}${shared}</div></div>`;
}

// ---------- Changing a plan ----------
const opt = (list, v) => list.map(([k, l]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(l)}</option>`).join('');
const inp = (n, v, l, more = '') => `<input name="${n}" value="${esc(v ?? '')}" aria-label="${esc(l)}" placeholder="${esc(l)}"${more}>`;
const area = (l, k, v, n) => `<label class="w">${esc(l)}<textarea name="${k}" rows="${n}">${esc(v)}</textarea></label>`;
// Tick boxes send their row's number, so an unticked one can't shift the others.
const ROWS = {
  time: (x = {}) => `${inp('t_day', x.day, 'Day')}${inp('t_time', x.time, 'Time')}${inp('t_what', x.what, 'What happens')}${inp('t_who', x.who, 'Who')}`,
  people: (x = {}) => `${inp('p_name', x.name, 'Name')}${inp('p_role', x.role, 'Role')}<select name="p_status" aria-label="Status">${opt(PEOPLE, x.status || 'idea')}</select>${inp('p_pay', x.pay, 'Pay, in words')}${inp('p_notes', x.notes, 'Notes')}`,
  tick: (x = {}) => `${inp('k_name', x.name, 'Ticket')}${inp('k_price', x.price || '', 'Price, with IVA', ' inputmode="decimal"')}${inp('k_includes', x.includes, 'What it includes')}${inp('k_expected', x.expected || '', 'Hope to sell', ' inputmode="numeric"')}`,
  cost: (x = {}, i = 0) => `${inp('c_name', x.name, 'Cost')}${inp('c_amount', x.amount || '', 'Amount', ' inputmode="decimal"')}<select name="c_per" aria-label="How it’s counted">${opt(PER, x.per || 'event')}</select>${inp('c_only', x.only_ticket, 'Only for this ticket')}<input type="checkbox" name="c_skip" value="${i}"${x.could_skip ? ' checked' : ''} aria-label="Could skip" title="Could skip">${inp('c_note', x.note, 'Note')}`,
  ask: (x = {}, i = 0) => `<input type="checkbox" name="q_done" value="${i}"${x.done ? ' checked' : ''} aria-label="Sorted" title="Sorted">${inp('q_text', x.text, 'Question or thing to sort out')}${inp('q_answer', x.answer, 'Answer')}`,
  job: (x = {}, i = 0) => `<input type="checkbox" name="j_done" value="${i}"${x.done ? ' checked' : ''} aria-label="Done" title="Done">${inp('j_title', x.title, 'Job')}<input type="date" name="j_due" value="${esc(x.due_on || '')}" aria-label="By when"><input type="hidden" name="j_task" value="${x.task_id || ''}">`,
  kit: (x = {}, i = 0) => `<input type="checkbox" name="h_done" value="${i}"${x.done ? ' checked' : ''} aria-label="Ready" title="Ready">${inp('h_text', x.text, 'Thing to have ready')}`,
  link: (x = {}) => `${inp('l_name', x.name, 'Name')}${inp('l_url', x.url, 'Link, starting https://')}`,
};
const rowsPart = (k, heads, list, add) => `<div class="rows" data-rows="${k}"><div class="rw hd r-${k}">${heads.map((h) => `<span>${esc(h)}</span>`).join('')}</div>${[...list, {}].map((x, i) => `<div class="rw r-${k}">${ROWS[k](x, i)}</div>`).join('')}</div><div class="w"><button class="btn2 i i-plus" type="button" data-more="${k}">${esc(add)}</button></div>`;
function editForm(p, href, isSeries) {
  return `<form class="ef" id="epf" method="post" action="${href}"><fieldset><legend>The idea</legend>${(isSeries ? WORDS.slice(0, 3) : WORDS).map(([k, l, n]) => area(l, k, p[k], n)).join('')}</fieldset>
${isSeries ? '' : `<fieldset><legend>Timetable</legend>${rowsPart('time', ['Day, if more than one', 'Time', 'What happens', 'Who'], p.timetable, 'Add a line')}</fieldset>
<fieldset><legend>People</legend>${rowsPart('people', ['Name', 'Role', 'Status', 'Pay, in words', 'Notes'], p.people, 'Add a person')}</fieldset>
<fieldset><legend>Tickets</legend><label>Places<input name="places" value="${p.places || ''}" inputmode="numeric"></label><label>IVA in the ticket price, %<input name="iva_rate" value="${p.iva_rate}" inputmode="decimal"></label>${rowsPart('tick', ['Ticket', 'Price, with IVA', 'What it includes', 'Hope to sell'], p.tickets, 'Add a ticket')}</fieldset>
<fieldset><legend>Costs, before IVA</legend><p class="w enote">Tick “Could skip” for costs you could do without, like a paid cook. The plan shows the break-even with and without them.</p>${rowsPart('cost', ['Cost', 'Amount', 'Counted', 'Only for this ticket', 'Could skip', 'Note'], p.costs, 'Add a cost')}</fieldset>`}
<fieldset><legend>Still to sort out</legend>${rowsPart('ask', ['Done', 'Question or thing to sort out', 'Answer'], p.questions, 'Add a question')}</fieldset>
${isSeries ? '' : `<fieldset><legend>Jobs</legend>${rowsPart('job', ['Done', 'Job', 'By when'], p.jobs, 'Add a job')}</fieldset>
<fieldset><legend>Kit list</legend>${rowsPart('kit', ['Ready', 'Thing to have ready'], p.kit, 'Add a thing')}</fieldset>`}
<fieldset><legend>Notes and links</legend>${area('Notes', 'notes', p.notes, 5)}${rowsPart('link', ['Name', 'Link'], p.links, 'Add a link')}</fieldset>
<div id="ep-bar"><span id="ep-say"></span><a href="${href}" style="color:#fff;margin-left:auto">Cancel</a><button class="btn" style="margin-left:0">Save the plan</button></div></form>
<script>var __name=function(f){return f};var sums=${sums.toString().replace(/<\//g, '<\\/')};${EDIT_JS}</script>`;
}
// Runs in the browser. No backticks or dollar-braces in here: it sits inside a template string.
const EDIT_JS = String.raw`(function(){
var f=document.getElementById('epf'),dirty=false;
var v=function(n){return [].map.call(f.querySelectorAll('[name='+n+']'),function(x){return x})},N=function(s){s=String(s||'').replace(/[€%\s]/g,'');s=/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)?s.replace(/,/g,''):s.replace(',','.');var n=Number(s);return isFinite(n)&&n>0?n:0};
var eur=function(n){var a=Math.round(Math.abs(n)).toLocaleString('en-GB');return (Math.round(n)<0?'−':'')+'€'+a};
function say(){var out=document.getElementById('ep-say');if(!f.elements.places){out.textContent='';return}
var kn=v('k_name'),kp=v('k_price'),kx=v('k_expected'),cn=v('c_amount'),cp=v('c_per'),co=v('c_only'),cs=v('c_skip'),pl=Math.round(N(f.elements.places.value));
var p={places:pl,iva_rate:N(f.elements.iva_rate.value),tickets:kp.map(function(x,i){return {name:kn[i].value.trim()||'Ticket',price:N(x.value),expected:Math.round(N(kx[i].value))}}),costs:cn.map(function(x,i){return {amount:N(x.value),per:cp[i].value,only_ticket:co[i].value.trim(),could_skip:cs[i].checked}})},s=sums(p);
var names=p.tickets.filter(function(t){return t.price}).map(function(t){return t.name});co.forEach(function(x){var bad=x.value.trim()&&names.indexOf(x.value.trim())<0;x.style.borderColor=bad?'#A73E46':'';x.title=bad?'No ticket has this name':''});
out.innerHTML=s.any?'Breaks even at <b>'+(s.even===null?'never':s.even)+'</b>'+(s.skips?', or <b>'+(s.evenMin===null?'never':s.evenMin)+'</b> without the extras':'')+(pl?'. Half full <b>'+eur(s.half)+'</b>, full <b>'+eur(s.full)+'</b>':''):'Add a ticket price to see the break-even'}
f.addEventListener('input',function(){dirty=true;say()});f.addEventListener('change',say);f.addEventListener('submit',function(){dirty=false});
addEventListener('beforeunload',function(e){if(dirty)e.preventDefault()});
document.addEventListener('click',function(e){var b=e.target.closest('[data-more]');if(!b)return;var box=f.querySelector('[data-rows='+b.dataset.more+']'),last=box.lastElementChild,n=last.cloneNode(true);
[].forEach.call(n.querySelectorAll('input,select'),function(x){if(x.type==='checkbox'){x.checked=false;x.value=Number(x.value)+1}else if(x.tagName==='SELECT')x.selectedIndex=0;else{x.value='';x.style.borderColor=''}});box.appendChild(n);n.querySelector('input:not([type=checkbox])').focus()});
say()})();`;

function fromForm(f) {
  const g = (n) => f.getAll(n).map(String), at = (a, i) => a[i] || '';
  const col = (first, make) => g(first).map((_, i) => make(i));
  const [td, tm, tw, th] = ['t_day', 't_time', 't_what', 't_who'].map(g), [pn, pr, ps, pp, po] = ['p_name', 'p_role', 'p_status', 'p_pay', 'p_notes'].map(g), [kn, kp, ki, kx] = ['k_name', 'k_price', 'k_includes', 'k_expected'].map(g), [cn, ca, cp, co, ct] = ['c_name', 'c_amount', 'c_per', 'c_only', 'c_note'].map(g), [qt, qa] = ['q_text', 'q_answer'].map(g), [ln, lu] = ['l_name', 'l_url'].map(g);
  const skip = new Set(g('c_skip')), done = new Set(g('q_done')), [jt, jd, jk] = ['j_title', 'j_due', 'j_task'].map(g), jDone = new Set(g('j_done')), kDone = new Set(g('h_done'));
  return clean({ ...Object.fromEntries([...WORDS.map(([k]) => k), 'notes', 'places', 'iva_rate'].map((k) => [k, f.get(k)])),
    timetable: col('t_what', (i) => ({ day: at(td, i), time: at(tm, i), what: at(tw, i), who: at(th, i) })), people: col('p_name', (i) => ({ name: at(pn, i), role: at(pr, i), status: at(ps, i), pay: at(pp, i), notes: at(po, i) })),
    tickets: col('k_name', (i) => ({ name: at(kn, i), price: at(kp, i), includes: at(ki, i), expected: at(kx, i) })), costs: col('c_name', (i) => ({ name: at(cn, i), amount: at(ca, i), per: at(cp, i), only_ticket: at(co, i), could_skip: skip.has(String(i)), note: at(ct, i) })),
    questions: col('q_text', (i) => ({ text: at(qt, i), answer: at(qa, i), done: done.has(String(i)) })), jobs: col('j_title', (i) => ({ title: at(jt, i), due_on: at(jd, i), done: jDone.has(String(i)), task_id: at(jk, i) })), kit: col('h_text', (i) => ({ text: g('h_text')[i], done: kDone.has(String(i)) })),
    links: col('l_url', (i) => ({ name: at(ln, i), url: at(lu, i) })) });
}
const saveSql = (env, key, p) => env.DB.prepare("INSERT INTO event_plans (key, data) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET before = event_plans.data, data = excluded.data, updated_at = datetime('now')").bind(key, JSON.stringify(p));

async function savePost({ env, request, key, href, sub, name }) {
  const r = await one(env, 'SELECT * FROM event_plans WHERE key = ?', key);
  if (sub === 'undo') { if (r && r.before) await env.DB.prepare("UPDATE event_plans SET data = before, before = data, updated_at = datetime('now') WHERE key = ?").bind(key).run(); return redirect(href + '?saved=undo'); }
  const f = await request.formData();
  const keep = (p) => env.DB.prepare("UPDATE event_plans SET data = ?, updated_at = datetime('now') WHERE key = ?").bind(JSON.stringify(p), key);
  if (sub === 'totask') {
    const p = r && clean(parse(r.data, {})), j = p && p.jobs[Number(f.get('i'))];
    if (j && !j.task_id) { const t = await env.DB.prepare('INSERT INTO tasks (title, due_on, source_ref) VALUES (?, ?, ?) RETURNING id').bind(`${name}: ${j.title}`, j.due_on || null, `event:${key}`).first(); j.task_id = t.id; await keep(p).run(); }
    return redirect(href + '?saved=task#jobs');
  }
  // Ticking something off is a small change, so it doesn't use up the Undo.
  if (sub === 'ticks') { if (r) { const p = clean(parse(r.data, {})), on = new Set(f.getAll('q').map(String)), part = ['jobs', 'kit'].includes(f.get('part')) ? f.get('part') : 'questions'; p[part].forEach((q, i) => { q.done = on.has(String(i)); }); await env.DB.batch([keep(p), ...(part === 'jobs' ? p.jobs.filter((j) => j.task_id).map((j) => env.DB.prepare("UPDATE tasks SET done = ?1, done_on = CASE WHEN ?1 = 1 THEN COALESCE(done_on, date('now')) END WHERE id = ?2 AND done <> ?1").bind(j.done ? 1 : 0, j.task_id)) : [])]); } return redirect(href); }
  await saveSql(env, key, fromForm(f)).run();
  return redirect(href + '?saved=1');
}

// ---------- Pages ----------
export async function eventPlanPage({ env, request, url, parts, method, email, layout, css }) {
  const e = await one(env, 'SELECT * FROM events WHERE id = ?', Number(parts[2])), href = `/admin/events/${parts[2]}/plan`;
  if (!e) return html('Not found', 404);
  if (method === 'POST') return savePost({ env, request, key: String(e.id), href, sub: parts[4], name: e.title_en });
  const r = await one(env, 'SELECT * FROM event_plans WHERE key = ?', String(e.id)), p = clean(r ? parse(r.data, {}) : { iva_rate: 21 }), edit = url.searchParams.get('edit') === '1';
  let real = '', shared = '';
  // A job ticked off in Tasks shows as done here, and one deleted there can be sent again.
  if (p.jobs.some((j) => j.task_id)) { const T = new Map((await all(env, 'SELECT id, done FROM tasks WHERE id IN (SELECT value FROM json_each(?))', JSON.stringify(p.jobs.map((j) => j.task_id || 0)))).map((t) => [t.id, t.done])); for (const j of p.jobs) if (j.task_id) { if (T.has(j.task_id)) j.done = !!T.get(j.task_id); else delete j.task_id; } }
  if (!edit) {
    const m = await one(env, "SELECT sum(CASE WHEN direction = 'in' THEN amount_eur - COALESCE(iva_eur, 0) ELSE 0 END) AS i, sum(CASE WHEN direction = 'out' THEN amount_eur - COALESCE(iva_eur, 0) ELSE 0 END) AS o, count(*) AS n FROM money WHERE event_id = ? AND type = 'normal'", e.id);
    if (m && m.n) real = `<p style="margin:12px 0 0"><b>So far in Finances:</b> ${money(m.i)} in, ${money(m.o)} out. <a href="/admin/finances/lines?event=${e.id}">See the lines</a></p>`;
    const s = e.series && await one(env, 'SELECT data FROM event_plans WHERE key = ?', seriesKey(e.series)), q = s ? clean(parse(s.data, {})) : null;
    if (e.series) shared = `<section class="panel"><h2>${esc(e.series)}</h2>${q && q.feel ? `<div style="white-space:pre-wrap;line-height:1.5">${esc(q.feel)}</div>` : ''}<p style="margin:10px 0 0"><a href="${esc(seriesHref(e.series))}">Compare the whole series${q && openQ(q) ? `, with ${plural(openQ(q), 'thing')} to sort out` : ''}</a></p></section>`;
  }
  return layout(`${e.title_en}: plan`, 'events', email, `<style>${css}</style>${CSS}${backLink('/admin/events', 'All events')}${eventTabs(e.id, 'plan')}
<div class="top"><div><h1>${esc(e.title_en)}</h1><p class="lead">${esc(eventDates(e) || 'No date yet')}. Only you see this plan.${r ? ` Changed ${dmy(r.updated_at)}.` : ''}</p></div>${r && !edit ? tools(href, r) : ''}</div>${banner(url)}
${edit ? editForm(p, href) : viewPage({ e, p, r, real, shared })}`);
}

export async function seriesPage({ env, request, url, parts, method, email, layout, css }) {
  let name; try { name = decodeURIComponent(parts[3] || ''); } catch (e) { name = ''; }
  const evs = await all(env, "SELECT * FROM events WHERE series = ? ORDER BY COALESCE(starts_on, '9999'), id", name), href = seriesHref(name);
  if (!name || !evs.length) return html('Not found', 404);
  if (method === 'POST') return savePost({ env, request, key: seriesKey(name), href, sub: parts[4], name });
  const r = await one(env, 'SELECT * FROM event_plans WHERE key = ?', seriesKey(name)), p = clean(r ? parse(r.data, {}) : {});
  if (url.searchParams.get('edit') === '1') return layout(name, 'events', email, `<style>${css}</style>${CSS}${backLink(href, name)}<div class="top"><div><h1>${esc(name)}</h1><p class="lead">What they all share.</p></div></div>${editForm(p, href, true)}`);
  const plans = new Map((await all(env, "SELECT key, data FROM event_plans WHERE key NOT LIKE 'series:%'")).map((x) => [Number(x.key), clean(parse(x.data, {}))]));
  const L = evs.map((e) => { const q = plans.get(e.id); return { e, q, s: q && sums(q), on: e.status !== 'cancelled' && e.status !== 'past' }; }), T = L.filter((x) => x.on && x.s && x.s.any && x.q.places), tot = (k) => T.reduce((a, x) => a + x.s[k], 0);
  const who = (q) => q.people.filter((x) => /teach|lead|host/i.test(x.role)).map((x) => x.name || 'Nobody yet').join(', ') || 'Nobody yet';
  const rows = L.map(({ e, q, s }) => ({ pop: e.id, cells: [`${rowLink(e.id, `/admin/events/${e.id}/plan`, e.title_en)}<span class="sub">${esc(eventDates(e))}</span>`, q ? esc(who(q)) : 'No plan yet', q ? q.tickets.filter((t) => t.price).map((t) => exact(t.price)).join(' or ') : '', q ? q.places || '' : '', s && s.any ? evenSay(s, q).replace(/ tickets?/, '') : '', s && s.any && s.skips ? evenSay(s, q, s.evenMin).replace(/ tickets?/, '') : '', s && s.any && q.places ? red(s.half) : '', s && s.any && q.places ? `<b>${red(s.full)}</b>` : ''] }));
  if (T.length > 1) rows.push({ cls: 'tot', cells: ['All together', '', '', '', '', '', red(tot('half')), red(tot('full'))] });
  const pops = L.map(({ e, q, s }) => popup({ id: e.id, title: e.title_en, sub: eventDates(e), wide: true, href: `/admin/events/${e.id}/plan`, open: q ? 'Open the plan' : 'Start the plan', rows: q ? [['Teacher', esc(who(q))], ['Tickets', q.tickets.map((t) => `${esc(t.name)}, ${t.price ? exact(t.price) : 'no price yet'}`).join('<br>')], ['Places', q.places || ''], ['Breaks even at', esc(evenSay(s, q))], ['Without the extras', s.skips ? esc(evenSay(s, q, s.evenMin)) : ''], ['Half full', s.any && q.places ? red(s.half) : ''], ['Full', s.any && q.places ? red(s.full) : ''], ['Set costs', money(s.set)]] : [], body: q ? `${q.feel ? `<div class="txt">${esc(q.feel)}</div>` : ''}${openQ(q) ? `<div><h3>Still to sort out</h3><ul style="margin:0;padding-left:20px">${q.questions.filter((x) => !x.done).map((x) => `<li>${esc(x.text)}</li>`).join('')}</ul></div>` : ''}` : '<p style="margin:0">Nothing written yet.</p>' })).join('');
  return layout(name, 'events', email, `<style>${css}</style>${CSS}${backLink('/admin/events', 'All events')}
<div class="top"><div><h1>${esc(name)}</h1><p class="lead">The events side by side, and what they share. Only you see this.</p></div>${tools(href, r)}</div>${banner(url)}
<section class="panel">${table([['Event'], ['Teacher'], ['Ticket'], ['Places', 'n'], ['Break even', 'n'], ['Without extras', 'n'], ['Half full', 'n'], ['Full', 'n']], rows)}<p class="sm" style="margin:10px 0 0">What’s left is before IVA. “Without extras” leaves out costs marked Could skip. Cancelled and past events aren’t in the total.</p></section>
<div class="plan"><div>${wordsPart(p) === '<dl class="pdl"></dl>' ? '' : `<section class="panel"><h2>What they share</h2>${wordsPart(p)}</section>`}${extras(p)}</div><div>${ask(p, href)}</div></div>${pops}`);
}

export async function plansPage({ env, request, url, method, email, layout }) {
  if (method === 'POST') {
    const f = await request.formData(), file = f.get('file'), d = parse(file && file.text ? await file.text() : '', null), over = f.get('replace') === '1', bad = (m) => redirect('/admin/events/plans?err=' + encodeURIComponent(m));
    if (!d || d.type !== 'event_plans' || !(Array.isArray(d.plans) || Array.isArray(d.series))) return bad('That isn’t an event plans file. It should be the one from the Events chat, ending in .json.');
    const evs = await all(env, 'SELECT id, title_en, series, status FROM events'), have = new Set((await all(env, 'SELECT key FROM event_plans')).map((x) => x.key)), go = new Map(), none = [], kept = [], low = (s) => String(s || '').trim().toLowerCase();
    for (const x of (d.plans || []).slice(0, 100)) {
      if (!x || typeof x !== 'object') continue;
      const fits = evs.filter((e) => (x.event_id ? e.id === Number(x.event_id) : low(e.title_en) === low(x.event))), e = fits.find((y) => y.status !== 'past' && y.status !== 'cancelled') || fits[0];
      if (!e) none.push(str(x.event, 80) || 'one with no name'); else if (have.has(String(e.id)) && !over) kept.push(e.title_en); else go.set(String(e.id), clean(x));
    }
    for (const x of (d.series || []).slice(0, 30)) { const e = x && evs.find((y) => y.series && low(y.series) === low(x.series)); if (!e) none.push(str(x && x.series, 80) || 'a series with no name'); else if (have.has(seriesKey(e.series)) && !over) kept.push(e.series); else go.set(seriesKey(e.series), clean(x)); }
    if (go.size) await env.DB.batch([...go].map(([k, p]) => saveSql(env, k, p)));
    return redirect('/admin/events/plans?' + new URLSearchParams({ in: go.size, none: none.join(', ').slice(0, 600), kept: kept.join(', ').slice(0, 600) }));
  }
  const g = (k) => url.searchParams.get(k) || '', [evs, plans] = await Promise.all([all(env, "SELECT * FROM events WHERE COALESCE(status, '') NOT IN ('past', 'cancelled') ORDER BY COALESCE(starts_on, '9999'), id"), all(env, 'SELECT key, data, updated_at FROM event_plans')]);
  const by = new Map(plans.map((x) => [x.key, x])), series = [...new Set(evs.map((e) => e.series).filter(Boolean))];
  const line = (key, href, name, sub) => { const r = by.get(key), p = r && clean(parse(r.data, {})), s = p && sums(p); return { cells: [`<a class="rowlink" href="${esc(href)}">${esc(name)}</a>${sub ? `<span class="sub">${esc(sub)}</span>` : ''}`, r ? pill('good', 'Has a plan') : pill('off', 'No plan yet'), s && s.any ? esc(evenSay(s, p)) : '', p && openQ(p) ? String(openQ(p)) : '', p && late(p) ? pill('act', `${late(p)} late`) : '', r ? dmy(r.updated_at) : ''] }; };
  return layout('Event plans', 'event_plans', email, `${CSS}<div class="top"><div><h1>Event plans</h1><p class="lead">The feel, timetable, people, tickets and costs of each event. Only you see these, never the website.</p></div></div>
${g('err') ? `<div class="note" role="alert" style="background:#f3d6d8">${esc(g('err'))}</div>` : ''}${g('in') ? `<div class="note" role="status" style="background:#dfe7d8">${plural(Number(g('in')) || 0, 'plan')} loaded.${g('kept') ? ` Already had one, so left alone: ${esc(g('kept'))}.` : ''}${g('none') ? ` <b>No event with this name:</b> ${esc(g('none'))}.` : ''}</div>` : ''}
${series.length ? `<section class="panel"><h2>Series</h2>${table([['Series'], ['Plan'], ['Break even'], ['To sort out', 'n'], ['Jobs'], ['Changed']], series.map((s) => line(seriesKey(s), seriesHref(s), s, `${plural(evs.filter((e) => e.series === s).length, 'event')}, side by side`)))}</section>` : ''}
<section class="panel"><h2>Events</h2>${table([['Event'], ['Plan'], ['Break even'], ['To sort out', 'n'], ['Jobs'], ['Changed']], evs.map((e) => line(String(e.id), `/admin/events/${e.id}/plan`, e.title_en || 'No name', eventDates(e))))}</section>
<section class="panel"><h2>Load plans from a file</h2><form method="post" action="/admin/events/plans" enctype="multipart/form-data" style="display:flex;gap:10px 14px;flex-wrap:wrap;align-items:center;margin:0"><input type="file" name="file" accept=".json,application/json" required aria-label="Event plans file"><button class="btn2 i i-upload">Load it</button><label style="display:flex;gap:6px;align-items:center;font-size:14px"><input type="checkbox" name="replace" value="1"> Replace plans that are already here</label></form></section>`);
}
