// The dashboard. Every route here is only reached after Cloudflare Access has signed the person in.
import { esc, html, json, redirect, FONTS } from './lib.js';
import { TABLES } from './tables.js';
import { mediaApi, uploadFiles, libraryHtml, photoListCsv, LIB_CSS, normTags, cap } from './photos.js';

const R = '#A73E46', G = '#3B4E3E', LY = '#F1DDA9', BG = '#F1EFDC';

const CSS = LIB_CSS + `
*{box-sizing:border-box}
body{margin:0;background:${BG};color:#191919;font-family:Figtree,sans-serif}
a{color:${G}}
.shell{display:flex;flex-wrap:wrap;min-height:100vh}
.side{flex:0 0 250px;background:${R};color:#F1EFDC;padding:24px 14px;display:flex;flex-direction:column;gap:2px}
.side .brand{font-family:'Marcellus SC',serif;font-size:24px;color:#F1EFDC;text-decoration:none;padding:0 10px 18px;display:flex;align-items:center}
.side .sec{font-size:16px;font-weight:600;padding:12px 10px 4px;color:#F1EFDC;text-decoration:none;border-radius:8px}
.side .sub{font-size:15px;color:#F1EFDC;text-decoration:none;border-radius:6px;padding:7px 10px 7px 22px}
.side .on{background:#7a2a31;font-weight:600}
.side .soon{opacity:.55;font-size:15px;padding:7px 10px 7px 22px}
.side .who{margin-top:auto;padding:24px 10px 0;font-size:13px;color:${LY}}
main{flex:999 1 560px;min-width:0;padding:32px;display:flex;flex-direction:column;gap:22px}
h1{font-family:'Marcellus SC',serif;font-weight:400;font-size:40px;margin:0;color:${R}}
h2{font-family:'Marcellus SC',serif;font-weight:400;font-size:24px;margin:0;color:${R}}
.lead{margin:6px 0 0;color:#4a4a42;font-size:15px}
.top{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:14px}
.btn{font:inherit;font-size:14px;font-weight:600;background:${G};color:#F1EFDC;border:0;border-radius:8px;padding:10px 16px;cursor:pointer;text-decoration:none;display:inline-block}
.btn2{font:inherit;font-size:14px;background:transparent;color:${G};border:1px solid ${G};border-radius:8px;padding:9px 14px;cursor:pointer;text-decoration:none;display:inline-block}
.btn-del{font:inherit;font-size:14px;background:transparent;color:#7a2a31;border:1px solid #7a2a31;border-radius:8px;padding:9px 14px;cursor:pointer}
.keys{background:${LY};border-radius:14px;padding:20px;display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}
.keys>div{text-align:center;padding:4px 12px}.keys>div+div{border-left:1px solid #d9c48a}
.keys b{display:block;font-size:30px}.keys span{font-size:14px;color:#4a4a42}
.panel{background:#fbfaf1;border:1px solid #ddd8bd;border-radius:14px;padding:20px}
.tablebox{overflow-x:auto}
table{width:100%;border-collapse:collapse;font-size:14px}
th{text-align:left;font-size:12px;color:#4a4a42;font-weight:600;padding:8px 10px;border-bottom:1px solid #ddd8bd}
td{padding:10px;border-bottom:1px solid #ebe6cd;vertical-align:top}
tr.row:hover td{background:#f4efd8;cursor:pointer}
.chip{display:inline-block;font-size:12px;font-weight:600;border-radius:999px;padding:3px 10px}
.chip.check{background:${LY};color:#191919}
.chip.pub{border:1px solid ${G};color:${G}}
.chip.hid{border:1px solid #a39c7c;color:#4a4a42}
form.edit{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px 22px}
form.edit label{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:600}
form.edit .wide{grid-column:1/-1}
input,select,textarea{font:inherit;font-size:15px;font-weight:400;padding:10px 12px;border:1px solid #cfc8a6;border-radius:8px;background:#fff}
textarea{min-height:90px;resize:vertical}
label.tick{flex-direction:row!important;align-items:center;gap:10px!important}
.checkbox{width:20px;height:20px}
.note{background:${LY};border-radius:10px;padding:12px 14px;font-size:14px}
.tabs{display:flex;flex-wrap:wrap;gap:6px}
.tabs a{font-size:14px;text-decoration:none;color:#191919;border:1px solid #ddd8bd;border-radius:8px;padding:7px 12px;background:transparent}
.tabs a.on{background:#fff;font-weight:700;border-color:#cfc8a6}
.picks{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px;max-height:320px;overflow:auto;padding:4px}
.pick{cursor:pointer}.pick input{position:absolute;opacity:0}
.pick span{display:flex;align-items:center;justify-content:center;aspect-ratio:4/3;border-radius:8px;background:#e6dcc0 center/cover;border:3px solid transparent;font-size:13px;color:#4a4a42}
.pick input:checked+span{border-color:${G}}.pick input:focus-visible+span{outline:2px solid ${G}}
.ptiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;max-height:460px;overflow:auto;padding:6px}
.ptile{position:relative}
.psel{display:block;cursor:pointer;position:relative}.psel input{position:absolute;opacity:0}
.pimg{display:block;aspect-ratio:4/3;border-radius:10px;background:#e6dcc0 center/cover;border:4px solid transparent;opacity:.6;transition:opacity .1s}
.psel:hover .pimg{opacity:.9}
.psel input:checked~.pimg{opacity:1;border-color:${G};box-shadow:0 0 0 2px #fff inset}
.psel input:focus-visible~.pimg{outline:3px solid ${R};outline-offset:2px}
.ptick{display:none;position:absolute;top:8px;left:8px;width:28px;height:28px;border-radius:50%;background:${G};color:#fff;font-weight:700;align-items:center;justify-content:center}
.psel input:checked~.ptick{display:flex}
.pstar{position:absolute;top:8px;right:8px;cursor:pointer}.pstar input{position:absolute;opacity:0}
.pstar span[aria-hidden]{display:flex;width:30px;height:30px;border-radius:50%;background:rgba(255,255,255,.85);color:#a39c7c;align-items:center;justify-content:center;font-size:17px}
.pstar input:checked+span{background:#F0A33A;color:#191919}
.pstar input:focus-visible+span{outline:3px solid ${R}}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.pfilters{display:flex;flex-wrap:wrap;gap:6px}.pfilters button{font:inherit;font-size:13px;border:1px solid #cfc8a6;background:#fff;border-radius:999px;padding:5px 12px;cursor:pointer}.pfilters button.on{background:${G};color:#fff;border-color:${G}}
.scards{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px}
.scard{position:relative;min-height:240px;border-radius:14px;background-size:cover;background-position:center;text-decoration:none;display:flex;flex-direction:column;justify-content:flex-end;padding:18px;overflow:hidden;border:1px solid #ddd8bd}
.scard:hover{box-shadow:0 8px 22px rgba(25,25,25,.18)}
.scard .badges{position:absolute;top:12px;left:12px;right:12px;display:flex;gap:6px;flex-wrap:wrap}
.scard .txt{display:flex;flex-direction:column;gap:4px}.scard b{font-family:'Marcellus SC',serif;font-weight:400;font-size:26px}.scard i{font-style:normal;font-size:15px}.scard small{font-size:13px;opacity:.9}
.scard .nophoto{position:absolute;top:34%;left:0;right:0;text-align:center;color:#4a4a42;font-size:13px}
.media{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:12px}
.media figure{margin:0;background:#fff;border:1px solid #ddd8bd;border-radius:10px;overflow:hidden}
.media .img{aspect-ratio:4/3;background-size:cover;background-position:center}
.media figcaption{font-size:12px;color:#4a4a42;padding:6px 8px;word-break:break-all}
`;

function nav(active, email) {
  const L = (href, label, key) => `<a class="sub ${active === key ? 'on' : ''}" href="${href}">${label}</a>`;
  return `<nav class="side" aria-label="Main menu">
<a class="brand" href="/admin"><img src="/logo-160.png" width="52" height="52" alt="" style="vertical-align:middle;margin-right:12px;border-radius:50%;box-shadow:0 0 0 3px #F1EFDC">Finca La Lola</a>
<a class="sec ${active === 'home' ? 'on' : ''}" href="/admin">Dashboard</a>
<div class="sec">Finca La Lola</div>${L('/admin/rooms', 'Rooms and tents', 'rooms')}${L('/admin/spaces', 'Spaces', 'spaces')}${L('/admin/activities', 'Activities', 'activities')}${L('/admin/facts', 'House info', 'facts')}
<div class="sec">Events</div>${L('/admin/events', 'All events', 'events')}
<div class="sec">Community</div>${L('/admin/friends', 'Friends of La Lola', 'friends')}
<div class="sec">Website</div>${L('/admin/website', 'Pages', 'website')}${L('/admin/media', 'Photo library', 'media')}
<div class="sec">Enquiries</div>${L('/admin/enquiries', 'Inbox', 'enquiries')}
<div class="sec" style="opacity:.55">Coming next</div><span class="soon">People</span><span class="soon">Stays</span><span class="soon">Projects</span><span class="soon">Marketing</span><span class="soon">Finance</span>
<div class="who">Signed in as ${esc(email)}</div>
</nav>`;
}

function layout(title, active, email, content, extraHead = '') {
  return html(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · Finca La Lola dashboard</title><link rel="icon" href="/favicon.png">${FONTS}<style>${CSS}</style>${extraHead}</head><body><div class="shell">${nav(active, email)}<main>${content}</main></div></body></html>`);
}

const KIND = { workshop: 'Workshop or class', treatment: 'Treatment', trip: 'Trip or day out', food: 'Food or evening', practice: 'Practice space', around: 'Around the Finca', project: 'Project, not built yet', room: 'Room', apartment: 'Apartment', bell_tent: 'Bell tent', pitch: 'Pitch', festival: 'Festival', retreat: 'Retreat', holistic_holiday: 'Holistic Holidays', day_event: 'Day event', private: 'Private' };

function cell(name, v) {
  if (name === 'is_public') return v ? '<span class="chip pub">On the website</span>' : '<span class="chip hid">Hidden</span>';
  if (name === 'check_note') return v ? `<span class="chip check" title="${esc(v)}">To check</span>` : '';
  if (name === 'photo') return v ? `<span style="display:inline-block;width:64px;height:44px;border-radius:6px;background:url('/media/${encodeURI(v)}') center/cover"></span>` : '<span class="chip hid">No photo</span>';
  if (name === 'price_night') return v === null || v === undefined || v === '' ? '' : '€' + esc(v);
  if (name === 'kind') return esc(KIND[v] || v || '');
  if (typeof v === 'string' && v.length > 70) return esc(v.slice(0, 70)) + '…';
  return esc(v ?? '');
}

async function photoCounts(env, name) {
  const { results } = await env.DB.prepare('SELECT record_id, count(*) AS n FROM photo_links WHERE record_type = ? GROUP BY record_id').bind(name).all();
  return Object.fromEntries(results.map((r) => [r.record_id, r.n]));
}

async function cardsPage(env, name, email, results, onlyCheck, nCheck) {
  const t = TABLES[name];
  const counts = await photoCounts(env, name);
  const groups = t.groups;
  const card = (r) => {
    const img = r.photo ? `background-image:linear-gradient(to top, rgba(25,25,25,.82), rgba(25,25,25,.15) 65%), url('/media/${encodeURI(r.photo)}');` : 'background:#d8cfb4;';
    const facts = [r.size, r.capacity ? 'Up to ' + r.capacity + ' people' : '', r.guide_price || r.price_band, r.duration].filter(Boolean).join(' · ');
    return `<a class="scard" href="/admin/${name}/${r.id}" style="${img}">
<span class="badges">${r.check_note ? '<span class="chip check">To check</span>' : ''}${r.is_public ? '' : '<span class="chip" style="background:#fff">Hidden</span>'}<span class="chip" style="background:rgba(255,255,255,.9)">${counts[r.id] || 0} photo${counts[r.id] === 1 ? '' : 's'}</span></span>
${r.photo ? '' : '<span class="nophoto">No main photo yet</span>'}
<span class="txt" style="color:${r.photo ? '#FBF8EF' : '#191919'}"><b>${esc(r.name_en)}</b>${(r.tagline_en || r.short_en) ? `<i>${esc(r.tagline_en || r.short_en)}</i>` : ''}<small>${esc(facts)}</small></span></a>`;
  };
  const body = groups.map(([k, label]) => {
    const rows = results.filter((r) => (r.kind || groups[0][0]) === k);
    if (!rows.length) return '';
    return `<section style="display:flex;flex-direction:column;gap:12px"><h2>${label}</h2><div class="scards">${rows.map(card).join('')}</div></section>`;
  }).join('');
  return layout(t.title, name, email, `
<div class="top"><div><h1>${esc(t.title)}</h1><p class="lead">${esc(t.intro)}</p></div><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn2" href="/admin/${name}${onlyCheck ? '' : '?check=1'}">${onlyCheck ? 'Show all' : `Only things to check (${nCheck})`}</a><a class="btn" href="/admin/${name}/new">Add ${esc(t.single)}</a></div></div>
${body || '<p>Nothing here yet.</p>'}`);
}

async function listPage(env, name, email, url) {
  const t = TABLES[name];
  const onlyCheck = url.searchParams.get('check') === '1';
  const { results } = await env.DB.prepare(`SELECT * FROM ${name} ${onlyCheck ? "WHERE COALESCE(check_note,'') <> ''" : ''} ORDER BY ${t.order}`).all();
  const labels = Object.fromEntries(t.fields.map((f) => [f[0], f[1]]));
  const nCheck = (await env.DB.prepare(`SELECT count(*) AS n FROM ${name} WHERE COALESCE(check_note,'') <> ''`).first()).n;
  if (t.cards) return cardsPage(env, name, email, results, onlyCheck, nCheck);
  const head = t.list.map((c) => `<th>${esc(c === 'check_note' ? '' : (labels[c] || c).replace(' (English)', ''))}</th>`).join('');
  const rows = results.map((r) => `<tr class="row" onclick="location.href='/admin/${name}/${r.id}'">${t.list.map((c, i) => `<td>${i === 0 ? `<a href="/admin/${name}/${r.id}" style="font-weight:600;color:#191919;text-decoration:none">${cell(c, r[c])}</a>` : cell(c, r[c])}</td>`).join('')}</tr>`).join('');
  return layout(t.title, name, email, `
<div class="top"><div><h1>${esc(t.title)}</h1><p class="lead">${esc(t.intro)}</p></div><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn2" href="/admin/${name}${onlyCheck ? '' : '?check=1'}">${onlyCheck ? 'Show all' : `Only things to check (${nCheck})`}</a><a class="btn" href="/admin/${name}/new">Add ${esc(t.single)}</a></div></div>
<div class="panel tablebox"><table><thead><tr>${head}</tr></thead><tbody>${rows || `<tr><td colspan="${t.list.length}">Nothing here yet.</td></tr>`}</tbody></table></div>`);
}

function field(f, r, media, links) {
  const [n, label, type, opts] = f;
  const v = r ? r[n] : '';
  if (type === 'photos') {
    const chosen = new Map((links || []).map((l) => [l.r2_key, l.is_main]));
    const folders = [...new Set((media || []).map((m) => m.folder || 'other'))];
    const nameTag = String((r && r.name_en) || '').toLowerCase().replace(/\s*\(.*\)\s*/g, '').trim();
    const tagged = (m) => (nameTag && normTags(m.tags).includes(nameTag) ? 1 : 0);
    const sorted = [...(media || [])].sort((a, b) => (chosen.has(b.r2_key) - chosen.has(a.r2_key)) || (tagged(b) - tagged(a)) || ((b.is_fav || 0) - (a.is_fav || 0)));
    const tiles = sorted.map((m) => `<div class="ptile" data-folder="${esc(m.folder || 'other')}" data-chosen="${chosen.has(m.r2_key) ? 1 : 0}" data-tagged="${tagged(m)}">
<label class="psel" title="${esc(m.caption_en || m.r2_key)}"><input type="checkbox" name="photos" value="${esc(m.r2_key)}" ${chosen.has(m.r2_key) ? 'checked' : ''}><span class="pimg" style="background-image:url('/media/${encodeURI(m.r2_key)}')"></span><span class="ptick" aria-hidden="true">✓</span></label>
<label class="pstar" title="Make this the main photo"><input type="radio" name="main_photo" value="${esc(m.r2_key)}" ${chosen.get(m.r2_key) ? 'checked' : ''}><span aria-hidden="true">★</span><span class="sr">Main photo</span></label></div>`).join('');
    return `<div class="wide"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px"><div style="font-size:13px;font-weight:600">${esc(label)}: tick the ones that belong here, and star the main one. <span id="pcount" class="chip check"></span></div>
<div class="pfilters"><button type="button" data-f="__chosen">Chosen</button>${nameTag ? `<button type="button" data-f="__tagged">Tagged "${esc(cap(nameTag))}"</button>` : ''}<button type="button" data-f="" class="on">All</button>${folders.map((x) => `<button type="button" data-f="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>
<div class="ptiles">${tiles || '<span class="lead">No photos in the library yet.</span>'}</div></div>
<script>(function(){var box=document.currentScript.previousElementSibling.previousElementSibling?document.currentScript.parentElement:document;var tiles=[].slice.call(document.querySelectorAll('.ptile'));
function count(){var n=document.querySelectorAll('.ptile input[type=checkbox]:checked').length;document.getElementById('pcount').textContent=n+' chosen';}
tiles.forEach(function(t){var cb=t.querySelector('input[type=checkbox]'),st=t.querySelector('input[type=radio]');cb.addEventListener('change',function(){t.dataset.chosen=cb.checked?1:0;if(!cb.checked&&st.checked)st.checked=false;count();});st.addEventListener('change',function(){if(st.checked){cb.checked=true;t.dataset.chosen=1;count();}});});
document.querySelectorAll('.pfilters button').forEach(function(b){b.addEventListener('click',function(){document.querySelectorAll('.pfilters button').forEach(function(x){x.classList.remove('on')});b.classList.add('on');var f=b.dataset.f;tiles.forEach(function(t){t.style.display=(!f||(f==='__chosen'&&t.dataset.chosen==='1')||(f==='__tagged'&&t.dataset.tagged==='1')||t.dataset.folder===f)?'':'none';});});});count();})();</script>`;
  }
  if (type === 'photo') {
    const items = (media || []).map((m) => `<label class="pick"><input type="radio" name="${n}" value="${esc(m.r2_key)}" ${m.r2_key === v ? 'checked' : ''}><span style="background-image:url('/media/${encodeURI(m.r2_key)}')" title="${esc(m.r2_key)}"></span></label>`).join('');
    return `<div class="wide"><div style="font-size:13px;font-weight:600;margin-bottom:6px">${esc(label)}</div><div class="picks"><label class="pick none"><input type="radio" name="${n}" value="" ${v ? '' : 'checked'}><span>No photo</span></label>${items || '<span class="lead">No photos in the library yet.</span>'}</div></div>`;
  }
  const wide = type === 'textarea' ? ' class="wide"' : '';
  if (type === 'bool') return `<label class="tick"><input class="checkbox" type="checkbox" name="${n}" value="1" ${v ? 'checked' : ''}> ${esc(label)}</label>`;
  if (type === 'select') return `<label>${esc(label)}<select name="${n}"><option value=""></option>${opts.map((o) => `<option value="${esc(o)}" ${o === v ? 'selected' : ''}>${esc(KIND[o] || o)}</option>`).join('')}</select></label>`;
  if (type === 'textarea') return `<label${wide}>${esc(label)}<textarea name="${n}">${esc(v ?? '')}</textarea></label>`;
  return `<label>${esc(label)}<input type="${type === 'number' ? 'number' : (type === 'date' ? 'date' : 'text')}" ${type === 'number' ? 'step="any"' : ''} name="${n}" value="${esc(v ?? '')}"></label>`;
}

async function editPage(env, name, id, email, saved) {
  const t = TABLES[name];
  const r = id === 'new' ? null : await env.DB.prepare(`SELECT * FROM ${name} WHERE id = ?`).bind(id).first();
  if (id !== 'new' && !r) return html('Not found', 404);
  const title = r ? (r.name_en || r.title_en || r.label || 'Edit') : 'New ' + t.single;
  const hasPhotos = t.fields.some((f) => f[2] === 'photo' || f[2] === 'photos');
  const media = hasPhotos ? (await env.DB.prepare('SELECT r2_key, folder, tags, is_fav, caption_en FROM media ORDER BY is_fav DESC, id DESC').all()).results : [];
  const links = hasPhotos && r ? (await env.DB.prepare('SELECT r2_key, is_main FROM photo_links WHERE record_type = ? AND record_id = ? ORDER BY is_main DESC, sort').bind(name, r.id).all()).results : [];
  const fields = t.fields.filter((f) => f[0] !== 'check_note').map((f) => field(f, r, media, links)).join('');
  const check = t.fields.find((f) => f[0] === 'check_note');
  return layout(title, name, email, `
<div><a href="/admin/${name}" style="font-size:14px">‹ ${esc(t.title)}</a><h1 style="margin-top:8px">${esc(title)}</h1></div>
${saved ? '<div class="note" style="background:#dfe7d8">Saved.</div>' : ''}
${r && r.check_note ? `<div class="note"><b>To check:</b> ${esc(r.check_note)}</div>` : ''}
<form class="edit panel" method="post" action="/admin/${name}/${id}">
${fields}
<label class="wide" style="background:${LY};padding:12px;border-radius:10px">${esc(check[1])}: anything still to confirm. Clear it once it's right.<textarea name="check_note">${esc(r ? r.check_note ?? '' : '')}</textarea></label>
<div class="wide" style="display:flex;gap:10px;flex-wrap:wrap;justify-content:space-between"><div style="display:flex;gap:10px"><button class="btn" type="submit">Save</button><a class="btn2" href="/admin/${name}">Cancel</a></div>
${r ? `<button class="btn-del" type="submit" formaction="/admin/${name}/${id}/delete" onclick="return confirm('Delete this ${esc(t.single)}? This cannot be undone.')">Delete</button>` : ''}</div>
</form>`);
}

async function saveRecord(env, name, id, form) {
  const t = TABLES[name];
  const plain = t.fields.filter((f) => f[2] !== 'photos');
  const multi = t.fields.some((f) => f[2] === 'photos');
  let chosen = [], main = null;
  if (multi) {
    chosen = [...new Set(form.getAll('photos').map(String).filter(Boolean))];
    main = form.get('main_photo') ? String(form.get('main_photo')) : null;
    if (main && !chosen.includes(main)) chosen.unshift(main);
    if (!main && chosen.length) main = chosen[0];
  }
  const cols = plain.map((f) => f[0]).concat(multi ? ['photo'] : []);
  const vals = plain.map(([n, , type]) => {
    if (type === 'bool') return form.get(n) ? 1 : 0;
    const v = form.get(n);
    if (v === null || v === '') return null;
    if (type === 'number') return Number(v);
    return String(v);
  });
  if (multi) vals.push(main);
  let rid = id;
  if (id === 'new') {
    const r = await env.DB.prepare(`INSERT INTO ${name} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')}) RETURNING id`).bind(...vals).first();
    rid = r.id;
  } else {
    await env.DB.prepare(`UPDATE ${name} SET ${cols.map((c) => c + ' = ?').join(', ')} WHERE id = ?`).bind(...vals, id).run();
  }
  if (multi) {
    const stmts = [env.DB.prepare('DELETE FROM photo_links WHERE record_type = ? AND record_id = ?').bind(name, rid)];
    chosen.forEach((k, i) => stmts.push(env.DB.prepare('INSERT INTO photo_links (record_type, record_id, r2_key, is_main, sort) VALUES (?, ?, ?, ?, ?)').bind(name, rid, k, k === main ? 1 : 0, i)));
    await env.DB.batch(stmts);
  }
  return rid;
}

async function home(env, email) {
  const counts = {};
  const checks = [];
  for (const name of Object.keys(TABLES)) {
    counts[name] = (await env.DB.prepare(`SELECT count(*) AS n FROM ${name}`).first()).n;
    const t = TABLES[name];
    const label = name === 'facts' ? 'label' : t.list[0];
    const { results } = await env.DB.prepare(`SELECT id, ${label} AS label, check_note FROM ${name} WHERE COALESCE(check_note,'') <> '' ORDER BY ${t.order}`).all();
    results.forEach((r) => checks.push({ ...r, table: name, area: t.title }));
  }
  const changed = (await env.DB.prepare("SELECT count(*) AS n FROM blocks WHERE COALESCE(draft_json,'') <> COALESCE(live_json,'')").first()).n;
  const photos = (await env.DB.prepare('SELECT count(*) AS n FROM media').first()).n;
  const first = (email || '').split('@')[0];
  return layout('Dashboard', 'home', email, `
<div class="top"><div><h1>Welcome${first ? ', ' + esc(first.charAt(0).toUpperCase() + first.slice(1)) : ''}</h1><p class="lead">First version of the dashboard: check the Finca facts and shape the website.</p></div><a class="btn" href="/admin/website">Open the website editor</a></div>
<section class="keys"><div><b>${checks.length}</b><span>Things to check</span></div><div><b>${counts.rooms}</b><span>Rooms, tents and pitches</span></div><div><b>${counts.events}</b><span>Events</span></div><div><b>${photos}</b><span>Photos</span></div><div><b>${changed}</b><span>Website sections in draft</span></div></section>
<section class="panel"><div class="top" style="margin-bottom:10px"><h2>To check</h2><span class="lead" style="margin:0">Open one, fix it, clear the note</span></div>
<div class="tablebox"><table><thead><tr><th>Area</th><th>Item</th><th>What to check</th></tr></thead><tbody>
${checks.map((c) => `<tr class="row" onclick="location.href='/admin/${c.table}/${c.id}'"><td>${esc(c.area)}</td><td style="font-weight:600">${esc(c.label)}</td><td>${esc(c.check_note)}</td></tr>`).join('')}
</tbody></table></div></section>`);
}

async function websitePage(env, email, url) {
  const slug = url.searchParams.get('page') || 'home';
  const lang = url.searchParams.get('lang') === 'es' ? 'es' : 'en';
  const { results: pages } = await env.DB.prepare('SELECT p.slug, p.title_en, p.section, p.status, (SELECT count(*) FROM blocks b WHERE b.page_slug = p.slug) AS nb, (SELECT count(*) FROM blocks b WHERE b.page_slug = p.slug AND COALESCE(b.draft_json,\'\') <> COALESCE(b.live_json,\'\')) AS nd FROM pages p ORDER BY p.sort').all();
  const cur = pages.find((p) => p.slug === slug) || pages[0];
  const tabs = pages.map((p) => `<a class="${p.slug === cur.slug ? 'on' : ''}" href="/admin/website?page=${p.slug}&lang=${lang}" title="${p.nb ? (p.nd ? p.nd + ' sections in draft' : 'Live') : 'Not built yet'}">${esc(p.title_en)}${p.nd ? ' <span style="color:#F0A33A">●</span>' : ''}${p.nb ? '' : ' <span style="color:#a39c7c">○</span>'}</a>`).join('');
  return layout('Website', 'website', email, `
<div class="top"><div><h1>Website</h1><p class="lead">Click any words on the page to change them. Click a photo to swap it. Changes save as a draft until you publish.</p></div>
<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
<div class="tabs"><a class="${lang === 'en' ? 'on' : ''}" href="/admin/website?page=${cur.slug}&lang=en">English</a><a class="${lang === 'es' ? 'on' : ''}" href="/admin/website?page=${cur.slug}&lang=es">Español</a></div>
<a class="btn2" href="/preview/${cur.slug}?lang=${lang}" target="_blank">Open draft full screen</a>
<form method="post" action="/admin/website/publish?page=${cur.slug}" onsubmit="return confirm('Publish the draft of this page? It will replace what visitors see once the site is live.')"><button class="btn" type="submit">Publish this page${cur.nd ? ' (' + cur.nd + ')' : ''}</button></form>
</div></div>
<div class="tabs" aria-label="Pages">${tabs}</div>
${lang === 'es' ? '<div class="note">Spanish view. Anything shaded yellow is still in English: click it and type the Spanish.</div>' : ''}
<iframe title="Page preview" src="/preview/${cur.slug}?edit=1&lang=${lang}" style="width:100%;height:calc(100vh - 230px);min-height:640px;border:1px solid #ddd8bd;border-radius:12px;background:#fff"></iframe>`);
}

export async function handleAdmin(request, env, url, email) {
  const path = url.pathname.replace(/\/+$/, '') || '/admin';
  const parts = path.split('/').filter(Boolean); // ['admin', ...]
  const method = request.method;

  // JSON API used by the website editor
  if (parts[0] === 'api') {
    if (parts[2] === 'media') return mediaApi(request, env, parts, url);
    if (parts[2] === 'blocks' && parts[3] && method === 'POST') {
      const body = await request.json().catch(() => null);
      if (!body || typeof body.field !== 'string' || !/^[a-z0-9_]{1,40}$/.test(body.field)) return json({ error: 'bad field' }, 400);
      const b = await env.DB.prepare('SELECT draft_json FROM blocks WHERE id = ?').bind(parts[3]).first();
      if (!b) return json({ error: 'not found' }, 404);
      const d = b.draft_json ? JSON.parse(b.draft_json) : {};
      d[body.field] = String(body.value ?? '').slice(0, 5000);
      await env.DB.prepare("UPDATE blocks SET draft_json = ?, updated_at = datetime('now') WHERE id = ?").bind(JSON.stringify(d), parts[3]).run();
      return json({ ok: true });
    }
    return json({ error: 'not found' }, 404);
  }

  if (parts.length === 1) return home(env, email);
  const section = parts[1];

  if (section === 'website') {
    if (parts[2] === 'publish' && method === 'POST') {
      const slug = url.searchParams.get('page') || 'home';
      await env.DB.prepare('UPDATE blocks SET live_json = draft_json WHERE page_slug = ?').bind(slug).run();
      await env.DB.prepare("UPDATE pages SET status = 'live' WHERE slug = ?").bind(slug).run();
      return redirect('/admin/website?page=' + encodeURIComponent(slug));
    }
    return websitePage(env, email, url);
  }
  if (section === 'enquiries') {
    if (method === 'POST' && parts[2]) {
      const form = await request.formData();
      const st = String(form.get('status') || 'new');
      if (['new', 'replied', 'booked', 'closed'].includes(st)) await env.DB.prepare('UPDATE enquiries SET status = ? WHERE id = ?').bind(st, parts[2]).run();
      return redirect('/admin/enquiries');
    }
    const { results } = await env.DB.prepare('SELECT * FROM enquiries ORDER BY id DESC').all();
    const pill = { new: 'chip check', replied: 'chip pub', booked: 'chip pub', closed: 'chip hid' };
    return layout('Enquiries', 'enquiries', email, `
<div class="top"><div><h1>Enquiries</h1><p class="lead">Messages from the website's contact form. Reply from your email; mark each one here so nothing gets missed. (First version: the full Enquiries area with stages comes later.)</p></div></div>
<section class="keys"><div><b>${results.filter((r) => (r.status || 'new') === 'new').length}</b><span>New</span></div><div><b>${results.length}</b><span>All enquiries</span></div></section>
<div class="panel tablebox"><table><thead><tr><th>When</th><th>Who</th><th>About</th><th>Dates · people</th><th>Message</th><th>Status</th></tr></thead><tbody>${results.map((r) => `<tr><td>${esc(r.created_at)}</td><td><b>${esc(r.name)}</b><br><a href="mailto:${esc(r.email)}?subject=${encodeURIComponent('Finca La Lola: ' + (r.topic || 'your message'))}">${esc(r.email)}</a>${r.phone ? '<br>' + esc(r.phone) : ''}</td><td>${esc(r.topic)}</td><td>${esc([r.dates, r.people].filter(Boolean).join(' · '))}</td><td style="max-width:360px;white-space:pre-line">${esc(r.message)}</td><td><form method="post" action="/admin/enquiries/${r.id}"><select name="status" onchange="this.form.submit()">${['new', 'replied', 'booked', 'closed'].map((x) => `<option ${x === (r.status || 'new') ? 'selected' : ''}>${x}</option>`).join('')}</select></form><span class="${pill[r.status || 'new']}" style="margin-top:6px">${esc(r.status || 'new')}</span></td></tr>`).join('') || '<tr><td colspan="6">No enquiries yet. They arrive here once the site is live.</td></tr>'}</tbody></table></div>`);
  }
  if (section === 'friends') {
    const { results } = await env.DB.prepare('SELECT * FROM friends ORDER BY id DESC').all();
    if (url.searchParams.get('csv') === '1') {
      const cell = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
      const csv = ['email,name,language,signed_up,consent'].concat(results.map((r) => [r.email, r.name, r.lang, r.created_at, r.consent_text].map(cell).join(','))).join('\n');
      return new Response(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="friends-of-la-lola.csv"' } });
    }
    const code = await env.DB.prepare("SELECT id, value_en FROM facts WHERE key = 'friends_code'").first();
    return layout('Friends of La Lola', 'friends', email, `
<div class="top"><div><h1>Friends of La Lola</h1><p class="lead">Everyone who has signed up on the website. They get the code below for 10% off 2027 bookings.</p></div><a class="btn2" href="/admin/friends?csv=1">Download as a spreadsheet (CSV)</a></div>
<section class="keys"><div><b>${results.length}</b><span>Friends</span></div><div><b>${esc(code ? code.value_en : '')}</b><span>Discount code${code ? ` · <a href="/admin/facts/${code.id}">change</a>` : ''}</span></div><div><b>${results.filter((r) => r.lang === 'es').length}</b><span>Signed up in Spanish</span></div></section>
<div class="panel tablebox"><table><thead><tr><th>Email</th><th>Name</th><th>Language</th><th>Signed up</th></tr></thead><tbody>${results.map((r) => `<tr><td>${esc(r.email)}</td><td>${esc(r.name)}</td><td>${esc(r.lang)}</td><td>${esc(r.created_at)}</td></tr>`).join('') || '<tr><td colspan="4">No Friends yet. The sign-up goes live with the website.</td></tr>'}</tbody></table></div>`);
  }
  if (section === 'media') {
    if (url.searchParams.get('csv') === '1') return new Response(await photoListCsv(env), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="finca-la-lola-photos.csv"' } });
    if (method === 'POST') {
      const added = await uploadFiles(env, await request.formData());
      if (url.searchParams.get('ajax') === '1') return json({ added });
      return layout('Photo library', 'media', email, await libraryHtml(env, added.length ? `${added.length} photo${added.length === 1 ? '' : 's'} added. Use "Describe automatically" to describe them.` : 'No photos were added. Check they are image files.'));
    }
    return layout('Photo library', 'media', email, await libraryHtml(env, ''));
  }
  if (TABLES[section]) {
    const id = parts[2];
    if (!id) return listPage(env, section, email, url);
    if (id !== 'new' && !/^\d+$/.test(id)) return html('Not found', 404);
    if (method === 'POST') {
      if (parts[3] === 'delete' && id !== 'new') { await env.DB.batch([env.DB.prepare(`DELETE FROM ${section} WHERE id = ?`).bind(id), env.DB.prepare('DELETE FROM photo_links WHERE record_type = ? AND record_id = ?').bind(section, id)]); return redirect('/admin/' + section); }
      const newId = await saveRecord(env, section, id, await request.formData());
      return redirect(`/admin/${section}/${newId}?saved=1`);
    }
    return editPage(env, section, id, email, url.searchParams.get('saved') === '1');
  }
  return html('Not found', 404);
}
