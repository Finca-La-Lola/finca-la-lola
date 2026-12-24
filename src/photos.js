// Photo library: descriptions, tags, favourites, automatic descriptions with Workers AI,
// and the scoring that lets page slots fill themselves from tags.
import { esc, json } from './lib.js';

export const BASE_TAGS = [
  'landscape', 'the land', 'house', 'rooms', 'double room', 'single room', 'bell tent', 'campervan',
  'main pool', 'quiet pool', 'pool', 'garden', 'food', 'people', 'group', 'practice', 'workshop',
  'dance', 'music', 'fire', 'night', 'sunset', 'morning', 'cosmic dance', 'retreat', 'holistic holidays',
  'building', 'nature', 'animals', 'detail',
  'vitality', 'awareness', 'joyfulness', 'connection', 'regeneration', 'growth'
];

export const cap = (t) => { const x = String(t || ''); return x.charAt(0).toUpperCase() + x.slice(1); };

export const normTags = (v) => [...new Set(String(v || '').toLowerCase().split(/[,;\n]/).map((t) => t.trim().replace(/\s+/g, ' ')).filter((t) => t && t.length <= 40))];

export async function tagList(env) {
  const { results } = await env.DB.prepare("SELECT lower(name_en) AS n FROM spaces WHERE COALESCE(kind,'') <> 'project'").all();
  const spaces = results.map((r) => r.n.replace(/\s*\(.*\)\s*/g, '').trim());
  const { results: acts } = await env.DB.prepare('SELECT lower(name_en) AS n FROM activities').all().catch(() => ({ results: [] }));
  acts.forEach((a) => spaces.push(a.n));
  const { results: used } = await env.DB.prepare("SELECT tags FROM media WHERE COALESCE(tags,'') <> ''").all();
  const extra = used.flatMap((r) => normTags(r.tags));
  return [...new Set([...spaces, ...BASE_TAGS, ...extra])];
}

// Score a photo against wanted tags: every matching tag counts, favourites win ties.
export function pickBest(media, wanted, exclude) {
  const w = normTags(wanted);
  if (!w.length) return null;
  let best = null, bestScore = 0;
  // The photos that came with the website only fill gaps: anything of Jordan's own with a matching tag wins.
  for (const m of media.filter((x) => !x.r2_key.startsWith('site/')).concat(null, media.filter((x) => x.r2_key.startsWith('site/')))) {
    if (!m) { if (best) return best; continue; }
    if (exclude && exclude.has(m.r2_key)) continue;
    const t = new Set(normTags(m.tags));
    let s = 0;
    w.forEach((x) => { if (t.has(x)) s += 10; });
    if (!s) continue;
    if (m.is_fav) s += 5;
    if (s > bestScore) { best = m; bestScore = s; }
  }
  return best;
}

export async function allMedia(env) {
  const { results } = await env.DB.prepare('SELECT id, r2_key, folder, caption_en, tags, is_fav, ai_status FROM media ORDER BY is_fav DESC, id DESC').all();
  return results;
}

// ---------- AI descriptions ----------
// Open-licence vision models. Not Meta's Llama 3.2 vision, whose licence excludes EU-based companies.
// Mistral Small 3.1 (Apache 2.0) first; Google's Gemma 3 as a fallback.
const MODELS = ['@cf/mistralai/mistral-small-3.1-24b-instruct', '@cf/google/gemma-3-12b-it'];

export async function describe(env, id, dataUrl) {
  if (!env.AI) return { ok: false, error: 'Workers AI is not connected to this Worker yet.' };
  const m = await env.DB.prepare('SELECT * FROM media WHERE id = ?').bind(id).first();
  if (!m) return { ok: false, error: 'Photo not found' };
  const tags = await tagList(env);
  const { results: places } = await env.DB.prepare("SELECT name_en, size, description_en FROM spaces WHERE COALESCE(kind,'') <> 'project' ORDER BY sort").all();
  const placeText = places.map((p) => `- ${p.name_en.replace(/\s*\(.*\)\s*/g, '')}${p.size ? ' (' + p.size + ')' : ''}: ${String(p.description_en || '').slice(0, 220)}`).join('\n');
  const hint = '';
  const prompt = `You are cataloguing photos of Finca La Lola, a rural finca near Archidona in Andalucía, Spain, that hosts retreats, festivals and holidays. These are the places on the Finca and what they look like:
${placeText}
A circular sandy arena with whitewashed walls is always the Plaza de Tienta (the old bullring), not just "sand". A large round dome structure is El Domo.
${hint}
Describe this photo in one plain, specific sentence of under 30 words, as a person who knows the Finca would to a friend: say where it is on the Finca if you can tell, what is happening and the time of day or light. No marketing words, no guessing names of people.
Then choose 2 to 6 tags, only from this list: ${tags.join(', ')}. Include the place's tag when you name a place.
Reply with JSON only, like {"caption":"...","tags":["...","..."]}.`;
  const messages = [{ role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: dataUrl } }] }];
  let out = null, lastErr = '';
  for (const model of MODELS) {
    try {
      out = await env.AI.run(model, { messages, max_tokens: 200 });
      if (out) break;
    } catch (e) {
      lastErr = String(e && e.message || e);
      if (/allocation|neurons|quota|limit/i.test(lastErr)) break;
    }
  }
  if (!out) return fail(env, id, lastErr || 'No answer from the AI');
  const text = String((out && (out.response ?? out.result?.response)) || '');
  const match = text.match(/\{[\s\S]*\}/);
  let caption = '', aiTags = [];
  try {
    const j = JSON.parse(match ? match[0] : '{}');
    caption = String(j.caption || '').trim().slice(0, 300);
    aiTags = normTags((j.tags || []).join(',')).filter((t) => tags.includes(t));
  } catch (e) {
    caption = text.replace(/[{}"]/g, '').trim().slice(0, 300);
  }
  if (!caption && !aiTags.length) return fail(env, id, 'No description came back');
  const oldAi = new Set(normTags(m.ai_tags));
  const handAdded = normTags(m.tags).filter((t) => !oldAi.has(t));
  const merged = [...new Set([...handAdded, ...aiTags])].join(', ');
  await env.DB.prepare("UPDATE media SET caption_en = CASE WHEN COALESCE(caption_en,'') = '' OR caption_en = COALESCE(ai_caption,'') THEN ? ELSE caption_en END, tags = ?, ai_caption = ?, ai_tags = ?, ai_status = 'done' WHERE id = ?")
    .bind(caption, merged, caption, aiTags.join(', '), id).run();
  return { ok: true, caption, tags: merged };
}

async function fail(env, id, msg) {
  await env.DB.prepare("UPDATE media SET ai_status = 'error', ai_error = ? WHERE id = ?").bind(msg.slice(0, 300), id).run();
  return { ok: false, error: msg };
}

// ---------- where each photo is used ----------
async function usage(env) {
  const used = {};
  const add = (k, where) => { if (!k) return; (used[k] = used[k] || new Set()).add(where); };
  const { results: blocks } = await env.DB.prepare('SELECT b.page_slug, b.draft_json, p.title_en FROM blocks b JOIN pages p ON p.slug = b.page_slug').all();
  blocks.forEach((b) => { try { const d = JSON.parse(b.draft_json || '{}'); Object.entries(d).forEach(([f, v]) => { if (/^(photo|p\d)$/.test(f) && v) add(v, 'Page: ' + b.title_en); }); } catch (e) {} });
  const { results: links } = await env.DB.prepare("SELECT l.r2_key, l.record_type, COALESCE(s.name_en, r.name_en) AS name FROM photo_links l LEFT JOIN spaces s ON l.record_type = 'spaces' AND s.id = l.record_id LEFT JOIN rooms r ON l.record_type = 'rooms' AND r.id = l.record_id").all();
  links.forEach((l) => add(l.r2_key, (l.record_type === 'spaces' ? 'Space: ' : 'Room: ') + (l.name || '')));
  return Object.fromEntries(Object.entries(used).map(([k, v]) => [k, [...v]]));
}

// ---------- API ----------
export async function mediaApi(request, env, parts, url) {
  const method = request.method;
  if (parts.length === 3 && method === 'GET') {
    const items = await allMedia(env);
    return json({ items, tags: await tagList(env) });
  }
  if (parts[3] === 'bulk' && method === 'POST') {
    const b = await request.json().catch(() => ({}));
    const ids = (b.ids || []).map(Number).filter(Boolean).slice(0, 500);
    const add = normTags(b.add), remove = new Set(normTags(b.remove));
    for (const id of ids) {
      const m = await env.DB.prepare('SELECT tags FROM media WHERE id = ?').bind(id).first();
      if (!m) continue;
      const t = [...new Set([...normTags(m.tags).filter((x) => !remove.has(x)), ...add])].join(', ');
      const fav = b.fav === 1 || b.fav === 0 ? b.fav : null;
      await env.DB.prepare('UPDATE media SET tags = ?, is_fav = COALESCE(?, is_fav) WHERE id = ?').bind(t, fav, id).run();
    }
    return json({ ok: true, n: ids.length });
  }
  const id = Number(parts[3]);
  if (!id) return json({ error: 'not found' }, 404);
  if (parts[4] === 'describe' && method === 'POST') {
    const b = await request.json().catch(() => ({}));
    if (!b.image || !/^data:image\/(jpeg|png|webp);base64,/.test(b.image) || b.image.length > 3_000_000) return json({ ok: false, error: 'Send a small image to describe' }, 400);
    return json(await describe(env, id, b.image));
  }
  if (parts.length === 4 && method === 'POST') {
    const b = await request.json().catch(() => ({}));
    const sets = [], vals = [];
    if ('caption' in b) { sets.push('caption_en = ?'); vals.push(String(b.caption || '').slice(0, 300)); }
    if ('tags' in b) { sets.push('tags = ?'); vals.push(normTags(b.tags).join(', ')); }
    if ('fav' in b) { sets.push('is_fav = ?'); vals.push(b.fav ? 1 : 0); }
    if ('folder' in b) { sets.push('folder = ?'); vals.push(String(b.folder || 'other').replace(/[^a-z0-9-]/g, '') || 'other'); }
    if (!sets.length) return json({ error: 'nothing to change' }, 400);
    await env.DB.prepare(`UPDATE media SET ${sets.join(', ')} WHERE id = ?`).bind(...vals, id).run();
    return json({ ok: true });
  }
  return json({ error: 'not found' }, 404);
}

export async function uploadFiles(env, form) {
  const folder = String(form.get('folder') || 'other').replace(/[^a-z0-9-]/g, '') || 'other';
  const added = [];
  let n = 0;
  for (const f of form.getAll('files')) {
    if (!f || typeof f === 'string' || !f.size) continue;
    if (!(f.type || '').startsWith('image/')) continue;
    const base = (f.name || 'photo').toLowerCase().replace(/\.[^.]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'photo';
    const ext = f.type === 'image/jpeg' ? 'jpg' : (((f.name || '').split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5));
    const key = `${folder}/${base}-${Date.now().toString(36)}${n}.${ext}`;
    await env.MEDIA.put(key, f.stream(), { httpMetadata: { contentType: f.type } });
    const r = await env.DB.prepare("INSERT INTO media (r2_key, folder, ai_status) VALUES (?, ?, 'pending') RETURNING id").bind(key, folder).first();
    added.push({ id: r.id, r2_key: key });
    n++;
  }
  return added;
}

export async function photoListCsv(env) {
  const items = await allMedia(env);
  const u = await usage(env);
  const cell = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  return ['file,folder,favourite,description,tags,used_on'].concat(items.map((m) => [m.r2_key, m.folder, m.is_fav ? 'yes' : '', m.caption_en, m.tags, (u[m.r2_key] || []).join('; ')].map(cell).join(','))).join('\n');
}

// ---------- the library page ----------
export async function libraryHtml(env, msg) {
  const items = await allMedia(env);
  const tags = await tagList(env);
  const u = await usage(env);
  const folders = [...new Set(['rooms', 'tents', 'spaces', 'land', 'food', 'retreats', 'cosmic-dance', 'people', 'other', ...items.map((m) => m.folder || 'other')])];
  const pending = items.filter((m) => m.ai_status !== 'done').length;
  const cards = items.map((m) => {
    const t = normTags(m.tags);
    const where = u[m.r2_key] || [];
    return `<article class="lcard" data-id="${m.id}" data-key="${esc(m.r2_key)}" data-folder="${esc(m.folder || 'other')}" data-tags="${esc(t.join('|'))}" data-fav="${m.is_fav ? 1 : 0}" data-ai="${esc(m.ai_status || '')}" data-search="${esc((m.caption_en || '') + ' ' + t.join(' ') + ' ' + m.r2_key)}">
<label class="lsel"><input type="checkbox" aria-label="Select photo"></label>
<button type="button" class="lfav" aria-pressed="${m.is_fav ? 'true' : 'false'}" title="Favourite">★</button>
<button type="button" class="limg" style="background-image:url('/media/${encodeURI(m.r2_key)}')" aria-label="Edit this photo"></button>
<div class="lbody"><p class="lcap">${esc(m.caption_en || (m.ai_status === 'error' ? 'Could not describe this one yet' : 'Not described yet'))}</p>
<div class="ltags">${t.map((x) => `<span>${esc(cap(x))}</span>`).join('')}</div>
${where.length ? `<p class="lused" title="${esc(where.join(', '))}">Used: ${esc(where.slice(0, 2).join(', '))}${where.length > 2 ? ' +' + (where.length - 2) : ''}</p>` : ''}</div></article>`;
  }).join('');
  return `
<div class="top"><div><h1>Photo library</h1><p class="lead">Search, tag and star your photos. Pages and spaces use the best photo with the right tags until you choose one.</p></div>
<div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn2 i i-download" href="/admin/media?csv=1">Download photo list</a><button type="button" class="btn" id="describeAll" data-pending="${pending}">${pending ? `Describe ${pending} photo${pending === 1 ? '' : 's'} automatically` : 'Describe all again'}</button><label class="tick" style="font-size:13px"><input type="checkbox" id="redo"> Redo ones already described (keeps descriptions you wrote yourself)</label></div></div>
${msg ? `<div class="note">${esc(msg)}</div>` : ''}
<form class="panel" id="up" method="post" action="/admin/media" enctype="multipart/form-data" style="display:flex;flex-wrap:wrap;gap:14px;align-items:flex-end">
<label style="display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:600">Add photos<input type="file" name="files" accept="image/*" multiple required></label>
<label style="display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:600">Folder (optional)<select name="folder"><option value="other">No folder</option>${folders.filter((f) => f !== 'other').map((f) => `<option value="${esc(f)}">${esc(cap(f.replace(/-/g, ' ')))}</option>`).join('')}</select></label>
<button class="btn i i-upload" type="submit">Upload</button>
<span class="lead" id="upmsg" style="flex-basis:100%;margin:0">Big photos are made web-sized before uploading, then described automatically.</span>
</form>
<div class="panel lbar">
<input type="search" id="q" placeholder="Search: pool sunset, Domo, food…" aria-label="Search photos" style="flex:1 1 260px">
<select id="ff" aria-label="Folder"><option value="">All folders</option>${folders.map((f) => `<option value="${esc(f)}">${esc(cap(f.replace(/-/g, ' ')))}</option>`).join('')}</select>
<label class="tick" style="font-size:14px"><input type="checkbox" id="onlyfav"> Favourites only</label>
<label class="tick" style="font-size:14px"><input type="checkbox" id="onlynew"> Not described or untagged</label>
<span id="count" class="lead" style="margin:0"></span>
<div class="ltagfilter" id="tf">${tags.map((t) => `<button type="button" data-t="${esc(t)}">${esc(cap(t))}</button>`).join('')}</div>
</div>
<div class="panel lbulk" id="bulk" hidden><b id="nsel">0 selected</b>
<input id="btag" list="taglist" placeholder="Tag to add, e.g. plaza de tienta" aria-label="Tag to add to selected photos"><button type="button" class="btn i i-plus" id="badd">Add tag</button>
<button type="button" class="btn2 i i-bin" id="brem">Remove tag</button><button type="button" class="btn2" id="bfav">★ Favourite</button><button type="button" class="btn2" id="bclear">Clear selection</button></div>
<datalist id="taglist">${tags.map((t) => `<option value="${esc(cap(t))}">`).join('')}</datalist>
<div class="lgrid" id="grid">${cards || '<p>No photos yet.</p>'}</div>
<dialog id="dlg" style="border:0;border-radius:14px;padding:0;max-width:880px;width:92vw">
<form method="dialog" id="dform" style="display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:0">
<div id="dimg" style="min-height:420px;background:#e6dcc0 center/cover"></div>
<div style="padding:22px;display:flex;flex-direction:column;gap:12px">
<h2 style="margin:0">Photo</h2>
<label style="display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:600">Description<textarea id="dcap" rows="3"></textarea></label>
<label style="display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:600">Tags (separate with commas)<input id="dtags" list="taglist"></label>
<div class="ltagfilter" id="dsugg"></div>
<label class="tick" style="font-size:14px"><input type="checkbox" id="dfav"> ★ Favourite</label>
<p class="lead" id="dused" style="margin:0"></p>
<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto"><button type="button" class="btn" id="dsave">Save</button><button type="button" class="btn2" id="ddesc">Describe again</button><button class="btn2" value="cancel">Close</button></div>
<p class="lead" id="dmsg" style="margin:0"></p>
</div></form></dialog>
<script>${LIB_JS.replace('${JSON_TAGS}', JSON.stringify(tags).replace(/</g, '\\u003c'))}</script>`;
}

export const LIB_CSS = `
.lbar{display:flex;flex-wrap:wrap;gap:12px;align-items:center}
.ltagfilter{display:flex;flex-wrap:wrap;gap:6px;flex-basis:100%}
.ltagfilter button{font:inherit;font-size:13px;border:1px solid #cfc8a6;background:#fff;border-radius:999px;padding:4px 11px;cursor:pointer}
.ltagfilter button.on{background:#3B4E3E;color:#fff;border-color:#3B4E3E}
.lbulk{display:flex;flex-wrap:wrap;gap:10px;align-items:center;position:sticky;top:8px;z-index:5;background:#F1DDA9;border-color:#d9c48a}
.lgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px}
.lcard{position:relative;background:#fff;border:1px solid #ddd8bd;border-radius:12px;overflow:hidden;display:flex;flex-direction:column}
.lcard.sel{outline:4px solid #3B4E3E}
.limg{display:block;width:100%;aspect-ratio:4/3;border:0;padding:0;cursor:pointer;background:#e6dcc0 center/cover}
.lbody{padding:10px 12px 12px;display:flex;flex-direction:column;gap:6px}
.lcap{margin:0;font-size:13px;line-height:1.4;color:#191919}
.lcard[data-ai=""] .lcap,.lcard[data-ai="pending"] .lcap,.lcard[data-ai="error"] .lcap{color:#7a2a31}
.ltags{display:flex;flex-wrap:wrap;gap:4px}.ltags span{font-size:11px;background:#F1DDA9;border-radius:999px;padding:2px 8px}
.lused{margin:0;font-size:11px;color:#3B4E3E;font-weight:600}
.lsel{position:absolute;top:8px;left:8px;z-index:2;background:rgba(255,255,255,.9);border-radius:6px;padding:4px;display:flex}
.lsel input{width:20px;height:20px;margin:0}
.lfav{position:absolute;top:8px;right:8px;z-index:2;width:34px;height:34px;border-radius:50%;border:0;background:rgba(255,255,255,.9);color:#a39c7c;font-size:18px;cursor:pointer}
.lfav[aria-pressed="true"]{background:#F0A33A;color:#191919}
dialog::backdrop{background:rgba(25,25,25,.5)}
`;

const LIB_JS = `
(function(){
var grid=document.getElementById('grid');if(!grid)return;
var cards=[].slice.call(grid.querySelectorAll('.lcard'));
var q=document.getElementById('q'),ff=document.getElementById('ff'),of=document.getElementById('onlyfav'),on=document.getElementById('onlynew'),cnt=document.getElementById('count');
var activeTags=[];
function apply(){var words=q.value.toLowerCase().split(/\\s+/).filter(Boolean),n=0;
cards.forEach(function(c){var s=c.dataset.search.toLowerCase(),t=c.dataset.tags.split('|'),ok=words.every(function(w){return s.indexOf(w)>=0;});
if(ff.value&&c.dataset.folder!==ff.value)ok=false;if(of.checked&&c.dataset.fav!=='1')ok=false;if(on.checked&&c.dataset.ai==='done'&&c.dataset.tags)ok=false;
if(activeTags.length&&!activeTags.every(function(x){return t.indexOf(x)>=0;}))ok=false;c.hidden=!ok;if(ok)n++;});cnt.textContent=n+' of '+cards.length+' photos';}
[q,ff,of,on].forEach(function(el){el.addEventListener('input',apply);el.addEventListener('change',apply);});
document.querySelectorAll('#tf button').forEach(function(b){b.addEventListener('click',function(){var t=b.dataset.t,i=activeTags.indexOf(t);if(i>=0){activeTags.splice(i,1);b.classList.remove('on');}else{activeTags.push(t);b.classList.add('on');}apply();});});
apply();
function post(url,body){return fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}).then(function(r){return r.json();});}
// favourites
cards.forEach(function(c){c.querySelector('.lfav').addEventListener('click',function(){var v=c.dataset.fav==='1'?0:1;post('/api/admin/media/'+c.dataset.id,{fav:v}).then(function(){c.dataset.fav=String(v);c.querySelector('.lfav').setAttribute('aria-pressed',v?'true':'false');});});});
// selection and bulk tags
var bulk=document.getElementById('bulk'),nsel=document.getElementById('nsel');
function selected(){return cards.filter(function(c){return c.querySelector('.lsel input').checked;});}
function upd(){var s=selected();cards.forEach(function(c){c.classList.toggle('sel',c.querySelector('.lsel input').checked);});bulk.hidden=!s.length;nsel.textContent=s.length+' selected';}
cards.forEach(function(c){c.querySelector('.lsel input').addEventListener('change',upd);});
function doBulk(body){var s=selected();body.ids=s.map(function(c){return c.dataset.id;});post('/api/admin/media/bulk',body).then(function(){location.reload();});}
document.getElementById('badd').onclick=function(){var t=document.getElementById('btag').value;if(t)doBulk({add:t});};
document.getElementById('brem').onclick=function(){var t=document.getElementById('btag').value;if(t)doBulk({remove:t});};
document.getElementById('bfav').onclick=function(){doBulk({fav:1});};
document.getElementById('bclear').onclick=function(){cards.forEach(function(c){c.querySelector('.lsel input').checked=false;});upd();};
// shrink an image in the browser
function shrink(src,max,q){return new Promise(function(res,rej){var img=new Image();img.crossOrigin='anonymous';img.onload=function(){var s=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));var cv=document.createElement('canvas');cv.width=Math.round(img.naturalWidth*s);cv.height=Math.round(img.naturalHeight*s);cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);res(cv);};img.onerror=rej;img.src=src;});}
function describeOne(id,key){return shrink('/media/'+encodeURI(key),768).then(function(cv){return post('/api/admin/media/'+id+'/describe',{image:cv.toDataURL('image/jpeg',0.8)});});}
// edit dialog
function capf(t){return t?t.charAt(0).toUpperCase()+t.slice(1):t;}
var dlg=document.getElementById('dlg'),cur=null,TAGS=${'${JSON_TAGS}'};
function openD(c){cur=c;document.getElementById('dimg').style.backgroundImage="url('/media/"+encodeURI(c.dataset.key)+"')";var cap=c.querySelector('.lcap').textContent;document.getElementById('dcap').value=(c.dataset.ai==='done'||cap.indexOf('Not described')<0&&cap.indexOf('Could not')<0)?cap:'';document.getElementById('dtags').value=c.dataset.tags.split('|').filter(Boolean).map(capf).join(', ');document.getElementById('dfav').checked=c.dataset.fav==='1';var u=c.querySelector('.lused');document.getElementById('dused').textContent=u?u.title:'Not used anywhere yet.';document.getElementById('dmsg').textContent='';
var sg=document.getElementById('dsugg');sg.innerHTML='';TAGS.forEach(function(t){var b=document.createElement('button');b.type='button';b.textContent=capf(t);b.onclick=function(){var v=document.getElementById('dtags');var list=v.value.split(',').map(function(x){return x.trim();}).filter(Boolean);if(list.map(function(x){return x.toLowerCase();}).indexOf(t)<0)list.push(capf(t));v.value=list.join(', ');};sg.appendChild(b);});dlg.showModal();}
cards.forEach(function(c){c.querySelector('.limg').addEventListener('click',function(){openD(c);});});
document.getElementById('dsave').onclick=function(){post('/api/admin/media/'+cur.dataset.id,{caption:document.getElementById('dcap').value,tags:document.getElementById('dtags').value,fav:document.getElementById('dfav').checked}).then(function(){location.reload();});};
document.getElementById('ddesc').onclick=function(){var m=document.getElementById('dmsg');m.textContent='Describing…';describeOne(cur.dataset.id,cur.dataset.key).then(function(r){if(r.ok){document.getElementById('dcap').value=r.caption;document.getElementById('dtags').value=String(r.tags).split(',').map(function(x){return capf(x.trim());}).join(', ');m.textContent='Done. Check it and save.';}else{m.textContent='Could not describe it: '+r.error;}}).catch(function(){m.textContent='Could not describe it.';});};
// describe all
var da=document.getElementById('describeAll');
da.onclick=function(){var redo=document.getElementById('redo').checked||da.dataset.pending==='0';var todo=cards.filter(function(c){return redo||c.dataset.ai!=='done';});var i=0,ok=0;da.disabled=true;
(function next(){if(i>=todo.length){da.textContent='Described '+ok+' of '+todo.length+'. Reloading…';setTimeout(function(){location.reload();},1200);return;}
var c=todo[i++];da.textContent='Describing '+i+' of '+todo.length+'…';describeOne(c.dataset.id,c.dataset.key).then(function(r){if(r.ok){ok++;c.querySelector('.lcap').textContent=r.caption;c.dataset.ai='done';}else if(/allocation|limit|quota|capacity/i.test(r.error||'')){todo.length=i;da.textContent='Daily free AI allowance used up. Try the rest tomorrow.';}}).catch(function(){}).then(next);})();};
// upload: shrink big photos first, then describe each
var up=document.getElementById('up'),um=document.getElementById('upmsg');
up.addEventListener('submit',function(e){e.preventDefault();var files=[].slice.call(up.querySelector('input[type=file]').files);var folder=up.querySelector('select').value;if(!files.length)return;var done=0,added=[];
function sendBatch(batch){var fd=new FormData();fd.append('folder',folder);batch.forEach(function(b){fd.append('files',b.blob,b.name);});return fetch('/admin/media?ajax=1',{method:'POST',body:fd}).then(function(r){return r.json();}).then(function(j){added=added.concat(j.added||[]);});}
var prepared=[];var chain=Promise.resolve();
files.forEach(function(f){chain=chain.then(function(){um.textContent='Preparing '+(prepared.length+1)+' of '+files.length+'…';var url=URL.createObjectURL(f);return shrink(url,2400).then(function(cv){return new Promise(function(res){cv.toBlob(function(b){res({blob:b||f,name:f.name.replace(/\\.[^.]+$/,'')+'.jpg'});},'image/jpeg',0.86);});}).catch(function(){return {blob:f,name:f.name};}).then(function(p){prepared.push(p);URL.revokeObjectURL(url);if(prepared.length%5===0||prepared.length===files.length){var b=prepared.splice(0,prepared.length);done+=b.length;um.textContent='Uploading… '+done+' of '+files.length;return sendBatch(b);}});});});
chain.then(function(){var i=0;(function next(){if(i>=added.length){um.textContent=added.length+' photos added and described. Reloading…';setTimeout(function(){location.reload();},900);return;}var a=added[i++];um.textContent='Describing '+i+' of '+added.length+'…';describeOne(a.id,a.r2_key).catch(function(){}).then(next);})();}).catch(function(){um.textContent='Something went wrong while uploading. Try fewer photos at once.';});});
})();`;

// Quick upload, used in Edit mode's photo picker and on dashboard edit pages: one or two photos at a time.
export const QUICK_UPLOAD_JS = `<script>window.fllUpload=function(file,tags,folder){
function shrink(src,max){return new Promise(function(res,rej){var img=new Image();img.onload=function(){var s=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));var cv=document.createElement('canvas');cv.width=Math.round(img.naturalWidth*s);cv.height=Math.round(img.naturalHeight*s);cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);res(cv);};img.onerror=rej;img.src=src;});}
var url=URL.createObjectURL(file);
return shrink(url,2400).catch(function(){URL.revokeObjectURL(url);throw new Error(/hei[cf]/i.test(file.type+file.name)?'This browser cannot open iPhone HEIC photos. Use Safari, or save the photo as a JPEG first.':'Could not open that file as a photo.');})
.then(function(cv){URL.revokeObjectURL(url);return new Promise(function(r){cv.toBlob(function(b){r(b);},'image/jpeg',0.86);});})
.then(function(blob){var fd=new FormData();fd.append('folder',folder||'other');fd.append('files',blob,file.name.replace(/[.][^.]+$/,'')+'.jpg');return fetch('/admin/media?ajax=1',{method:'POST',body:fd});})
.then(function(r){if(!r.ok)throw new Error('Upload failed, try again.');return r.json();})
.then(function(j){var a=(j.added||[])[0];if(!a)throw new Error('Upload failed, try again.');
var t=tags?fetch('/api/admin/media/bulk',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({ids:[a.id],add:tags})}):Promise.resolve();
return t.then(function(){shrink('/media/'+encodeURI(a.r2_key),768).then(function(cv){return fetch('/api/admin/media/'+a.id+'/describe',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({image:cv.toDataURL('image/jpeg',0.8)})});}).catch(function(){});return a;});});};</script>`;
