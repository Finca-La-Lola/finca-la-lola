// Warns when bookings, holds and events fall on the same nights. It only warns: nothing is stopped or changed.
import { esc } from './lib.js';
import { pill } from './ui.js';

const DAY = 86400000, isDate = (s) => /^\d{4}-\d\d-\d\d$/.test(s || '');
const next = (d) => new Date(Date.parse(d + 'T12:00:00Z') + DAY).toISOString().slice(0, 10);
const short = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
// These don't fill the place, so they can sit beside each other.
const SHARES = ['stay', 'flexible_retreat', 'other'];
const PLAIN = new Set(['retreat', 'retreats', 'event', 'events', 'weekend', 'finca', 'booking', 'spring', 'summer', 'autumn', 'winter', 'yoga', 'with', 'week', 'dates', 'hire', 'venue', 'private', 'family', 'group', 'partner']);
const words = (s) => new Set(String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z]+/).filter((w) => w.length > 3 && !PLAIN.has(w)));
// from is the first night, to is the day after the last one, so one group can leave on the day the next arrives.
export const spanOf = (from, to, lastDay) => (!isDate(from) ? null : { from, to: isDate(to) && to > from ? (lastDay ? next(to) : to) : next(from) });
const meets = (a, b) => a.from < b.to && b.from < a.to;
// The same thing kept in both Events and Bookings, such as a retreat with its own page on the website.
const same = (a, b) => (a.type === b.type ? false : a.from === b.from && [...words(a.names)].some((w) => words(b.names).has(w)));
const clash = (a, b) => meets(a, b) && !(SHARES.includes(a.kind) && SHARES.includes(b.kind)) && !(a.type === 'event' && a.kind === 'day_event' && SHARES.includes(b.kind)) && !(b.type === 'event' && b.kind === 'day_event' && SHARES.includes(a.kind)) && !same(a, b);

// Everything still to come that takes up the place. Holistic Holidays are a whole season of stays, so they are left out.
export async function taken(env, from = new Date().toISOString().slice(0, 10)) {
  const all = async (sql) => (await env.DB.prepare(sql).bind(from).all()).results;
  const [bookings, events] = await Promise.all([
    all("SELECT b.id, b.title, b.kind, b.status, b.start_date, b.end_date, b.organisation, b.enquiry_id, p.name AS who FROM bookings b LEFT JOIN people p ON p.id = b.person_id WHERE COALESCE(b.status, '') NOT IN ('cancelled', 'completed') AND COALESCE(b.end_date, b.start_date) >= ?"),
    all("SELECT id, title_en, who, kind, status, starts_on, ends_on, date_note FROM events WHERE kind <> 'holistic_holiday' AND COALESCE(status, '') NOT IN ('idea', 'on hold', 'past', 'cancelled') AND COALESCE(ends_on, starts_on) >= ?"),
  ]);
  return [
    ...bookings.map((b) => ({ type: 'booking', id: b.id, kind: b.kind, title: b.title || b.who || 'A booking', names: [b.title, b.who, b.organisation].join(' '), enquiry: b.enquiry_id, hold: b.status === 'provisional', href: `/admin/bookings/${b.id}`, end: b.end_date, ...spanOf(b.start_date, b.end_date) })),
    ...events.map((e) => ({ type: 'event', id: e.id, kind: e.kind, title: e.title_en, names: [e.title_en, e.who].join(' '), tbc: /confirm/i.test(e.date_note || '') || e.status === 'planned', href: `/admin/events/${e.id}`, end: e.ends_on, ...spanOf(e.starts_on, e.ends_on, e.kind !== 'retreat') })),
  ].filter((x) => x.from).sort((a, b) => a.from.localeCompare(b.from));
}
// What gets in the way of one thing. self: { type, id, kind, names, from, to, enquiry }.
export const inTheWay = (list, self) => (!self || !self.from ? [] : list.filter((x) => !(x.type === self.type && x.id === self.id) && !(self.enquiry && x.enquiry === self.enquiry) && clash({ names: '', ...self }, x)));
export const pairs = (list) => list.flatMap((a, i) => list.slice(i + 1).filter((b) => clash(a, b)).map((b) => [a, b]));

const about = (x) => [x.end && x.end !== x.from ? `${short(x.from)} to ${short(x.end)}` : short(x.from), x.type === 'event' ? (x.tbc ? 'event, not confirmed' : 'event') : x.hold ? 'provisional hold' : 'booked'].join(', ');
const link = (x) => `<a href="${x.href}">${esc(x.title)}</a> (${esc(about(x))})`;
export const clashPill = () => pill('act', 'Clash');
export const clashLinks = (list) => list.map(link).join(', ');
export const clashNote = (list) => (list.length ? `<div class="note" role="status"><b>These dates overlap:</b> ${clashLinks(list)}. Check before you confirm.</div>` : '');
// Every overlap still to come, for the Bookings page and the Calendar.
export const clashList = (found) => (found.length ? `<div class="note"><b>${found.length === 1 ? '1 clash' : `${found.length} clashes`} to look at</b><ul style="margin:6px 0 0;padding-left:20px;line-height:1.6">${found.map(([a, b]) => `<li>${link(a)} and ${link(b)}</li>`).join('')}</ul></div>` : '');
