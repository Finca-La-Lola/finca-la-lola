// Tasks: the full list, and the "Admin to do" box on the dashboard (tasks with area = 'admin').
import { esc, redirect } from './lib.js';
import { STREAMS } from './people.js';
import { dmy } from './ui.js';

const today = () => new Date().toISOString().slice(0, 10);
const isDate = (s) => /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(new Date(s + 'T12:00:00Z')) && new Date(s + 'T12:00:00Z').toISOString().slice(0, 10) === s;
const FIELDS = ['title', 'detail', 'holds_up', 'waiting_for', 'due_on'];
const LIMIT = { title: 200, detail: 2000, holds_up: 300, waiting_for: 200, due_on: 10 };
const clean = (k, v) => { const s = String(v ?? '').trim().slice(0, LIMIT[k]); return s && (k !== 'due_on' || isDate(s)) ? s : null; };
// Jordan's own jobs first: late ones and those due in the next two weeks by date, then the order they were given in, which is by importance.
const ORDER = "ORDER BY COALESCE(waiting_for, '') <> '', CASE WHEN due_on <= date('now', '+14 days') THEN due_on ELSE '9999' END, sort, COALESCE(due_on, '9999'), id";
const openAdmin = async (env) => (await env.DB.prepare(`SELECT * FROM tasks WHERE area = 'admin' AND done = 0 ${ORDER}`).all()).results;

const CSS = `<style>
.tk{display:flex;gap:10px;align-items:flex-start;padding:9px 0;border-top:1px solid #e6e0c8}.tk form{margin:0}.tk>div{flex:1;min-width:0;overflow-wrap:anywhere}
.tk .dn{padding:3px 10px;font-size:13px;white-space:nowrap}.tk .by{font-size:13px;white-space:nowrap}.tk .late{color:#A73E46;font-weight:600}.tk .more{display:block;font-size:13px;color:#4a4a42;margin-top:2px}
.tk details{margin-top:4px}.tk summary{cursor:pointer;font-size:13px;color:#3B4E3E;text-decoration:underline}
.tk .ed{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:10px 14px;margin-top:8px}.tk .ed label{display:flex;flex-direction:column;gap:4px;font-size:13px;font-weight:600;min-width:0}.tk .ed .w{grid-column:1/-1}.tk .ed input,.tk .ed textarea{width:100%;box-sizing:border-box}
</style>`;
const by = (d) => (d ? `<span class="by${d < today() ? ' late' : ''}">${d < today() ? 'Late: ' : d === today() ? 'Today' : 'By '}${d === today() ? '' : dmy(d)}</span>` : '');
const doneForm = (t, back) => `<form method="post" action="/admin/tasks/${t.id}"><input type="hidden" name="back" value="${back}"><button class="btn2 dn" name="done" value="${t.done ? 0 : 1}" aria-label="${t.done ? 'Put back' : 'Mark done'}: ${esc(t.title)}">${t.done ? 'Put back' : 'Done'}</button></form>`;
const about = (t) => `${t.waiting_for ? `<span class="more">Waiting for ${esc(t.waiting_for)}</span>` : ''}${t.detail ? `<span class="more">${esc(t.detail)}</span>` : ''}${t.holds_up ? `<span class="more"><b>Holding up:</b> ${esc(t.holds_up)}</span>` : ''}`;
const editForm = (t) => `<details><summary>Change</summary><form class="ed" method="post" action="/admin/tasks/${t.id}"><input type="hidden" name="edit" value="1"><label class="w">Job<input name="title" value="${esc(t.title)}" required maxlength="200"></label><label class="w">More about it<textarea name="detail" rows="2">${esc(t.detail || '')}</textarea></label><label>Holding up<input name="holds_up" value="${esc(t.holds_up || '')}"></label><label>Waiting for someone else<input name="waiting_for" value="${esc(t.waiting_for || '')}" placeholder="Leave empty if it’s yours to do"></label><label>By<input name="due_on" type="date" value="${esc(t.due_on || '')}"></label><div style="align-self:end"><button class="btn">Save</button></div></form></details>`;

export async function adminPanel(env) {
  const jobs = await openAdmin(env), mine = jobs.filter((t) => !t.waiting_for), theirs = jobs.filter((t) => t.waiting_for), MAX = 6;
  const col = (title, list, empty) => `<div><h3 style="margin:0 0 6px;font-size:16px">${title}${list.length ? ` (${list.length})` : ''}</h3>${list.slice(0, MAX).map((t) => `<div class="tk">${doneForm(t, '/admin')}<div>${esc(t.title)}${about({ ...t, detail: '' })}</div>${by(t.due_on)}</div>`).join('') || `<p class="lead" style="margin:0">${empty}</p>`}${list.length > MAX ? `<a href="/admin/tasks#admin" style="display:block;font-size:14px;padding-top:9px;border-top:1px solid #e6e0c8">See ${list.length - MAX} more</a>` : ''}</div>`;
  return `${CSS}<section class="panel" style="margin-bottom:18px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px"><h2 style="margin:0 0 8px">Admin to do</h2><a href="/admin/tasks#admin" style="font-size:13px;white-space:nowrap">See the full list</a></div>
<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:14px 28px">${col('For you', mine, 'Nothing to do.')}${theirs.length ? col('Waiting for others', theirs, '') : ''}</div></section>`;
}

// Loads a list of admin jobs. Jobs are matched by key: anything edited or ticked off here is kept.
async function load(env, file) {
  let d; try { d = JSON.parse(await file.text()); } catch (e) { return 'That file could not be read. Choose the .json file from the chat.'; }
  if (!d || d.type !== 'admin_tasks' || !Array.isArray(d.jobs) || !d.jobs.length || d.jobs.length > 300) return 'That isn’t an admin list. Nothing was loaded.';
  const jobs = d.jobs.map((j, i) => ({ key: String((j && j.key) || '').trim().slice(0, 80), sort: i, ...Object.fromEntries(FIELDS.map((k) => [k, clean(k, j && j[k])])) }));
  const bad = jobs.findIndex((j, i) => !j.key || !j.title || (d.jobs[i].due_on && !j.due_on) || jobs.findIndex((x) => x.key === j.key) !== i);
  if (bad >= 0) return `Job ${bad + 1} in that file has a missing or repeated name, or a date that isn’t real. Nothing was loaded.`;
  const now = new Map((await env.DB.prepare("SELECT * FROM tasks WHERE list_key IS NOT NULL").all()).results.map((t) => [t.list_key, t]));
  let added = 0, changed = 0, kept = 0; const rows = [];
  for (const j of jobs) {
    const t = now.get(j.key), said = Object.fromEntries(FIELDS.map((k) => [k, j[k]]));
    if (!t) { added++; rows.push({ ...j, loaded: JSON.stringify(said) }); continue; }
    let was = {}; try { was = JSON.parse(t.loaded) || {}; } catch (e) { was = {}; }
    const next = { ...j, loaded: JSON.stringify(said) }; let ch = false, own = false;
    for (const k of FIELDS) {
      if ((t[k] ?? null) !== (was[k] ?? null)) { next[k] = t[k] ?? null; if ((t[k] ?? null) !== j[k]) own = true; } else if ((t[k] ?? null) !== j[k]) ch = true;
    }
    if (ch) changed++; if (own) kept++;
    rows.push(next);
  }
  const g = (k) => `json_extract(j.value, '$.${k}')`;
  await env.DB.prepare(`INSERT INTO tasks (area, list_key, sort, loaded, ${FIELDS.join(', ')}) SELECT 'admin', ${g('key')}, ${g('sort')}, ${g('loaded')}, ${FIELDS.map(g).join(', ')} FROM json_each(?) j WHERE true
    ON CONFLICT (list_key) WHERE list_key IS NOT NULL DO UPDATE SET sort = excluded.sort, loaded = excluded.loaded, ${FIELDS.map((k) => `${k} = excluded.${k}`).join(', ')}`).bind(JSON.stringify(rows)).run();
  const n = (x) => `${x} ${x === 1 ? 'job' : 'jobs'}`;
  return `Loaded: ${n(added)} added, ${changed} updated.${kept ? ` Your own changes to ${n(kept)} were kept.` : ''}`;
}

export async function taskRoutes({ env, request, url, parts, method, email, layout }) {
  const id = parts[2];
  if (method === 'POST') {
    const f = await request.formData(), to = String(f.get('back') || ''), back = to === '/admin' || to.startsWith('/admin/') ? to : '/admin/tasks';
    if (id && f.has('edit')) {
      const v = Object.fromEntries(FIELDS.map((k) => [k, clean(k, f.get(k))]));
      if (v.title) await env.DB.prepare(`UPDATE tasks SET ${FIELDS.map((k) => k + ' = ?').join(', ')} WHERE id = ?`).bind(...FIELDS.map((k) => v[k]), id).run();
      return redirect('/admin/tasks#admin');
    }
    if (id) {
      if (f.has('done')) await env.DB.prepare('UPDATE tasks SET done = ? WHERE id = ?').bind(f.get('done') === '1' ? 1 : 0, id).run();
      return redirect(back);
    }
    const file = f.get('file');
    if (file && typeof file === 'object') return redirect('/admin/tasks?msg=' + encodeURIComponent(file.size ? await load(env, file) : 'Choose a file first.'));
    const title = clean('title', f.get('title')), admin = f.get('area') === 'admin';
    if (title) await env.DB.prepare('INSERT INTO tasks (title, due_on, area, sort) VALUES (?, ?, ?, 1000)').bind(title, clean('due_on', f.get('due_on')), admin ? 'admin' : null).run();
    return redirect('/admin/tasks' + (admin ? '#admin' : ''));
  }
  const all = (await env.DB.prepare(`SELECT t.*, p.name AS pname, c.name AS cname, c.year AS cyear FROM tasks t LEFT JOIN people p ON p.id = t.person_id LEFT JOIN campaigns c ON c.id = t.campaign_id
    WHERE t.done = 0 OR t.id IN (SELECT id FROM tasks WHERE done = 1 ORDER BY id DESC LIMIT 100) ORDER BY COALESCE(t.due_on, '9999'), t.sort, t.id DESC`).all()).results;
  const steps = (await env.DB.prepare("SELECT e.id, e.next_step, e.next_step_on, e.stream, COALESCE(p.name, e.name) AS pname FROM enquiries e LEFT JOIN people p ON p.id = e.person_id WHERE COALESCE(e.next_step,'') <> '' AND e.status NOT IN ('booked','lost','closed') ORDER BY COALESCE(e.next_step_on, '9999')").all()).results;
  const open = all.filter((t) => !t.done), done = all.filter((t) => t.done), admin = await openAdmin(env), mine = admin.filter((t) => !t.waiting_for), theirs = admin.filter((t) => t.waiting_for);
  const mkt = open.filter((t) => t.area === 'marketing'), rest = open.filter((t) => t.area !== 'marketing' && t.area !== 'admin'), late = [...open.map((t) => t.due_on), ...steps.map((e) => e.next_step_on)].filter((d) => d && d < today()).length;
  const job = (t) => `<div class="tk">${doneForm(t, '/admin/tasks' + (t.area === 'admin' ? '#admin' : ''))}<div>${esc(t.title)}${about(t)}${editForm(t)}</div>${by(t.due_on)}</div>`;
  const line = (t) => `<div class="tk">${doneForm(t, '/admin/tasks')}<div${t.done ? ' style="opacity:.65"' : ''}>${esc(t.title)}${t.who ? ' (' + esc(t.who) + ')' : ''}${t.pname ? ` · <a href="/admin/people/${t.person_id}">${esc(t.pname)}</a>` : ''}${t.area === 'marketing' ? ` · <a href="/admin/marketing${t.cyear || t.due_on ? '?year=' + (t.cyear || t.due_on.slice(0, 4)) : ''}">${esc(t.cname || 'Marketing plan')}</a>` : ''}</div>${t.done ? '' : by(t.due_on)}</div>`;
  const tile = (n, l) => `<div><b>${n}</b><span>${l}</span></div>`, sec = (title, inner, anchor) => `<section class="panel"${anchor ? ` id="${anchor}"` : ''}><h2 style="margin:0 0 8px">${title}</h2>${inner}</section>`;
  const msg = url.searchParams.get('msg');
  return layout('Tasks', 'tasks', email, `${CSS}
<div class="top"><div><h1>Tasks</h1><p class="lead">Everything to do: admin, enquiries and marketing.</p></div></div>
${msg ? `<div class="note" role="status" style="background:${msg.startsWith('Loaded') ? '#dfe7d8' : '#f8d9d5'}">${esc(msg)}</div>` : ''}
<section class="keys">${tile(mine.length, 'Admin, for you')}${tile(theirs.length, 'Admin, waiting for others')}${tile(steps.length, 'Enquiry next steps')}${tile(mkt.length, 'Marketing')}${tile(late, 'Late')}</section>
<form class="panel" method="post" action="/admin/tasks" style="display:flex;gap:10px;flex-wrap:wrap"><input name="title" aria-label="New task" placeholder="New task" required style="flex:1 1 260px"><select name="area" aria-label="Kind"><option value="admin">Admin</option><option value="">Other</option></select><input name="due_on" aria-label="By" type="date"><button class="btn2 i i-plus">Add</button></form>
${sec('Admin to do', `${mine.map(job).join('') || '<p class="lead">Nothing to do.</p>'}${theirs.length ? `<h3 style="margin:18px 0 6px;font-size:16px">Waiting for others</h3>${theirs.map(job).join('')}` : ''}
<details style="margin-top:12px;border-top:1px solid #e6e0c8;padding-top:10px"><summary style="cursor:pointer;font-size:14px">Load a list from a file</summary><form method="post" action="/admin/tasks" enctype="multipart/form-data" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:10px"><input type="file" name="file" accept=".json" aria-label="Admin list file" required><button class="btn2">Load</button></form><p class="lead">Loading a newer list keeps your changes and anything you’ve marked done.</p></details>`, 'admin')}
${steps.length ? sec('Next steps on open enquiries', steps.map((e) => `<div class="tk"><div><a href="/admin/enquiries/${e.id}">${esc(e.next_step)}</a> · ${esc(e.pname || '')} · ${esc((STREAMS.find(([k]) => k === e.stream) || [])[1] || '')}</div>${by(e.next_step_on)}</div>`).join('')) : ''}
${mkt.length ? sec('Marketing', `<details${mkt.length > 15 ? '' : ' open'}><summary style="cursor:pointer;font-size:14px">${mkt.length} open</summary>${mkt.map(line).join('')}</details>`) : ''}
${rest.length ? sec('Other tasks', rest.map(line).join('')) : ''}
${done.length ? sec('Done', `<details><summary style="cursor:pointer;font-size:14px">Show the last ${done.length}</summary>${done.sort((a, b) => b.id - a.id).map(line).join('')}</details>`) : ''}`);
}
