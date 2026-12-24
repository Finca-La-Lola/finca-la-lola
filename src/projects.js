// Projects: works on the land and the house. Overview, and a page per project with quotes, milestones, budget, people and notes.
// Private to Backstage: nothing here feeds the public site.
import { backLink, pill } from './ui.js';
import { esc, html, redirect } from './lib.js';
import { ensureOrganisation } from './bookings.js';
import { storeFile, deleteFilesWhere } from './correspondence.js';

export const STATUS = [['idea', 'Idea'], ['quoting', 'Getting quotes'], ['approved', 'Approved'], ['underway', 'Underway'], ['paused', 'Paused'], ['done', 'Done'], ['dropped', 'Dropped']];
export const PRIORITY = [['high', 'High'], ['medium', 'Medium'], ['low', 'Low']];
const NEED = [['needed', 'Needed'], ['funds', 'If funds allow'], ['later', 'Later']];
const ACTIVE = ['quoting', 'approved', 'underway'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const label = (list, k) => (list.find((x) => x[0] === k) || [k, ''])[1];
const opts = (list, v) => list.map(([k, l]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(l)}</option>`).join('');
const fmt = (d) => { if (!d) return ''; const x = new Date(String(d).slice(0, 10) + 'T12:00:00Z'); return isNaN(x) ? d : x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); };
const eur = (n) => '€' + Math.round(Number(n) || 0).toLocaleString('en-GB');
const eur2 = (n) => '€' + (Number(n) || 0).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// "10,850", "10.850,50", "€7665.30"
export const num = (s) => {
  let t = String(s ?? '').replace(/[€£\s]/g, '');
  if (!t) return null;
  if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  else t = t.replace(/,/g, '');
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};
const range = (lo, hi) => (lo == null && hi == null ? 'To quote' : lo == null || hi == null || lo === hi ? eur(lo ?? hi) : `${eur(lo)} to ${eur(hi)}`);
const statusChip = (s) => pill({ quoting: 'wait', approved: 'good', underway: 'good', idea: 'info' }[s] || 'off', label(STATUS, s));
const all = async (env, sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results;

// The estimate typed in, or the spread of the quotes when nothing is typed.
function estimate(p, quotes) {
  if (p.est_low != null || p.est_high != null) return [p.est_low ?? p.est_high, p.est_high ?? p.est_low];
  const n = quotes.map((q) => q.net_eur).filter((x) => x != null);
  return n.length ? [Math.min(...n), Math.max(...n)] : [null, null];
}
const sumRange = (list) => list.reduce(([a, b], p) => [a + (p.lo || 0), b + (p.hi || 0)], [0, 0]);

const CSS = `<style>
.pj{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px}
.pj a{display:flex;flex-direction:column;gap:9px;background:#fbfaf1;border:1px solid #ddd8bd;border-radius:14px;padding:18px;color:#191919;text-decoration:none}
.pj a:hover{box-shadow:0 6px 18px rgba(25,25,25,.12)}
.pj h3{font-family:'Cinzel Decorative',serif;font-weight:400;font-size:19px;line-height:1.25;margin:0;color:#A73E46}
.pj .hd{display:flex;justify-content:space-between;gap:8px;align-items:flex-start;font-size:13px;color:#4a4a42}
.pj dl{display:grid;grid-template-columns:66px minmax(0,1fr);gap:4px 8px;font-size:14px;margin:0}.pj dt{color:#4a4a42}.pj dd{margin:0}
.bar{height:8px;background:#F1DDA9;border-radius:999px;margin-top:auto}.bar i{display:block;height:8px;background:#F0A33A;border-radius:999px}
.tl{min-width:560px;display:flex;flex-direction:column;gap:8px}.tl>div{display:grid;grid-template-columns:170px repeat(12,minmax(0,1fr));gap:4px;align-items:center;font-size:13px}
.tl .nm{font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tl .b{height:18px;border-radius:999px;background:#F0A33A}.tl .b.off{background:#F1DDA9;box-shadow:inset 0 0 0 1px #c9a85a}
.tl .ev{height:18px;border-radius:6px;background:#3B4E3E}
.two{display:flex;flex-wrap:wrap;gap:20px;align-items:flex-start}.two>.a{flex:999 1 440px;min-width:0}.two>.b2{flex:1 1 300px;min-width:0}.col{display:flex;flex-direction:column;gap:20px}
.panel>h2{margin:0 0 10px}.qt th{font-size:15px}.qt td:first-child{color:#4a4a42;width:150px}
.inl{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:10px}.ln{display:flex;gap:10px;align-items:center;padding:7px 0;border-top:1px solid #e6e0c8}
.x{font:inherit;font-size:13px;background:none;border:0;color:#7a2a31;cursor:pointer;margin-left:auto;text-decoration:underline;padding:4px}
.kv{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px 12px;font-size:15px}.kv span:nth-child(odd){color:#4a4a42}
@media print{.side,.noprint,form,.btn,.btn2,.x{display:none!important}main{padding:0!important}body{background:#fff}.panel{break-inside:avoid}}
</style>`;

export async function projectsRoutes({ env, request, url, parts, method, email, layout }) {
  const id = parts[2], sub = parts[3], sid = parts[4];
  if (id && id !== 'new' && !/^\d+$/.test(id)) return html('Not found', 404);

  if (method === 'POST') {
    if (!id) return html('Not found', 404);
    const f = await request.formData();
    const g = (k) => String(f.get(k) || '').trim() || null;
    const one = (list, v) => (list.some((x) => x[0] === v) ? v : null);

    if (!sub) {
      if (f.get('delete') && id !== 'new') {
        await deleteFilesWhere(env, 'project_id', id);
        await env.DB.batch([
          ...['project_quotes', 'project_steps', 'project_people', 'project_notes'].map((t) => env.DB.prepare(`DELETE FROM ${t} WHERE project_id = ?`).bind(id)),
          env.DB.prepare('UPDATE money SET project_id = NULL WHERE project_id = ?').bind(id),
          env.DB.prepare('DELETE FROM projects WHERE id = ?').bind(id),
        ]);
        return redirect('/admin/projects');
      }
      const cols = ['name', 'status', 'priority', 'need', 'year', 'what', 'why', 'done_when', 'licence', 'needed_for', 'who', 'est_low', 'est_high', 'approved_eur', 'start_on', 'end_on'];
      const year = /^\d{4}$/.test(g('year') || '') ? g('year') : null;
      const vals = [g('name') || 'Untitled', one(STATUS, g('status')) || 'idea', one(PRIORITY, g('priority')), one(NEED, g('need')), year, g('what'), g('why'), g('done_when'), g('licence'), g('needed_for'), g('who'), num(g('est_low')), num(g('est_high')), num(g('approved_eur')), g('start_on'), g('end_on')];
      let pid = id;
      if (id === 'new') pid = (await env.DB.prepare(`INSERT INTO projects (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`).bind(...vals).run()).meta.last_row_id;
      else await env.DB.prepare(`UPDATE projects SET ${cols.map((c) => c + ' = ?').join(', ')}, updated_at = datetime('now') WHERE id = ?`).bind(...vals, id).run();
      return redirect(`/admin/projects/${pid}?saved=1`);
    }

    if (id === 'new' || !(await env.DB.prepare('SELECT 1 FROM projects WHERE id = ?').bind(id).first())) return html('Not found', 404);
    const back = (h) => redirect(`/admin/projects/${id}#${h}`);

    if (sub === 'quotes') {
      if (sid) {
        const q = await env.DB.prepare('SELECT * FROM project_quotes WHERE id = ? AND project_id = ?').bind(sid, id).first();
        if (!q) return html('Not found', 404);
        if (f.get('delete')) {
          await deleteFilesWhere(env, 'quote_id', sid);
          await env.DB.prepare('DELETE FROM project_quotes WHERE id = ?').bind(sid).run();
        } else if (f.get('choose')) {
          await env.DB.batch([
            env.DB.prepare('UPDATE project_quotes SET chosen = 0 WHERE project_id = ?').bind(id),
            env.DB.prepare('UPDATE project_quotes SET chosen = ? WHERE id = ?').bind(q.chosen ? 0 : 1, sid),
          ]);
          return back('quotes');
        }
      }
      if (f.get('delete')) return back('quotes');
      if (!g('supplier')) return back('quotes');
      const vals = [g('supplier'), num(g('net_eur')), num(g('iva_pct')) ?? 21, g('includes'), g('timing'), g('valid_until'), g('payment_stages')];
      let qid = sid;
      if (sid) await env.DB.prepare('UPDATE project_quotes SET supplier=?, net_eur=?, iva_pct=?, includes=?, timing=?, valid_until=?, payment_stages=? WHERE id=?').bind(...vals, sid).run();
      else qid = (await env.DB.prepare('INSERT INTO project_quotes (supplier, net_eur, iva_pct, includes, timing, valid_until, payment_stages, project_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(...vals, id).run()).meta.last_row_id;
      await ensureOrganisation(env, vals[0]);
      const file = f.get('file');
      if (file && typeof file === 'object' && file.size) {
        const fid = await storeFile(env, await file.arrayBuffer(), { filename: file.name, mime: file.type, kind: 'other', title: 'Quote from ' + vals[0] });
        await env.DB.prepare('UPDATE files SET project_id = ?, quote_id = ? WHERE id = ?').bind(id, qid, fid).run();
      }
      return back('quotes');
    }
    if (sub === 'steps') {
      if (sid && f.get('delete')) await env.DB.prepare('DELETE FROM project_steps WHERE id = ? AND project_id = ?').bind(sid, id).run();
      else if (sid) await env.DB.prepare('UPDATE project_steps SET done = 1 - done WHERE id = ? AND project_id = ?').bind(sid, id).run();
      else if (g('title')) await env.DB.prepare('INSERT INTO project_steps (project_id, title, due_on) VALUES (?, ?, ?)').bind(id, g('title'), g('due_on')).run();
      return back('milestones');
    }
    if (sub === 'people') {
      if (sid) await env.DB.prepare('DELETE FROM project_people WHERE id = ? AND project_id = ?').bind(sid, id).run();
      else {
        const pid = Number((/#(\d+)\s*$/.exec(g('person') || '') || [])[1]);
        const person = pid && await env.DB.prepare('SELECT id FROM people WHERE id = ?').bind(pid).first();
        if (!person) return redirect(`/admin/projects/${id}?who=1#people`);
        await env.DB.prepare('INSERT INTO project_people (project_id, person_id, part) VALUES (?, ?, ?)').bind(id, pid, g('part')).run();
      }
      return back('people');
    }
    if (sub === 'notes') {
      if (sid) await env.DB.prepare('DELETE FROM project_notes WHERE id = ? AND project_id = ?').bind(sid, id).run();
      else if (g('text')) await env.DB.prepare('INSERT INTO project_notes (project_id, text) VALUES (?, ?)').bind(id, g('text')).run();
      return back('notes');
    }
    if (sub === 'files') {
      const file = f.get('file');
      if (file && typeof file === 'object' && file.size) {
        const fid = await storeFile(env, await file.arrayBuffer(), { filename: file.name, mime: file.type, kind: 'other', title: g('title') });
        await env.DB.prepare('UPDATE files SET project_id = ? WHERE id = ?').bind(id, fid).run();
      }
      return back('files');
    }
    return html('Not found', 404);
  }

  if (id) return projectPage(env, id, url, email, layout);
  return overview(env, url, email, layout);
}

async function overview(env, url, email, layout) {
  const quotes = await all(env, 'SELECT project_id, net_eur, chosen FROM project_quotes');
  const steps = await all(env, 'SELECT project_id, count(*) AS n, sum(done) AS d FROM project_steps GROUP BY project_id');
  const spent = await all(env, "SELECT project_id, sum(CASE WHEN direction = 'out' THEN 1 ELSE -1 END * (amount_eur - iva_eur)) AS n FROM money WHERE project_id IS NOT NULL AND paid = 1 AND type = 'normal' GROUP BY project_id");
  const rows = (await all(env, "SELECT * FROM projects ORDER BY CASE priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 WHEN 'low' THEN 2 ELSE 3 END, id")).map((p) => {
    const qs = quotes.filter((q) => q.project_id === p.id);
    const [lo, hi] = estimate(p, qs);
    return { ...p, qs, lo, hi, step: steps.find((s) => s.project_id === p.id) || { n: 0, d: 0 }, spent: (spent.find((s) => s.project_id === p.id) || { n: 0 }).n };
  });
  const thisYear = String(new Date().getUTCFullYear());
  const years = [...new Set(rows.map((p) => p.year).filter(Boolean))].sort();
  const y = url.searchParams.get('year') || '', st = url.searchParams.get('status') || '';
  const link = (o) => { const q = new URLSearchParams(Object.entries({ year: y, status: st, ...o }).filter(([, v]) => v)); return '/admin/projects' + (q.size ? '?' + q : ''); };
  const shown = rows.filter((p) => (!y || (y === 'none' ? !p.year : p.year === y)) && (!st || p.status === st));
  const live = shown.filter((p) => !['done', 'dropped'].includes(p.status));
  const total = sumRange(live);
  const unpriced = live.filter((p) => p.lo == null).length;
  const pill = (on, href, l) => `<a class="${on ? 'on' : ''}" href="${esc(href)}" style="text-decoration:none">${esc(l)}</a>`;

  const tile = (p) => `<a href="/admin/projects/${p.id}"><span class="hd"><span>${esc([p.year || 'No year', p.priority ? label(PRIORITY, p.priority) + ' priority' : ''].filter(Boolean).join(' · '))}</span>${statusChip(p.status)}</span><h3>${esc(p.name)}</h3>
<dl><dt>Cost</dt><dd><b>${range(p.lo, p.hi)}</b></dd>${p.need ? `<dt>When</dt><dd>${esc(label(NEED, p.need))}</dd>` : ''}${p.needed_for ? `<dt>For</dt><dd>${esc(p.needed_for)}</dd>` : ''}${p.who ? `<dt>Who</dt><dd>${esc(p.who)}</dd>` : ''}${p.qs.length ? `<dt>Quotes</dt><dd>${p.qs.length}${p.qs.some((q) => q.chosen) ? ', one chosen' : ''}</dd>` : ''}${p.spent ? `<dt>Spent</dt><dd>${eur(p.spent)}</dd>` : ''}</dl>
${p.step.n ? `<span class="bar" role="img" aria-label="${p.step.d} of ${p.step.n} milestones done"><i style="width:${Math.round(100 * p.step.d / p.step.n)}%"></i></span>` : ''}</a>`;
  const GROUPS = [['Going ahead', ACTIVE], ['Ideas', ['idea']], ['Paused', ['paused']], ['Done', ['done']], ['Dropped', ['dropped']]];

  // Timeline: one year, by month, with dated events along the top.
  const tlYear = /^\d{4}$/.test(y) ? y : (years.find((v) => v >= thisYear) || thisYear);
  const span = (from, to) => {
    const a = String(from || to), b = String(to || from);
    if (a.slice(0, 4) > tlYear || b.slice(0, 4) < tlYear) return null;
    const s = a.slice(0, 4) < tlYear ? 1 : Number(a.slice(5, 7)), e = b.slice(0, 4) > tlYear ? 12 : Number(b.slice(5, 7));
    return e < s ? null : `grid-column:${s + 1} / ${e + 2}`;
  };
  const dated = live.filter((p) => p.start_on || p.end_on).map((p) => ({ p, col: span(p.start_on, p.end_on) })).filter((x) => x.col);
  const undated = live.filter((p) => !p.start_on && !p.end_on && (!p.year || p.year === tlYear)).length;
  const evs = (await all(env, "SELECT id, title_en, starts_on, ends_on FROM events WHERE starts_on IS NOT NULL AND kind IN ('festival','retreat') AND status NOT IN ('cancelled','on hold','idea') ORDER BY starts_on")).map((e) => ({ e, col: span(e.starts_on, e.ends_on) })).filter((x) => x.col);

  // Spend by year: going ahead and paused kept apart, so a paused plan never reads as money about to go out.
  const byYear = [...years, ...(rows.some((p) => !p.year) ? [''] : [])].map((v) => {
    const list = rows.filter((p) => (p.year || '') === v && !['done', 'dropped'].includes(p.status));
    return { v, on: sumRange(list.filter((p) => ACTIVE.includes(p.status))), off: sumRange(list.filter((p) => !ACTIVE.includes(p.status))), nOff: list.filter((p) => !ACTIVE.includes(p.status)).length };
  });

  return layout('Projects', 'projects', email, `${CSS}
<div class="top"><div><h1>Projects</h1><p class="lead">Works on the land and the house: what each one is, what it would cost, the quotes and where it stands. Costs are before IVA. Private to La Casera.</p></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn2 i i-print" type="button" onclick="print()">Print</button><a class="btn i i-plus" href="/admin/projects/new">New project</a></div></div>
<section class="keys"><div><b>${shown.length}</b><span>Projects</span></div><div><b>${shown.filter((p) => ACTIVE.includes(p.status)).length}</b><span>Going ahead</span></div><div><b>${shown.filter((p) => p.status === 'paused').length}</b><span>Paused</span></div><div><b style="font-size:22px;line-height:36px">${eur(total[0])} to ${eur(total[1])}</b><span>If all of these went ahead${unpriced ? `, plus ${unpriced} still to quote` : ''}</span></div></section>
<div class="pfilters noprint" style="margin:0">${pill(!y, link({ year: '' }), 'All years')}${years.map((v) => pill(v === y, link({ year: v }), v)).join('')}${pill(y === 'none', link({ year: 'none' }), 'No year')} &nbsp; ${pill(!st, link({ status: '' }), 'Any status')}${STATUS.filter(([k]) => rows.some((p) => p.status === k)).map(([k, l]) => pill(k === st, link({ status: k }), l)).join('')}</div>
${GROUPS.map(([h, sts]) => { const list = shown.filter((p) => sts.includes(p.status)); return list.length ? `<section><h2 style="margin:0 0 12px">${h} <span style="font-size:15px;color:#4a4a42">(${list.length})</span></h2><div class="pj">${list.map(tile).join('')}</div></section>` : ''; }).join('') || '<section class="panel">No projects match these filters.</section>'}
<div class="two"><section class="panel a" style="overflow-x:auto"><h2>Timeline ${esc(tlYear)}</h2><div class="tl"><div><span></span>${MONTHS.map((m) => `<span style="color:#4a4a42">${m}</span>`).join('')}</div>
${evs.map(({ e, col }) => `<div><a class="nm" style="font-weight:400" href="/admin/events/${e.id}" title="${esc(e.title_en)}">${esc(e.title_en)}</a><span class="ev" style="${col}" title="${esc(fmt(e.starts_on))}"></span></div>`).join('')}
${dated.map(({ p, col }) => `<div><a class="nm" href="/admin/projects/${p.id}">${esc(p.name)}</a><span class="b${ACTIVE.includes(p.status) ? '' : ' off'}" style="${col}" title="${esc(label(STATUS, p.status))}: ${esc(fmt(p.start_on))} to ${esc(fmt(p.end_on))}"></span></div>`).join('')}</div>
${undated ? `<p class="lead">${undated} project${undated === 1 ? ' has' : 's have'} no dates yet. Add a start and finish on a project to see it here.</p>` : ''}</section>
<section class="panel b2"><h2>Cost by year</h2>${byYear.map((b) => `<div style="padding:8px 0;border-top:1px solid #e6e0c8"><b>${b.v || 'No year set'}</b><div class="kv" style="margin-top:4px;font-size:14px"><span>Going ahead</span><b>${b.on[1] ? range(...b.on) : '€0'}</b><span>Paused and ideas (${b.nOff})</span><span>${b.off[1] ? range(...b.off) : '€0'}</span></div></div>`).join('') || '<p class="lead">Nothing yet.</p>'}</section></div>`);
}

async function projectPage(env, id, url, email, layout) {
  const isNew = id === 'new';
  const p = isNew ? { status: 'idea', year: '' } : await env.DB.prepare('SELECT * FROM projects WHERE id = ?').bind(id).first();
  if (!p) return html('Not found', 404);
  const get = (sql) => (isNew ? [] : all(env, sql, id));
  const quotes = await get('SELECT * FROM project_quotes WHERE project_id = ? ORDER BY net_eur IS NULL, net_eur, id');
  const steps = await get('SELECT * FROM project_steps WHERE project_id = ? ORDER BY done, due_on IS NULL, due_on, id');
  const people = await get('SELECT pp.id, pp.part, pp.person_id, p.name, p.email FROM project_people pp JOIN people p ON p.id = pp.person_id WHERE pp.project_id = ? ORDER BY pp.id');
  const notes = await get('SELECT * FROM project_notes WHERE project_id = ? ORDER BY on_date DESC, id DESC');
  const files = await get('SELECT * FROM files WHERE project_id = ? ORDER BY id DESC');
  const money = await get("SELECT * FROM money WHERE project_id = ? AND type = 'normal' ORDER BY on_date DESC, id DESC");
  const allPeople = isNew ? [] : await all(env, "SELECT id, name, email FROM people WHERE COALESCE(name, email, '') <> '' ORDER BY lower(COALESCE(name, email))");
  const [lo, hi] = estimate(p, quotes);
  const signed = (m) => (m.direction === 'out' ? 1 : -1) * (m.amount_eur - m.iva_eur);
  const spent = money.filter((m) => m.paid).reduce((a, m) => a + signed(m), 0);
  const due = money.filter((m) => !m.paid).reduce((a, m) => a + signed(m), 0);
  const chosen = quotes.find((q) => q.chosen);
  const v = (k) => esc(p[k] ?? '');
  const act = `/admin/projects/${id}`;

  const form = `<form class="edit panel" method="post" action="${act}" id="details">
<label>Name<input name="name" value="${v('name')}" required></label><label>Status<select name="status">${opts(STATUS, p.status)}</select></label>
<label>Priority<select name="priority"><option value=""></option>${opts(PRIORITY, p.priority)}</select></label><label>When<select name="need"><option value=""></option>${opts(NEED, p.need)}</select></label>
<label>Year<input name="year" inputmode="numeric" pattern="[0-9]{4}" title="Four digits, e.g. 2027" value="${v('year')}" placeholder="Leave empty if not set"></label><label>Needed for<input name="needed_for" value="${v('needed_for')}" placeholder="An event or date it has to be ready for"></label>
<label class="wide">What it is<textarea name="what">${v('what')}</textarea></label>
<label class="wide">Why<textarea name="why" rows="2" style="min-height:60px">${v('why')}</textarea></label>
<label>Done looks like<input name="done_when" value="${v('done_when')}"></label><label>Licence or permission<input name="licence" value="${v('licence')}"></label>
<label>Who does it<input name="who" value="${v('who')}"></label><label>Budget approved (€)<input name="approved_eur" value="${v('approved_eur')}"></label>
<label>Estimate, low (€ before IVA)<input name="est_low" value="${v('est_low')}"></label><label>Estimate, high (€ before IVA)<input name="est_high" value="${v('est_high')}"></label>
<label>Starts<input name="start_on" type="date" value="${v('start_on')}"></label><label>Finishes<input name="end_on" type="date" value="${v('end_on')}"></label>
<div class="wide" style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" type="submit">Save</button>${isNew ? '' : `<button class="btn-del i i-bin" type="submit" name="delete" value="1" formnovalidate onclick="return confirm('Delete this project with its quotes, files, milestones and notes? Lines in Finances are kept. This cannot be undone.')" style="margin-left:auto">Delete</button>`}</div></form>`;
  const back = backLink('/admin/projects', 'All projects');
  if (isNew) return layout('New project', 'projects', email, `${CSS}${back}<div class="top"><div><h1>New project</h1><p class="lead">A name is enough to start. Quotes, milestones and notes come once it is saved.</p></div></div>${form}`);

  const qForm = (q) => `<form class="edit" method="post" enctype="multipart/form-data" action="${act}/quotes${q.id ? '/' + q.id : ''}" style="margin-top:12px">
<label>Supplier<input name="supplier" value="${esc(q.supplier || '')}" required></label><label>Price before IVA (€)<input name="net_eur" value="${esc(q.net_eur ?? '')}"></label>
<label>IVA (%)<input name="iva_pct" value="${esc(q.iva_pct ?? 21)}"></label><label>Valid until<input name="valid_until" type="date" value="${esc(q.valid_until || '')}"></label>
<label>What it includes<input name="includes" value="${esc(q.includes || '')}"></label><label>Start and how long<input name="timing" value="${esc(q.timing || '')}"></label>
<label>Payment stages<input name="payment_stages" value="${esc(q.payment_stages || '')}"></label><label>Quote document<input type="file" name="file"></label>
<div class="wide" style="display:flex;gap:10px"><button class="btn2" type="submit">${q.id ? 'Save this quote' : 'Add quote'}</button>${q.id ? `<button class="x" type="submit" name="delete" value="1" formnovalidate onclick="return confirm('Delete this quote and its document?')">Delete quote</button>` : ''}</div></form>`;
  const today = new Date().toISOString().slice(0, 10);
  const qRow = (l, fn, st = '') => `<tr><td>${l}</td>${quotes.map((q) => `<td style="${st}">${fn(q) || '<span style="color:#8a8570">Not known</span>'}</td>`).join('')}</tr>`;
  const iva = (q) => q.net_eur * q.iva_pct / 100;
  const del = (path, what) => `<form method="post" action="${act}/${path}" style="margin-left:auto"><button class="x" type="submit" name="delete" value="1" onclick="return confirm('Remove this ${what}?')">Remove</button></form>`;
  const done = steps.filter((s) => s.done).length;

  return layout(p.name, 'projects', email, `${CSS}
${back}
<div class="top"><div><p class="lead" style="margin:0 0 4px">${esc([p.year || 'No year set', p.priority ? label(PRIORITY, p.priority) + ' priority' : '', label(NEED, p.need)].filter(Boolean).join(' · '))}</p><h1>${esc(p.name)}</h1><p class="lead">${statusChip(p.status)} ${p.needed_for ? 'Needed for ' + esc(p.needed_for) : ''}</p></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn2 i i-print" type="button" onclick="print()">Print</button></div></div>
${url.searchParams.get('saved') ? '<div class="note" style="background:#dfe7d8">Saved.</div>' : ''}
<section class="keys"><div><b style="font-size:22px;line-height:36px">${range(lo, hi)}</b><span>Estimate, before IVA</span></div><div><b>${quotes.length}</b><span>${chosen ? 'Quotes, ' + esc(chosen.supplier) + ' chosen' : 'Quotes'}</span></div><div><b style="font-size:22px;line-height:36px">${p.approved_eur == null ? 'Not set' : eur(p.approved_eur)}</b><span>Budget approved</span></div><div><b>${steps.length ? `${done} of ${steps.length}` : '0'}</b><span>Milestones done</span></div></section>
<section class="panel" id="quotes"><h2>Quotes, side by side</h2>${quotes.length ? `<div class="tablebox"><table class="qt"><thead><tr><th></th>${quotes.map((q) => `<th>${esc(q.supplier)} ${q.chosen ? '<span class="chip pub">Chosen</span>' : ''}</th>`).join('')}</tr></thead><tbody>
${qRow('Before IVA', (q) => q.net_eur != null && eur2(q.net_eur), 'font-weight:700')}${qRow('IVA', (q) => q.net_eur != null && `${eur2(iva(q))} (${esc(q.iva_pct)}%)`)}${qRow('Total', (q) => q.net_eur != null && eur2(q.net_eur + iva(q)), 'font-weight:600')}
${qRow('Includes', (q) => esc(q.includes || ''))}${qRow('Start and how long', (q) => esc(q.timing || ''))}${qRow('Valid until', (q) => q.valid_until && esc(fmt(q.valid_until)) + (q.valid_until < today ? ' <span class="chip check">Expired</span>' : ''))}${qRow('Payment stages', (q) => esc(q.payment_stages || ''))}
${qRow('Document', (q) => files.filter((x) => x.quote_id === q.id).map((x) => `<a href="/admin/file/${x.id}" target="_blank" rel="noopener">${esc(x.filename || 'Quote')}</a>`).join('<br>') || 'None yet')}
<tr class="noprint"><td></td>${quotes.map((q) => `<td><form method="post" action="${act}/quotes/${q.id}"><button class="${q.chosen ? 'btn2' : 'btn'}" type="submit" name="choose" value="1">${q.chosen ? 'Undo choice' : 'Choose ' + esc(q.supplier)}</button></form><details style="margin-top:8px"><summary style="cursor:pointer;font-size:13px">Edit</summary>${qForm(q)}</details></td>`).join('')}</tr></tbody></table></div>` : '<p class="lead">No quotes yet.</p>'}
<details class="noprint" style="margin-top:12px"><summary style="cursor:pointer;font-weight:600">Add a quote</summary>${qForm({})}</details></section>
<div class="two"><div class="a col">
<section class="panel"><h2>Scope</h2><div style="display:grid;grid-template-columns:130px minmax(0,1fr);gap:8px 12px;font-size:15px">${[['What', p.what], ['Why', p.why], ['Done looks like', p.done_when], ['Licence', p.licence], ['Who', p.who], ['Dates', [fmt(p.start_on), fmt(p.end_on)].filter(Boolean).join(' to ')]].map(([l, x]) => `<span style="color:#4a4a42">${l}</span><span style="white-space:pre-line">${x ? esc(x) : '<span style="color:#8a8570">Not set</span>'}</span>`).join('')}</div></section>
<section class="panel" id="milestones"><h2>Milestones</h2>${steps.map((s) => `<div class="ln"><form method="post" action="${act}/steps/${s.id}"><button class="btn2" type="submit" style="padding:4px 10px">${s.done ? 'Done ✓' : 'Mark done'}</button></form><span style="${s.done ? 'text-decoration:line-through;color:#4a4a42' : ''}">${esc(s.title)}</span>${s.due_on ? `<span style="font-size:13px;${!s.done && s.due_on < today ? 'color:#A73E46;font-weight:600' : 'color:#4a4a42'}">${esc(fmt(s.due_on))}</span>` : ''}${del('steps/' + s.id, 'milestone')}</div>`).join('') || '<p class="lead">None yet.</p>'}
<form class="inl" method="post" action="${act}/steps"><input name="title" placeholder="New milestone" required style="flex:1 1 200px"><input name="due_on" type="date" aria-label="Due date"><button class="btn2 i i-plus" type="submit">Add</button></form></section>
<section class="panel" id="notes"><h2>Decisions & notes</h2><form class="inl" method="post" action="${act}/notes" style="margin:0 0 10px"><input name="text" placeholder="What was decided, or anything to remember" required style="flex:1 1 260px"><button class="btn2 i i-plus" type="submit">Add note</button></form>${notes.map((n) => `<div class="ln"><span style="font-size:13px;color:#4a4a42;white-space:nowrap">${esc(fmt(n.on_date))}</span><span>${esc(n.text)}</span>${del('notes/' + n.id, 'note')}</div>`).join('') || '<p class="lead">None yet.</p>'}</section>
</div><aside class="b2 col">
<section class="panel"><h2>Budget</h2><div class="kv"><span>Estimate</span><span>${range(lo, hi)}</span><span>Approved</span><span>${p.approved_eur == null ? 'Not set' : eur(p.approved_eur)}</span><span>Chosen quote</span><span>${chosen && chosen.net_eur != null ? eur(chosen.net_eur) : 'None'}</span><span>Spent</span><b>${eur(spent)}</b><span>Still to pay</span><span>${eur(due)}</span></div>
<p class="lead" style="font-size:13px">Spent and still to pay come from Finances, before IVA.</p><div class="noprint" style="margin-top:10px"><a href="${money.length ? '/admin/finances/lines' : '/admin/finances/new'}?project=${id}">${money.length ? `See ${money.length} line${money.length === 1 ? '' : 's'} in Finances` : 'Add a cost in Finances'}</a></div></section>
<section class="panel" id="people"><h2>People</h2>${url.searchParams.get('who') ? '<div class="note">Pick someone from the list as you type. If they are missing, add them in People first.</div>' : ''}${people.map((x) => `<div class="ln"><span><a href="/admin/people/${x.person_id}"><b>${esc(x.name || x.email)}</b></a>${x.part ? ' · ' + esc(x.part) : ''}</span>${del('people/' + x.id, 'person from the project')}</div>`).join('') || '<p class="lead">Nobody linked yet.</p>'}
<form class="inl" method="post" action="${act}/people"><input name="person" list="pplist" placeholder="Start typing a name" required autocomplete="off" style="flex:1 1 160px;min-width:0"><datalist id="pplist">${allPeople.map((x) => `<option value="${esc(x.name || x.email)} #${x.id}">`).join('')}</datalist><input name="part" placeholder="What they do on it" style="flex:1 1 160px;min-width:0"><button class="btn2 i i-plus" type="submit">Add</button></form></section>
<section class="panel" id="files"><h2>Files & photos</h2>${files.filter((x) => !x.quote_id).map((x) => `<div class="ln"><a href="/admin/file/${x.id}" target="_blank" rel="noopener">${esc(x.title || x.filename || 'File')}</a></div>`).join('') || '<p class="lead">None yet.</p>'}
<form class="inl" method="post" action="${act}/files" enctype="multipart/form-data"><input type="file" name="file" required style="max-width:100%"><input name="title" placeholder="Title (optional)" style="flex:1 1 140px;min-width:0"><button class="btn2 i i-upload" type="submit">Upload</button></form></section>
</aside></div>
<h2 class="noprint">Edit the details</h2>${form}`);
}
