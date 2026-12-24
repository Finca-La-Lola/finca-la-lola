// Marketing > Testimonials: what people have said about the Finca, whether they agreed to it being used, and which website pages show it.
// The website only ever shows ones with permission = yes, and only their own words (see problem()).
import { backLink, pill } from './ui.js';
import { esc, html, redirect } from './lib.js';

const PERMISSION = [['not_asked', 'Not asked'], ['asked', 'Asked'], ['yes', 'Yes'], ['no', 'No']];
const TYPES = [['leader', 'Retreat leader'], ['guest', 'Retreat guest'], ['stay', 'Stay'], ['event', 'Event'], ['teacher', 'Teacher']];
const MAIN = ['home', 'retreats', 'retreats-here', 'host', 'stay', 'events'];
const all = async (env, sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results;
const one = (env, sql, ...b) => env.DB.prepare(sql).bind(...b).first();
const text = (v, max = 500) => String(v ?? '').trim().slice(0, max) || null;
const label = (list, v) => (list.find(([k]) => k === v) || ['', ''])[1];
const opts = (list, v) => list.map(([k, l]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(l)}</option>`).join('');
const pagesOf = (t) => String(t.pages || '').split(',').filter(Boolean);
const plain = (s) => String(s || '').toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();

// The short version may leave words out (shown by … or ...), but every part of it has to be in the original.
const onlyCuts = (full, short) => plain(short).split(/\s*(?:…|\.{3}|\[…\])\s*/).map((x) => x.replace(/^["']+|[\s"'.,;:!?]+$/g, '')).filter(Boolean).every((x) => plain(full).includes(x));
const problem = (t) => (t.short_text && !onlyCuts(t.full_text, t.short_text) ? 'The short version has words that are not in the original, so it is not showing on the website.' : '');
const publicName = (t) => t.shown_as || String(t.name || '').trim().split(/\s+/)[0] || '';

// ---------- The website ----------
// The ones to show on a page, ready to print, in the language of the page.
export async function testimonialsFor(env, slug, es, photos) {
  const rows = await all(env, "SELECT * FROM testimonials WHERE permission = 'yes' AND instr(pages, ?) > 0 ORDER BY sort, id", `,${slug},`);
  return rows.filter((t) => !problem(t)).map((t) => ({
    text: ((t.lang === 'es') !== es && t.translation) || t.short_text || t.full_text,
    who: [publicName(t), t.role_or_group].filter(Boolean).join(', '),
    about: t.event_name || '',
    photo: t.photo && photos.some((m) => m.r2_key === t.photo) ? t.photo : '',
  }));
}
export function testimonialsHtml(list, es, edit) {
  const single = list.length === 1;
  const item = (t) => `<figure class="tmq">${t.photo ? `<span class="tph" style="background-image:url('/media/${encodeURI(t.photo)}')"></span>` : ''}<blockquote>${esc(t.text.replace(/^["“]|["”]$/g, '')).split(/\n+/).map((p, i, a) => `<p>${i ? '' : '“'}${p}${i === a.length - 1 ? '”' : ''}</p>`).join('')}</blockquote><figcaption>${t.who ? `<b>${esc(t.who)}</b>` : ''}${t.about ? `<span>${esc(t.about)}</span>` : ''}</figcaption></figure>`;
  return `<section class="tms${single ? ' one' : ''}" aria-label="${es ? 'Lo que dicen de nosotros' : 'What people say'}">${single ? '' : `<h2 class="serif big">${es ? 'Lo que dicen de nosotros' : 'What people say'}</h2>`}<div class="tmg">${list.map(item).join('')}</div>${edit ? '<p style="margin:18px 0 0;font-size:13px;color:#4a4a42;text-align:center">These come from Marketing, Testimonials in Backstage. Change them there.</p>' : ''}</section>`;
}

// ---------- Backstage ----------
export const testimonialLinks = async (env, field, id) => {
  const rows = await all(env, `SELECT id, full_text, permission FROM testimonials WHERE ${field === 'booking_id' ? 'booking_id' : 'person_id'} = ? ORDER BY id`, id);
  return `<section class="panel" style="margin-top:18px"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><h2 style="margin:0">Testimonials</h2><a class="btn2 i i-plus" href="/admin/testimonials/new?${field === 'booking_id' ? 'booking' : 'person'}=${id}">Add a testimonial</a></div>${rows.map((t) => `<div style="border-top:1px solid #e6e0c8;padding:8px 0;margin-top:8px"><a href="/admin/testimonials/${t.id}">${esc(t.full_text.length > 120 ? t.full_text.slice(0, 118).trim() + '…' : t.full_text)}</a> ${chip(t.permission)}</div>`).join('')}</section>`;
};
const chip = (p) => pill({ yes: 'good', no: 'off', asked: 'wait' }[p] || 'info', 'Permission: ' + label(PERMISSION, p));

const TYPE_WORDS = { 'retreat leader': 'leader', 'retreat guest': 'guest', stay: 'stay', event: 'event', teacher: 'teacher' };
async function load(env, d) {
  const list = Array.isArray(d) ? d : d && d.testimonials;
  if (!Array.isArray(list) || !list.length || list.length > 500 || list.some((t) => !t || !text(t.full_text))) throw new Error('bad');
  const events = new Map((await all(env, 'SELECT id, title_en FROM events')).map((e) => [plain(e.title_en), e.id]));
  // Everything comes in as Not asked and on no pages, whatever the file says: only Jordan can say yes, on the page.
  const rows = list.map((t) => ({
    full_text: text(t.full_text, 8000), short_text: text(t.short_text, 2000), lang: /^(es|spanish|español)/i.test(t.language || '') ? 'es' : 'en', name: text(t.name), shown_as: text(t.shown_as), role_or_group: text(t.role_or_group),
    type: TYPE_WORDS[plain(t.type)] || null, said_on: text(t.date), source: text(t.page_link), event_name: text(t.event), event_id: events.get(plain(t.event)) || null, notes: text(t.permission, 2000),
  }));
  const F = Object.keys(rows[0]), g = (k) => `json_extract(j.value, '$.${k}')`;
  const r = await env.DB.prepare(`INSERT INTO testimonials (${F.join(', ')}, sort) SELECT ${F.map(g).join(', ')}, (SELECT COALESCE(max(sort), 0) FROM testimonials) + j.key + 1 FROM json_each(?) j WHERE NOT EXISTS (SELECT 1 FROM testimonials t WHERE t.full_text = ${g('full_text')})`).bind(JSON.stringify(rows)).run();
  return r.meta.changes;
}

// The customer is always someone already in People. Nobody is added or changed there from here.
const PEOPLE = "SELECT id, COALESCE(NULLIF(name, ''), email) AS n FROM people WHERE COALESCE(NULLIF(name, ''), email) IS NOT NULL ORDER BY n";
const personText = (p) => `${p.n} (#${p.id})`;
const peopleList = (people) => `<datalist id="tm-people">${people.map((p) => `<option value="${esc(personText(p))}">`).join('')}</datalist>`;
// What was typed, as a person: null when left empty, undefined when it is nobody in People, or more than one person.
async function customerFrom(env, typed) {
  const v = text(typed, 300);
  if (!v) return null;
  const n = /\(#(\d+)\)$/.exec(v);
  const found = n ? await all(env, 'SELECT id FROM people WHERE id = ?', Number(n[1])) : await all(env, 'SELECT id FROM people WHERE lower(trim(name)) = lower(?) OR lower(email) = lower(?) LIMIT 2', v, v);
  return found.length === 1 ? found[0].id : undefined;
}
const NOBODY = '<div class="note" style="background:#f3d6d8">That customer was not saved, because the name does not match one person in People. Start typing and choose a name from the list. If they are not there yet, <a href="/admin/people/new">add them to People</a> first.</div>';

async function save(env, id, f) {
  const g = (k, max) => text(f.get(k), max), pick = (list, v) => (list.some(([k]) => k === v) ? v : null);
  const full = g('full_text', 8000);
  if (!full) return null;
  const slugs = new Set((await all(env, 'SELECT slug FROM pages')).map((p) => p.slug));
  const pages = f.getAll('pages').filter((s) => slugs.has(s));
  const permission = pick(PERMISSION, f.get('permission')) || 'not_asked';
  const on = /^\d{4}-\d{2}-\d{2}$/.test(f.get('permission_on') || '') ? f.get('permission_on') : null;
  const link = async (table, v) => (Number(v) && (await one(env, `SELECT 1 FROM ${table} WHERE id = ?`, Number(v))) ? Number(v) : null);
  const v = {
    full_text: full, short_text: g('short_text', 2000), translation: g('translation', 8000), lang: f.get('lang') === 'es' ? 'es' : 'en', name: g('name'), shown_as: g('shown_as'), role_or_group: g('role_or_group'),
    type: pick(TYPES, f.get('type')), said_on: g('said_on'), source: g('source', 1000), photo: g('photo'), event_name: g('event_name'),
    event_id: await link('events', f.get('event_id')), booking_id: await link('bookings', f.get('booking_id')),
    permission, permission_on: permission === 'not_asked' ? null : on || new Date().toISOString().slice(0, 10), permission_how: g('permission_how', 1000), pages: pages.length ? `,${pages.join(',')},` : '', notes: g('notes', 4000),
  };
  const customer = await customerFrom(env, f.get('person')), nobody = customer === undefined;
  if (!nobody) v.person_id = customer;
  const c = Object.keys(v), b = Object.values(v);
  const done = (row) => row && { ...row, nobody };
  if (id) return done(await env.DB.prepare(`UPDATE testimonials SET ${c.map((x) => x + ' = ?').join(', ')}, updated_at = datetime('now') WHERE id = ? RETURNING id`).bind(...b, id).first());
  return done(await env.DB.prepare(`INSERT INTO testimonials (${c.join(', ')}, sort) VALUES (${c.map(() => '?').join(', ')}, (SELECT COALESCE(max(sort), 0) + 1 FROM testimonials)) RETURNING id`).bind(...b).first());
}

export async function testimonialRoutes({ env, request, url, parts, method, email, layout }) {
  const BASE = '/admin/testimonials', id = Number(parts[2]) || null;
  if (method === 'POST') {
    const f = await request.formData();
    if (parts[2] === 'load') {
      try { return redirect(`${BASE}?loaded=${await load(env, JSON.parse(await f.get('file').text()))}`); } catch (e) { return redirect(`${BASE}?err=1`); }
    }
    if (id && parts[3] === 'move') {
      const ids = (await all(env, 'SELECT id FROM testimonials ORDER BY sort, id')).map((r) => r.id), i = ids.indexOf(id), j = i + (f.get('by') === 'up' ? -1 : 1);
      if (i >= 0 && ids[j]) { [ids[i], ids[j]] = [ids[j], ids[i]]; await env.DB.prepare('UPDATE testimonials SET sort = (SELECT j.key + 1 FROM json_each(?) j WHERE j.value = testimonials.id)').bind(JSON.stringify(ids)).run(); }
      return redirect(`${BASE}#t${id}`);
    }
    if (id && parts[3] === 'customer') {
      const c = await customerFrom(env, f.get('person'));
      if (c !== undefined) await env.DB.prepare("UPDATE testimonials SET person_id = ?, updated_at = datetime('now') WHERE id = ?").bind(c, id).run();
      const st = PERMISSION.some(([k]) => k === f.get('permission')) ? `permission=${f.get('permission')}&` : '';
      return redirect(`${BASE}?${st}customer=${c === undefined ? 'none' : c ? 'saved' : 'cleared'}#t${id}`);
    }
    if (id && f.get('delete')) { await env.DB.prepare('DELETE FROM testimonials WHERE id = ?').bind(id).run(); return redirect(`${BASE}?gone=1`); }
    if (!id && parts[2] !== 'new') return html('Not found', 404);
    const r = await save(env, id, f);
    return r ? redirect(r.nobody ? `${BASE}/${r.id}?saved=1&customer=none` : f.get('back') ? `${BASE}#t${r.id}` : `${BASE}/${r.id}?saved=1`) : html('That testimonial needs some words in it. Go back and add them.', 400);
  }
  const pages = await all(env, 'SELECT slug, title_en FROM pages ORDER BY sort, title_en'), title = new Map(pages.map((p) => [p.slug, p.title_en]));
  if (parts[2]) return edit({ env, url, id, isNew: parts[2] === 'new', pages, title, email, layout, BASE });

  const people = await all(env, PEOPLE), person = new Map(people.map((p) => [p.id, p])), said = url.searchParams.get('customer');
  const list = await all(env, 'SELECT * FROM testimonials ORDER BY sort, id'), st = url.searchParams.get('permission') || '';
  const shown = st ? list.filter((t) => t.permission === st) : list;
  // Quotes typed straight onto a page before this section existed. They stay until the page has one from here.
  const has = new Set(list.filter((t) => t.permission === 'yes' && !problem(t)).flatMap(pagesOf));
  const typed = [...new Set((await all(env, `SELECT page_slug FROM blocks WHERE is_hidden = 0 AND COALESCE(json_extract(CASE WHEN json_valid(draft_json) THEN draft_json END, '$.quote_en'), '') <> ''`)).map((r) => r.page_slug))].filter((s) => !has.has(s));
  const loaded = url.searchParams.get('loaded');
  const customer = (t) => { const p = person.get(t.person_id); return `<form class="tmc" method="post" action="${BASE}/${t.id}/customer"><label for="c${t.id}">Customer</label><input id="c${t.id}" name="person" list="tm-people" value="${p ? esc(personText(p)) : ''}" placeholder="Look up from People" autocomplete="off"><input type="hidden" name="permission" value="${esc(st)}"><button class="btn2" type="submit">Save</button>${p ? `<a href="/admin/people/${p.id}">Open</a>` : ''}</form>`; };
  const up = `<form method="post" action="${BASE}/load" enctype="multipart/form-data" style="display:flex;gap:10px;flex-wrap:wrap;margin:0"><input type="file" name="file" accept=".json,application/json" required aria-label="Testimonials file" style="max-width:100%"><button class="btn2 i i-upload" type="submit">Load it</button></form>`;
  const where = (t) => {
    const p = pagesOf(t).map((s) => title.get(s) || s).join(', ');
    if (!p) return 'Not chosen for any page';
    if (t.permission === 'no') return 'They said no, so it is not on the website';
    if (problem(t)) return `Not showing yet. Chosen for: ${p}`;
    return t.permission === 'yes' ? `On the website: ${p}` : `Waiting for a yes before it shows on: ${p}`;
  };
  return layout('Testimonials', 'testimonials', email, `
<div class="top"><div><h1>Testimonials</h1><p class="lead">What people have said about the Finca, in their own words. Only the ones with a Yes can show on the website, in this order.</p></div><a class="btn i i-plus" href="${BASE}/new">Add a testimonial</a></div>
${loaded != null ? `<div class="note" style="background:#dfe7d8">${Number(loaded) ? `Loaded ${Number(loaded)}. They all start as Not asked.` : 'Nothing new to load. They are all here already.'}</div>` : ''}${url.searchParams.get('err') ? '<div class="note" style="background:#f3d6d8">That file could not be read. It should be the testimonials file, ending in .json. Nothing has gone in.</div>' : ''}${url.searchParams.get('gone') ? '<div class="note" style="background:#dfe7d8">Removed.</div>' : ''}
${said === 'none' ? NOBODY : said === 'saved' ? '<div class="note" style="background:#dfe7d8">Customer saved.</div>' : said === 'cleared' ? '<div class="note" style="background:#dfe7d8">Customer cleared.</div>' : ''}<style>.tmc{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:12px 0 0;font-size:14px}.tmc label{font-weight:700}.tmc input[name=person]{flex:0 1 280px;min-width:0;padding:8px 10px}</style>${peopleList(people)}
${typed.length ? `<div class="note">These pages still have a quote typed in by hand, from before this section: ${typed.map((s) => `<a href="/admin/website?page=${esc(s)}">${esc(title.get(s) || s)}</a>`).join(', ')}. It is replaced as soon as you choose one here for that page.</div>` : ''}
${list.length ? `<nav class="pfilters" aria-label="Permission">${[['', 'All'], ...PERMISSION].map(([k, l]) => `<a href="${BASE}${k ? '?permission=' + k : ''}"${k === st ? ' class="on" aria-current="page"' : ''}>${l} (${k ? list.filter((t) => t.permission === k).length : list.length})</a>`).join('')}</nav>` : `<section class="panel"><h2>Start here</h2><p style="margin:0 0 12px">Load the file of testimonials from the old website, or add one by hand.</p>${up}</section>`}
<div style="display:flex;flex-direction:column;gap:14px">${shown.map((t) => { const i = list.indexOf(t); return `<section class="panel" id="t${t.id}" style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:14px;margin:0;scroll-margin-top:20px"><div><p style="margin:0 0 8px;font-size:17px;line-height:1.5;white-space:pre-line">“${esc(t.short_text || t.full_text)}”</p><p style="margin:0 0 10px"><b>${esc(publicName(t) || 'No name')}</b>${esc([t.role_or_group && ', ' + t.role_or_group, t.event_name && ' · ' + t.event_name, t.said_on && ' · ' + t.said_on].filter(Boolean).join(''))}</p><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;font-size:13px">${chip(t.permission)}<span>${esc(where(t))}</span></div>${problem(t) ? `<p style="margin:8px 0 0;font-size:13px;color:#A73E46">${problem(t)}</p>` : ''}${customer(t)}</div><div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end"><a class="btn2" href="${BASE}/${t.id}">Open</a>${st ? '' : `<form method="post" action="${BASE}/${t.id}/move" style="display:flex;gap:6px;margin:0"><button class="btn2" name="by" value="up" aria-label="Move up"${i ? '' : ' disabled style="opacity:.35"'}>↑</button><button class="btn2" name="by" value="down" aria-label="Move down"${i < list.length - 1 ? '' : ' disabled style="opacity:.35"'}>↓</button></form>`}</div></section>`; }).join('')}</div>
${list.length && !shown.length ? '<p class="lead">None here.</p>' : ''}${list.length ? `<details><summary style="cursor:pointer;font-size:14px">Load a testimonials file</summary><div style="margin-top:10px">${up}</div></details>` : ''}`);
}

async function edit({ env, url, id, isNew, pages, title, email, layout, BASE }) {
  let t = isNew ? { permission: 'not_asked', lang: 'en' } : id && await one(env, 'SELECT * FROM testimonials WHERE id = ?', id);
  if (!t) return html('Not found', 404);
  if (isNew) {
    const b = Number(url.searchParams.get('booking')) && await one(env, 'SELECT id, title, person_id FROM bookings WHERE id = ?', Number(url.searchParams.get('booking')));
    const pid = (b && b.person_id) || Number(url.searchParams.get('person')) || null, p = pid && await one(env, 'SELECT id, name FROM people WHERE id = ?', pid);
    t = { ...t, booking_id: b ? b.id : null, person_id: p ? p.id : null, name: p ? p.name : '' };
  }
  const people = await all(env, PEOPLE);
  const bookings = await all(env, "SELECT id, COALESCE(title, 'Booking') || COALESCE(', ' || start_date, '') AS n FROM bookings ORDER BY start_date DESC, id DESC");
  const events = await all(env, "SELECT id, title_en || COALESCE(', ' || COALESCE(date_note, starts_on), '') AS n FROM events ORDER BY COALESCE(starts_on, '9999') DESC, title_en");
  const sel = (rows, v) => '<option value=""></option>' + rows.map((r) => `<option value="${r.id}"${r.id === v ? ' selected' : ''}>${esc(r.n)}</option>`).join('');
  const me = people.find((p) => p.id === t.person_id), on = pagesOf(t);
  const tick = (p) => `<label class="tick"><input class="checkbox" type="checkbox" name="pages" value="${esc(p.slug)}"${on.includes(p.slug) ? ' checked' : ''}> <span>${esc(p.title_en || p.slug)}</span></label>`;
  const main = MAIN.map((s) => pages.find((p) => p.slug === s)).filter(Boolean), rest = pages.filter((p) => !MAIN.includes(p.slug));
  const G = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:10px';
  const input = (k, l, ph = '') => `<label>${l}<input name="${k}" value="${esc(t[k] || '')}" placeholder="${esc(ph)}"></label>`;
  return layout('Testimonial', 'testimonials', email, `
${backLink(BASE, 'All testimonials')}
<div class="top"><div><h1>${isNew ? 'New testimonial' : esc(publicName(t) || 'Testimonial')}</h1>${t.permission === 'yes' ? '' : '<p class="lead">This will not show on the website until permission is Yes.</p>'}</div></div>
${url.searchParams.get('saved') ? '<div class="note" style="background:#dfe7d8">Saved.</div>' : ''}${url.searchParams.get('customer') === 'none' ? NOBODY : ''}${problem(t) ? `<div class="note" style="background:#f3d6d8">${problem(t)}</div>` : ''}
<style>.tmf fieldset{min-width:0}.tmf label{min-width:0}.tmf input:not([type=checkbox]),.tmf select,.tmf textarea{width:100%;min-width:0;box-sizing:border-box}</style>
<form class="edit panel tmf" method="post" action="${BASE}/${isNew ? 'new' : t.id}">
<label class="wide">Their exact words<textarea name="full_text" rows="6" required>${esc(t.full_text || '')}</textarea></label>
<label class="wide">Shorter version for the website<textarea name="short_text" rows="3" placeholder="Leave empty to use all of it">${esc(t.short_text || '')}</textarea><small style="font-weight:400">Cut words out, but don't change any. Use … where you cut from the middle.</small></label>
<label>Written in<select name="lang">${opts([['en', 'English'], ['es', 'Spanish']], t.lang)}</select></label>${input('said_on', 'When', 'e.g. October 2026')}
<label class="wide">Translation, for the website's other language<textarea name="translation" rows="2" placeholder="Optional. Without one, the original words show in both languages">${esc(t.translation || '')}</textarea></label>
${input('name', 'Name given with it', 'Only seen here')}${input('shown_as', 'Name on the website', 'Leave empty to use the first name only')}${input('role_or_group', 'Role or group', 'e.g. Qigong teacher')}<label>Type<select name="type"><option value=""></option>${opts(TYPES, t.type)}</select></label>
${input('event_name', 'Retreat or event, as shown on the website', 'e.g. Moving with the Tao')}${input('source', 'Where it came from', 'A link, or: email, card, Google review')}
<fieldset class="wide" style="border:1px solid #ddd8bd;border-radius:10px;padding:14px"><legend style="font-weight:700;padding:0 6px">Permission to use it</legend><div style="${G}"><label>Did they agree?<select name="permission">${opts(PERMISSION, t.permission)}</select></label><label>Date<input type="date" name="permission_on" value="${esc(t.permission_on || '')}"></label>${input('permission_how', 'How', 'e.g. by email')}</div></fieldset>
<fieldset class="wide" style="border:1px solid #ddd8bd;border-radius:10px;padding:14px"><legend style="font-weight:700;padding:0 6px">Show it on these pages</legend><div style="${G}">${main.map(tick).join('')}</div><details style="margin-top:12px"${rest.some((p) => on.includes(p.slug)) ? ' open' : ''}><summary style="cursor:pointer;font-size:14px">More pages</summary><div style="${G};margin-top:10px">${rest.map(tick).join('')}</div></details></fieldset>
<fieldset class="wide" style="border:1px solid #ddd8bd;border-radius:10px;padding:14px"><legend style="font-weight:700;padding:0 6px">Links in Backstage</legend><div style="${G}"><label>Customer<input name="person" list="tm-people" value="${me ? esc(personText(me)) : ''}" placeholder="Look up from People" autocomplete="off"></label><label>Booking<select name="booking_id">${sel(bookings, t.booking_id)}</select></label><label>Event<select name="event_id">${sel(events, t.event_id)}</select></label></div>${me || t.booking_id ? `<p style="margin:10px 0 0;font-size:14px">${me ? `<a href="/admin/people/${me.id}">Open ${esc(me.n)}</a>` : ''}${me && t.booking_id ? ' · ' : ''}${t.booking_id ? `<a href="/admin/bookings/${t.booking_id}">Open the booking</a>` : ''}</p>` : ''}</fieldset>
${peopleList(people)}
<div class="wide" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><input type="hidden" name="photo" value="${esc(t.photo || '')}"><span id="tm-ph" style="width:72px;height:72px;border-radius:50%;background:#e6dcc0 center/cover"></span><button class="btn2" type="button" id="tm-pick">Choose a photo</button><button class="btn2" type="button" id="tm-none">No photo</button></div>
<label class="wide">Notes, only seen here<textarea name="notes" rows="2">${esc(t.notes || '')}</textarea></label>
<div class="wide" style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" type="submit" name="back" value="1">Save and back</button><button class="btn2" type="submit">Save and keep editing</button>${isNew ? '' : '<button class="btn-del i i-bin" type="submit" name="delete" value="1" formnovalidate onclick="return confirm(\'Remove this testimonial? It also comes off the website.\')" style="margin-left:auto">Remove</button>'}</div></form>
<dialog id="tm-d" style="width:min(900px,94vw);max-height:86vh;border:0;border-radius:14px;padding:18px"><div style="display:flex;gap:10px;margin-bottom:12px"><input type="search" placeholder="Search photos" aria-label="Search photos" style="flex:1;min-width:0"><button class="btn2" type="button" id="tm-x">Close</button></div><div id="tm-g" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px"></div></dialog>
<script>${CLIENT}</script>`);
}

// Runs in the browser. No backticks or dollar-braces in here: it sits inside a template string.
const CLIENT = String.raw`(function(){
var h=document.querySelector('input[name=photo]'),ph=document.getElementById('tm-ph'),d=document.getElementById('tm-d'),g=document.getElementById('tm-g'),s=d.querySelector('input');
function bg(el,k){el.style.backgroundImage=k?'url("/media/'+encodeURI(k)+'")':''}
function draw(){bg(ph,h.value);document.getElementById('tm-none').hidden=!h.value}
draw();
document.getElementById('tm-none').addEventListener('click',function(){h.value='';draw()});
document.getElementById('tm-x').addEventListener('click',function(){d.close()});
s.addEventListener('input',function(){var v=s.value.toLowerCase();[].forEach.call(g.children,function(b){b.style.display=b.dataset.s.indexOf(v)<0?'none':''})});
s.addEventListener('keydown',function(e){if(e.key==='Enter')e.preventDefault()});
document.getElementById('tm-pick').addEventListener('click',function(){s.value='';g.textContent='Loading photos…';d.showModal();
fetch('/api/admin/media').then(function(r){return r.json()}).then(function(j){g.textContent=j.items.length?'':'No photos yet. Add some in the Photo library first.';j.items.forEach(function(m){var b=document.createElement('button');b.type='button';b.setAttribute('aria-label',m.caption_en||m.r2_key);b.dataset.s=((m.caption_en||'')+' '+(m.tags||'')+' '+m.r2_key).toLowerCase();b.style.cssText='aspect-ratio:4/3;border:0;border-radius:8px;cursor:pointer;background:#e6dcc0 center/cover';bg(b,m.r2_key);b.addEventListener('click',function(){h.value=m.r2_key;draw();d.close()});g.appendChild(b)})},function(){g.textContent='The photos could not be loaded. Close this and try again.'})});
})()`;
