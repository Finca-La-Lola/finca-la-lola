// The Events list: photo, dates, status and a link to each event's page. Adding and editing use the shared form in admin.js.
import { esc, redirect } from './lib.js';
import { dmy, pill, popup, rowAttrs, rowLink, webLink } from './ui.js';
import { planNotes } from './event-plans.js';
import { typeIcon } from './icons.js';

// [stored word, label, colour]
export const EVENT_STATUS = [['idea', 'Idea', 'off'], ['planned', 'Planned', 'wait'], ['confirmed', 'Confirmed', 'good'], ['on hold', 'On hold', 'off'], ['past', 'Past', 'info'], ['cancelled', 'Cancelled', 'act']];
// Events with these statuses are left out of the website's lists, even when "Show on the website" is on.
const OFF_SITE = ['idea', 'on hold', 'past'];
export const offSite = (e) => OFF_SITE.includes(e.status || '');
export const OFF_SITE_SQL = OFF_SITE.map((s) => `'${s}'`).join(',');

export const EVENT_KINDS = { festival: 'Festival', retreat: 'Retreat', holistic_holiday: 'Holistic Holidays', day_event: 'Day event', private: 'Private' };
const tone = (s) => (EVENT_STATUS.find((x) => x[0] === s) || ['', '', 'off'])[2];
// "22 to 23 May 2027", or the words when there are no dates.
export function eventDates(e) {
  const a = dmy(e.starts_on), b = dmy(e.ends_on);
  if (!a) return e.date_note || '';
  if (!b || a === b) return a;
  const [d1, m1, y1] = a.split(' '), [, m2, y2] = b.split(' ');
  return y1 !== y2 ? `${a} to ${b}` : m1 !== m2 ? `${d1} ${m1} to ${b}` : `${d1} to ${b}`;
}
const statusSelect = (e, cls) => `<select name="status"${cls ? ` class="hp ${tone(e.status)}"` : ''} aria-label="Status of ${esc(e.title_en)}">${EVENT_STATUS.some((x) => x[0] === e.status) ? '' : `<option value="" selected>${esc(e.status || 'Not set')}</option>`}${EVENT_STATUS.map(([k, l]) => `<option value="${k}"${k === e.status ? ' selected' : ''}>${l}</option>`).join('')}</select>`;

export async function saveEventStatus(env, id, form) {
  const s = String(form.get('status') || '');
  if (EVENT_STATUS.some((x) => x[0] === s)) await env.DB.prepare('UPDATE events SET status = ? WHERE id = ?').bind(s, id).run();
  return redirect('/admin/events');
}

export async function eventsPage(env, email, url, layout) {
  const only = url.searchParams.get('check') === '1';
  const { results: all } = await env.DB.prepare("SELECT * FROM events ORDER BY COALESCE(starts_on, '9999'), id").all();
  const pages = new Map((await env.DB.prepare('SELECT slug, status FROM pages').all()).results.map((p) => [p.slug, p.status]));
  const plans = await planNotes(env), planLine = (e) => { const p = plans.get(e.id); return p ? [p.any ? `Breaks even at ${p.even}` : '', p.open ? `${p.open} to sort out` : '', p.late ? `${p.late} late` : ''].filter(Boolean).join(', ') : ''; };
  const list = only ? all.filter((e) => e.check_note) : all, nCheck = all.filter((e) => e.check_note).length;
  // Its own page if it has one, or the Events page. Pages that haven't been published yet open as drafts.
  const site = (e) => {
    if (!e.is_public) return '<span class="sm">Not on website</span>';
    if (offSite(e)) return `<span class="sm">Not shown while ${esc((EVENT_STATUS.find((x) => x[0] === e.status) || [])[1] || '')}</span>`;
    const own = pages.has(e.page_slug), slug = own ? e.page_slug : 'events', draft = pages.get(slug) !== 'live';
    return `<a href="/${draft ? 'preview' : 'live'}/${esc(encodeURIComponent(slug))}" target="_blank" rel="noopener">${own ? 'Its page' : 'Events page'}<span class="sr"> for ${esc(e.title_en)}, opens in a new tab</span></a>${draft ? '<span class="sub">Draft</span>' : ''}`;
  };
  const pic = (e, cls) => `background-image:url('/media/${encodeURI(e.photo).replace(/'/g, '%27')}')" class="${cls}"`;
  const thumb = (e) => (e.photo ? `<span style="${pic(e, 'eph')} aria-hidden="true"></span>` : `<a class="eph none" href="/admin/events/${e.id}" aria-label="Add a photo to ${esc(e.title_en)}">Add photo</a>`);
  const check = (e) => (e.check_note ? `<span class="chip check" title="${esc(e.check_note)}">To check</span>` : '');
  const rows = list.map((e) => `<tr${rowAttrs(e.id)}><td><div class="evn">${thumb(e)}<div>${rowLink(e.id, `/admin/events/${e.id}`, e.title_en || 'No name')}<span class="sub">${typeIcon(e.kind)}${esc([EVENT_KINDS[e.kind] || e.kind, e.series].filter(Boolean).join(' · '))}</span></div></div></td><td>${esc(eventDates(e))}</td><td><form method="post" action="/admin/events/${e.id}" data-auto><input type="hidden" name="quick" value="1">${statusSelect(e, true)}</form></td><td>${site(e)}</td><td><a href="/admin/events/${e.id}/plan">${plans.has(e.id) ? 'See the plan' : 'Start a plan'}<span class="sr"> for ${esc(e.title_en)}</span></a>${plans.has(e.id) && plans.get(e.id).open ? `<span class="sub">${plans.get(e.id).open} to sort out</span>` : ''}${plans.has(e.id) && plans.get(e.id).late ? ' ' + pill('act', `${plans.get(e.id).late} late`) : ''}</td><td>${check(e)}</td></tr>`).join('');
  const pops = list.map((e) => popup({
    id: e.id, icon: typeIcon(e.kind), title: e.title_en || 'No name', sub: [EVENT_KINDS[e.kind] || e.kind, eventDates(e)].filter(Boolean).join(', '), pills: `${pill(tone(e.status), (EVENT_STATUS.find((x) => x[0] === e.status) || ['', e.status || 'No status'])[1])} ${check(e)}`,
    rows: [['Website', site(e)], ['Plan', `<a href="/admin/events/${e.id}/plan">${plans.has(e.id) ? 'See the plan' : 'Start a plan'}</a>${planLine(e) ? `<br>${esc(planLine(e))}` : ''}`], ['Dates on the website', esc(e.date_note)], ['With', esc(e.who)], ['Series', esc(e.series)], ['Tickets', webLink(e.ticket_url)], ['Price note', esc(e.price_note)], ['To check', esc(e.check_note)]],
    body: `${e.photo ? `<div style="${pic(e, 'ebig')} role="img" aria-label="Main photo"></div>` : ''}${e.summary_en ? `<div class="txt">${esc(e.summary_en)}</div>` : ''}
<form class="set" method="post" action="/admin/events/${e.id}" data-quick><input type="hidden" name="quick" value="1"><label>Status${statusSelect(e)}</label><div class="go" style="align-self:end"><button class="btn">Save</button><span role="status" style="font-size:13px"></span></div></form>${e.photo ? '' : `<div><a class="btn2 i i-plus" href="/admin/events/${e.id}">Add photo</a></div>`}`,
    href: `/admin/events/${e.id}`, open: 'Edit',
  })).join('');
  return layout('Events', 'events', email, `<style>
.evn{display:flex;gap:12px;align-items:center}.evn>div{min-width:0}.eph{flex:none;width:72px;height:52px;border-radius:8px;background:#e6dcc0 center/cover}
.eph.none{display:flex;align-items:center;justify-content:center;text-align:center;font-size:12px;line-height:1.2;color:#4a4a42;background:none;border:1px dashed #b9b08a;text-decoration:none;box-sizing:border-box}.eph.none:hover{background:#fff;border-color:#3B4E3E}
.ebig{height:240px;border-radius:12px;background:#e6dcc0 center/cover}.list td{vertical-align:middle}.sm{font-size:13px;color:#4a4a42}.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
</style>
<div class="top"><div><h1>Events</h1><p class="lead">Our own events, hosted retreats, Holistic Holidays seasons and day events. Click a line for the summary.</p></div><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn2" href="/admin/events${only ? '' : '?check=1'}">${only ? 'Show all' : `Only things to check (${nCheck})`}</a><a class="btn i i-plus" href="/admin/events/new">Add an event</a></div></div>
${url.searchParams.get('saved') ? '<div class="note" style="background:#dfe7d8">Saved.</div>' : ''}
<div class="panel tablebox"><table class="list"><thead><tr><th>Event</th><th>Dates</th><th>Status</th><th>Website</th><th>Plan</th><th></th></tr></thead><tbody>${rows || '<tr><td colspan="6">Nothing here yet.</td></tr>'}</tbody></table></div>${pops}`);
}
