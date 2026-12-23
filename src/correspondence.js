// Emails and documents on enquiries and people. Files live under private/ in R2 and are only served through Backstage.
import { dmy } from './ui.js';
import { esc } from './lib.js';

export const DOC_KINDS = [['proposal', 'Proposal'], ['contract', 'Contract'], ['invoice', 'Invoice'], ['attachment', 'Attachment'], ['other', 'Other']];
const MAX_FILE = 25 * 1024 * 1024;
const day = (s) => String(s || '').slice(0, 10);
const kb = (n) => (!n ? '' : n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
const MIME = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', heic: 'image/heic', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', txt: 'text/plain', csv: 'text/csv', ics: 'text/calendar' };
export const mimeFor = (name, given) => (given && given !== 'application/octet-stream' ? given : MIME[String(name || '').split('.').pop().toLowerCase()] || 'application/octet-stream');
export const safeName = (n) => String(n || 'file').replace(/[^\p{L}\p{N}._ -]+/gu, '').replace(/\s+/g, '-').slice(-90) || 'file';

// Guess a document's kind from its name.
export function guessKind(name) {
  const n = String(name || '').toLowerCase();
  if (/propos|propuesta|quote|quotation|presupuesto/.test(n)) return 'proposal';
  if (/contract|contrato|agreement|terms|t&c/.test(n)) return 'contract';
  if (/invoice|factura|receipt|recibo/.test(n)) return 'invoice';
  return 'attachment';
}
// Leave out email clutter: signature logos, tiny images, calendar invites, winmail.
export function worthKeeping(name, mime, size) {
  const n = String(name || '').toLowerCase();
  if (!size || size > MAX_FILE) return false;
  if (/\.(ics|vcf|p7s|asc)$/.test(n) || n === 'winmail.dat') return false;
  if (/^image\//.test(mime || mimeFor(n)) && size < 25 * 1024) return false;
  if (/^(image\d*|logo|outlook-|signature|firma)/.test(n) && size < 120 * 1024) return false;
  return true;
}

export async function storeFile(env, bytes, f) {
  const filename = safeName(f.filename);
  const key = `private/${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID().slice(0, 8)}-${filename}`;
  const mime = mimeFor(filename, f.mime);
  await env.MEDIA.put(key, bytes, { httpMetadata: { contentType: mime } });
  const r = await env.DB.prepare('INSERT INTO files (person_id, enquiry_id, message_id, review_item_id, kind, title, filename, r2_key, mime, size, version, sent_on) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(f.person_id || null, f.enquiry_id || null, f.message_id || null, f.review_item_id || null, f.kind || guessKind(filename), f.title || null, f.filename || filename, key, mime, bytes.byteLength ?? bytes.size ?? null, f.version || null, f.sent_on || null).run();
  return r.meta.last_row_id;
}

export async function deleteFilesWhere(env, col, id) {
  const { results } = await env.DB.prepare(`SELECT id, r2_key FROM files WHERE ${col} = ?`).bind(id).all();
  for (const f of results) if (f.r2_key && f.r2_key.startsWith('private/')) await env.MEDIA.delete(f.r2_key);
  await env.DB.prepare(`DELETE FROM files WHERE ${col} = ?`).bind(id).run();
}

export async function serveFile(env, id, download) {
  const f = await env.DB.prepare('SELECT * FROM files WHERE id = ?').bind(id).first();
  if (!f) return new Response('Not found', { status: 404 });
  if (f.url && !f.r2_key) return Response.redirect(f.url, 302);
  const obj = await env.MEDIA.get(f.r2_key);
  if (!obj) return new Response('Not found', { status: 404 });
  const name = (f.filename || 'file').replace(/"/g, '');
  return new Response(obj.body, { headers: { 'content-type': f.mime || 'application/octet-stream', 'cache-control': 'private, no-store', 'content-disposition': `${download ? 'attachment' : 'inline'}; filename="${name}"` } });
}

// ---- A small zip reader (stored and deflated files), for the inbox sweep bundle ----
export async function readZip(buf) {
  const b = new Uint8Array(buf), dv = new DataView(buf);
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('Not a zip file');
  const n = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const out = new Map();
  const dec = new TextDecoder();
  for (let k = 0; k < n; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
    const nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lho = dv.getUint32(p + 42, true);
    const name = dec.decode(b.subarray(p + 46, p + 46 + nl));
    p += 46 + nl + xl + cl;
    if (name.endsWith('/')) continue;
    const start = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true);
    const data = b.subarray(start, start + csize);
    out.set(name, { method, data });
  }
  return {
    names: [...out.keys()],
    async get(name) {
      const e = out.get(name) || out.get(name.replace(/^\.?\//, ''));
      if (!e) return null;
      if (e.method === 0) return e.data.slice().buffer;
      if (e.method !== 8) return null;
      return await new Response(new Blob([e.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
    },
  };
}

// ---- Rendering ----
const fileLink = (f) => `<a href="/admin/file/${f.id}" target="_blank" rel="noopener">${esc(f.title || f.filename || 'Document')}</a>`;

export function docsHtml(files, action) {
  const docs = files.filter((f) => f.kind !== 'attachment');
  const atts = files.filter((f) => f.kind === 'attachment');
  const row = (f) => `<tr><td><span class="chip ${f.kind === 'proposal' ? 'check' : 'hid'}">${esc((DOC_KINDS.find((k) => k[0] === f.kind) || ['', f.kind])[1])}</span></td><td>${f.url && !f.r2_key ? `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.title || f.url)}</a>` : fileLink(f)}${f.version ? ' · v' + esc(f.version) : ''}</td><td>${dmy(f.sent_on || f.created_at)}</td><td style="font-size:13px">${esc(kb(f.size))}</td>
<td><details><summary style="cursor:pointer;font-size:13px">Change</summary><form method="post" action="/admin/files/${f.id}" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"><select name="kind">${DOC_KINDS.map(([k, l]) => `<option value="${k}"${k === f.kind ? ' selected' : ''}>${l}</option>`).join('')}</select><input name="title" value="${esc(f.title || f.filename || '')}" placeholder="Title"><input name="version" value="${esc(f.version || '')}" placeholder="Version" style="width:80px"><input name="sent_on" type="date" value="${esc(f.sent_on || '')}"><input type="hidden" name="back" value="${esc(action)}"><button class="btn2" type="submit">Save</button><button class="btn-del i i-bin" type="submit" name="delete" value="1" onclick="return confirm('Delete this file?')">Delete</button></form></details></td></tr>`;
  return `<section class="panel" id="documents"><h2 style="margin:0 0 8px">Documents</h2>
${docs.length ? `<div class="tablebox"><table class="list"><thead><tr><th>Kind</th><th>Document</th><th>Sent</th><th>Size</th><th></th></tr></thead><tbody>${docs.map(row).join('')}</tbody></table></div>` : '<p class="lead">No proposal, contract or invoice yet.</p>'}
${atts.length ? `<details style="margin-top:10px"><summary style="cursor:pointer">Other attachments from the emails (${atts.length})</summary><div class="tablebox"><table><tbody>${atts.map(row).join('')}</tbody></table></div></details>` : ''}
<form method="post" action="${esc(action)}/doc" enctype="multipart/form-data" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:12px;padding-top:12px;border-top:1px solid #e6e0c8">
<select name="kind">${DOC_KINDS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select><input type="file" name="file"><span style="font-size:13px">or a link</span><input name="url" placeholder="https://…" style="flex:1 1 200px"><input name="title" placeholder="Title"><input name="version" placeholder="Version" style="width:80px"><input name="sent_on" type="date"><button class="btn2 i i-plus" type="submit">Add</button></form></section>`;
}

export function threadHtml(messages, files, opts = {}) {
  const byMsg = new Map();
  files.forEach((f) => { if (f.message_id) byMsg.set(f.message_id, [...(byMsg.get(f.message_id) || []), f]); });
  const last = messages.length - 1;
  const items = messages.map((m, i) => {
    const att = byMsg.get(m.id) || [];
    const out = m.direction === 'out';
    return `<details class="msg${out ? ' out' : ''}"${i === last || opts.openAll ? ' open' : ''}><summary><span class="chip ${out ? 'pub' : 'hid'}">${out ? 'From us' : 'To us'}</span> <b>${esc(m.from_name || m.from_email || '')}</b> <span class="msub">${esc(m.subject || '')}</span><span class="mwhen">${dmy(m.sent_at)}${/T\d\d:\d\d| \d\d:\d\d/.test(m.sent_at || '') ? ' ' + String(m.sent_at).slice(11, 16) : ''}${att.length ? ' · 📎 ' + att.length : ''}</span></summary>
<div class="mbody">${esc(m.body || '')}</div>${att.length ? `<div class="matt">${att.map((f) => `📎 ${fileLink(f)} <span style="font-size:12px">${esc(kb(f.size))}</span>`).join(' &nbsp; ')}</div>` : ''}${m.source_ref && /^https?:/.test(m.source_ref) ? `<div class="matt"><a href="${esc(m.source_ref)}" target="_blank" rel="noopener">Open in the mailbox</a></div>` : ''}</details>`;
  }).join('');
  return `${items || '<p class="lead">No emails yet.</p>'}`;
}

export const THREAD_CSS = `<style>
.msg{border-top:1px solid #e6e0c8;padding:8px 0}
.msg summary{cursor:pointer;display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;font-size:14px;list-style:none}
.msg summary::-webkit-details-marker{display:none}
.msg .msub{color:#4a4a42;flex:1 1 200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.msg .mwhen{font-size:13px;color:#4a4a42}
.mbody{white-space:pre-wrap;font-size:14px;line-height:1.55;background:#F1EFDC;border-radius:10px;padding:12px 14px;margin-top:8px;max-height:520px;overflow:auto}
.msg.out .mbody{background:#e7ecdf}
.matt{font-size:14px;margin-top:6px}
.ecard{display:block;text-decoration:none;color:inherit;border:1px solid #e6e0c8;border-radius:12px;padding:12px 14px;margin-top:10px;background:#fff}
.ecard:hover{border-color:#3B4E3E}
.ecard .top1{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center}
.ecard .meta{font-size:13px;color:#4a4a42;margin-top:4px}
.ecard .last{font-size:14px;margin-top:6px;color:#191919;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
</style>`;
