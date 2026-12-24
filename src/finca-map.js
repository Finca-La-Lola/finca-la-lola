// The interactive map of the Finca: the website's own page (/map), the map on The Finca, and the Map page in La Casera.
// Places live in map_places, each with a draft and a published version. The private note is a column of its own, so it can't slip into either.
import drawing from './map/drawing.js.txt';
import viewer from './map/viewer.js.txt';
import { esc, json } from './lib.js';
import { QUICK_UPLOAD_JS } from './photos.js';

const SCRIPT = `(()=>{${drawing}\n${viewer}\n})();`;
let sum = 5381;
for (let i = 0; i < SCRIPT.length; i++) sum = ((sum * 33) ^ SCRIPT.charCodeAt(i)) >>> 0;
const VERSION = sum.toString(36), SCRIPT_URL = '/finca-map.js?v=' + VERSION;
export const mapScript = (url) => new Response(SCRIPT, { headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': url.searchParams.get('v') === VERSION ? 'public, max-age=31536000, immutable' : 'public, max-age=300' } });

// The buttons along the bottom: x, y and width of the part of the map to show.
const AREAS = [['Whole Finca', 0, 0, 0, 'Toda la finca'], ['The house', 560, 600, 330, 'La casa'], ['Plaza', 770, 480, 330], ['Over the Way', 720, 860, 430], ['Lolita', 1030, 390, 460], ['Millstones', 1085, 815, 380]];
const areas = (es) => AREAS.map(([n, x, y, w, sp]) => [es && sp ? sp : n, x, y, w]);
const WORDS = {
  en: { label: 'Map of the Finca. The arrow keys move it, plus and minus zoom.', parts: 'Parts of the Finca', zin: 'Zoom in', zout: 'Zoom out', close: 'Close', photos: 'Photos', prev: 'Previous photo', next: 'Next photo', more: 'Click to find out more', fingers: 'Use two fingers to move the map', wheel: 'Hold Ctrl and scroll to zoom', wheelMac: 'Hold ⌘ and scroll to zoom', west: 'Archidona 10 mins, Antequera 15 mins', east: 'Málaga and Granada 45 mins' },
  es: { label: 'Mapa de la finca. Las flechas lo mueven; más y menos cambian el zoom.', parts: 'Partes de la finca', zin: 'Acercar', zout: 'Alejar', close: 'Cerrar', photos: 'Fotos', prev: 'Foto anterior', next: 'Foto siguiente', more: 'Haz clic para saber más', fingers: 'Usa dos dedos para mover el mapa', wheel: 'Mantén Ctrl y desplázate para acercar', wheelMac: 'Mantén ⌘ y desplázate para acercar', west: 'Archidona 10 min, Antequera 15 min', east: 'Málaga y Granada 45 min' },
};

const mediaUrl = (key) => '/media/' + encodeURI(key);
const FACILITIES = 'SELECT id, name_en, name_es, size, capacity, description_en, description_es, is_public, photo FROM spaces ORDER BY sort, id';
// What a facility lends to a place linked to it. Anything typed on the map wins.
function lent(s, photos) {
  const fact = (es) => [s.size, s.capacity ? (es ? 'hasta ' : 'up to ') + s.capacity + (es ? ' personas' : ' people') : ''].filter(Boolean).join(', ').replace(/^./, (c) => c.toUpperCase());
  return { name_en: s.name_en || '', name_es: s.name_es || '', fact_en: fact(false), fact_es: s.capacity ? fact(true) : '', text_en: s.description_en || '', text_es: s.description_es || '', photos: [...new Set([...photos, s.photo].filter(Boolean))] };
}
async function facilities(env) {
  const [{ results: rows }, { results: links }] = await Promise.all([
    env.DB.prepare(FACILITIES).all(),
    env.DB.prepare("SELECT record_id, r2_key FROM photo_links WHERE record_type = 'spaces' ORDER BY is_main DESC, sort").all(),
  ]);
  return new Map(rows.map((s) => [s.id, { id: s.id, is_public: !!s.is_public, ...lent(s, links.filter((l) => l.record_id === s.id).map((l) => l.r2_key)) }]));
}

// The places a visitor may see, in their language. Hidden ones, notes and drafts are left out here, on the server.
async function visitorPlaces(env, mode, es) {
  const col = mode === 'draft' ? 'draft_json' : 'live_json';
  const [{ results }, fac] = await Promise.all([env.DB.prepare(`SELECT id, slug, ${col} AS data FROM map_places WHERE ${col} IS NOT NULL ORDER BY sort, id`).all(), facilities(env)]);
  return results.map((r) => {
    const p = JSON.parse(r.data), s = fac.get(p.space_id), f = s && s.is_public ? s : {};
    if (!p.shown) return null;
    const say = (k) => (es && (p[k + '_es'] || f[k + '_es'])) || p[k + '_en'] || f[k + '_en'] || '';
    const photos = (p.photos.length ? p.photos : f.photos || []).map(mediaUrl);
    return { id: r.id, name: say('name'), x: p.x, y: p.y, near: p.near, fact: say('fact'), text: say('text'), photos, ...(r.slug === 'land' ? { w: 1500 } : {}) };
  }).filter((p) => p && p.name);
}

const forScript = (v) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, '');

export const MAP_CSS = `
.fm{--cream:#f9f6e2;--card:#fffdf4;--ink:#2d2220;--red:#a4363e;--gold:#fbb03b;position:relative;overflow:hidden;background:var(--cream);color:var(--ink);font:16px/1.5 Figtree,system-ui,sans-serif;container-type:inline-size;isolation:isolate}
.fm *{box-sizing:border-box}.fm [hidden]{display:none!important}.fm button{font:inherit;color:inherit;cursor:pointer;margin:0}
.fm :focus-visible{outline:3px solid var(--gold);outline-offset:2px}.fm .fm-map:focus-visible{outline-offset:-4px}.fm .fm-card:focus{outline:none}
.fm-map{position:absolute;inset:0;touch-action:none;cursor:grab;user-select:none;-webkit-user-select:none}.fm-map.drag{cursor:grabbing}.fm[data-fm=gentle] .fm-map,.fm[data-fm=gentle] .fm-pin{touch-action:pan-y}
.fm-map svg{width:100%;height:100%;display:block}
.fm-pins{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.fm .fm-pin{position:absolute;left:0;top:0;border:0;background:none;padding:0;pointer-events:auto;width:44px;height:44px;margin:-22px 0 0 -22px;display:grid;place-items:center;touch-action:none}
.fm-pin i{width:16px;height:16px;border-radius:50%;background:var(--red);border:3px solid var(--card);box-shadow:0 1px 5px #2d222088;transition:transform .15s}
.fm-pin b{position:absolute;left:50%;top:33px;transform:translateX(-50%);white-space:nowrap;background:var(--card);border-radius:20px;padding:2px 11px 3px;font-size:14px;font-weight:650;line-height:1.35;box-shadow:0 1px 5px #2d222055}
.fm-pin:hover,.fm-pin:focus-visible,.fm-pin.on{z-index:5}.fm-pin:hover i,.fm-pin.on i{transform:scale(1.35)}.fm-pin.on b,.fm-pin:hover b{background:var(--red);color:#fff}
.fm-pin.quiet:not(:hover):not(.on):not(:focus-visible) b{display:none}
.fm-head{position:absolute;left:16px;top:14px;z-index:1;background:var(--cream);border-radius:14px;padding:10px 14px;max-width:340px}.fm-head h1{font:400 32px/1.1 'Cinzel Decorative',serif;color:var(--red);margin:0}.fm-head p{margin:6px 0 0;font-size:15px}.fm-head a{display:inline-block;padding:4px 0;font-size:15px;font-weight:600;color:var(--red)}
.fm .fm-bt{border:0;background:var(--card);border-radius:24px;min-height:44px;min-width:44px;padding:0 16px;font-weight:600;font-size:15px;box-shadow:0 1px 6px #2d222033;flex:none}.fm .fm-bt:hover{background:#fff}
.fm-zoom{position:absolute;right:20px;bottom:24px;display:grid;gap:8px}.fm .fm-zoom .fm-bt{font-size:22px;padding:0}
.fm-areas{position:absolute;left:0;right:76px;bottom:0;padding:10px 24px 24px;display:flex;gap:8px;overflow-x:auto;scrollbar-width:none}
.fm-card{position:absolute;left:24px;top:24px;width:350px;max-height:calc(100% - 119px);overflow:auto;background:var(--card);border-radius:14px;box-shadow:0 8px 34px #2d222044;z-index:8}.fm[data-fm=full] .fm-card{top:150px;max-height:calc(100% - 245px)}
.fm-ph{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none}.fm-ph img{flex:0 0 100%;width:100%;height:220px;object-fit:cover;scroll-snap-align:start;display:block}
.fm-bd{padding:16px 20px 20px}.fm-bd h2{font:700 25px/1.12 'Cinzel Decorative',serif;color:var(--red);margin:0;overflow-wrap:anywhere}.fm-bd.bare h2{padding-right:44px}.fm-bd p{margin:9px 0 0}.fm-bd .f{font-weight:650}
.fm .fm-x{position:absolute;right:10px;top:10px;width:44px;height:44px;border-radius:50%;border:0;background:var(--card);font-size:22px;line-height:1;box-shadow:0 1px 6px #2d222055;z-index:2}
.fm-dots{display:flex;align-items:center;justify-content:space-between;padding:6px 12px 0;font-size:14px}.fm .fm-dots button{border:0;background:none;min-width:44px;height:44px;font-size:20px}
.fm-hint{position:absolute;left:50%;top:20px;transform:translateX(-50%);background:var(--ink);color:#fff;border-radius:22px;padding:9px 18px;font-size:14px;width:max-content;max-width:calc(100% - 32px);pointer-events:none;z-index:9}
.fm-peek{position:absolute;width:200px;background:var(--card);border-radius:10px;overflow:hidden;box-shadow:0 4px 18px #2d222055;pointer-events:none;z-index:7;font-size:14px}.fm-peek img{width:100%;height:110px;object-fit:cover;display:block}.fm-peek span{display:block;padding:7px 11px 9px;line-height:1.3}
.fm-list{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
@container (max-width:700px){.fm-head{left:8px;top:8px;padding:6px 10px;display:flex;flex-wrap:wrap;gap:0 14px;align-items:center;max-width:calc(100% - 16px)}.fm-head h1{font-size:21px}.fm-head p{display:none}.fm-zoom{right:12px;bottom:74px}.fm-areas{right:0;padding:10px 16px 18px}
.fm .fm-card,.fm[data-fm=full] .fm-card{left:0;right:0;top:auto;bottom:0;width:auto;max-height:62%;border-radius:16px 16px 0 0}.fm-ph img{height:180px}}
@media(prefers-reduced-motion:reduce){.fm *{transition:none!important}}
.fm-frame{height:70vh;height:70svh;min-height:420px;border-radius:14px;border:1px solid #e3dcc0}
.fm-top{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:18px 40px}
@media(max-width:700px){.fm-frame{margin:0 -22px;border-radius:0;border-width:1px 0}}
body.mapfull{display:flex;flex-direction:column;height:100vh;height:100dvh;margin:0;overflow:hidden}body.mapfull>.fm{flex:1;min-height:0}body.mapfull>header.site{position:relative;z-index:12;flex:none}body.mapfull>header.site nav a{white-space:nowrap}
body.mapfull>.lvbar{position:static!important;order:-1;transform:none!important;width:auto!important;max-width:none!important;border-radius:0!important;box-shadow:none!important;justify-content:center;flex:none}
@media(max-width:700px){body.mapfull>header.site{padding:10px 16px;gap:6px 12px}body.mapfull>header.site nav{order:3;width:100%;gap:20px;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;padding:4px 0}body.mapfull>header.site .btn{padding:8px 14px!important}}
`;

// kind 'finca_map' is the map's own page; 'land_map' is the frame on The Finca.
export async function mapBlock(env, { b, T, es, edit, mode }) {
  const places = await visitorPlaces(env, mode, es), t = WORDS[es ? 'es' : 'en'], full = b.kind === 'finca_map';
  const data = `<script type="application/json">${forScript({ places, areas: areas(es), t })}</script>`;
  const list = `<ul class="fm-list" aria-label="${es ? 'Lugares del mapa' : 'Places on the map'}">${places.map((p) => `<li>${esc([p.name, p.fact, p.text].filter(Boolean).join('. '))}</li>`).join('')}</ul>`;
  // On The Finca the drawing is only fetched once the map is nearly in view.
  const load = full ? `<script src="${SCRIPT_URL}" defer></script>`
    : `<script>(function(){var f=document.getElementById('finca-map');function go(){var s=document.createElement('script');s.src=${JSON.stringify(SCRIPT_URL)};document.body.appendChild(s)}if(!('IntersectionObserver' in window))return go();var o=new IntersectionObserver(function(e){if(e[0].isIntersecting){o.disconnect();go()}},{rootMargin:'500px'});o.observe(f)})();</script>`;
  const change = edit ? `<p style="margin:0"><a class="btn" href="/admin/map" target="_top">${'Edit the places on the map'}</a></p>` : '';
  if (full) return `<main class="fm" data-fm="full" id="finca-map"><div class="fm-head">${T('h1', 'title')}${T('p', 'text')}${edit ? change : `<a href="/the-finca">${es ? 'Volver a La finca' : 'Back to The Finca'}</a>`}</div>${data}${list}</main>${load}`;
  return `<section id="map" style="background:#FBF8EF"><div class="wrap" style="display:flex;flex-direction:column;gap:24px"><div class="fm-top"><div style="display:flex;flex-direction:column;gap:12px">${T('p', 'eyebrow', 'class="eye"')}${T('h2', 'title', 'class="serif big"')}</div><a class="btn" href="/map">${es ? 'Abrir el mapa completo' : 'Open the full map'}</a></div>${change}<div class="fm fm-frame" data-fm="gentle" id="finca-map">${data}${list}</div></div></section>${load}`;
}

/* ---------- La Casera ---------- */
const TEXTS = ['name_en', 'name_es', 'fact_en', 'fact_es', 'text_en', 'text_es'];
const between = (v, max) => Math.min(max, Math.max(0, Math.round(Number(v) || 0)));
async function tidy(env, b) {
  const d = {};
  for (const k of TEXTS) d[k] = String(b[k] ?? '').replace(/\r/g, '').trim().slice(0, k.startsWith('text') ? 1500 : 120);
  const keys = [...new Set((Array.isArray(b.photos) ? b.photos : []).filter((k) => typeof k === 'string'))].slice(0, 20);
  const { results } = await env.DB.prepare('SELECT r2_key FROM media WHERE r2_key IN (SELECT value FROM json_each(?))').bind(JSON.stringify(keys)).all();
  const real = new Set(results.map((m) => m.r2_key));
  d.photos = keys.filter((k) => real.has(k));
  d.x = between(b.x, 2330); d.y = between(b.y, 1960);
  d.near = Number(b.near) === 2 ? 2 : 1;
  d.shown = b.shown ? 1 : 0;
  d.space_id = Number.isInteger(b.space_id) && await env.DB.prepare('SELECT 1 FROM spaces WHERE id = ?').bind(b.space_id).first() ? b.space_id : null;
  return JSON.stringify(d);
}
const WAITING = "COALESCE(draft_json,'') <> COALESCE(live_json,'')";
const waiting = async (env) => (await env.DB.prepare(`SELECT count(*) AS n FROM map_places WHERE ${WAITING}`).first()).n;

async function mapApi(env, request, action, id) {
  if (request.method !== 'POST') return json({ error: 'not found' }, 404);
  if (action === 'publish') {
    await env.DB.batch([
      env.DB.prepare(`UPDATE map_places SET live_json = draft_json WHERE ${WAITING}`),
      env.DB.prepare('DELETE FROM map_places WHERE draft_json IS NULL AND live_json IS NULL'),
    ]);
    return json({ ok: true, n: await waiting(env) });
  }
  const b = await request.json().catch(() => null);
  if (!b || typeof b !== 'object') return json({ error: 'bad request' }, 400);
  const note = String(b.note ?? '').trim().slice(0, 1000) || null;
  if (action === 'add') {
    const r = await env.DB.prepare("INSERT INTO map_places (sort, draft_json, note, updated_at) SELECT COALESCE(max(sort), 0) + 10, ?, ?, datetime('now') FROM map_places").bind(await tidy(env, b), note).run();
    return json({ ok: true, id: r.meta.last_row_id, n: await waiting(env) });
  }
  if (!Number.isInteger(id)) return json({ error: 'not found' }, 404);
  const r = action === 'save' ? await env.DB.prepare("UPDATE map_places SET draft_json = ?, note = ?, updated_at = datetime('now') WHERE id = ?").bind(await tidy(env, b), note, id).run()
    // Removing is a draft change too: the place leaves the website when the map is published.
    : action === 'remove' ? await env.DB.prepare("UPDATE map_places SET draft_json = NULL, updated_at = datetime('now') WHERE id = ?").bind(id).run() : null;
  if (!r || !r.meta.changes) return json({ error: 'not found' }, 404);
  return json({ ok: true, n: await waiting(env) });
}

export async function mapRoutes({ env, request, parts, email, layout }) {
  if (parts[0] === 'api') return mapApi(env, request, parts[3], Number(parts[4]));
  const [{ results }, fac] = await Promise.all([env.DB.prepare(`SELECT id, slug, draft_json, live_json, note, (${WAITING}) AS w FROM map_places ORDER BY sort, id`).all(), facilities(env)]);
  const places = results.filter((r) => r.draft_json).map((r) => ({ id: r.id, note: r.note || '', waiting: !!r.w, isLive: !!r.live_json, ...(r.slug === 'land' ? { w: 1500 } : {}), ...JSON.parse(r.draft_json) }));
  const data = { places, facilities: [...fac.values()], areas: areas(false), t: { ...WORDS.en, label: 'Map of the Finca. Tab to a place, press Enter to edit it, and use the arrow keys to move it.' }, n: results.filter((r) => r.w).length };
  return layout('Map', 'map', email, `<style>${MAP_CSS}${EDIT_CSS}</style>
<div class="top"><div><h1>Map</h1><p class="lead">Drag a place to move it, or click it to change it. Changes save to the draft as you go; visitors see them once you publish.</p></div>
<div class="me-top"><span id="me-said" role="status"></span><a class="btn2" href="/preview/map" target="_blank">See the draft</a><a class="btn2" href="/live/map" target="_blank">See the published map</a><button type="button" class="btn i i-plus" id="me-add">Add a place</button><button type="button" class="btn" id="me-pub">Publish</button></div></div>
<div class="me"><div class="fm" data-kind="edit" id="me-map"></div><div class="panel" id="me-side"><div id="me-list"></div><form id="me-form" hidden></form></div></div>
<dialog id="me-pick" aria-labelledby="me-pick-h"><div class="me-ph"><h2 id="me-pick-h">Choose photos</h2><button type="button" class="btn" data-done>Done</button></div>
<div class="me-find"><input type="search" id="me-q" placeholder="Search photos: pool, plaza, food" aria-label="Search photos"><label class="btn2 i i-upload" style="cursor:pointer">Upload new<input id="me-file" type="file" accept="image/*" multiple hidden></label><span id="me-up" role="status"></span></div>
<div class="ptiles" id="me-tiles"></div></dialog>
<script type="application/json" id="me-data">${forScript(data)}</script>${QUICK_UPLOAD_JS}<script src="${SCRIPT_URL}"></script><script>${EDIT_JS}</script>`);
}

const EDIT_CSS = `
.me-top{display:flex;gap:8px;flex-wrap:wrap;align-items:center}#me-said{font-size:14px;color:#4a4a42}#me-said.bad{color:#A73E46;font-weight:600}
.me{display:grid;grid-template-columns:minmax(0,1fr) 380px;gap:16px;align-items:start}.me>.fm{height:calc(100vh - 190px);min-height:460px;border-radius:14px;border:1px solid #ddd8bd}
#me-side{height:calc(100vh - 190px);min-height:460px;overflow:auto;scroll-margin-top:10px}#me-side [hidden]{display:none!important}
.fm[data-kind=edit] .fm-map{touch-action:pan-y}.fm[data-kind=edit] .fm-pin{cursor:move;touch-action:none}.fm-pin.off i{background:#8d8b84}.fm-pin.off b{text-decoration:line-through;opacity:.8}
#me-list h2,#me-form h2{margin:0;font-size:20px}.me-l{display:grid;margin-top:8px}.me-l button{font:inherit;display:flex;justify-content:space-between;align-items:center;gap:10px;text-align:left;border:0;border-top:1px solid #e6e0c8;background:none;padding:11px 4px;cursor:pointer;color:inherit;min-height:46px}.me-l button:hover{background:#f4f0dc}.me-l b{font-weight:600}.me-l span{display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end}
#me-form{display:grid;gap:14px}.me-ph{display:flex;justify-content:space-between;align-items:center;gap:10px}
#me-form label{display:block;font-size:14px;font-weight:600}#me-form input:not([type=checkbox]),#me-form textarea,#me-form select{display:block;width:100%;margin-top:4px;font:inherit;font-size:16px;font-weight:400;padding:9px 10px;border:1px solid #cfc8a6;border-radius:8px;background:#fff;box-sizing:border-box}#me-form small{display:block;font-size:13px;font-weight:400;color:#4a4a42;margin-top:4px}
#me-form .ck{display:flex;gap:10px;align-items:center;min-height:32px}#me-form .ck input{width:20px;height:20px;margin:0}
#me-form details{border-top:1px solid #e6e0c8;padding-top:10px}#me-form summary{cursor:pointer;font-weight:600;font-size:14px;padding:4px 0}#me-form details>label{margin-top:12px}
.me-pics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:6px 0 8px}.me-pics>div{position:relative;aspect-ratio:4/3;border-radius:8px;background:#e6dcc0 center/cover}.me-pics.lent>div{opacity:.6}.me-pics span{position:absolute;left:0;right:0;bottom:0;display:flex;justify-content:space-between}.me-pics button{font:inherit;font-size:17px;line-height:1;width:32px;height:32px;border:0;border-radius:8px;background:rgba(255,253,244,.92);cursor:pointer;color:#191919}.me-pics button:disabled{visibility:hidden}
#me-pick{border:0;border-radius:14px;padding:20px;width:min(860px,94vw);max-height:88vh;background:#fbfaf1;box-sizing:border-box}#me-pick::backdrop{background:rgba(25,25,25,.45)}#me-pick h2{margin:0;font-size:20px}.me-find{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:14px 0}.me-find input[type=search]{font:inherit;font-size:16px;flex:1 1 240px;padding:10px 12px;border:1px solid #cfc8a6;border-radius:8px;background:#fff}
#me-tiles{max-height:58vh}#me-tiles .ptile b{position:absolute;left:8px;top:8px;min-width:26px;height:26px;border-radius:13px;background:#A73E46;color:#fff;display:grid;place-items:center;font-size:14px;pointer-events:none}
@media(max-width:1100px){.me{grid-template-columns:minmax(0,1fr)}.me>.fm{height:62vh}#me-side{height:auto;min-height:0;overflow:visible;scroll-margin-top:66px}}
`;

// No backticks or dollar-braces in here: it sits inside a template string.
const EDIT_JS = String.raw`(function(){
var D=JSON.parse(document.getElementById('me-data').textContent),$=function(i){return document.getElementById(i)},form=$('me-form'),list=$('me-list'),pub=$('me-pub'),said=$('me-said');
var K=['name_en','name_es','fact_en','fact_es','text_en','text_es'],fac={},cur=null,n=D.n,media=null;
D.facilities.forEach(function(f){fac[f.id]=f});
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return '&#'+c.charCodeAt(0)+';'})}
function lent(p,k){var f=fac[p.space_id];return f?f[k]:''}
// The map itself only knows a name, a place and whether it is hidden; everything else stays in p.d.
function face(d){return {id:d.id,name:d.name_en||lent(d,'name_en')||'No name',x:d.x,y:d.y,near:d.near,off:!d.shown,photos:[],w:d.w,d:d}}
function tell(t,bad){said.textContent=t;said.classList.toggle('bad',!!bad)}
function count(){pub.textContent=n?'Publish · '+n:'All published';pub.disabled=!n}
// Saving. A change is kept in this browser until the draft has it, so nothing typed is lost if the connection drops.
var dirty={},busy={},timer,tries=0,store='fll-map-';
function keep(d){try{localStorage.setItem(store+d.id,JSON.stringify({at:Date.now(),d:d}))}catch(e){}}
function drop(id){try{localStorage.removeItem(store+id)}catch(e){}}
function post(path,body,last){return fetch('/api/admin/map/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body||{}),keepalive:!!last}).then(function(r){if(!r.ok||r.redirected)throw r.status;return r.json()})}
function change(d,soon){dirty[d.id]=d;d.waiting=true;keep(d);tell('Saving…');clearTimeout(timer);timer=setTimeout(function(){flush().catch(function(){})},soon?50:600)}
function flush(last){clearTimeout(timer);return Promise.all(Object.keys(dirty).filter(function(id){return last||!busy[id]}).map(function(id){var d=dirty[id];delete dirty[id];busy[id]=1;
return post('save/'+id,d,last).then(function(j){delete busy[id];n=j.n;count();tries=0;if(dirty[id]){flush().catch(function(){});return}drop(id);if(!Object.keys(busy).length)tell('Saved to the draft')},function(s){delete busy[id];if(s===404){delete dirty[id];drop(id);return}if(!dirty[id])dirty[id]=d;tries++;tell(tries>3?'Not saved yet. Check your connection, or sign in again in another tab. Your changes are kept here.':'Not saved yet, trying again…',true);clearTimeout(timer);timer=setTimeout(function(){flush().catch(function(){})},Math.min(20000,1500*tries));throw s})}))}
addEventListener('pagehide',function(){flush(true).catch(function(){})});
addEventListener('beforeunload',function(e){if(tries&&Object.keys(dirty).length){e.preventDefault();e.returnValue=''}});
var map=window.fincaMap($('me-map'),{places:D.places.map(face),areas:D.areas,t:D.t,mode:'gentle',edit:{select:show,move:function(p){p.d.x=Math.round(p.x);p.d.y=Math.round(p.y);change(p.d);if(!cur)lines()}}});
function sync(p){p.name=p.d.name_en||lent(p.d,'name_en')||'No name';p.off=!p.d.shown;p.near=p.d.near;map.update(p)}
function lines(){list.innerHTML='<h2>Places</h2><p class="lead" style="margin:4px 0 0;font-size:14px">Click one to change it.</p><div class="me-l">'+D.places.map(function(d){return '<button type="button" data-id="'+d.id+'"><b>'+esc(face(d).name)+'</b><span>'+(d.shown?'':'<i class="chip hid" style="font-style:normal">Hidden</i>')+(d.waiting?'<i class="chip check" style="font-style:normal">To publish</i>':'')+(d.note?'<i class="chip check" style="font-style:normal" title="'+esc(d.note)+'">Note</i>':'')+'</span></button>'}).join('')+'</div>'}
list.addEventListener('click',function(e){var b=e.target.closest('[data-id]');if(b)map.open(map.find(Number(b.dataset.id)))});
function inp(k,label,area){var d=cur.d,ph=esc(lent(d,k));return '<label>'+label+(area?'<textarea name="'+k+'" rows="5" maxlength="1500" placeholder="'+ph+'">'+esc(d[k])+'</textarea>':'<input name="'+k+'" maxlength="120" value="'+esc(d[k])+'" placeholder="'+ph+'">')+'</label>'}
function pics(){var d=cur.d,own=d.photos.length,ph=own?d.photos:(lent(d,'photos')||[]);var box=form.querySelector('[data-pics]');
box.innerHTML=(ph.length?'<div class="me-pics'+(own?'':' lent')+'">'+ph.map(function(k,i){return '<div style="background-image:url(&quot;/media/'+esc(encodeURI(k))+'&quot;)">'+(own?'<span><button type="button" data-mv="-1" data-i="'+i+'" aria-label="Move photo '+(i+1)+' earlier"'+(i?'':' disabled')+'>‹</button><button type="button" data-rm="'+i+'" aria-label="Take photo '+(i+1)+' off">×</button><button type="button" data-mv="1" data-i="'+i+'" aria-label="Move photo '+(i+1)+' later"'+(i<ph.length-1?'':' disabled')+'>›</button></span>':'')+'</div>'}).join('')+'</div>':'')+'<small style="margin:0 0 8px">'+(own?'The first photo shows first.':ph.length?'These come from Facilities. Choose others to use them instead.':'No photo yet. Visitors just see the words.')+'</small><button type="button" class="btn2 i i-photo" data-choose>Choose photos</button>'}
function show(p){cur=p;var d=p.d;list.hidden=true;form.hidden=false;
form.innerHTML='<div class="me-ph"><h2>'+esc(p.name)+'</h2><button type="button" class="btn2" data-back>All places</button></div>'
+inp('name_en','Name')+inp('fact_en','Short fact')+inp('text_en','Words',true)
+'<div><b style="font-size:14px">Photos</b><div data-pics></div></div>'
+'<label class="ck"><input type="checkbox" name="shown"'+(d.shown?' checked':'')+'> Show on the website</label>'
+'<label>When it shows<select name="near"><option value="1"'+(d.near===1?' selected':'')+'>On the whole map</option><option value="2"'+(d.near===2?' selected':'')+'>Only when zoomed in</option></select></label>'
+'<details'+(d.name_es||d.fact_es||d.text_es?' open':'')+'><summary>Spanish</summary>'+inp('name_es','Name in Spanish')+inp('fact_es','Short fact in Spanish')+inp('text_es','Words in Spanish',true)+'<small>Left empty, visitors reading in Spanish see the English.</small></details>'
+'<label>Linked facility<select name="space_id"><option value="">None</option>'+D.facilities.map(function(f){return '<option value="'+f.id+'"'+(f.id===d.space_id?' selected':'')+'>'+esc(f.name_en)+'</option>'}).join('')+'</select><small data-link></small></label>'
+'<label>Private note<textarea name="note" rows="2" maxlength="1000">'+esc(d.note)+'</textarea><small>Only seen here, never on the website.</small></label>'
+'<div class="me-ph"><button type="button" class="btn" data-back>Done</button><button type="button" class="btn2" data-remove>Remove this place</button></div>';
pics();linkSay();$('me-side').scrollTop=0;if(innerWidth<=1100)$('me-side').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}
function linkSay(){var f=fac[cur.d.space_id];form.querySelector('[data-link]').textContent=!f?'Link one to use its name, words and photos from Facilities.':f.is_public?'Anything left empty above comes from Facilities, shown in grey.':'This facility is hidden on the website, so nothing is taken from it.'}
function back(){cur=null;map.close();form.hidden=true;list.hidden=false;lines()}
form.addEventListener('submit',function(e){e.preventDefault()});
form.addEventListener('input',function(e){if(!cur)return;var d=cur.d,x=e.target,k=x.name;if(!k)return;
if(k==='shown')d.shown=x.checked?1:0;else if(k==='near')d.near=Number(x.value);else if(k==='space_id'){d.space_id=x.value?Number(x.value):null}else d[k]=x.value;
sync(cur);form.querySelector('h2').textContent=cur.name;if(k==='space_id'){K.forEach(function(q){form.elements[q].placeholder=lent(d,q)});pics();linkSay()}change(d)});
form.addEventListener('click',function(e){var b=e.target.closest('button');if(!b||!cur)return;var d=cur.d,s=b.dataset;
if('back' in s){back();if(innerWidth<=1100)$('me-map').scrollIntoView({block:'center'})}
else if('choose' in s)pick();
else if('rm' in s){d.photos.splice(Number(s.rm),1);pics();change(d)}
else if('mv' in s){var i=Number(s.i),k=d.photos.splice(i,1)[0];d.photos.splice(i+Number(s.mv),0,k);pics();change(d)}
else if('remove' in s){if(!confirm('Remove '+cur.name+' from the map?'+(d.isLive?' It leaves the website when you publish.':'')))return;var p=cur;b.disabled=true;delete dirty[d.id];
post('remove/'+d.id).then(function(j){drop(d.id);delete dirty[d.id];n=j.n;count();D.places=D.places.filter(function(q){return q!==d});back();map.remove(p);tell('Removed from the draft')},function(){b.disabled=false;tell('Could not remove it, try again',true)})}});
$('me-add').addEventListener('click',function(){var b=this,m=map.middle(),d={name_en:'New place',name_es:'',fact_en:'',fact_es:'',text_en:'',text_es:'',photos:[],x:m.x,y:m.y,near:m.near,shown:1,space_id:null,note:''};b.disabled=true;
post('add',d).then(function(j){b.disabled=false;d.id=j.id;d.waiting=true;n=j.n;count();D.places.push(d);var p=map.add(face(d));show(p);map.open(p);var f=form.elements.name_en;f.focus({preventScroll:true});f.select();tell('Added to the draft, in the middle of the map. Drag it into place.')},function(){b.disabled=false;tell('Could not add it, try again',true)})});
pub.addEventListener('click',function(){pub.disabled=true;flush().then(function(){if(Object.keys(dirty).length||Object.keys(busy).length)throw 0;if(!confirm('Publish the map? '+(n===1?'One changed place replaces':n+' changed places replace')+' what visitors see.')){count();return}
return post('publish').then(function(j){n=j.n;count();D.places.forEach(function(d){d.waiting=false;d.isLive=true});if(!cur)lines();tell('Published')})}).catch(function(){count();tell('Not published. Try again in a moment.',true)})});
// The photo picker: tick to use, in the order they are ticked.
var dlg=$('me-pick'),tiles=$('me-tiles'),q=$('me-q'),up=$('me-up');
function pick(){dlg.showModal();up.textContent='';if(media)return grid();tiles.textContent='Loading photos…';load().catch(function(){tiles.textContent='The photos did not load. Close this and try again.'})}
function load(){return fetch('/api/admin/media').then(function(r){if(!r.ok||r.redirected)throw 0;return r.json()}).then(function(j){media=j.items.filter(function(m){return m.r2_key.indexOf('private/')});grid()})}
function grid(){var d=cur.d,name=(d.name_en||lent(d,'name_en')).toLowerCase(),w=q.value.toLowerCase().trim().split(/\s+/).filter(Boolean),first=d.photos.slice();
var score=function(m){var i=first.indexOf(m.r2_key);return i>=0?1000-i:(m.tags||'').toLowerCase().split(/\s*,\s*/).indexOf(name)>=0?2:m.is_fav?1:0};
tiles.innerHTML=media.filter(function(m){var t=((m.caption_en||'')+' '+(m.tags||'')+' '+m.r2_key).toLowerCase();return w.every(function(x){return t.indexOf(x)>=0})}).map(function(m){return [score(m),m]}).sort(function(a,b){return b[0]-a[0]}).map(function(a){var m=a[1];return '<div class="ptile"><label class="psel" title="'+esc(m.caption_en||'')+'"><input type="checkbox" value="'+esc(m.r2_key)+'" aria-label="'+esc(m.caption_en||m.r2_key)+'"><span class="pimg" style="background-image:url(&quot;/media/'+esc(encodeURI(m.r2_key))+'&quot;)"></span></label></div>'}).join('')||'<p>No photos match that.</p>';marks()}
function marks(){tiles.querySelectorAll('input').forEach(function(x){var i=cur.d.photos.indexOf(x.value),t=x.closest('.ptile'),b=t.querySelector('b');x.checked=i>=0;if(b)b.remove();if(i>=0){b=document.createElement('b');b.textContent=i+1;t.append(b)}})}
tiles.addEventListener('change',function(e){var ph=cur.d.photos,k=e.target.value,i=ph.indexOf(k);if(e.target.checked){if(i<0)ph.push(k)}else if(i>=0)ph.splice(i,1);marks();pics();change(cur.d)});
q.addEventListener('input',function(){if(media)grid()});
dlg.addEventListener('click',function(e){if(e.target===dlg||e.target.closest('[data-done]'))dlg.close()});
$('me-file').addEventListener('change',function(){var p=cur,fs=[].slice.call(this.files),at=0,bad='';this.value='';fs.reduce(function(c,f){return c.then(function(){up.textContent='Uploading '+(++at)+' of '+fs.length+'…';return window.fllUpload(f,(p.d.name_en||lent(p.d,'name_en')).toLowerCase(),p.d.space_id?'spaces':'other').then(function(a){p.d.photos.push(a.r2_key);change(p.d,true);if(cur===p)pics()}).catch(function(e){bad=e.message||'One did not upload.'})})},Promise.resolve()).then(load).then(function(){up.textContent=bad||'Added.'},function(){up.textContent=bad||'Added.'})});
// Anything this browser typed but could not save last time goes in now.
D.places.forEach(function(d){try{var s=JSON.parse(localStorage.getItem(store+d.id)||'null');if(!s)return;if(Date.now()-s.at<864e5){Object.assign(d,s.d,{id:d.id});var p=map.find(d.id);p.x=d.x;p.y=d.y;sync(p);change(d)}else drop(d.id)}catch(e){}});
count();lines();
var ask=Number(new URLSearchParams(location.search).get('place'));if(ask&&map.find(ask))map.open(map.find(ask));
})();`;
