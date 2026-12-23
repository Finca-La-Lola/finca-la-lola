// Marketing > Plan: campaigns, a weekly calendar, posts, jobs and costs, all changed on the page.
// Jobs are ordinary Tasks (area = marketing) and costs are Running Costs (source = campaign), so nothing is kept twice.
import { esc, html, redirect } from './lib.js';

const PURPOSES = ['retreats', 'stays', 'events'];
const CSTATUS = ['idea', 'planned', 'running', 'done'];
const PSTATUS = ['draft', 'approved', 'posted'];
const all = async (env, sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results;
const one = (env, sql, ...b) => env.DB.prepare(sql).bind(...b).first();
const text = (v, max = 4000) => String(v ?? '').trim().slice(0, max) || null;
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '') && !isNaN(new Date(v + 'T12:00:00Z'));
const date = (v) => (isDate(v) ? v : null);
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const monday = (d) => addDays(d, -((new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7));
const slug = (v) => String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || null;
const months12 = (v) => (Array.isArray(v) && v.length === 12 && v.every((n) => Number.isFinite(n) && Math.abs(n) < 1e7) ? v.map((n) => Math.round(n * 100) / 100) : null);
const nice = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

// The campaign a link's tag belongs to. Used by the website's enquiry form.
export async function campaignForTag(env, tag) {
  const t = slug(tag);
  const c = t && await one(env, 'SELECT id FROM campaigns WHERE tag = ? ORDER BY year DESC LIMIT 1', t);
  return c ? c.id : null;
}
export const campaignOptions = async (env, now) => `<option value=""></option>${(await all(env, 'SELECT id, name, year FROM campaigns ORDER BY year DESC, COALESCE(starts_on, \'9999\'), id')).map((c) => `<option value="${c.id}"${c.id === now ? ' selected' : ''}>${esc(c.name)} (${c.year})</option>`).join('')}`;

// Kinds of booking and enquiry that count as a retreat group hiring the Finca, and as a whole-house rental.
const HIRE = "('venue_hire', 'flexible_retreat', 'exclusive_hire')";
const LANES = [['venue_hire', 'Retreat venue hire'], ['flexible_retreat', 'Flexible Retreat'], ['exclusive_hire', 'Exclusive hire'], ['holistic_holiday', 'Holistic Holidays'], ['stay', 'A stay'], ['rental', 'Whole-Finca rental'], ['event', 'Event or party'], ['day_event', 'Day event']];

// The targets for a year, with anything unexpected taken out. Null if there is nothing usable.
function cleanTargets(t) {
  if (!t || typeof t !== 'object') return null;
  const n = (v, max = 100000) => (Number.isFinite(Number(v)) ? Math.min(max, Math.max(0, Math.round(Number(v) * 10) / 10)) : 0), L = (v) => (Array.isArray(v) ? v.slice(0, 30) : []).filter(Boolean), q = t.enquiries || {};
  return {
    targets: L(t.targets).map((x) => ({ name: text(x.name, 200) || 'New target', counts: x.counts === 'house' ? 'house' : 'retreats', from: date(x.from), to: date(x.to), target: n(x.target), by: date(x.by), note: text(x.note, 1000) })),
    enquiries: { rate: n(q.rate, 1000), start: n(q.start), from: date(q.from), by: date(q.by), note: text(q.note, 4000) },
    sources: L(t.sources).map((x) => ({ name: text(x.name, 200) || 'New source', expected: n(x.expected), what: text(x.what, 1000), basis: text(x.basis, 1000), match: text(x.match, 500) })),
  };
}

const costRow = (r) => ({ id: r.id, campaign_id: r.source_id, name: r.name, months: JSON.parse(r.months), state: r.state });

// ---------- This week in marketing: on the dashboard and at the top of the plan ----------
export async function marketingPanel(env, back = '/admin') {
  const t = today(), wk = monday(t), end = addDays(wk, 6);
  const jobs = await all(env, "SELECT t.id, t.title, t.due_on, t.who, t.campaign_id, c.name AS cname, c.year FROM tasks t LEFT JOIN campaigns c ON c.id = t.campaign_id WHERE t.area = 'marketing' AND t.done = 0 AND t.due_on IS NOT NULL AND t.due_on <= ? ORDER BY t.due_on, t.id LIMIT 40", end);
  const week = await one(env, 'SELECT * FROM marketing_weeks WHERE week_on = ?', wk);
  const posts = await all(env, "SELECT id, idea, status FROM marketing_posts WHERE week_on = ? AND status <> 'posted' ORDER BY id", wk);
  const next = jobs.length ? null : await one(env, "SELECT title, due_on FROM tasks WHERE area = 'marketing' AND done = 0 AND due_on > ? ORDER BY due_on, id LIMIT 1", end);
  // People we wrote to last, between five days and six weeks ago, who have not answered.
  const chase = await all(env, `SELECT e.id, COALESCE(p.name, e.name, e.email) AS name, e.stream, e.dates, e.people, e.channel, e.source, m.sent_at, m.subject, substr(m.body, 1, 600) AS body FROM enquiries e LEFT JOIN people p ON p.id = e.person_id
    JOIN messages m ON m.id = (SELECT x.id FROM messages x WHERE x.enquiry_id = e.id ORDER BY x.sent_at DESC, x.id DESC LIMIT 1)
    WHERE e.status IN ('new', 'replied', 'proposal') AND (e.campaign_id IS NOT NULL OR e.stream IN ${HIRE})
    AND m.direction = 'out' AND substr(m.sent_at, 1, 10) BETWEEN ? AND ? ORDER BY m.sent_at LIMIT 8`, addDays(t, -42), addDays(t, -5));
  if (!jobs.length && !week && !posts.length && !chase.length && !next) return '';
  const line = (main, side, late) => `<div style="display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-top:1px solid #e6e0c8"><span>${main}</span><span style="font-size:13px;white-space:nowrap;${late ? 'color:#A73E46;font-weight:600' : ''}">${side}</span></div>`;
  const job = (j) => line(`<form method="post" action="/admin/tasks/${j.id}" style="display:flex;gap:8px;align-items:flex-start;margin:0"><input type="hidden" name="back" value="${esc(back)}"><button class="btn2" name="done" value="1" style="padding:2px 9px;font-size:13px">Done</button><span>${esc(j.title)}${j.who ? ` <span style="font-size:13px;color:#4a4a42">(${esc(j.who)})</span>` : ''}</span></form>`, j.due_on < t ? 'Late: ' + nice(j.due_on) : j.due_on === t ? 'Today' : nice(j.due_on), j.due_on < t);
  const about = (e) => {
    const asked = [(LANES.find(([k]) => k === e.stream) || [])[1], e.dates, e.people && (/^\d+$/.test(e.people) ? e.people + ' people' : e.people), (e.channel || e.source) && 'came through ' + (e.channel || e.source)].filter(Boolean).join(', ');
    // The start of our last email, without the greeting.
    const said = String(e.body || '').replace(/^\s*(hi|hello|hey|dear|hola|good (morning|afternoon|evening))\b[^\n,!]{0,40}[,!\n]\s*/i, '').replace(/\s+/g, ' ').trim();
    return `<br><span style="font-size:13px;color:#4a4a42">${esc(asked)}${e.subject || said ? `${asked ? '.<br>' : ''}Last sent: ${esc([e.subject, said.length > 110 ? said.slice(0, 108).trim() + '…' : said].filter(Boolean).join('. '))}` : ''}</span>`;
  };
  const late = jobs.filter((j) => j.due_on < t), due = jobs.filter((j) => j.due_on >= t);
  const col = (title, inner) => `<div><h3 style="margin:0 0 6px;font-size:16px">${title}</h3>${inner}</div>`;
  return `<section class="panel" style="margin-bottom:18px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px"><h2 style="margin:0 0 6px">This week in marketing</h2>${back === '/admin' ? '<a href="/admin/marketing" style="font-size:13px">See the plan</a>' : ''}</div>
${week && (week.main_job || week.social_focus) ? `<p style="margin:0 0 12px">${week.main_job ? `<b>Main job:</b> ${esc(week.main_job)}` : ''}${week.main_job && week.social_focus ? '<br>' : ''}${week.social_focus ? `<b>Social focus:</b> ${esc(week.social_focus)}` : ''}</p>` : ''}
<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:14px 28px">${late.length ? col(`Late (${late.length})`, late.map(job).join('')) : ''}${col('Due this week', due.map(job).join('') || `<p class="lead" style="margin:0">Nothing due.${next ? ` Next: ${esc(next.title)}, ${nice(next.due_on)}.` : ''}</p>`)}${posts.length ? col('Posts to finish', posts.map((p) => line(`<a href="/admin/marketing?year=${wk.slice(0, 4)}#posts">${esc(p.idea || 'Post')}</a>`, p.status === 'approved' ? 'Ready to post' : 'Draft')).join('')) : ''}${chase.length ? col('Who to chase', chase.map((e) => line(`<a href="/admin/enquiries/${e.id}">${esc(e.name || 'Enquiry')}</a>${about(e)}`, 'Wrote ' + nice(e.sent_at.slice(0, 10)))).join('')) : ''}</div></section>`;
}

// ---------- Saving ----------
async function save(env, d) {
  const id = Number(d.id) || null, k = d.kind;
  const camp = async (v) => (Number(v) && (await one(env, 'SELECT 1 FROM campaigns WHERE id = ?', Number(v))) ? Number(v) : null);
  const put = async (table, v) => {
    const c = Object.keys(v), b = Object.values(v);
    return id ? env.DB.prepare(`UPDATE ${table} SET ${c.map((x) => x + ' = ?').join(', ')} WHERE id = ? RETURNING *`).bind(...b, id).first()
      : env.DB.prepare(`INSERT INTO ${table} (${c.join(', ')}) VALUES (${c.map(() => '?').join(', ')}) RETURNING *`).bind(...b).first();
  };
  if (k === 'plan') { await env.DB.prepare('INSERT INTO marketing_plans (year, aim, notes) VALUES (?, ?, ?) ON CONFLICT (year) DO UPDATE SET aim = excluded.aim, notes = excluded.notes').bind(Number(d.year), text(d.aim), text(d.notes, 20000)).run(); return { ok: 1 }; }
  if (k === 'targets') {
    const t = cleanTargets(d.targets);
    if (!t || !(Number(d.year) > 2000)) return null;
    await env.DB.prepare('INSERT INTO marketing_plans (year, targets) VALUES (?, ?) ON CONFLICT (year) DO UPDATE SET targets = excluded.targets').bind(Number(d.year), JSON.stringify(t)).run();
    return { ok: 1 };
  }
  if (k === 'week') {
    if (!isDate(d.week_on) || monday(d.week_on) !== d.week_on) return null;
    await env.DB.prepare('INSERT INTO marketing_weeks (week_on, main_job, social_focus) VALUES (?, ?, ?) ON CONFLICT (week_on) DO UPDATE SET main_job = excluded.main_job, social_focus = excluded.social_focus').bind(d.week_on, text(d.main_job), text(d.social_focus)).run();
    return { ok: 1 };
  }
  if (k === 'campaign') {
    const tag = slug(d.tag);
    const r = await put('campaigns', { year: Number(d.year), name: text(d.name, 200) || 'New campaign', purpose: PURPOSES.includes(d.purpose) ? d.purpose : null, audience: text(d.audience), offer: text(d.offer), aim: text(d.aim), starts_on: date(d.starts_on), ends_on: date(d.ends_on), status: CSTATUS.includes(d.status) ? d.status : 'idea', tag, notes: text(d.notes, 20000) });
    if (r) {
      const b = [env.DB.prepare("UPDATE running_costs SET bundle = ? WHERE source = 'campaign' AND source_id = ?").bind(r.name, r.id)];
      // Enquiries that came in with this tag before the campaign had it.
      if (tag) b.push(env.DB.prepare('UPDATE enquiries SET campaign_id = ? WHERE campaign_id IS NULL AND campaign_tag = ?').bind(r.id, tag));
      await env.DB.batch(b);
    }
    return r;
  }
  if (k === 'post') return isDate(d.week_on) ? put('marketing_posts', { week_on: monday(d.week_on), campaign_id: await camp(d.campaign_id), idea: text(d.idea), caption: text(d.caption, 5000), photo: text(d.photo, 500), places: text(d.places, 200), status: PSTATUS.includes(d.status) ? d.status : 'draft' }) : null;
  if (k === 'job') {
    if (id && !(await one(env, "SELECT 1 FROM tasks WHERE id = ? AND area = 'marketing'", id))) return null;
    return put('tasks', { title: text(d.title, 1000) || 'New job', due_on: date(d.due_on), campaign_id: await camp(d.campaign_id), who: text(d.who, 200), done: d.done ? 1 : 0, area: 'marketing' });
  }
  if (k === 'cost') {
    const m = months12(d.months), c = await one(env, 'SELECT id, name, year FROM campaigns WHERE id = ?', Number(d.campaign_id) || 0);
    if (!m || !c) return null;
    // An ordinary marketing cost can be taken over by a campaign; one that belongs to a listing cannot.
    if (id && !(await one(env, "SELECT 1 FROM running_costs WHERE id = ? AND (source IS NULL OR source = 'campaign')", id))) return null;
    const v = { name: text(d.name, 200) || 'New cost', months: JSON.stringify(m), state: d.state === 'idea' ? 'idea' : 'planned', section: 'Marketing', bundle: c.name, source: 'campaign', source_id: c.id };
    if (!id) v.year = c.year;
    const r = await put('running_costs', v);
    return r && costRow(r);
  }
  return null;
}
async function remove(env, d) {
  const id = Number(d.id) || 0;
  if (d.kind === 'post') await env.DB.prepare('DELETE FROM marketing_posts WHERE id = ?').bind(id).run();
  if (d.kind === 'job') await env.DB.prepare("DELETE FROM tasks WHERE id = ? AND area = 'marketing'").bind(id).run();
  if (d.kind === 'cost') await env.DB.prepare("DELETE FROM running_costs WHERE id = ? AND source = 'campaign'").bind(id).run();
  if (d.kind === 'campaign') await env.DB.batch([
    env.DB.prepare("DELETE FROM running_costs WHERE source = 'campaign' AND source_id = ?").bind(id),
    env.DB.prepare("DELETE FROM tasks WHERE area = 'marketing' AND done = 0 AND campaign_id = ?").bind(id),
    ...['tasks', 'marketing_posts', 'enquiries', 'bookings', 'money'].map((t) => env.DB.prepare(`UPDATE ${t} SET campaign_id = NULL WHERE campaign_id = ?`).bind(id)),
    env.DB.prepare('DELETE FROM campaigns WHERE id = ?').bind(id),
  ]);
  return { ok: 1 };
}

// Changes to wording or jobs that are already in the plan. Each one names the wording it expects to find, so anything
// Jordan has edited since is left as it is and reported back.
async function applyChanges(env, y, list) {
  const camps = await all(env, 'SELECT id, name, aim, audience, offer, notes FROM campaigns WHERE year = ?', y);
  const plan = await one(env, 'SELECT year AS id, aim, notes FROM marketing_plans WHERE year = ?', y);
  const jobs = await all(env, "SELECT id, title, due_on, who, campaign_id FROM tasks WHERE area = 'marketing' AND done = 0 AND (campaign_id IS NULL OR campaign_id IN (SELECT id FROM campaigns WHERE year = ?))", y);
  const byName = (n) => camps.find((c) => c.name.toLowerCase() === String(n || '').toLowerCase()), touched = new Set(), gone = new Set(), kept = [];
  let n = 0;
  for (const c of list) {
    if (!c || typeof c !== 'object') continue;
    if (c.in === 'job') {
      const same = (j, x) => j.title === x.title && (x.due_on === undefined || j.due_on === x.due_on) && (x.who === undefined || (j.who || '') === x.who);
      const j = jobs.find((x) => !gone.has(x) && same(x, c.was || {}));
      if (!j) continue;
      if (c.remove) gone.add(j); else { if (text(c.to.title)) j.title = text(c.to.title, 1000); if (date(c.to.due_on)) j.due_on = c.to.due_on; if (c.to.who !== undefined) j.who = text(c.to.who, 200); if (c.to.campaign) j.campaign_id = (byName(c.to.campaign) || { id: j.campaign_id }).id; touched.add(j); }
      n++; continue;
    }
    const row = c.in === 'plan' ? plan : byName(c.name), f = c.field;
    if (!row || !['aim', 'audience', 'offer', 'notes'].includes(f) || !row[f]) continue;
    const now = String(row[f] || ''), to = String(c.to || ''), from = [].concat(c.from).find((x) => x && now.split(x).length === 2);
    if (to && now.includes(to)) continue;
    if (from) { row[f] = now.replace(from, () => to); touched.add(row); n++; } else if (to) kept.push(c.in === 'plan' ? (f === 'aim' ? 'the aim' : 'the notes') : `${row.name} (${f})`);
  }
  const g = (k) => `json_extract(j.value, '$.${k}')`, js = (rows) => JSON.stringify(rows.filter((x) => touched.has(x))), q = [];
  const upd = (table, cols, key = 'id') => `UPDATE ${table} SET ${cols.map((k) => `${k} = (SELECT ${g(k)} FROM json_each(?1) j WHERE ${g('id')} = ${table}.${key})`).join(', ')} WHERE ${key} IN (SELECT ${g('id')} FROM json_each(?1) j)`;
  if (camps.some((x) => touched.has(x))) q.push(env.DB.prepare(upd('campaigns', ['aim', 'audience', 'offer', 'notes'])).bind(js(camps)));
  if (plan && touched.has(plan)) q.push(env.DB.prepare('UPDATE marketing_plans SET aim = ?, notes = ? WHERE year = ?').bind(plan.aim, plan.notes, y));
  if (jobs.some((x) => touched.has(x))) q.push(env.DB.prepare(upd('tasks', ['title', 'due_on', 'who', 'campaign_id'])).bind(js(jobs)));
  if (gone.size) q.push(env.DB.prepare("DELETE FROM tasks WHERE area = 'marketing' AND id IN (SELECT value FROM json_each(?))").bind(JSON.stringify([...gone].map((x) => x.id))));
  if (q.length) await env.DB.batch(q);
  return { changed: n, kept: [...new Set(kept)] };
}

// Loads a prepared plan. Anything already here (same name, week, or job and date) is left alone, so it is safe to load twice.
async function load(env, d) {
  const y = Number(d && d.year);
  if (!(y > 2000 && y < 2100) || !Array.isArray(d.campaigns)) throw new Error('That file has no year or no campaigns in it.');
  const L = (k) => (Array.isArray(d[k]) ? d[k] : []);
  for (const c of d.campaigns) if (!c || !text(c.name) || (c.costs || []).some((x) => !x || !text(x.name) || !months12(x.months))) throw new Error(`The campaign "${(c && c.name) || 'with no name'}" could not be read.`);
  for (const w of L('weeks')) if (!isDate(w.week_on) || monday(w.week_on) !== w.week_on) throw new Error(`The week of ${w.week_on} does not start on a Monday.`);
  for (const p of L('posts')) if (!isDate(p.week_on)) throw new Error('A post has no week.');
  for (const j of L('jobs')) if (!text(j.title) || (j.due_on && !isDate(j.due_on))) throw new Error(`The job "${j.title || 'with no title'}" could not be read.`);
  // An update to a plan names a campaign from the main file, so it can't go in on its own.
  if (d.needs && !(await one(env, 'SELECT 1 FROM campaigns WHERE year = ? AND lower(name) = lower(?)', y, String(d.needs)))) throw new Error(`That is an update to the ${y} plan. Load the main plan file first, then this one.`);
  const g = (k) => `json_extract(j.value, '$.${k}')`;
  const camps = d.campaigns.map((c) => ({ name: text(c.name, 200), purpose: PURPOSES.includes(c.purpose) ? c.purpose : null, audience: text(c.audience), offer: text(c.offer), aim: text(c.aim), starts_on: date(c.starts_on), ends_on: date(c.ends_on), status: CSTATUS.includes(c.status) ? c.status : 'planned', tag: slug(c.tag), notes: text(c.notes, 20000) }));
  const F = Object.keys(camps[0] || { name: 1 });
  const res = await env.DB.batch([
    env.DB.prepare(`INSERT INTO campaigns (year, ${F.join(', ')}) SELECT ?, ${F.map(g).join(', ')} FROM json_each(?) j WHERE NOT EXISTS (SELECT 1 FROM campaigns c WHERE c.year = ? AND lower(c.name) = lower(${g('name')}))`).bind(y, JSON.stringify(camps), y),
    env.DB.prepare('INSERT INTO marketing_plans (year, aim, notes, targets) VALUES (?, ?, ?, ?) ON CONFLICT (year) DO UPDATE SET aim = COALESCE(aim, excluded.aim), notes = COALESCE(notes, excluded.notes), targets = COALESCE(targets, excluded.targets)').bind(y, text(d.aim), text(d.notes, 20000), d.targets ? JSON.stringify(cleanTargets(d.targets)) : null),
    env.DB.prepare(`INSERT OR IGNORE INTO marketing_weeks (week_on, main_job, social_focus) SELECT ${g('week_on')}, ${g('main_job')}, ${g('social_focus')} FROM json_each(?) j`).bind(JSON.stringify(L('weeks'))),
  ]);
  const ch = await applyChanges(env, y, L('changes'));
  const ids = new Map((await all(env, 'SELECT id, name FROM campaigns WHERE year = ?', y)).map((c) => [c.name.toLowerCase(), c.id]));
  const cid = (n) => ids.get(String(n || '').trim().toLowerCase()) || null;
  const jobs = L('jobs').map((j) => ({ title: text(j.title, 1000), due_on: date(j.due_on), who: text(j.who, 200), cid: cid(j.campaign) }));
  const posts = L('posts').map((p) => ({ week_on: monday(p.week_on), cid: cid(p.campaign), idea: text(p.idea), caption: text(p.caption, 5000), places: text(p.places, 200) || 'Instagram and Facebook' }));
  const costs = d.campaigns.flatMap((c) => (c.costs || []).map((x) => ({ cid: cid(c.name), bundle: text(c.name, 200), name: text(x.name, 200), months: JSON.stringify(months12(x.months)), state: x.state === 'idea' ? 'idea' : 'planned', why: text(x.why) })));
  const js = JSON.stringify(costs);
  const more = await env.DB.batch([
    env.DB.prepare(`INSERT INTO tasks (title, due_on, who, campaign_id, area) SELECT ${g('title')}, ${g('due_on')}, ${g('who')}, ${g('cid')}, 'marketing' FROM json_each(?) j WHERE NOT EXISTS (SELECT 1 FROM tasks t WHERE t.area = 'marketing' AND t.title = ${g('title')} AND COALESCE(t.campaign_id, 0) = COALESCE(${g('cid')}, 0))`).bind(JSON.stringify(jobs)),
    env.DB.prepare(`INSERT INTO marketing_posts (week_on, campaign_id, idea, caption, places) SELECT ${g('week_on')}, ${g('cid')}, ${g('idea')}, ${g('caption')}, ${g('places')} FROM json_each(?) j WHERE NOT EXISTS (SELECT 1 FROM marketing_posts p WHERE p.idea = ${g('idea')} AND p.week_on = ${g('week_on')})`).bind(JSON.stringify(posts)),
    // A cost already in Running Costs under the same name is taken over, amount and all, rather than added again.
    env.DB.prepare(`UPDATE running_costs SET source = 'campaign', source_id = (SELECT ${g('cid')} FROM json_each(?1) j WHERE lower(${g('name')}) = lower(running_costs.name)), bundle = (SELECT ${g('bundle')} FROM json_each(?1) j WHERE lower(${g('name')}) = lower(running_costs.name)) WHERE year = ?2 AND source IS NULL AND lower(name) IN (SELECT lower(${g('name')}) FROM json_each(?1) j)`).bind(js, y),
    env.DB.prepare(`INSERT INTO running_costs (year, section, name, months, state, bundle, why, source, source_id) SELECT ?, 'Marketing', ${g('name')}, ${g('months')}, ${g('state')}, ${g('bundle')}, ${g('why')}, 'campaign', ${g('cid')} FROM json_each(?) j WHERE NOT EXISTS (SELECT 1 FROM running_costs r WHERE r.year = ? AND lower(r.name) = lower(${g('name')}))`).bind(y, js, y),
  ]);
  return { year: y, campaigns: res[0].meta.changes, weeks: res[2].meta.changes, jobs: more[0].meta.changes, posts: more[1].meta.changes, costs: more[3].meta.changes, taken: more[2].meta.changes, ...ch };
}

// ---------- The page ----------
export async function planRoutes({ env, request, url, parts, method, email, layout }) {
  if (method === 'POST') {
    if (parts[2] === 'load') {
      const f = await request.formData(), file = f.get('file'), y = Number(f.get('year')) || new Date().getFullYear();
      let d; try { d = JSON.parse(await file.text()); } catch (e) { return redirect(`/admin/marketing?year=${y}&err=${encodeURIComponent('That file could not be read. It should be the plan file, ending in .json.')}`); }
      try { const r = await load(env, d); return redirect(`/admin/marketing?year=${r.year}&loaded=${encodeURIComponent([r.campaigns, r.weeks, r.jobs, r.posts, r.costs + r.taken].join(','))}${r.changed ? '&changed=' + r.changed : ''}${r.kept.length ? '&kept=' + encodeURIComponent(r.kept.join('; ')) : ''}`); } catch (e) { return redirect(`/admin/marketing?year=${y}&err=${encodeURIComponent(/^(That|The|A) /.test(e.message) ? e.message : 'The plan could not be loaded.')}`); }
    }
    let d; try { d = await request.json(); } catch (e) { return json({ error: 'Not understood' }, 400); }
    const r = parts[2] === 'delete' ? await remove(env, d) : parts[2] === 'save' ? await save(env, d) : null;
    return r ? json(r) : json({ error: 'That could not be saved' }, 400);
  }
  if (parts[2]) return html('Not found', 404);
  const now = new Date(), qy = url.searchParams.get('year');
  const y = /^20\d\d$/.test(qy || '') ? Number(qy) : now.getUTCFullYear() + (now.getUTCMonth() === 11 ? 1 : 0);
  const campaigns = await all(env, "SELECT * FROM campaigns WHERE year = ? ORDER BY COALESCE(starts_on, '9999'), id", y);
  // A plan can start before its year does: the calendar begins with its earliest campaign or job, up to six months back.
  const early = await one(env, "SELECT min(d) AS d FROM (SELECT starts_on AS d FROM campaigns WHERE year = ?1 UNION ALL SELECT t.due_on FROM tasks t JOIN campaigns c ON c.id = t.campaign_id WHERE c.year = ?1 AND t.area = 'marketing')", y);
  const jan = monday(`${y}-01-01`), z = `${y}-12-31`, a = early && early.d && early.d < jan ? monday(early.d < addDays(jan, -182) ? addDays(jan, -182) : early.d) : jan;
  const plan = await one(env, 'SELECT aim, notes, targets FROM marketing_plans WHERE year = ?', y);
  const weeks = await all(env, 'SELECT * FROM marketing_weeks WHERE week_on BETWEEN ? AND ? ORDER BY week_on', a, z);
  const posts = await all(env, 'SELECT id, week_on, campaign_id, idea, caption, photo, places, status FROM marketing_posts WHERE week_on BETWEEN ? AND ? ORDER BY week_on, id', a, z);
  const jobs = await all(env, "SELECT t.id, t.title, t.due_on, t.campaign_id, t.who, t.done FROM tasks t LEFT JOIN campaigns c ON c.id = t.campaign_id WHERE t.area = 'marketing' AND (c.year = ?1 OR (t.due_on BETWEEN ?2 AND ?3 AND c.id IS NULL) OR (t.due_on IS NULL AND c.id IS NULL)) ORDER BY COALESCE(t.due_on, '9999'), t.id", y, a, z);
  const costs = (await all(env, "SELECT * FROM running_costs WHERE year = ? AND source = 'campaign' ORDER BY id", y)).map(costRow);
  const loose = (await all(env, "SELECT id, name, months, state FROM running_costs WHERE year = ? AND section = 'Marketing' AND source IS NULL ORDER BY name", y)).map(costRow);
  const count = async (sql) => new Map((await all(env, sql, y)).map((r) => [r.cid, r]));
  const enq = await count("SELECT e.campaign_id AS cid, count(*) AS n, sum(CASE WHEN e.status IN ('proposal', 'booked') OR EXISTS (SELECT 1 FROM files f WHERE f.enquiry_id = e.id AND f.kind = 'proposal') THEN 1 ELSE 0 END) AS p FROM enquiries e JOIN campaigns c ON c.id = e.campaign_id WHERE c.year = ? GROUP BY 1");
  const bk = await count("SELECT COALESCE(b.campaign_id, e.campaign_id) AS cid, count(*) AS n, sum(COALESCE(b.value_eur, 0)) AS v FROM bookings b LEFT JOIN enquiries e ON e.id = b.enquiry_id JOIN campaigns c ON c.id = COALESCE(b.campaign_id, e.campaign_id) WHERE b.status IN ('confirmed', 'completed') AND c.year = ? GROUP BY 1");
  const spent = await count("SELECT m.campaign_id AS cid, sum(m.amount_eur - m.iva_eur) AS n FROM money m JOIN campaigns c ON c.id = m.campaign_id WHERE m.type = 'normal' AND m.direction = 'out' AND c.year = ? GROUP BY 1");
  for (const c of campaigns) c.r = { enquiries: (enq.get(c.id) || {}).n || 0, proposals: (enq.get(c.id) || {}).p || 0, bookings: (bk.get(c.id) || {}).n || 0, value: (bk.get(c.id) || {}).v || 0, spent: (spent.get(c.id) || {}).n || 0 };
  // For the targets: bookings by date and type, and retreat enquiries by day and where they came from. No names of people who asked.
  const books = await all(env, `SELECT id, COALESCE(title, 'Booking') AS title, kind, start_date, end_date, status, substr(created_at, 1, 10) AS made FROM bookings WHERE status <> 'cancelled' AND kind IN ('venue_hire', 'flexible_retreat', 'exclusive_hire', 'rental') AND start_date BETWEEN ? AND ? ORDER BY start_date`, `${y - 1}-01-01`, `${y + 1}-12-31`);
  const enqs = await all(env, `SELECT substr(COALESCE(received_on, created_at), 1, 10) AS d, lower(COALESCE(channel, '') || ' ' || COALESCE(campaign_source, '') || ' ' || COALESCE(source, '')) AS s FROM enquiries WHERE stream IN ${HIRE} AND substr(COALESCE(received_on, created_at), 1, 10) >= ? ORDER BY 1`, `${y - 2}-01-01`);
  let targets = null; try { targets = cleanTargets(JSON.parse((plan && plan.targets) || 'null')); } catch (e) { targets = null; }
  targets = targets || { targets: [], enquiries: { rate: 15, start: 0, from: today(), by: `${y}-06-30`, note: null }, sources: [] };
  const years = [...new Set([...(await all(env, 'SELECT DISTINCT year FROM campaigns')).map((r) => r.year), now.getUTCFullYear(), now.getUTCFullYear() + 1, y])].sort();
  const data = JSON.stringify({ year: y, today: today(), first: a, last: monday(z), plan: { aim: (plan && plan.aim) || '', notes: (plan && plan.notes) || '' }, targets, books, enqs, campaigns, weeks, posts, jobs, costs, loose }).replace(/</g, '\\u003c');
  const empty = !campaigns.length && !weeks.length && !jobs.length;
  const up = `<form method="post" action="/admin/marketing/load" enctype="multipart/form-data" style="display:flex;gap:10px;flex-wrap:wrap;margin:0"><input type="hidden" name="year" value="${y}"><input type="file" name="file" accept=".json,application/json" required style="max-width:100%" aria-label="Plan file"><button class="btn2 i i-upload" type="submit">Load it</button></form>`;
  const ld = (url.searchParams.get('loaded') || '').split(',').map(Number), err = url.searchParams.get('err');
  const i = years.indexOf(y);
  return layout('Marketing plan', 'marketing', email, `${CSS}
<nav class="pgbar pgtabs pl-t noprint" aria-label="Plan">${[['overview', 'Overview'], ['campaigns', 'Campaigns'], ['calendar', 'Calendar'], ['targets', 'Targets'], ['posts', 'Posts'], ['notes', 'Aim & notes']].map(([k, l]) => `<button type="button" data-tab="${k}">${l}</button>`).join('')}<span id="pl-s" aria-live="polite">Saved</span></nav>
<div class="top"><div><h1>Marketing plan</h1><p class="lead">Campaigns, what happens each week, posts and costs. Change anything here and it saves itself.</p></div>
<form class="yr" method="get" action="/admin/marketing">${years[i - 1] ? `<a class="btn2" href="/admin/marketing?year=${years[i - 1]}" aria-label="Year before">‹</a>` : ''}<select name="year" aria-label="Year" onchange="this.form.submit()">${years.map((v) => `<option${v === y ? ' selected' : ''}>${v}</option>`).join('')}</select>${years[i + 1] ? `<a class="btn2" href="/admin/marketing?year=${years[i + 1]}" aria-label="Year after">›</a>` : ''}</form></div>
${err ? `<div class="note" style="background:#f3d6d8">${esc(err)} Nothing has gone in.</div>` : ''}${ld.length === 5 && ld.every(Number.isFinite) ? `<div class="note" style="background:#dfe7d8">${ld.some(Boolean) || url.searchParams.get('changed') ? `Loaded: ${ld[0]} campaigns, ${ld[1]} weeks, ${ld[2]} jobs, ${ld[3]} posts and ${ld[4]} costs.` : 'Nothing new to load.'} Anything already here was left alone.${Number(url.searchParams.get('changed')) ? ` ${Number(url.searchParams.get('changed'))} corrections made to wording and jobs.` : ''}${url.searchParams.get('kept') ? ` These have been edited, so their wording was not changed: ${esc(url.searchParams.get('kept'))}.` : ''}</div>` : ''}
<div id="pl-week">${await marketingPanel(env, `/admin/marketing?year=${y}`)}</div>
${empty ? `<section class="panel"><h2>Start the ${y} plan</h2><p style="margin:0 0 12px">Load the plan file from the Marketing chat, or start with a campaign below.</p>${up}</section>` : ''}
<div id="tg-top"></div>
<div id="pl"></div>
${empty ? '' : `<details><summary style="cursor:pointer;font-size:14px">Load a plan file</summary><div style="margin-top:10px">${up}</div></details>`}
<dialog id="pl-pick"><div style="display:flex;gap:10px;align-items:center;margin-bottom:12px"><input type="search" placeholder="Search photos: pool, Domo, food" aria-label="Search photos" style="flex:1"><button class="btn2" type="button" data-close>Close</button></div><div class="g"></div></dialog>
<datalist id="pl-pl"><option value="Instagram and Facebook"><option value="Instagram story"><option value="Facebook event"><option value="Newsletter"><option value="LinkedIn"></datalist>
<script id="pl-data" type="application/json">${data}</script><script>${CLIENT}</script>`);
}

const CSS = `<style>
.yr{display:flex;gap:6px;align-items:center}.yr select{font-size:18px;font-weight:700;padding:7px 10px}.sm{font-size:13px;color:#4a4a42}.neg{color:#A73E46}
.pl-t{position:sticky;top:0;z-index:6;background:#F1EFDC;padding-top:8px}#pl-s{margin-left:auto;font-size:13px;color:#4a4a42}#pl-s button{border:0;padding:0;text-decoration:underline;color:#A73E46}
#pl{display:flex;flex-direction:column;gap:16px}.dot{display:inline-block;width:11px;height:11px;border-radius:3px;margin-right:7px;flex:none}
.cp>summary{display:grid;grid-template-columns:18px minmax(0,1fr) auto;gap:10px;cursor:pointer;list-style:none;align-items:start}.cp>summary::-webkit-details-marker,.it>summary::-webkit-details-marker{display:none}.cp>summary:before,.it>summary:before{content:'▸';color:#4a4a42}.cp[open]>summary:before,.it[open]>summary:before{content:'▾'}.cp h2{margin:0;font-size:21px}
.res{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:10px;margin:14px 0;text-align:center;background:#f4efd8;border-radius:10px;padding:12px}.res b{display:block;font-size:20px}.res span{font-size:13px;color:#4a4a42}
.f{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:12px;margin:14px 0}.f label,.mg label{display:flex;flex-direction:column;gap:5px;font-size:13px;font-weight:600}.f .w{grid-column:1/-1}.f textarea{min-height:64px}
.sh{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:20px 0 6px}.sh h3{margin:0;font-size:17px}.sh .btn2{padding:5px 11px;font-size:13px}
.ir{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:8px;border-top:1px solid #e6e0c8;align-items:start}.ir>input[type=checkbox]{width:19px;height:19px;margin:10px 0 0}.it>summary{display:grid;grid-template-columns:14px minmax(0,1fr) auto;gap:8px;padding:9px 0;cursor:pointer;list-style:none;font-size:15px}.it .ed{padding:0 0 14px 22px}.dn>details>summary{text-decoration:line-through;opacity:.6}
.mv{display:flex;gap:4px;padding-top:6px}.mv button{font:inherit;font-size:13px;border:1px solid #ddd8bd;background:#fff;border-radius:6px;width:28px;height:28px;cursor:pointer;line-height:1}.mv button:hover{background:#F1DDA9}
.wk{display:grid;grid-template-columns:120px minmax(0,1fr);gap:16px}.wk.now{border:2px solid #A73E46}.wk .d b{font-size:18px;display:block}.wf{display:grid;grid-template-columns:1fr 1fr;gap:14px}.wf>div>.t{display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:600;margin-bottom:4px}.wf textarea{width:100%;min-height:58px;resize:vertical;font-size:15px}.wf .mv{padding:0}.wf .mv button{width:26px;height:24px}
.cs{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}.cs span{display:inline-flex;align-items:center;font-size:13px;background:#f4efd8;border-radius:999px;padding:3px 11px 3px 8px}.mg{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;margin:10px 0}.mg input{width:100%;min-width:0;padding:7px;text-align:right}.bad{border-color:#A73E46!important;background:#f3d6d8!important}
.ph{width:110px;height:82px;border-radius:8px;background:#e6dcc0 center/cover}.th{width:44px;height:34px;border-radius:5px;background:#e6dcc0 center/cover;display:inline-block}
#tg-top{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:12px;margin-bottom:14px}#tg-top:empty,#tg-top[hidden]{display:none}#tg-top button{font:inherit;text-align:left;color:#191919;background:#FBFAF0;border:1px solid #ddd8bd;border-radius:12px;padding:14px 16px;cursor:pointer;display:flex;flex-direction:column;gap:3px}#tg-top button:hover{border-color:#A73E46}#tg-top b{font-size:22px}
.pg{display:block;height:6px;border-radius:3px;background:#e6dcc0;overflow:hidden;margin:5px 0 3px}.pg i{display:block;height:100%;background:#3B4E3E;border-radius:3px}
.yr-s{overflow-x:auto}.yr-g{min-width:760px;display:grid;grid-template-columns:190px minmax(0,1fr);row-gap:4px;align-items:center}.yr-m{display:grid}.yr-m button{font:inherit;font-size:14px;border:1px solid transparent;border-radius:8px;background:none;color:#191919;padding:6px 2px;cursor:pointer;text-align:center;line-height:1.2}.yr-m button small{display:block;font-size:11px;color:#4a4a42;min-height:14px}.yr-m button:hover{background:#f4efd8}.yr-m button.on{background:#3B4E3E;color:#fff}.yr-m button.on small{color:#fff}
.yr-n{font:inherit;font-size:13px;text-align:left;border:0;background:none;color:#191919;cursor:pointer;padding:3px 8px 3px 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.yr-n:hover{text-decoration:underline}.yr-b{position:relative;height:22px;background-size:var(--c) 100%;background-image:linear-gradient(90deg,#e6e0c8 1px,transparent 1px)}.yr-b i{position:absolute;top:4px;height:14px;border-radius:4px;min-width:6px}.yr-b u{position:absolute;top:0;bottom:0;width:2px;background:#A73E46}
#pl-pick{width:min(900px,94vw);max-height:86vh;border:0;border-radius:14px;padding:18px}#pl-pick::backdrop{background:rgba(25,25,25,.5)}#pl-pick .g{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}#pl-pick .g button{aspect-ratio:4/3;border:0;border-radius:8px;background:#e6dcc0 center/cover;cursor:pointer}
@media(max-width:700px){.yr-g{grid-template-columns:130px minmax(0,1fr);min-width:700px}.yr-n{position:sticky;left:0;background:#FBFAF0;z-index:2}.wk{grid-template-columns:1fr;gap:8px}.wf{grid-template-columns:1fr}.mg{grid-template-columns:repeat(3,minmax(0,1fr))}.ir .mv{flex-direction:column}}
</style>`;

// Runs in the browser. No backticks or dollar-braces in here: it sits inside a template string.
const CLIENT = String.raw`(function(){
var D=JSON.parse(document.getElementById('pl-data').textContent),box=document.getElementById('pl');
var M=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],C=['#257de0','#f47230','#00b894','#f2a600','#ee7fac','#008a17','#6a4ce2','#ec4647'];
var LIST={campaign:D.campaigns,post:D.posts,job:D.jobs,cost:D.costs},open={},tab='overview',extra=0,month=null,T=D.targets,weekMap={};
D.weeks.forEach(function(w){weekMap[w.week_on]=w});
function E(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return '&#'+c.charCodeAt(0)+';'})}
function add(d,n){var x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)}
function mon(d){return add(d,-((new Date(d+'T12:00:00Z').getUTCDay()+6)%7))}
function nice(d,long){return d?new Date(d+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:long?'long':'short',timeZone:'UTC'}):''}
function eur(n){return (Math.round(n)<0?'−':'')+'€'+Math.round(Math.abs(n)).toLocaleString('en-GB')}
function sum(a){return a.reduce(function(x,y){return x+y},0)}
function parse(s){s=String(s).replace(/[€\s]/g,'');if(s==='')return 0;if(!/^\d[\d.,]*$/.test(s))return null;if(/^\d{1,3}([.,]\d{3})+$/.test(s))s=s.replace(/[.,]/g,'');else{var k=Math.max(s.lastIndexOf('.'),s.lastIndexOf(','));if(k>=0)s=s.slice(0,k).replace(/[.,]/g,'')+'.'+s.slice(k+1).replace(/[.,]/g,'')}var n=Number(s);return isFinite(n)&&n<1e7?Math.round(n*100)/100:null}
function get(k,id){return LIST[k].filter(function(x){return x.id===Number(id)})[0]}
function camp(id){return id?get('campaign',id):null}
function hue(c){return C[D.campaigns.indexOf(c)%C.length]}
function dot(c){return '<i class="dot" style="background:'+hue(c)+'"></i>'}
function o(list,v){return list.map(function(x){return '<option value="'+E(x[0])+'"'+(String(x[0])===String(v==null?'':v)?' selected':'')+'>'+E(x[1])+'</option>'}).join('')}
var ST=[['idea','Idea'],['planned','Planned'],['running','Running'],['done','Done']],PS=[['draft','Draft'],['approved','Approved'],['posted','Posted']];
function lab(l,v){return (l.filter(function(x){return x[0]===v})[0]||['',''])[1]}
function campOpts(v){return o([['','None']].concat(D.campaigns.map(function(c){return [c.id,c.name]})),v)}
function chip(t,c){return '<span class="chip '+c+'">'+E(t)+'</span>'}
function det(key,cls,head,body){return '<details class="'+cls+'" data-o="'+key+'"'+(open[key]?' open':'')+'><summary>'+head+'</summary>'+body+'</details>'}
function mv(k,id){return '<span class="mv"><button type="button" data-mv="-7" data-kind="'+k+'" data-id="'+id+'" title="A week earlier" aria-label="Move a week earlier">↑</button><button type="button" data-mv="7" data-kind="'+k+'" data-id="'+id+'" title="A week later" aria-label="Move a week later">↓</button></span>'}
function fld(l,k,v,cls,tag){return '<label class="'+(cls||'')+'">'+l+(tag==='area'?'<textarea data-k="'+k+'">'+E(v)+'</textarea>':'<input data-k="'+k+'" value="'+E(v)+'"'+(tag||'')+'>')+'</label>'}
function sel(l,k,opts){return '<label>'+l+'<select data-k="'+k+'">'+opts+'</select></label>'}
function acts(k,more){return '<div style="display:flex;gap:10px;flex-wrap:wrap">'+(more||'')+'<button class="btn2 i i-copy" type="button" data-do="copy">Copy</button><button class="btn-del i i-bin" type="button" data-do="del" style="margin-left:auto">Remove</button></div>'}

function jobHead(j,where){var late=!j.done&&j.due_on&&j.due_on<D.today,c=camp(j.campaign_id);return '<span>'+E(j.title)+(j.who?' <span class="sm">('+E(j.who)+')</span>':'')+(where!=='c'&&c?'<br><span class="sm">'+dot(c)+E(c.name)+'</span>':'')+'</span><span class="sm'+(late?' neg':'')+'">'+(late?'Late: ':'')+(j.due_on?nice(j.due_on):'No date')+'</span>'}
function jobRow(j,where){return '<div class="ir'+(j.done?' dn':'')+'" data-kind="job" data-id="'+j.id+'"><input type="checkbox" data-done aria-label="Done: '+E(j.title)+'"'+(j.done?' checked':'')+'>'+det('job'+j.id,'it',jobHead(j,where),'<div class="ed"><div class="f">'+fld('Job','title',j.title,'w')+fld('By','due_on',j.due_on,'',' type="date"')+fld('Who to contact or chase','who',j.who)+sel('Campaign','campaign_id',campOpts(j.campaign_id))+'</div>'+acts('job')+'</div>')+(j.due_on?mv('job',j.id):'<span></span>')+'</div>'}
function postHead(p,where){var c=camp(p.campaign_id);return '<span>'+E(p.idea||'Post with no idea yet')+'<br><span class="sm">'+(where==='p'?'':'Post. ')+(c&&where!=='c'?dot(c)+E(c.name)+'. ':'')+E(p.places||'')+(where==='c'?', week of '+nice(p.week_on):'')+'</span></span><span style="display:flex;gap:8px;align-items:center">'+(p.photo?'<i class="th" style="background-image:url(/media/'+encodeURI(p.photo).replace(/[()]/g,escape)+')"></i>':'')+chip(lab(PS,p.status),p.status==='draft'?'check':p.status==='posted'?'hid':'pub')+'</span>'}
function postRow(p,where){return '<div class="ir" data-kind="post" data-id="'+p.id+'"><span></span>'+det('post'+p.id,'it',postHead(p,where),'<div class="ed"><div class="f">'+fld('Idea','idea',p.idea,'w')+fld('Caption','caption',p.caption,'w','area')+fld('Any day in the week it goes out','week_on',p.week_on,'',' type="date"')+fld('Where it goes','places',p.places,'',' list="pl-pl"')+sel('Status','status',o(PS,p.status))+sel('Campaign','campaign_id',campOpts(p.campaign_id))+'</div><div style="display:flex;gap:12px;align-items:center;margin:0 0 14px">'+(p.photo?'<span class="ph" style="background-image:url(/media/'+encodeURI(p.photo).replace(/[()]/g,escape)+')"></span>':'')+'<button class="btn2" type="button" data-do="photo">'+(p.photo?'Change the photo':'Choose a photo')+'</button>'+(p.photo?'<button class="btn2" type="button" data-do="nophoto">Take it off</button>':'')+'</div>'+acts('post',p.caption?'<button class="btn2 i i-copy" type="button" data-do="cap">Copy the caption</button>':'')+'</div>')+mv('post',p.id)+'</div>'}
function when(m){var w=M.filter(function(_,i){return m[i]});return w.length?w.join(', '):'no month yet'}
function costHead(c){return '<span>'+E(c.name)+'<br><span class="sm">'+when(c.months)+'</span></span><span>'+(c.state==='idea'?chip('Idea','check')+' ':'')+'<b>'+eur(sum(c.months))+'</b></span>'}
function costRow(c){return '<div class="ir" data-kind="cost" data-id="'+c.id+'"><span></span>'+det('cost'+c.id,'it',costHead(c),'<div class="ed"><div class="f">'+fld('What','name',c.name)+sel('State','state',o([['planned','Planned'],['idea','Idea']],c.state))+'</div><div class="mg">'+M.map(function(m,i){return '<label>'+m+'<input data-mo="'+i+'" inputmode="decimal" value="'+c.months[i]+'"></label>'}).join('')+'</div>'+acts('cost')+'</div>')+'<span></span></div>'}

function campHead(c){return '<div><h2><i class="dot" style="background:'+hue(c)+'"></i>'+E(c.name)+'</h2><div class="sm" style="margin-top:4px">'+(c.starts_on?nice(c.starts_on)+(c.ends_on?' to '+nice(c.ends_on):''):'No dates yet')+(c.audience?'. '+E(c.audience):'')+'</div>'+(c.aim?'<div style="margin-top:6px;font-size:15px"><b>Aim:</b> '+E(c.aim)+'</div>':'')+'</div><span>'+chip(lab(ST,c.status),c.status==='idea'?'check':c.status==='done'?'hid':'pub')+'</span>'}
function of(k,c){return LIST[k].filter(function(x){return x.campaign_id===c.id})}
function link(c,src){return 'https://www.fincalalola.com/'+({stays:'rent',events:'events'}[c.purpose]||'retreats')+'?utm_source='+src+'&utm_campaign='+encodeURIComponent(c.tag)}
function res(c){var pl=sum(of('cost',c).filter(function(x){return x.state==='planned'}).map(function(x){return sum(x.months)}));return '<div class="res"><div><b>'+c.r.enquiries+'</b><span>Enquiries</span></div><div><b>'+c.r.proposals+'</b><span>Proposals</span></div><div><b>'+c.r.bookings+'</b><span>Bookings'+(c.r.value?', '+eur(c.r.value):'')+'</span></div><div><b>'+eur(c.r.spent)+'</b><span>Spent of '+eur(pl)+' planned</span></div></div>'}
function campCard(c){var j=of('job',c),p=of('post',c),k=of('cost',c);
return '<section class="panel" data-kind="campaign" data-id="'+c.id+'">'+det('campaign'+c.id,'cp',campHead(c),res(c)
+'<div class="f">'+fld('Name','name',c.name)+sel('What it is for','purpose',o([['',''],['retreats','Retreats'],['stays','Stays'],['events','Events']],c.purpose))+sel('Status','status',o(ST,c.status))+fld('Starts','starts_on',c.starts_on,'',' type="date"')+fld('Ends','ends_on',c.ends_on,'',' type="date"')+fld('Aim','aim',c.aim)+fld('Who it is for','audience',c.audience,'w')+fld('The offer, or what we ask them to do','offer',c.offer,'w','area')+fld('Notes','notes',c.notes,'w','area')+'</div>'
+'<div class="sh"><h3>Jobs</h3><button class="btn2 i i-plus" type="button" data-new="job">Add a job</button></div>'+(j.map(function(x){return jobRow(x,'c')}).join('')||'<p class="sm">No jobs yet.</p>')
+'<div class="sh"><h3>Posts</h3><button class="btn2 i i-plus" type="button" data-new="post">Add a post</button></div>'+(p.map(function(x){return postRow(x,'c')}).join('')||'<p class="sm">No posts yet.</p>')
+'<div class="sh"><h3>Costs before IVA</h3><button class="btn2 i i-plus" type="button" data-new="cost">Add a cost</button></div>'+(k.map(costRow).join('')||'<p class="sm">No costs yet.</p>')+(k.length?'<p class="sm" style="margin:8px 0 0">These also show in <a href="/admin/finances/running?year='+D.year+'">Running Costs</a>. Change them here.</p>':'')
+(D.loose.length?'<label class="sm" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px">Already in Running Costs? <select data-take style="max-width:100%"><option value="">Move a cost into this campaign</option>'+D.loose.map(function(x){return '<option value="'+x.id+'">'+E(x.name)+' ('+eur(sum(x.months))+')</option>'}).join('')+'</select></label>':'')
+'<div class="sh"><h3>Counting its results</h3></div><div class="f">'+fld('Tag in its links','tag',c.tag,'',' placeholder="e.g. autumn-2027"')+'</div>'+(c.tag?'<p class="sm" style="margin:0 0 6px">Use these links and enquiries from the website count here by themselves. For any other enquiry, booking or bill, pick this campaign on its own page.</p>'+(/fincalalola\.com$/.test(location.hostname)?'':'<p class="sm" style="margin:0 0 6px;color:#A73E46">Don’t use these yet. They go to the old website until the new one moves to fincalalola.com.</p>')+[['email','Emails'],['google','Google'],['meta','Meta']].map(function(s){return '<div style="display:flex;gap:10px;align-items:center;padding:4px 0;font-size:13px"><b style="width:56px">'+s[1]+'</b><span style="overflow-wrap:anywhere;flex:1">'+E(link(c,s[0]))+'</span><button class="btn2 i i-copy" type="button" style="padding:4px 10px" data-copy="'+E(link(c,s[0]))+'">Copy</button></div>'}).join(''):'<p class="sm" style="margin:0">Add a tag to count enquiries from the website.</p>')
+'<div style="margin-top:18px">'+acts('campaign')+'</div>')+'</section>'}

function has(w){var e=add(w,6),x=weekMap[w];return !!(x&&(x.main_job||x.social_focus))||D.posts.some(function(p){return p.week_on===w})||D.jobs.some(function(j){return j.due_on&&j.due_on>=w&&j.due_on<=e})}
function weeks(){var f=null,l=null,w,out=[];for(w=D.first;w<=D.last;w=add(w,7))if(has(w)){f=f||w;l=w}
var now=mon(D.today);if(!f){f=now>=D.first&&now<=D.last?now:D.first;l=add(f,21)}l=add(l,7*extra);if(l>D.last)l=D.last;for(w=f;w<=l;w=add(w,7))out.push(w);return out}
function wfield(w,k,l){return '<div><div class="t"><span>'+l+'</span><span class="mv"><button type="button" data-sw="-7" data-f="'+k+'" title="Swap with the week before" aria-label="Move '+l+' a week earlier">↑</button><button type="button" data-sw="7" data-f="'+k+'" title="Swap with the week after" aria-label="Move '+l+' a week later">↓</button></span></div><textarea data-wk="'+k+'" aria-label="'+l+', week of '+nice(w,1)+'">'+E((weekMap[w]||{})[k])+'</textarea></div>'}
// The year at the top of the calendar: months across, a bar for each campaign.
function ym(d){return d.slice(0,7)}
function months(){var a=ym(D.first),out=[],y=Number(a.slice(0,4)),m=Number(a.slice(5));if(D.first.slice(0,4)!==String(D.year)&&!D.campaigns.concat(D.jobs).some(function(x){var d=x.starts_on||x.due_on;return d&&d<D.year+'-01-01'})){y=D.year;m=1}
while(y<D.year||y===D.year&&m<=12){out.push(y+'-'+(m<10?'0':'')+m);if(++m>12){m=1;y++}}return out}
function mdays(k){return new Date(Date.UTC(Number(k.slice(0,4)),Number(k.slice(5)),0)).getUTCDate()}
function mname(k,l){return new Date(k+'-15T12:00:00Z').toLocaleDateString('en-GB',{month:l?'long':'short',timeZone:'UTC'})}
function inMonth(w,k){return ym(w)===k||ym(add(w,6))===k}
function pickMonth(ms){if(month)return;var t=ym(D.today);if(ms.indexOf(t)>=0){month=t;return}month=ms.filter(function(k){for(var w=mon(k+'-01');ym(w)<=k;w=add(w,7))if(inMonth(w,k)&&has(w))return true;return false})[0]||ms[0]}
function strip(ms){function pos(d){var k=ym(d),i=ms.indexOf(k);if(i<0)return k<ms[0]?0:100;return (i+(Number(d.slice(8))-1)/mdays(k))/ms.length*100}
var cs=D.campaigns.filter(function(c){return c.starts_on}),t=ms.indexOf(ym(D.today))>=0?'<u style="left:'+pos(D.today)+'%" title="Today"></u>':'';
return '<section class="panel"><div class="sh" style="margin:0 0 8px"><h3>'+D.year+' at a glance</h3><button class="btn2" type="button" data-month="all" aria-pressed="'+(month==='all')+'">'+(month==='all'?'Showing every week':'Show every week')+'</button></div><div class="yr-s"><div class="yr-g"><span class="sm">Pick a month to see its weeks</span><div class="yr-m" style="grid-template-columns:repeat('+ms.length+',1fr)">'+ms.map(function(k){var n=D.jobs.filter(function(j){return !j.done&&j.due_on&&ym(j.due_on)===k}).length;return '<button type="button" data-month="'+k+'" aria-pressed="'+(k===month)+'"'+(k===month?' class="on"':'')+' aria-label="'+mname(k,1)+' '+k.slice(0,4)+', '+n+' jobs to do">'+mname(k)+'<small>'+(n?n+(n===1?' job':' jobs'):'')+'</small></button>'}).join('')+'</div>'
+cs.map(function(c){var a=pos(c.starts_on),b=pos(add(c.ends_on&&c.ends_on>=c.starts_on?c.ends_on:c.starts_on,1));return '<button type="button" class="yr-n" data-go="'+c.id+'" title="Open '+E(c.name)+'">'+dot(c)+E(c.name)+'</button><div class="yr-b" style="--c:'+100/ms.length+'%"><i style="left:'+a+'%;width:'+Math.max(0,b-a)+'%;background:'+hue(c)+'" title="'+E(c.name)+': '+nice(c.starts_on)+(c.ends_on?' to '+nice(c.ends_on):'')+'"></i>'+t+'</div>'}).join('')+'</div></div></section>'}
function calendar(){var ms=months();pickMonth(ms);var ws=weeks(),now=mon(D.today),nod=D.jobs.filter(function(j){return !j.due_on&&!j.done});
if(month!=='all'){ws=[];for(var x=mon(month+'-01');ym(x)<=month;x=add(x,7))if(x>=D.first&&x<=D.last)ws.push(x)}
return strip(ms)+(month==='all'?'':'<h2 style="margin:6px 0 0">'+mname(month,1)+' '+month.slice(0,4)+'</h2>')+ws.map(function(w){var e=add(w,6),cs=D.campaigns.filter(function(c){return c.starts_on&&c.starts_on<=e&&(c.ends_on||c.starts_on)>=w}),j=D.jobs.filter(function(x){return x.due_on&&x.due_on>=w&&x.due_on<=e}),p=D.posts.filter(function(x){return x.week_on===w});
return '<section class="panel wk'+(w===now?' now':'')+'" data-w="'+w+'"><div class="d"><b>'+nice(w,1)+'</b><span class="sm">to '+nice(e,1)+'</span>'+(w===now?'<br><span class="chip pub">This week</span>':'')+'</div><div>'+(cs.length?'<div class="cs">'+cs.map(function(c){return '<span>'+dot(c)+E(c.name)+(c.starts_on>=w?' starts':(c.ends_on||'')<=e&&c.ends_on?' ends':'')+'</span>'}).join('')+'</div>':'')
+'<div class="wf">'+wfield(w,'main_job','Main job')+wfield(w,'social_focus','Social focus')+'</div><div style="margin-top:10px">'+j.map(function(x){return jobRow(x)}).join('')+p.map(function(x){return postRow(x)}).join('')+'</div><div style="display:flex;gap:8px;margin-top:10px"><button class="btn2 i i-plus" type="button" data-new="job" style="padding:5px 11px;font-size:13px">Add a job</button><button class="btn2 i i-plus" type="button" data-new="post" style="padding:5px 11px;font-size:13px">Add a post</button></div></div></section>'}).join('')
+(month==='all'&&ws[ws.length-1]<D.last?'<div><button class="btn2" type="button" data-more>Show four more weeks</button></div>':'')+(nod.length?'<section class="panel"><h2>Jobs with no date</h2>'+nod.map(function(x){return jobRow(x)}).join('')+'</section>':'')}
function posts(){var by={};D.posts.forEach(function(p){(by[p.week_on]=by[p.week_on]||[]).push(p)});var k=Object.keys(by).sort();
return '<section class="panel"><div class="top" style="align-items:center"><div><h2 style="margin:0">Posts</h2><p class="lead" style="margin:4px 0 0">Nothing goes out by itself. Mark a post Posted once you have put it up.</p></div><button class="btn i i-plus" type="button" data-new="post">Add a post</button></div>'+(k.map(function(w){var f=(weekMap[w]||{}).social_focus;return '<div class="sh"><h3>Week of '+nice(w,1)+(f?' <span class="sm" style="font-weight:400">'+E(f)+'</span>':'')+'</h3></div>'+by[w].map(function(p){return postRow(p,'p')}).join('')}).join('')||'<p class="lead">No posts yet. Each week in the Calendar already has a focus to work from.</p>')+'</section>'}
// Targets: what to book, how many enquiries that takes, and where they should come from. Everything typed here is saved together.
function days(a,b){return Math.round((new Date(b+'T12:00:00Z')-new Date(a+'T12:00:00Z'))/864e5)}
function num(n){return String(Math.round(n*10)/10)}
function hits(t){return D.books.filter(function(b){return (t.counts==='house')===(b.kind==='rental')&&t.from&&t.to&&b.start_date>=t.from&&b.start_date<=t.to})}
function amount(t,l){return t.counts==='house'?sum(l.map(function(b){return b.end_date?Math.max(0,days(b.start_date,b.end_date))/7:0})):l.length}
function tally(t){var h=hits(t),ok=h.filter(function(b){return b.status!=='provisional'}),n=Math.round(amount(t,ok)*10)/10,p=Math.round((amount(t,h)-n)*10)/10;return {all:h,booked:n,held:Math.max(0,p),left:Math.max(0,Math.round((t.target-n)*10)/10)}}
function unit(t,n){return t.counts==='house'?(n===1?'week':'weeks'):(n===1?'retreat':'retreats')}
function sums(){var q=T.enquiries,rt=T.targets.filter(function(t){return t.counts!=='house'}),left=sum(rt.map(function(t){return Math.ceil(tally(t).left)})),seen={},since=0;
rt.forEach(function(t){tally(t).all.forEach(function(b){if(b.status!=='provisional'&&!seen[b.id]&&q.from&&b.made>=q.from){seen[b.id]=1;since++}})});
var got=D.enqs.filter(function(x){return q.from&&x.d>=q.from}),want=left+since,need=Math.ceil(want*q.rate),have=q.start+got.length,find=Math.max(0,need-have),s=q.from&&q.from>D.today?q.from:D.today,wk=q.by?days(s,q.by)/7:0;
return {left:left,since:since,want:want,got:got,need:need,have:have,find:find,weeks:wk,week:wk>0?find/Math.max(1,wk):0,alt:function(r){return Math.max(0,Math.ceil(want*r)-have)}}}
function pace(s){return !s.find?'Enough enquiries, if the rate holds':s.weeks<=0?s.find+' still to find, and the date has passed':s.find+' to find by '+nice(T.enquiries.by)+', about '+num(s.week)+' a week'}
function bySource(){var got=sums().got,rest=0,n=T.sources.map(function(){return 0}),words=T.sources.map(function(x){return String(x.match||'').toLowerCase().split(',').map(function(w){return w.trim()}).filter(Boolean)}),other=words.map(function(w){return !w.length}).indexOf(true);
got.forEach(function(g){var i=words.findIndex(function(w){return w.some(function(k){return g.s.indexOf(k)>=0})});if(i<0)i=other;if(i<0)rest++;else n[i]++});return {n:n,rest:rest}}
function bar(a,b){return '<span class="pg"><i style="width:'+(b?Math.min(100,a/b*100):0)+'%"></i></span>'}
function tHead(t){var y=tally(t);return '<span>'+E(t.name)+'<br><span class="sm">'+(t.from&&t.to?nice(t.from)+' to '+nice(t.to):'No dates yet')+'. '+(y.left?num(y.left)+' to book'+(t.by?' by '+nice(t.by,1):''):'All booked')+(y.held?', '+num(y.held)+' on hold':'')+'</span></span><span><b>'+num(y.booked)+' of '+num(t.target)+'</b> <span class="sm">'+unit(t,t.target)+'</span></span>'}
function sHead(x,i,r){return '<span>'+E(x.name)+(x.what?'<br><span class="sm">'+E(x.what)+'</span>':'')+'</span><span><b>'+r.n[i]+' of '+num(x.expected)+'</b> <span class="sm">received</span></span>'}
function tf(l,k,v,cls,x){return '<label class="'+(cls||'')+'">'+l+'<input data-t="'+k+'" value="'+E(v)+'"'+(x||'')+'></label>'}
function counted(t){var h=hits(t);return h.length?'Counted: '+h.map(function(b){return '<a href="/admin/bookings/'+b.id+'">'+E(b.title)+'</a>, '+nice(b.start_date)+(b.status==='provisional'?' (on hold)':'')}).join('; '):'No bookings counted yet.'}
function needs(){var s=sums(),q=T.enquiries;return '<div class="res"><div><b>'+s.need+'</b><span>Enquiries needed</span></div><div><b>'+s.have+'</b><span>We have ('+num(q.start)+' to start, '+s.got.length+' new)</span></div><div><b>'+s.find+'</b><span>Still to find</span></div><div><b>'+(s.weeks>0?num(s.week):'–')+'</b><span>A week, until '+(q.by?nice(q.by):'a date is set')+'</span></div></div><p style="margin:0 0 6px">'+s.want+' new '+(s.want===1?'retreat':'retreats')+' to win, at one booking for every '+num(q.rate)+' enquiries. If it takes 20 each, '+s.alt(20)+' to find. If it takes 10, '+s.alt(10)+'.</p><p class="sm" style="margin:0">'+(s.got.length<15?'Our own rate shows here after 15 new enquiries. So far: '+s.got.length+'.':s.since?'Our own rate so far: one booking for every '+num(s.got.length/s.since)+' new enquiries.':'Our own rate so far: '+s.got.length+' new enquiries and no booking yet.')+' Retreat enquiries in Backstage from the 18 months before the start date: '+D.enqs.filter(function(x){return q.from&&x.d<q.from&&x.d>=add(q.from,-548)}).length+'.</p>'}
function targets(){var q=T.enquiries,r=bySource(),rm='<div><button class="btn-del i i-bin" type="button" data-tdel>Remove</button></div>';
return '<section class="panel"><div class="sh" style="margin:0 0 6px"><h2 style="margin:0">What we want to book</h2><button class="btn2 i i-plus" type="button" data-tnew="targets">Add a target</button></div><p class="sm" style="margin:0 0 8px">Booked comes from Bookings, by start date and type. Retreats are venue hire, Flexible Retreats and exclusive hire. Whole house counts nights as weeks of seven.</p>'
+(T.targets.map(function(t,i){return '<div data-tl="targets" data-i="'+i+'" style="border-top:1px solid #e6e0c8">'+det('tg'+i,'it',tHead(t),'<div class="ed"><div class="f">'+tf('Name','name',t.name)+'<label>Counts<select data-t="counts">'+o([['retreats','Retreats'],['house','Whole house, in weeks']],t.counts)+'</select></label>'+tf('Target','target',t.target,'',' inputmode="decimal"')+tf('From','from',t.from,'',' type="date"')+tf('To','to',t.to,'',' type="date"')+tf('Book by','by',t.by,'',' type="date"')+tf('Note','note',t.note,'w')+'</div><p class="sm" data-counted>'+counted(t)+'</p>'+rm+'</div>')+'</div>'}).join('')||'<p class="sm">No targets yet.</p>')+'</section>'
+'<section class="panel"><h2 style="margin:0 0 6px">How many enquiries that takes</h2><div id="tg-need">'+needs()+'</div><div class="f" data-tl="enquiries">'+tf('Enquiries for each booking','rate',q.rate,'',' inputmode="decimal"')+tf('Enquiries we start with','start',q.start,'',' inputmode="decimal"')+tf('Count new ones from','from',q.from,'',' type="date"')+tf('Find them by','by',q.by,'',' type="date"')+'<label class="w">Notes, such as the averages used<textarea data-t="note" style="min-height:110px">'+E(q.note)+'</textarea></label></div></section>'
+'<section class="panel"><div class="sh" style="margin:0 0 6px"><h2 style="margin:0">Where they should come from</h2><button class="btn2 i i-plus" type="button" data-tnew="sources">Add a source</button></div><p class="sm" id="tg-src" style="margin:0 0 8px">'+srcLine()+'</p>'+(T.sources.map(function(x,i){return '<div data-tl="sources" data-i="'+i+'" style="border-top:1px solid #e6e0c8">'+det('ts'+i,'it',sHead(x,i,r),'<div class="ed"><div class="f">'+tf('Name','name',x.name)+tf('Enquiries expected','expected',x.expected,'',' inputmode="decimal"')+tf('What we do','what',x.what,'w')+tf('Based on','basis',x.basis,'w')+tf('Counts enquiries that came through','match',x.match,'w',' placeholder="e.g. Venue Retreat, RetreatHub. Leave empty to count all the others"')+'</div>'+rm+'</div>')+'</div>'}).join('')||'<p class="sm">No sources yet.</p>')+'</section>'}
function srcLine(){var r=bySource(),e=sum(T.sources.map(function(x){return x.expected})),f=sums();return num(e)+' expected, '+sum(r.n)+' received since '+(T.enquiries.from?nice(T.enquiries.from,1):'the start')+'.'+(r.rest?' '+r.rest+' came from somewhere not listed here.':'')+(e<f.need-T.enquiries.start?' That is '+num(f.need-T.enquiries.start-e)+' short of what we need.':'')}
function topBar(){var el=document.getElementById('tg-top');if(!T.targets.length){el.innerHTML='';return}var s=sums();
el.innerHTML=T.targets.map(function(t){var y=tally(t);return '<button type="button" data-tab="targets"><span class="sm">'+E(t.name)+'</span><span><b>'+num(y.booked)+' of '+num(t.target)+'</b> '+(t.counts==='house'?'weeks ':'')+'booked</span>'+bar(y.booked,t.target)+'<span class="sm">'+(y.left?num(y.left)+' to book'+(t.by?' by '+nice(t.by,1):''):'All booked')+'</span></button>'}).join('')+'<button type="button" data-tab="targets"><span class="sm">Retreat enquiries</span><span><b>'+s.have+' of '+s.need+'</b> needed</span>'+bar(s.have,s.need)+'<span class="sm">'+pace(s)+'</span></button>'}
// Refreshes the sums without redrawing the box being typed in.
function outs(){topBar();if(tab!=='targets')return;var r=bySource();document.getElementById('tg-need').innerHTML=needs();document.getElementById('tg-src').textContent=srcLine();
box.querySelectorAll('[data-tl=targets]').forEach(function(el){var t=T.targets[el.dataset.i];el.querySelector('summary').innerHTML=tHead(t);el.querySelector('[data-counted]').innerHTML=counted(t)});
box.querySelectorAll('[data-tl=sources]').forEach(function(el){el.querySelector('summary').innerHTML=sHead(T.sources[el.dataset.i],Number(el.dataset.i),r)})}
function typed(t){var w=t.closest('[data-tl]'),k=t.dataset.t,x=w.dataset.tl==='enquiries'?T.enquiries:T[w.dataset.tl][w.dataset.i],v=t.value;
if(['target','rate','start','expected'].indexOf(k)>=0){v=parse(v);t.classList.toggle('bad',v===null);if(v===null)return}x[k]=t.type==='date'?v||null:v;outs();save('targets:'+D.year)}

function notes(){return '<section class="panel" data-plan><div class="f"><label class="w">The aim for '+D.year+'<textarea data-pk="aim">'+E(D.plan.aim)+'</textarea></label><label class="w">Notes: terms, budget rules, numbers to watch<textarea data-pk="notes" style="min-height:420px">'+E(D.plan.notes)+'</textarea></label></div></section>'}
function draw(){topBar();['pl-week','tg-top'].forEach(function(i){document.getElementById(i).hidden=tab!=='overview'});document.querySelectorAll('.pl-t [data-tab]').forEach(function(b){b.classList.toggle('on',b.dataset.tab===tab);b.setAttribute('aria-pressed',b.dataset.tab===tab)});
if(tab==='campaigns'){var pl=sum(D.costs.filter(function(c){return c.state==='planned'}).map(function(c){return sum(c.months)})),id=sum(D.costs.filter(function(c){return c.state==='idea'}).map(function(c){return sum(c.months)}));
box.innerHTML='<div class="top" style="align-items:center"><div>'+(D.plan.aim?'<p style="margin:0;max-width:70ch">'+E(D.plan.aim)+'</p>':'')+'<p class="sm" style="margin:6px 0 0">Campaign costs planned: <b>'+eur(pl)+'</b>'+(id?', plus ideas worth '+eur(id):'')+', before IVA</p></div><button class="btn i i-plus" type="button" data-new="campaign">Add a campaign</button></div>'+(D.campaigns.map(campCard).join('')||'<section class="panel"><p class="lead" style="margin:0">No campaigns yet.</p></section>')}
else box.innerHTML=tab==='overview'?'':tab==='calendar'?calendar():tab==='targets'?targets():tab==='posts'?posts():notes()}

// Saving. Saves to one thing go one after another, so an older save can never land on top of a newer one.
var timers={},pending={},busy={},failed={};
function call(path,b,keep){return fetch('/admin/marketing/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b),keepalive:!!keep}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error);return j})})}
function body(key){var a=key.split(':'),x=a[0]==='week'?weekMap[a[1]]:a[0]==='plan'?D.plan:a[0]==='targets'?{targets:T}:get(a[0],a[1]);if(!x)return null;x=Object.assign({},x,{kind:a[0]});if(a[0]==='campaign'||a[0]==='plan'||a[0]==='targets')x.year=D.year;delete x.r;return x}
function state(){var f=Object.keys(failed).length,w=Object.keys(pending).length+Object.keys(busy).length;document.getElementById('pl-s').innerHTML=f?'Not saved. <button type="button" data-retry>Try again</button>':w?'Saving…':'Saved'}
function save(key,now){pending[key]=1;clearTimeout(timers[key]);timers[key]=setTimeout(function(){send(key)},now?0:600);state()}
function send(key,keep){if(!keep&&busy[key])return;var b=body(key);delete pending[key];if(!b){state();return}busy[key]=1;call('save',b,keep).then(function(){delete failed[key]},function(){failed[key]=1}).then(function(){delete busy[key];if(pending[key])send(key);state()})}
addEventListener('pagehide',function(){Object.keys(pending).forEach(function(k){clearTimeout(timers[k]);send(k,true)})});
addEventListener('beforeunload',function(e){if(Object.keys(failed).length)e.preventDefault()});
function create(kind,x){call('save',Object.assign({kind:kind,year:D.year},x)).then(function(r){if(kind==='campaign')r.r={enquiries:0,proposals:0,bookings:0,value:0,spent:0};LIST[kind].push(r);open[kind+r.id]=1;draw();var el=box.querySelector('[data-o="'+kind+r.id+'"]');if(el){el.scrollIntoView({block:'center'});var i=el.querySelector('[data-k]');if(i){i.focus();if(i.select)i.select()}}},function(){alert('That could not be saved. Check your connection and try again.')})}

function owner(el){var d=el.closest('[data-kind][data-id]');return d&&{kind:d.dataset.kind,id:d.dataset.id,x:get(d.dataset.kind,d.dataset.id),el:d}}
function where(){return tab==='campaigns'?'c':tab==='posts'?'p':''}
function heads(ow){var s=ow.el.querySelector('summary');s.innerHTML=ow.kind==='job'?jobHead(ow.x,where()):ow.kind==='post'?postHead(ow.x,where()):ow.kind==='cost'?costHead(ow.x):campHead(ow.x)}
document.addEventListener('toggle',function(e){if(e.target.dataset&&e.target.dataset.o)open[e.target.dataset.o]=e.target.open},true);
box.addEventListener('input',function(e){var t=e.target,w,ow;
if(t.dataset.t)return typed(t);
if(t.dataset.wk){w=t.closest('[data-w]').dataset.w;weekMap[w]=weekMap[w]||{week_on:w,main_job:'',social_focus:''};weekMap[w][t.dataset.wk]=t.value;return save('week:'+w)}
if(t.dataset.pk){D.plan[t.dataset.pk]=t.value;return save('plan:'+D.year)}
ow=owner(t);if(!ow||!ow.x)return;
if(t.dataset.mo!=null){var n=parse(t.value);t.classList.toggle('bad',n===null);if(n===null)return;ow.x.months[t.dataset.mo]=n;heads(ow);return save('cost:'+ow.id)}
if(t.dataset.k&&t.type!=='date'&&t.tagName!=='SELECT'){ow.x[t.dataset.k]=t.value;heads(ow);save(ow.kind+':'+ow.id)}});
box.addEventListener('change',function(e){var t=e.target,ow=owner(t);if(!ow||!ow.x)return;
if(t.dataset.done!=null){ow.x.done=t.checked?1:0;save('job:'+ow.id,1);return ow.el.classList.toggle('dn',t.checked)}
if(t.dataset.take!=null){var c=D.loose.filter(function(x){return x.id===Number(t.value)})[0];if(!c)return;c.campaign_id=Number(ow.id);D.loose.splice(D.loose.indexOf(c),1);D.costs.push(c);save('cost:'+c.id,1);return draw()}
if(t.dataset.k==='tag'){ow.x.tag=t.value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');save('campaign:'+ow.id,1);return draw()}
if(t.dataset.k&&(t.type==='date'||t.tagName==='SELECT')){var v=t.value;if(t.dataset.k==='campaign_id')v=v?Number(v):null;
if(t.dataset.k==='week_on'){if(!v)return draw();v=mon(v)}ow.x[t.dataset.k]=v;save(ow.kind+':'+ow.id,1);
if(ow.kind==='campaign'&&t.dataset.k!=='status')D.campaigns.sort(function(a,b){return (a.starts_on||'9999')<(b.starts_on||'9999')?-1:(a.starts_on||'9999')>(b.starts_on||'9999')?1:a.id-b.id});
if(t.type==='date'&&ow.kind==='campaign'||t.type!=='date'&&t.dataset.k!=='campaign_id'&&t.dataset.k!=='state')heads(ow);else draw()}});
function copyText(s,b){navigator.clipboard.writeText(s).then(function(){var o=b.textContent;b.textContent='Copied';setTimeout(function(){b.textContent=o},1400)},function(){prompt('Copy this:',s)})}
document.addEventListener('click',function(e){var t=e.target.closest('button');if(!t)return;var d=t.dataset,ow,x,w;
if(d.tab){tab=d.tab;history.replaceState(null,'','#'+tab);draw();scrollTo(0,0);return}
if(d.retry!=null){Object.keys(failed).forEach(function(k){delete failed[k];save(k,1)});return}
if(!box.contains(t))return;
if(d.copy)return copyText(d.copy,t);
if(d.month){month=d.month;extra=0;draw();var mb=box.querySelector('[data-month="'+month+'"]');if(mb)mb.focus();return}
if(d.go){open['campaign'+d.go]=1;tab='campaigns';history.replaceState(null,'','#campaigns');draw();box.querySelector('[data-kind=campaign][data-id="'+d.go+'"]').scrollIntoView();return}
if(d.tnew){var nl=T[d.tnew];nl.push(d.tnew==='targets'?{name:'New target',counts:'retreats',from:D.year+'-01-01',to:D.year+'-12-31',target:1,by:null,note:''}:{name:'New source',expected:0,what:'',basis:'',match:''});open[(d.tnew==='targets'?'tg':'ts')+(nl.length-1)]=1;save('targets:'+D.year,1);return draw()}
if(d.tdel!=null){var tw=t.closest('[data-tl]'),tl=tw.dataset.tl,ti=Number(tw.dataset.i);if(!confirm('Remove "'+T[tl][ti].name+'"?'))return;T[tl].splice(ti,1);Object.keys(open).forEach(function(k){if(k.indexOf(tl==='targets'?'tg':'ts')===0)delete open[k]});save('targets:'+D.year,1);return draw()}
if(d.more!=null){extra+=4;return draw()}
if(d.mv){x=get(d.kind,d.id);var f=d.kind==='job'?'due_on':'week_on';x[f]=add(x[f],Number(d.mv));save(d.kind+':'+d.id,1);return draw()}
if(d.sw){w=t.closest('[data-w]').dataset.w;var to=add(w,Number(d.sw));if(to<D.first||to>D.last)return;[w,to].forEach(function(k){weekMap[k]=weekMap[k]||{week_on:k,main_job:'',social_focus:''}});x=weekMap[w][d.f];weekMap[w][d.f]=weekMap[to][d.f];weekMap[to][d.f]=x;save('week:'+w,1);save('week:'+to,1);return draw()}
if(d['new']){var ws=t.closest('[data-w]');ow=owner(t);var cid=ow&&ow.kind==='campaign'?Number(ow.id):null,c=camp(cid);w=ws?ws.dataset.w:mon(c&&c.starts_on&&c.starts_on>D.today?c.starts_on:D.today);if(!ws&&w<D.first)w=D.first;
if(d['new']==='campaign')return create('campaign',{name:'New campaign',status:'idea'});
if(d['new']==='job')return create('job',{title:'New job',due_on:ws?add(w,4):c?c.starts_on||null:null,campaign_id:cid});
if(d['new']==='post')return create('post',{idea:'New post',week_on:w,campaign_id:cid,places:'Instagram and Facebook',status:'draft'});
if(d['new']==='cost')return create('cost',{name:'New cost',months:M.map(function(){return 0}),state:'planned',campaign_id:cid})}
if(!d['do'])return;ow=owner(t);if(!ow||!ow.x)return;x=ow.x;
if(d['do']==='cap')return copyText(x.caption,t);
if(d['do']==='nophoto'){x.photo='';save('post:'+x.id,1);return draw()}
if(d['do']==='photo')return pick(x);
if(d['do']==='copy'){var n=Object.assign({},x);delete n.id;delete n.r;if(ow.kind==='campaign'){n.name+=' (copy)';n.tag='';n.status='idea'}if(ow.kind==='cost'){n.name+=' (copy)';n.months=n.months.slice()}if(ow.kind==='post')n.status='draft';if(ow.kind==='job')n.done=0;return create(ow.kind,n)}
if(d['do']==='del'){var q=ow.kind==='campaign'?'Remove "'+x.name+'"? Its costs and unfinished jobs go too. Its posts, enquiries and bookings stay.':'Remove "'+(x.title||x.idea||x.name||'this')+'"?';if(!confirm(q))return;var key=ow.kind+':'+x.id;clearTimeout(timers[key]);
call('delete',{kind:ow.kind,id:x.id}).then(function(){delete pending[key];delete failed[key];LIST[ow.kind].splice(LIST[ow.kind].indexOf(x),1);if(ow.kind==='campaign'){[D.jobs,D.costs].forEach(function(l){for(var i=l.length-1;i>=0;i--)if(l[i].campaign_id===x.id){if(l===D.jobs&&l[i].done)l[i].campaign_id=null;else l.splice(i,1)}});D.posts.forEach(function(p){if(p.campaign_id===x.id)p.campaign_id=null})}draw();state()},function(){alert('That could not be removed. Check your connection and try again.')})}});
var dlg=document.getElementById('pl-pick'),target=null;
function pick(p){target=p;var g=dlg.querySelector('.g'),s=dlg.querySelector('input');s.value='';g.textContent='Loading photos…';dlg.showModal();fetch('/api/admin/media').then(function(r){return r.json()}).then(function(d){g.textContent=d.items.length?'':'No photos yet. Add some in the Photo library first.';d.items.forEach(function(m){var b=document.createElement('button');b.type='button';b.title=m.caption_en||m.r2_key;b.setAttribute('aria-label',b.title);b.dataset.s=((m.caption_en||'')+' '+(m.tags||'')+' '+m.r2_key).toLowerCase();b.style.backgroundImage='url('+'/media/'+encodeURI(m.r2_key).replace(/[()]/g,escape)+')';b.onclick=function(){target.photo=m.r2_key;save('post:'+target.id,1);dlg.close();draw()};g.appendChild(b)})},function(){g.textContent='The photos could not be loaded.'})}
dlg.querySelector('input').addEventListener('input',function(){var v=this.value.toLowerCase();[].forEach.call(dlg.querySelectorAll('.g button'),function(b){b.style.display=b.dataset.s.indexOf(v)<0?'none':''})});
dlg.addEventListener('click',function(e){if(e.target===dlg||e.target.closest('[data-close]'))dlg.close()});
var h=location.hash.slice(1);if(['overview','campaigns','calendar','targets','posts','notes'].indexOf(h)>=0)tab=h;
addEventListener('hashchange',function(){var h=location.hash.slice(1);if(['overview','campaigns','calendar','targets','posts','notes'].indexOf(h)>=0){tab=h;draw()}});
draw();
})();`;
