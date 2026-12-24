// Tasks: the "To do" box on the dashboard (urgent things, other things and key tasks) and the full list.
// Admin tasks have area = 'admin'. A task's pop-up has suggested steps and email copy. Nothing is sent from here.
import { esc, redirect } from './lib.js';
import { STREAMS } from './people.js';
import { dmy, popup } from './ui.js';

const today = () => new Date().toISOString().slice(0, 10);
const inDays = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const isDate = (s) => /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(new Date(s + 'T12:00:00Z')) && new Date(s + 'T12:00:00Z').toISOString().slice(0, 10) === s;
const LIMIT = { title: 200, detail: 2000, holds_up: 300, waiting_for: 200, due_on: 10, urgent: 1, steps: 3000, email_to: 200, email_subject: 200, email_body: 12000 };
const FIELDS = Object.keys(LIMIT);
const clean = (k, v) => {
  const s = String(v ?? '').replace(/\r\n/g, '\n').trim().slice(0, LIMIT[k]);
  if (k === 'urgent') return s === '1' ? '1' : null;
  return s && (k !== 'due_on' || isDate(s)) ? s : null;
};
const query = async (env, sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results;

// ---------- What is open ----------
// Late jobs and those due soon by date, then the order they were given in, which is by importance.
const byNeed = (a, b) => { const soon = inDays(14), k = (t) => (t.due_on && t.due_on <= soon ? t.due_on : '9999'); return k(a).localeCompare(k(b)) || a.sort - b.sort || String(a.due_on || '9999').localeCompare(b.due_on || '9999') || a.id - b.id; };
async function board(env) {
  const [focuses, jobs, counts, steps, miles] = await Promise.all([
    query(env, 'SELECT * FROM focuses WHERE done = 0 ORDER BY sort, id'),
    query(env, "SELECT t.*, p.name AS pname FROM tasks t LEFT JOIN people p ON p.id = t.person_id WHERE t.done = 0 AND COALESCE(t.area, '') <> 'marketing'"),
    query(env, 'SELECT focus_id, count(*) AS n FROM tasks WHERE done = 1 AND focus_id IS NOT NULL GROUP BY focus_id'),
    query(env, "SELECT e.id, e.next_step, e.next_step_on, e.stream, COALESCE(p.name, e.name) AS pname FROM enquiries e LEFT JOIN people p ON p.id = e.person_id WHERE COALESCE(e.next_step, '') <> '' AND e.status NOT IN ('booked', 'lost', 'closed') ORDER BY COALESCE(e.next_step_on, '9999')"),
    query(env, "SELECT s.title, s.due_on, p.id, p.name FROM project_steps s JOIN projects p ON p.id = s.project_id WHERE s.done = 0 AND s.due_on <= ? AND p.status IN ('quoting', 'approved', 'underway') ORDER BY s.due_on", inDays(7)),
  ]);
  const byId = new Map(focuses.map((f) => [f.id, Object.assign(f, { jobs: [], finished: 0 })]));
  jobs.sort(byNeed);
  for (const t of jobs) { t.focus = byId.get(t.focus_id) || null; if (t.focus) t.focus.jobs.push(t); }
  for (const c of counts) if (byId.has(c.focus_id)) byId.get(c.focus_id).finished = c.n;
  const urgent = (t) => t.urgent || (t.due_on && t.due_on <= inDays(t.area === 'admin' ? 14 : 7));
  return { focuses, jobs, steps, miles, urgent: jobs.filter(urgent), other: jobs.filter((t) => !t.focus && !urgent(t)) };
}

// ---------- A line and its pop-up ----------
export const TASK_CSS = `<style>
.tk{display:flex;gap:12px;align-items:flex-start;padding:10px 6px;margin:0 -6px;border-top:1px solid #e6e0c8;text-decoration:none;color:inherit}.tk[data-pop],a.tk{cursor:pointer}.tk[data-pop]:hover,a.tk:hover{background:#f4efd8}.tk form{margin:0}.tk>div:first-child{flex:1;min-width:0;overflow-wrap:anywhere}
.tk .rowlink{font-weight:600;color:inherit;text-decoration:none}.tk:hover .rowlink{text-decoration:underline}.tk .end{display:flex;gap:10px;align-items:center;flex:none}
.dn{padding:3px 11px;font-size:13px;white-space:nowrap}.by{font-size:13px;white-space:nowrap}.late{color:#A73E46;font-weight:600}.more{display:block;font-size:13px;color:#4a4a42;margin-top:2px}
.todo{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,380px),1fr));gap:22px 34px;align-items:start}.todo h3{margin:0 0 8px;font-size:16px}.todo h3:not(:first-child){margin-top:20px}
.fo{display:block;background:#fff;border:1px solid #ddd8bd;border-radius:12px;padding:13px 15px;margin:0 0 10px;cursor:pointer}.fo:hover{border-color:#3B4E3E}.fo .t{display:flex;gap:10px;justify-content:space-between;align-items:baseline}.fo .rowlink{font-size:16px;font-weight:700}
.bar{display:block;height:6px;border-radius:3px;background:#e6dcc0;overflow:hidden;margin-top:8px}.bar i{display:block;height:100%;background:#3B4E3E}
.addto{display:flex;gap:8px;padding-top:10px;border-top:1px solid #e6e0c8;margin:0}.addto input[name=title]{flex:1;min-width:0;padding:7px 10px;font-size:14px}.addto .btn2{padding:6px 12px}
.step{display:flex;gap:10px;align-items:flex-start;padding:5px 0;margin:0}.step button{flex:none;width:22px;height:22px;border:2px solid #3B4E3E;border-radius:6px;background:#fff;color:#fff;font-weight:700;line-height:1;cursor:pointer;padding:0}.step.on button{background:#3B4E3E}.step.on span{text-decoration:line-through;color:#4a4a42}
.pop .mail{display:flex;flex-direction:column;gap:10px;background:#fff;border:1px solid #e6e0c8;border-radius:12px;padding:14px;margin:0}.pop .mail label,.pop .ed label{display:flex;flex-direction:column;gap:5px;font-size:13px;font-weight:600;min-width:0}.pop .mail input,.pop .mail textarea,.pop .ed input,.pop .ed select,.pop .ed textarea{width:100%}.pop .mail textarea{min-height:260px;line-height:1.5}
.ed{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:12px 16px;margin-top:12px}.ed .w{grid-column:1/-1}.fed{font-size:14px;margin-top:10px}.fed>summary{cursor:pointer;color:#3B4E3E;text-decoration:underline;font-size:13px}.fed label{display:flex;flex-direction:column;gap:5px;font-size:13px;font-weight:600}
@media (max-width:480px){.tk .end{flex-direction:column;align-items:flex-end;gap:6px}}
</style>`;
const pid = (t) => 't' + t.id;
export const byDate = (d) => (d ? `<span class="by${d < today() ? ' late' : ''}">${d < today() ? 'Late: ' : d === today() ? 'Today' : 'By '}${d === today() ? '' : dmy(d)}</span>` : '');
const doneForm = (t, back) => `<form method="post" action="/admin/tasks/${t.id}" data-quick><input type="hidden" name="back" value="${esc(back)}"><input type="hidden" name="done" value="${t.done ? 0 : 1}"><button class="btn2 dn" aria-label="${t.done ? 'Put back' : 'Mark done'}: ${esc(t.title)}">${t.done ? 'Put back' : 'Done'}</button></form>`;
// context: the small lines under the title. The date and Done are on the right.
export const taskLine = (t, back, context = '') => `<div class="tk" data-pop="${pid(t)}"><div><a class="rowlink" data-pop="${pid(t)}" href="/admin/tasks?open=${pid(t)}" aria-haspopup="dialog">${esc(t.title)}</a>${context}</div><div class="end">${byDate(t.due_on)}${doneForm(t, back)}</div></div>`;
const linkLine = (href, title, about, date) => `<a class="tk" href="${href}"><div>${esc(title)}<span class="more">${esc(about)}</span></div><div class="end">${byDate(date)}</div></a>`;
const more = (label, s) => (s ? `<span class="more">${label ? `<b>${label}:</b> ` : ''}${esc(s)}</span>` : '');
const context = (t, inFocus) => (inFocus ? '' : more('', t.focus ? t.focus.name : t.pname)) + (inFocus ? '' : more('Holding up', t.holds_up)) + more('Needs first', t.waiting_for);

const steps = (t) => String(t.steps || '').split('\n').map((s) => s.trim()).filter(Boolean).map((s) => ({ on: s.startsWith('[x] '), text: s.replace(/^\[x\] /, '') }));
const askClaude = (t) => 'https://claude.ai/new?q=' + encodeURIComponent(`Help me with this job from La Casera: "${t.title}".${t.detail ? `\n\nAbout it: ${t.detail.slice(0, 900)}` : ''}${t.holds_up ? `\n\nIt's holding up: ${t.holds_up}` : ''}\n\nSuggest the next steps. If it needs an email, write one for me to send, in plain, short British English.`);
export function taskPopup(t, focuses, back) {
  const list = steps(t), mail = t.email_body || t.email_subject, quick = '<input type="hidden" name="quick" value="1">', action = `/admin/tasks/${t.id}`, mkt = t.area === 'marketing';
  const ticks = list.length ? `<div><h3>Suggested steps</h3>${list.map((s, i) => `<form class="step${s.on ? ' on' : ''}" method="post" action="${action}" data-quick>${quick}<input type="hidden" name="step" value="${i}"><button aria-label="${s.on ? 'Untick' : 'Tick'}: ${esc(s.text)}">✓</button><span>${esc(s.text)}</span></form>`).join('')}</div>` : '';
  const gaps = /\[[^\]\n]+\]/.test(t.email_body || '');
  const form = `<form class="mail" method="post" action="${action}" data-quick>${quick}<input type="hidden" name="edit" value="1"><label>To<input name="email_to" value="${esc(t.email_to || '')}" placeholder="Their email address"></label><label>Subject<input name="email_subject" value="${esc(t.email_subject || '')}"></label><label>Email<textarea name="email_body">${esc(t.email_body || '')}</textarea></label>${gaps ? '<div class="note">Fill in the parts in [square brackets] before you send it.</div>' : ''}<div class="go"><button class="btn i i-copy" type="button" data-copy="email_body">Copy the email</button><button class="btn2 i i-mail" type="button" data-mail>Open in my email</button><button class="btn2">Save changes</button><span role="status" style="font-size:13px"></span></div><div class="sub" style="font-size:13px;color:#4a4a42">La Casera doesn’t send anything. You send it from your own email.</div></form>`;
  const sel = (name, opts, v) => `<select name="${name}">${opts.map(([k, l]) => `<option value="${esc(k)}"${String(k) === String(v ?? '') ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const edit = `<details class="fed"><summary>Change this task</summary><form class="ed" method="post" action="${action}" data-quick>${quick}<input type="hidden" name="edit" value="1"><label class="w">Task<input name="title" value="${esc(t.title)}" required maxlength="200"></label><label class="w">More about it<textarea name="detail" rows="3">${esc(t.detail || '')}</textarea></label><label class="w">Suggested steps, one on each line<textarea name="steps" rows="4">${esc(t.steps || '')}</textarea></label>${mkt ? '' : `<label>Key task${sel('focus_id', [['', 'None: show under Other things'], ...focuses.map((f) => [f.id, f.name])], t.focus_id)}</label><label>Urgent${sel('urgent', [['', 'Only when it’s due soon'], ['1', 'Yes, keep it in the urgent list']], t.urgent)}</label>`}<label>By<input name="due_on" type="date" value="${esc(t.due_on || '')}"></label><label>Holding up<input name="holds_up" value="${esc(t.holds_up || '')}"></label><label>Needs first<input name="waiting_for" value="${esc(t.waiting_for || '')}" placeholder="Something this can’t start without"></label><div style="align-self:end" class="go"><button class="btn">Save</button><span role="status" style="font-size:13px"></span></div></form></details>`;
  return popup({
    id: pid(t), title: t.title, sub: t.focus ? t.focus.name : t.cname || (mkt ? 'Marketing plan' : t.pname || ''),
    rows: [['When', byDate(t.due_on)], ['Holding up', esc(t.holds_up)], ['Needs first', esc(t.waiting_for)], ['Who', t.person_id ? `<a href="/admin/people/${t.person_id}">${esc(t.pname || 'See the person')}</a>` : esc(t.who)]],
    body: `${t.focus ? `<div class="go"><button class="btn2" type="button" data-pop="f${t.focus.id}">‹ Back to ${esc(t.focus.name)}</button></div>` : ''}${t.detail ? `<div class="txt">${esc(t.detail)}</div>` : ''}${ticks}${mail ? `<div><h3>Suggested email</h3>${form}</div>` : ''}
<div class="go"><form method="post" action="${action}" style="margin:0"><input type="hidden" name="back" value="${esc(back)}"><button class="btn" name="done" value="${t.done ? 0 : 1}">${t.done ? 'Put it back' : 'Mark as done'}</button></form><a class="btn2 i i-claude" href="${esc(askClaude(t))}" target="_blank" rel="noopener">Ask Claude about this</a></div>
${mail ? '' : `<details class="fed"><summary>Add an email to send</summary><div style="margin-top:12px">${form}</div></details>`}${edit}`,
  });
}

// ---------- Key tasks ----------
const addTo = (f, back) => `<form class="addto" method="post" action="/admin/tasks" data-quick><input type="hidden" name="back" value="${esc(back)}"><input type="hidden" name="area" value="admin"><input type="hidden" name="focus_id" value="${f.id}"><input name="title" placeholder="Add a task" aria-label="Add a task to ${esc(f.name)}" required maxlength="200"><button class="btn2">Add</button></form>`;
const fid = (f) => 'f' + f.id;
const progress = (f) => {
  const all = f.jobs.length + f.finished;
  return { said: !all ? 'No tasks yet' : f.jobs.length ? `${f.finished} of ${all} done` : 'All done', bar: `<span class="bar" aria-hidden="true"><i style="width:${all ? Math.round((f.finished / all) * 100) : 0}%"></i></span>` };
};
const focusCard = (f) => {
  const p = progress(f);
  return `<div class="tk fo" data-pop="${fid(f)}"><span class="t"><a class="rowlink" data-pop="${fid(f)}" href="/admin/tasks?open=${fid(f)}" aria-haspopup="dialog">${esc(f.name)}</a><span class="by">${p.said}</span></span>${f.goal ? `<span class="more">${esc(f.goal)}</span>` : ''}${f.jobs.length ? `<span class="more"><b>Next:</b> ${esc(f.jobs[0].title)}</span>` : ''}${p.bar}</div>`;
};
// Its tasks open their own pop-ups, which have a button back to this one.
const focusPopup = (f, back, extra = '') => {
  const p = progress(f);
  return popup({ id: fid(f), title: f.name, sub: f.goal || '', body: `<div><b>${p.said}</b>${p.bar}</div><div>${f.jobs.map((t) => taskLine(t, back, context(t, true))).join('') || '<p class="lead" style="margin:0 0 10px">Nothing left to do here.</p>'}${addTo(f, back)}</div>${extra}` });
};

export async function adminPanel(env) {
  const b = await board(env), MAX = 8, back = '/admin', week = inDays(7);
  const urgent = [
    ...b.urgent.map((t) => ({ on: t.due_on, html: taskLine(t, back, context(t)) })),
    ...b.steps.filter((e) => e.next_step_on && e.next_step_on <= week).map((e) => ({ on: e.next_step_on, html: linkLine(`/admin/enquiries/${e.id}`, e.next_step, ['Enquiry', e.pname].filter(Boolean).join(': '), e.next_step_on) })),
    ...b.miles.map((s) => ({ on: s.due_on, html: linkLine(`/admin/projects/${s.id}#milestones`, s.title, 'Project: ' + s.name, s.due_on) })),
  ].map((x, i) => ({ ...x, i })).sort((x, y) => String(x.on || '9999').localeCompare(y.on || '9999') || x.i - y.i);
  const some = (list, empty) => list.slice(0, MAX).join('') + (list.length > MAX ? `<a class="tk" href="/admin/tasks"><div>See ${list.length - MAX} more</div></a>` : '') || `<p class="lead" style="margin:0">${empty}</p>`;
  return `${TASK_CSS}<section class="panel" style="margin-bottom:18px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px"><h2 style="margin:0 0 12px">To do</h2><a href="/admin/tasks" style="font-size:13px;white-space:nowrap">See everything</a></div>
<div class="todo"><div><h3>Urgent${urgent.length ? ` (${urgent.length})` : ''}</h3>${some(urgent.map((x) => x.html), 'Nothing urgent.')}
${b.other.length ? `<h3>Other things (${b.other.length})</h3>${some(b.other.map((t) => taskLine(t, back, context(t))), '')}` : ''}</div>
<div><h3>Key tasks</h3>${b.focuses.map(focusCard).join('') || '<p class="lead" style="margin:0">None yet. <a href="/admin/tasks#focuses">Add one</a>.</p>'}</div></div></section>${b.focuses.map((f) => focusPopup(f, back)).join('')}${b.jobs.map((t) => taskPopup(t, b.focuses, back)).join('')}`;
}

// ---------- Loading a list ----------
// Focuses and tasks are matched by key: anything edited or ticked off here is kept.
async function load(env, file) {
  let d; try { d = JSON.parse(await file.text()); } catch (e) { return 'That file could not be read. Choose the .json file from the chat.'; }
  if (!d || d.type !== 'admin_tasks' || !Array.isArray(d.jobs) || !d.jobs.length || d.jobs.length > 300) return 'That isn’t an admin list. Nothing was loaded.';
  const cut = (s, n) => String(s ?? '').trim().slice(0, n) || null, twice = (list, i) => list.findIndex((x) => x.key === list[i].key) !== i;
  const focuses = (Array.isArray(d.focuses) ? d.focuses : []).slice(0, 30).map((f, i) => ({ key: cut(f && f.key, 80), name: cut(f && f.name, 100), goal: cut(f && f.goal, 300), sort: i }));
  if (focuses.some((f, i) => !f.key || !f.name || twice(focuses, i))) return 'A key task in that file has a missing or repeated name. Nothing was loaded.';
  const jobs = d.jobs.map((j, i) => ({ key: cut(j && j.key, 80), sort: i, focus: cut(j && j.focus, 80), ...Object.fromEntries(FIELDS.map((k) => [k, clean(k, Array.isArray(j && j[k]) ? j[k].join('\n') : k === 'urgent' ? (j && j.urgent ? '1' : '') : j && j[k])])) }));
  const bad = jobs.findIndex((j, i) => !j.key || !j.title || (d.jobs[i].due_on && !j.due_on) || twice(jobs, i) || (j.focus && !focuses.some((f) => f.key === j.focus)));
  if (bad >= 0) return `Task ${bad + 1} in that file has a missing or repeated name, a date that isn’t real, or a key task that isn’t in the file. Nothing was loaded.`;
  // Works out one record: what the list says, except where it was changed here since the last load.
  const merge = (keys, said, old) => {
    const next = { ...said, loaded: JSON.stringify(Object.fromEntries(keys.map((k) => [k, said[k] ?? null]))) }; let changed = false, own = false;
    if (old) {
      let was = {}; try { was = JSON.parse(old.loaded) || {}; } catch (e) { was = {}; }
      for (const k of keys) { const now = old[k] ?? null, s = said[k] ?? null; if (now !== (was[k] ?? null)) { next[k] = now; if (now !== s) own = true; } else if (now !== s) changed = true; }
    }
    return { next, changed, own };
  };
  const g = (k) => `json_extract(j.value, '$.${k}')`, set = (ks) => ks.map((k) => `${k} = excluded.${k}`).join(', ');
  if (focuses.length) {
    const old = new Map((await query(env, 'SELECT * FROM focuses WHERE list_key IS NOT NULL')).map((f) => [f.list_key, f])), F = ['name', 'goal'];
    // The order is the list's only for new ones, so moving a focus up here lasts.
    await env.DB.prepare(`INSERT INTO focuses (list_key, sort, loaded, name, goal) SELECT ${g('key')}, ${g('sort')}, ${g('loaded')}, ${g('name')}, ${g('goal')} FROM json_each(?) j WHERE true
      ON CONFLICT (list_key) WHERE list_key IS NOT NULL DO UPDATE SET ${set(['loaded', ...F])}`).bind(JSON.stringify(focuses.map((f) => merge(F, f, old.get(f.key)).next))).run();
  }
  const ids = new Map((await query(env, 'SELECT id, list_key FROM focuses')).map((f) => [f.list_key, f.id])), keyOf = new Map([...ids].map(([k, id]) => [id, k]));
  const old = new Map((await query(env, 'SELECT * FROM tasks WHERE list_key IS NOT NULL')).map((t) => [t.list_key, { ...t, focus: t.focus_id ? keyOf.get(t.focus_id) || '#' + t.focus_id : null }]));
  let added = 0, changed = 0, kept = 0;
  const rows = jobs.map((j) => {
    const o = old.get(j.key), m = merge([...FIELDS, 'focus'], j, o), f = m.next.focus;
    if (!o) added++; else { if (m.changed) changed++; if (m.own) kept++; }
    return { ...m.next, focus_id: !f ? null : f.startsWith('#') ? Number(f.slice(1)) : ids.get(f) || null };
  });
  const COLS = [...FIELDS, 'focus_id'];
  await env.DB.prepare(`INSERT INTO tasks (area, list_key, sort, loaded, ${COLS.join(', ')}) SELECT 'admin', ${g('key')}, ${g('sort')}, ${g('loaded')}, ${COLS.map(g).join(', ')} FROM json_each(?) j WHERE true
    ON CONFLICT (list_key) WHERE list_key IS NOT NULL DO UPDATE SET ${set(['sort', 'loaded', ...COLS])}`).bind(JSON.stringify(rows)).run();
  const n = (x) => `${x} ${x === 1 ? 'task' : 'tasks'}`;
  return `Loaded: ${n(added)} added, ${changed} updated.${kept ? ` Your own changes to ${n(kept)} were kept.` : ''}`;
}

// ---------- Saving ----------
async function saveFocus(env, id, f) {
  const name = String(f.get('name') || '').trim().slice(0, 100), goal = String(f.get('goal') || '').trim().slice(0, 300) || null, what = f.get('do');
  if (!id) { if (name) await env.DB.prepare('INSERT INTO focuses (name, goal, sort) VALUES (?, ?, (SELECT COALESCE(max(sort), 0) + 1 FROM focuses))').bind(name, goal).run(); return; }
  if (what === 'finish' || what === 'open') { await env.DB.prepare('UPDATE focuses SET done = ? WHERE id = ?').bind(what === 'finish' ? 1 : 0, id).run(); return; }
  if (what === 'up') {
    const ids = (await query(env, 'SELECT id FROM focuses WHERE done = 0 ORDER BY sort, id')).map((x) => x.id), i = ids.indexOf(id);
    if (i > 0) { [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]]; await env.DB.prepare('UPDATE focuses SET sort = (SELECT key FROM json_each(?) WHERE value = focuses.id) WHERE id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(ids), JSON.stringify(ids)).run(); }
    return;
  }
  if (name) await env.DB.prepare('UPDATE focuses SET name = ?, goal = ? WHERE id = ?').bind(name, goal, id).run();
}
const focusId = async (env, v) => { const id = Number(v) || 0; return id && (await env.DB.prepare('SELECT 1 FROM focuses WHERE id = ?').bind(id).first()) ? id : null; };

export async function taskRoutes({ env, request, url, parts, method, email, layout }) {
  const id = parts[2];
  if (method === 'POST') {
    const f = await request.formData(), to = String(f.get('back') || ''), back = to === '/admin' || to.startsWith('/admin/') ? to : '/admin/tasks';
    if (id === 'focus') { await saveFocus(env, Number(parts[3]) || 0, f); return redirect('/admin/tasks#focuses'); }
    if (id && f.has('edit')) {
      // Only what the form held is changed.
      const v = FIELDS.filter((k) => f.has(k)).map((k) => [k, clean(k, f.get(k))]);
      if (f.has('focus_id')) v.push(['focus_id', await focusId(env, f.get('focus_id'))]);
      if (v.length && !v.some(([k, x]) => k === 'title' && !x)) await env.DB.prepare(`UPDATE tasks SET ${v.map(([k]) => k + ' = ?').join(', ')} WHERE id = ?`).bind(...v.map(([, x]) => x), id).run();
      return redirect('/admin/tasks');
    }
    if (id && f.has('step')) {
      const t = await env.DB.prepare('SELECT steps FROM tasks WHERE id = ?').bind(id).first(), list = t ? steps(t) : [], s = list[Number(f.get('step'))];
      if (s) { s.on = !s.on; await env.DB.prepare('UPDATE tasks SET steps = ? WHERE id = ?').bind(list.map((x) => (x.on ? '[x] ' : '') + x.text).join('\n'), id).run(); }
      return redirect('/admin/tasks');
    }
    if (id) {
      if (f.has('done')) { const on = f.get('done') === '1'; await env.DB.prepare('UPDATE tasks SET done = ?, done_on = ? WHERE id = ?').bind(on ? 1 : 0, on ? today() : null, id).run(); }
      return redirect(back);
    }
    const file = f.get('file');
    if (file && typeof file === 'object') return redirect('/admin/tasks?msg=' + encodeURIComponent(file.size ? await load(env, file) : 'Choose a file first.'));
    const title = clean('title', f.get('title'));
    if (title) await env.DB.prepare('INSERT INTO tasks (title, due_on, urgent, focus_id, area, sort) VALUES (?, ?, ?, ?, ?, 1000)').bind(title, clean('due_on', f.get('due_on')), clean('urgent', f.get('urgent')), await focusId(env, f.get('focus_id')), f.get('area') === 'admin' ? 'admin' : null).run();
    return redirect(back);
  }
  const b = await board(env), here = '/admin/tasks';
  const mkt = await query(env, "SELECT t.*, c.name AS cname FROM tasks t LEFT JOIN campaigns c ON c.id = t.campaign_id WHERE t.area = 'marketing' AND t.done = 0 ORDER BY COALESCE(t.due_on, '9999'), t.id");
  const done = await query(env, 'SELECT t.*, p.name AS pname, c.name AS cname FROM tasks t LEFT JOIN people p ON p.id = t.person_id LEFT JOIN campaigns c ON c.id = t.campaign_id WHERE t.done = 1 ORDER BY COALESCE(t.done_on, \'\') DESC, t.id DESC LIMIT 100');
  const ended = await query(env, 'SELECT id, name FROM focuses WHERE done = 1 ORDER BY id DESC');
  const late = [...b.jobs.map((t) => t.due_on), ...mkt.map((t) => t.due_on), ...b.steps.map((e) => e.next_step_on)].filter((d) => d && d < today()).length;
  const tile = (n, l) => `<div><b>${n}</b><span>${l}</span></div>`, sec = (title, inner, anchor) => `<section class="panel"${anchor ? ` id="${anchor}"` : ''}><h2 style="margin:0 0 10px">${title}</h2>${inner}</section>`;
  const focusEdit = (f, i) => `<details class="fed"><summary>Change this key task</summary><form class="ed" method="post" action="/admin/tasks/focus/${f.id}"><label>Name<input name="name" value="${esc(f.name)}" required maxlength="100"></label><label>What finished looks like<input name="goal" value="${esc(f.goal || '')}" maxlength="300"></label><div class="w" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn">Save</button>${i ? '<button class="btn2" name="do" value="up">Move it up</button>' : ''}<button class="btn2" name="do" value="finish">This key task is finished</button></div></form></details>`;
  const msg = url.searchParams.get('msg');
  return layout('Tasks', 'tasks', email, `${TASK_CSS}
<div class="top"><div><h1>Tasks</h1><p class="lead">Everything to do. Click a task for its steps and any email copy.</p></div></div>
${msg ? `<div class="note" role="status" style="background:${msg.startsWith('Loaded') ? '#dfe7d8' : '#f8d9d5'}">${esc(msg)}</div>` : ''}
<section class="keys">${tile(b.urgent.length, 'Urgent')}${tile(b.jobs.filter((t) => t.focus).length, 'In key tasks')}${tile(b.jobs.filter((t) => !t.focus).length, 'Other things')}${tile(b.steps.length, 'Enquiry next steps')}${tile(mkt.length, 'Marketing')}${tile(late, 'Late')}</section>
<form class="panel" method="post" action="/admin/tasks" style="display:flex;gap:10px;flex-wrap:wrap"><input type="hidden" name="area" value="admin"><input name="title" aria-label="New task" placeholder="New task" required maxlength="200" style="flex:1 1 260px"><select name="focus_id" aria-label="Key task"><option value="">No key task</option>${b.focuses.map((f) => `<option value="${f.id}">${esc(f.name)}</option>`).join('')}</select><input name="due_on" aria-label="By" type="date"><label style="display:flex;gap:7px;align-items:center;font-size:14px"><input type="checkbox" name="urgent" value="1" style="width:18px;height:18px"> Urgent</label><button class="btn2 i i-plus">Add</button></form>
${b.urgent.length ? sec('Urgent', b.urgent.map((t) => taskLine(t, here, context(t))).join('')) : ''}
${sec('Key tasks', `${b.focuses.map(focusCard).join('')}
<details class="fed"><summary>Add a key task</summary><form class="ed" method="post" action="/admin/tasks/focus"><label>Name<input name="name" required maxlength="100"></label><label>What finished looks like<input name="goal" maxlength="300"></label><div style="align-self:end"><button class="btn">Add</button></div></form></details>
${ended.length ? `<details class="fed"><summary>Finished key tasks (${ended.length})</summary>${ended.map((f) => `<form method="post" action="/admin/tasks/focus/${f.id}" class="tk"><div>${esc(f.name)}</div><button class="btn2 dn" name="do" value="open">Open again</button></form>`).join('')}</details>` : ''}
<details class="fed"><summary>Load a list from a file</summary><form method="post" action="/admin/tasks" enctype="multipart/form-data" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:10px"><input type="file" name="file" accept=".json" aria-label="Task list file" required><button class="btn2">Load</button></form><p class="lead">Loading a newer list keeps your changes and anything you’ve marked done.</p></details>`, 'focuses')}
${b.other.length ? sec('Other things', b.other.map((t) => taskLine(t, here, context(t))).join('')) : ''}
${b.steps.length ? sec('Next steps on open enquiries', b.steps.map((e) => linkLine(`/admin/enquiries/${e.id}`, e.next_step, [e.pname, (STREAMS.find(([k]) => k === e.stream) || [])[1]].filter(Boolean).join(' · '), e.next_step_on)).join('')) : ''}
${mkt.length ? sec('Marketing', `<details${mkt.length > 15 ? '' : ' open'} data-keep="tasks-marketing"><summary style="cursor:pointer;font-size:14px">${mkt.length} open</summary>${mkt.map((t) => taskLine(t, here, more('', [t.cname, t.who].filter(Boolean).join(' · ')))).join('')}</details>`) : ''}
${done.length ? sec('Done', `<details data-keep="tasks-done"><summary style="cursor:pointer;font-size:14px">Show the last ${done.length}</summary>${done.map((t) => taskLine({ ...t, due_on: null }, here, t.done_on ? more('', 'Done on ' + dmy(t.done_on)) : '')).join('')}</details>`) : ''}
${b.focuses.map((f, i) => focusPopup(f, here, focusEdit(f, i))).join('')}${[...b.jobs, ...mkt, ...done].map((t) => taskPopup(t, b.focuses, here)).join('')}`);
}
