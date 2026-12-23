// Admin > Policies & terms: every policy in one place, with its status and older versions. The hire agreement's own terms are edited in Agreements.
import { esc, html, redirect } from './lib.js';
import { backLink, dmy, pill, webLink } from './ui.js';
import { shell, head, foot, text as words } from './agreements.js';

const rows = async (env, sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results;
const one = (env, sql, ...b) => env.DB.prepare(sql).bind(...b).first();
const STATUS = [['to_write', 'To write', 'act'], ['draft', 'Draft, not in use', 'wait'], ['live', 'In use', 'good'], ['old', 'Old, not in use', 'off']];
const st = (k) => STATUS.find((s) => s[0] === k) || STATUS[1];
const today = () => new Date().toISOString().slice(0, 10);
const due = (p) => (p.review_on && p.status !== 'old' ? ' ' + pill(p.review_on <= today() ? 'act' : 'off', `${p.review_on <= today() ? 'Check it now, due' : 'Check again'} ${dmy(p.review_on)}`) : '');

export async function policyRoutes({ env, request, url, parts, method, email, layout, css }) {
  const id = parts[2], sub = parts[3], p = Number(id) ? await one(env, 'SELECT * FROM policies WHERE id = ?', Number(id)) : null;
  if (id && id !== 'new' && !p) return html('Not found', 404);
  if (p && sub === 'preview') {
    const v = Number(url.searchParams.get('v')), es = url.searchParams.get('lang') === 'es', old = v ? await one(env, 'SELECT * FROM policy_versions WHERE policy_id = ? AND version = ?', p.id, v) : null, x = old || p, f = Object.fromEntries((await rows(env, "SELECT key, value_en FROM facts WHERE key IN ('address', 'email', 'phone')")).map((y) => [y.key, y.value_en || ''])), status = old ? 'old' : p.status;
    return html(shell(`${p.title}, Finca La Lola`, `${head(esc(p.title), status === 'live' ? `Version ${p.version}, ${dmy(p.updated_at)}` : `<b>${es ? 'BORRADOR' : st(status)[1]}</b>`)}${words(es ? x.body_es : x.body) || '<p>Nothing written yet.</p>'}${foot(f)}`), 200, { 'x-robots-tag': 'noindex' });
  }
  if (sub) return html('Not found', 404);
  if (method === 'POST') {
    const f = await request.formData(), g = (k, n) => String(f.get(k) || '').replace(/\r/g, '').trim().slice(0, n) || null;
    if (f.get('do') === 'remove' && p) { await env.DB.batch([env.DB.prepare('DELETE FROM policy_versions WHERE policy_id = ?').bind(p.id), env.DB.prepare('DELETE FROM policies WHERE id = ?').bind(p.id)]); return redirect('/admin/policies'); }
    const v = { title: g('title', 200) || 'Untitled', used_for: g('used_for', 300), body: g('body', 60000), body_es: g('body_es', 60000), link: g('link', 500), notes: g('notes', 4000), review_on: /^\d{4}-\d\d-\d\d$/.test(f.get('review_on') || '') ? f.get('review_on') : null };
    v.status = STATUS.some((s) => s[0] === f.get('status')) ? f.get('status') : 'draft'; if (v.status === 'to_write' && v.body) v.status = 'draft';
    const K = Object.keys(v), q = [];
    // The words as they were are kept each time they change.
    const changed = p && (p.body || p.body_es) && ((p.body || '') !== (v.body || '') || (p.body_es || '') !== (v.body_es || ''));
    if (!p) { const r = await env.DB.prepare(`INSERT INTO policies (${K.join(', ')}) VALUES (${K.map(() => '?').join(', ')}) RETURNING id`).bind(...Object.values(v)).first(); return redirect(`/admin/policies/${r.id}?saved=1`); }
    if (changed) q.push(env.DB.prepare('INSERT INTO policy_versions (policy_id, version, status, body, body_es, saved_at) VALUES (?, ?, ?, ?, ?, ?)').bind(p.id, p.version, p.status, p.body, p.body_es, p.updated_at));
    q.push(env.DB.prepare(`UPDATE policies SET ${K.map((k) => k + ' = ?').join(', ')}, version = version + ?, updated_at = datetime('now') WHERE id = ?`).bind(...Object.values(v), changed ? 1 : 0, p.id));
    await env.DB.batch(q); return redirect(`/admin/policies/${p.id}?saved=1`);
  }
  if (id) {
    const d = p || { status: 'draft', version: 1 }, old = p ? await rows(env, 'SELECT version, status, saved_at, body_es FROM policy_versions WHERE policy_id = ? ORDER BY version DESC', p.id) : [], see = (l, q) => `<a class="btn2 i i-out" href="/admin/policies/${p.id}/preview${q}" target="_blank" rel="noopener">${l}</a>`;
    return layout(d.title || 'New policy', 'policies', email, `<style>${css}</style>${backLink('/admin/policies', 'Policies and terms')}
<div class="top"><div><h1>${esc(d.title || 'New policy')}</h1>${p ? `<p class="lead">${pill(st(d.status)[2], st(d.status)[1])}${due(d)} Version ${d.version}, changed ${dmy(d.updated_at)}</p>` : ''}</div>${p && (p.body || p.body_es) ? `<div class="ebar">${p.body ? see('See it as a page or PDF', '') : ''}${p.body_es ? see('Spanish', '?lang=es') : ''}</div>` : ''}</div>
${url.searchParams.get('saved') ? '<div class="note" role="status" style="background:#dfe7d8">Saved.</div>' : ''}${p && p.link ? `<div class="note">There’s a copy of this somewhere else: ${webLink(p.link, 'open it')}.</div>` : ''}
<form class="ef" method="post" action="/admin/policies/${p ? p.id : 'new'}"><fieldset><legend>About it</legend><label>Name<input name="title" value="${esc(d.title || '')}" required></label><label>Status<select name="status">${STATUS.map(([k, l]) => `<option value="${k}"${k === d.status ? ' selected' : ''}>${l}</option>`).join('')}</select></label><label>Check it again on<input type="date" name="review_on" value="${esc(d.review_on || '')}"></label><label class="w">What it’s used for<input name="used_for" value="${esc(d.used_for || '')}"></label><label class="w">Link, if it’s kept somewhere else<input name="link" value="${esc(d.link || '')}"></label><label class="w">Notes, just for us<textarea name="notes" rows="3">${esc(d.notes || '')}</textarea></label></fieldset>
<fieldset><legend>The words</legend><p class="w enote">Start a line with “- ” for a bullet. Leave a blank line between paragraphs. Each time you change the words, the ones before are kept below.</p><label class="w">English<textarea name="body" rows="20">${esc(d.body || '')}</textarea></label><label class="w">Spanish<textarea name="body_es" rows="${d.body_es ? 20 : 5}">${esc(d.body_es || '')}</textarea></label></fieldset>
<div class="ebar esave"><button class="btn">Save</button>${p ? '<button class="btn-del" name="do" value="remove" formnovalidate onclick="return confirm(\'Delete this policy and its older versions?\')" style="margin-left:auto">Delete</button>' : ''}</div></form>
${old.length ? `<section class="panel"><h2 style="margin:0 0 8px">Older versions</h2>${old.map((o) => `<div style="border-top:1px solid #e6e0c8;padding:9px 0"><a href="/admin/policies/${p.id}/preview?v=${o.version}" target="_blank" rel="noopener">Version ${o.version}</a>${o.body_es ? ` · <a href="/admin/policies/${p.id}/preview?v=${o.version}&lang=es" target="_blank" rel="noopener">Spanish</a>` : ''} <span class="enote">${dmy(o.saved_at)}, was ${esc(st(o.status)[1].toLowerCase())}</span></div>`).join('')}</section>` : ''}`);
  }
  const [list, docs, set] = await Promise.all([rows(env, "SELECT * FROM policies ORDER BY status = 'old', lower(title)"), rows(env, "SELECT d.id, d.title, d.category, d.renews_on, (SELECT min(f.id) FROM files f WHERE f.document_id = d.id) AS file FROM documents d WHERE d.category IN ('policies', 'contracts') ORDER BY lower(d.title)"), one(env, "SELECT updated_at FROM settings WHERE key = 'agreement_wording'")]);
  const line = (href, name, sub, used, s, when) => `<tr><td><a class="rowlink" href="${href}">${esc(name)}</a>${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</td><td>${esc(used || '')}</td><td>${s}</td><td>${when}</td></tr>`, changed = set ? dmy(set.updated_at) : '23 Dec 2026';
  return layout('Policies and terms', 'policies', email, `<style>${css}</style><div class="top"><div><h1>Policies and terms</h1><p class="lead">Every policy and set of terms, whether it’s in use, and what it said before. Nothing here goes on the website by itself.</p></div><a class="btn i i-plus" href="/admin/policies/new">Add a policy</a></div>
<section class="panel tablebox"><table class="list"><thead><tr><th>Name</th><th>Used for</th><th>Status</th><th>Changed</th></tr></thead><tbody>${line('/admin/agreements/wording', 'Hire agreement and terms', 'Every new agreement uses these words', 'Retreats and venue hire', pill('good', 'In use'), changed)}${line('/admin/agreements/wording#short', 'Cancellation terms, short version', 'In English and Spanish', 'Proposals', pill('good', 'In use'), changed)}${list.map((p) => line(`/admin/policies/${p.id}`, p.title, p.version > 1 ? `Version ${p.version}` : '', p.used_for, pill(st(p.status)[2], st(p.status)[1]) + due(p), dmy(p.updated_at))).join('')}</tbody></table></section>
<section class="panel"><div class="ebar" style="justify-content:space-between"><h2 style="margin:0">Files</h2><a class="btn2" href="/admin/documents/new?category=policies">Add a file</a></div><p class="enote" style="margin:4px 0 8px">Policies and contracts kept as files in Documents, such as old Word versions.</p>${docs.map((d) => `<div style="border-top:1px solid #e6e0c8;padding:9px 0"><a href="/admin/documents/${d.id}">${esc(d.title)}</a>${d.file ? ` · <a href="/admin/file/${d.file}" target="_blank" rel="noopener">Open the file</a>` : ''}${d.renews_on ? ` <span class="enote">${dmy(d.renews_on)}</span>` : ''}</div>`).join('') || '<p class="enote">None yet.</p>'}</section>`);
}
