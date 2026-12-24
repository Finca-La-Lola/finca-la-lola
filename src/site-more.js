// Website sections added on 24 December 2026: the call to run a retreat, video, photo gallery, map of the land, words to copy and plain text.
// Each one gets { b, d, T, photo, es, edit, link, captions } from renderPage in site.js and returns its HTML.
import { esc } from './lib.js';

export const MORE_CSS = `
.film{position:absolute;inset:0;overflow:hidden;opacity:0;transition:opacity 1.2s;pointer-events:none}.film.on{opacity:1}
.film iframe{position:absolute;top:50%;left:50%;width:max(100%,177.78vh);min-width:100%;aspect-ratio:16/9;min-height:100%;transform:translate(-50%,-50%);border:0}
.mitem{position:relative}.msub{display:none;position:absolute;top:100%;left:-16px;z-index:40;background:#FFFCF5;border:1px solid #ece5cf;border-radius:12px;padding:10px 16px;box-shadow:0 14px 34px rgba(25,25,25,.12);flex-direction:column;min-width:210px}
.msub a{padding:7px 0;white-space:nowrap}.mitem::after{content:'';position:absolute;left:-16px;right:-16px;top:100%;height:0}
@media(hover:hover) and (min-width:760px){.mitem:hover .msub,.mitem:focus-within .msub{display:flex}}
.call{background:#A73E46;color:#FBF8EF}.call .in{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);align-items:stretch}
.call .txt{padding:84px 56px 84px max(40px,calc(50vw - 560px));display:flex;flex-direction:column;gap:18px;justify-content:center}.call .eye{color:#F1DDA9}.call h2{font-size:46px;line-height:1.1;margin:0}
.call p.lead{font-size:20px;line-height:1.55;margin:0;max-width:560px}.call .photo{border-radius:0;min-height:380px}
.acta{display:flex;flex-wrap:wrap;gap:12px;margin-top:8px}.call .btn{background:#F0A33A;color:#191919}
.call.small{background:#F1DDA9;color:#191919}.call.small .in{max-width:1200px;margin:0 auto;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:20px 40px;padding:44px 40px}.call.small h2{font-size:30px;max-width:720px}.call.small p{font-size:18px;margin:8px 0 0}.call.small .btn{background:#A73E46;color:#FBF8EF}
.vid{position:relative;aspect-ratio:16/9;border-radius:14px;overflow:hidden;background:#3a2a24 center/cover}.vid iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.vid button.play{position:absolute;inset:0;width:100%;border:0;background:rgba(25,25,25,.18);cursor:pointer}.vid button.play i{position:absolute;top:50%;left:50%;width:84px;height:84px;margin:-42px 0 0 -42px;border-radius:50%;background:#A73E46;box-shadow:0 10px 30px rgba(0,0,0,.35);transition:transform .15s}.vid button.play:hover i{transform:scale(1.07)}.vid button.play i::after{content:'';position:absolute;left:34px;top:26px;border:16px solid transparent;border-left:25px solid #FBF8EF;border-right:0}
.vid button.play:focus-visible{outline:4px solid #F0A33A;outline-offset:-6px}
.gal{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px}.gal figure{margin:0;position:relative;display:flex;flex-direction:column;gap:8px}
.gal .gph{display:block;width:100%;padding:0;border:0;background:#e6dcc0;border-radius:10px;overflow:hidden;cursor:zoom-in;aspect-ratio:4/3}.gal img{display:block;width:100%;height:100%;object-fit:cover;transition:transform .3s}.gal .gph:hover img{transform:scale(1.03)}
.gal figcaption{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:15px}.gal a.dl{font-weight:700;white-space:nowrap}
.gal.show figure:first-child{grid-column:span 2;grid-row:span 2}.gal.show figure:first-child .gph,.gal.show figure:first-child .photo{aspect-ratio:auto;height:100%}
.gdlg{border:0;padding:0;background:none;max-width:96vw;max-height:94vh;overflow:visible}.gdlg::backdrop{background:rgba(25,25,25,.85)}.gdlg img{display:block;max-width:96vw;max-height:88vh;border-radius:8px}
.gdlg button{position:absolute;border:0;border-radius:50%;width:46px;height:46px;background:#F1DDA9;color:#191919;font-size:24px;line-height:1;cursor:pointer}.gdlg .gx{top:12px;right:12px}.gdlg .gp{left:12px;top:50%}.gdlg .gn{right:12px;top:50%}
.gclear{position:absolute;left:10px;top:10px;z-index:3;border:0;border-radius:999px;background:#191919;color:#FBF8EF;font:600 13px Figtree,sans-serif;padding:7px 12px;cursor:pointer}
.words{display:flex;flex-direction:column;gap:16px}.word{background:#FFFCF5;border:1px solid #ece5cf;border-radius:12px;padding:22px 24px;display:grid;grid-template-columns:120px minmax(0,1fr) auto;gap:20px;align-items:start}.word b{color:#A73E46}.word p{margin:0;font-size:17px;line-height:1.6}.word button{font:inherit;font-weight:700;background:none;border:1.5px solid #A73E46;color:#A73E46;border-radius:999px;padding:9px 18px;cursor:pointer;min-width:92px}
.plain{max-width:820px;margin:0 auto;padding:80px 40px;text-align:center;display:flex;flex-direction:column;gap:16px;align-items:center}.plain p.t{font-size:19px;line-height:1.6;margin:0;white-space:pre-line}
.ecard{padding:0;overflow:hidden;gap:0}.ecard .ei{aspect-ratio:3/2;background:#e6dcc0 center/cover}.ecard .et{padding:20px 22px 24px;display:flex;flex-direction:column;gap:8px;flex:1}.ecard em{font-style:normal;font-weight:700;color:#A73E46;margin-top:auto;padding-top:6px}.ecard.own{background:#A73E46;color:#FBF8EF;border-color:#A73E46}.ecard.own small,.ecard.own em{color:#F1DDA9}.ecard.own span{color:#FBF8EF}
.series.grid{grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:24px}
@media(max-width:800px){.call .in{grid-template-columns:minmax(0,1fr)}.call .txt{padding:56px 22px}.call h2{font-size:34px}.call .photo{min-height:260px}.call.small .in{padding:36px 22px}.gal{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.gal.dls{grid-template-columns:minmax(0,1fr)}.word{grid-template-columns:minmax(0,1fr);gap:10px}.word button{justify-self:start}.plain{padding:56px 22px}
.crow{grid-template-columns:minmax(0,1fr) auto;gap:6px 14px;padding:16px 14px}.crow small{grid-column:1}.crow em{grid-column:2;grid-row:1}.crow>span{grid-column:1/-1}.prow{grid-template-columns:minmax(0,1fr);gap:4px}.frow{grid-template-columns:minmax(0,1fr)!important;gap:4px}
.split{grid-template-columns:minmax(0,1fr)!important;gap:32px}.fspace{grid-template-columns:minmax(0,1fr)}.fspace .photo{order:0!important;min-height:240px}.fspace .ft{padding:26px 22px}.spaces,.rooms,.tiles,.vals{grid-template-columns:minmax(0,1fr)}.fform{padding:28px 22px 44px}.cta .txt{padding:56px 22px}.tms{padding:56px 22px}
header.site nav{gap:10px 20px}}
`;

const HIDE = (es) => (es ? 'Cerrar' : 'Close');
// Film behind the first picture of Home. It is only asked for on larger screens, and never when someone has motion or data turned down.
export const vimeoId = (v) => (/(?:vimeo\.com\/(?:video\/)?)?(\d{6,})/.exec(String(v || '')) || [])[1] || '';
export const FILM_JS = `<script>(function(){var f=document.querySelector('[data-film]');if(!f||!matchMedia('(min-width:900px)').matches||matchMedia('(prefers-reduced-motion: reduce)').matches||(navigator.connection&&navigator.connection.saveData))return;var i=document.createElement('iframe');i.src='https://player.vimeo.com/video/'+f.dataset.film+'?background=1&autoplay=1&muted=1&loop=1&dnt=1';i.allow='autoplay';i.tabIndex=-1;i.setAttribute('aria-hidden','true');i.title='';
addEventListener('message',function(e){if(e.origin!=='https://player.vimeo.com'||e.source!==i.contentWindow)return;var m;try{m=typeof e.data==='string'?JSON.parse(e.data):e.data}catch(x){return}if(m.event==='ready')i.contentWindow.postMessage(JSON.stringify({method:'addEventListener',value:'timeupdate'}),'https://player.vimeo.com');if(m.event==='timeupdate')f.classList.add('on')});f.appendChild(i)})();</script>`;

const head = (T, extra = '') => `<div style="display:flex;flex-direction:column;gap:12px;max-width:760px">${T('p', 'eyebrow', 'class="eye"')}${T('h2', 'title', 'class="serif big"')}${T('p', 'text', 'style="font-size:18px;line-height:1.55;margin:0;white-space:pre-line"', true)}${extra}</div>`;
const bg = (d) => (d.bg ? ` style="background:${d.bg === 'white' ? '#F5EEDB' : '#F1DDA9'}"` : '');

export function call({ b, d, T, photo, link }) {
  const buttons = `<div class="acta"><a class="btn" href="${esc(link(d.link))}">${T('span', 'btn')}</a>${d.btn2_en ? `<a class="btn2" href="${esc(link(d.link2))}">${T('span', 'btn2')}</a>` : ''}</div>`;
  if (d.style === 'small') return `<section class="call small"><div class="in"><div>${T('h2', 'title', 'class="serif"')}${T('p', 'text')}</div>${buttons}</div></section>`;
  const p = photo(b, d, 'photo', 'photo_label');
  return `<section class="call"><div class="in"><div class="txt">${T('p', 'eyebrow', 'class="eye"')}${T('h2', 'title', 'class="serif"')}${T('p', 'text', 'class="lead"')}${buttons}</div>${p.open}${p.label}</div></div></section>`;
}

export function plain({ d, T, link }) {
  return `<section${bg(d)}><div class="plain">${T('p', 'eyebrow', 'class="eye"')}${T('h2', 'title', 'class="serif big"')}${T('p', 'text', 'class="t"', true)}${d.btn_en ? `<a class="btn" href="${esc(link(d.link))}">${T('span', 'btn')}</a>` : ''}</div></section>`;
}

// The still shows first. YouTube is only contacted once someone presses play.
export function video({ b, d, T, photo, es, edit }) {
  const id = (/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/.exec(d.url || '') || [])[1] || '', p = photo(b, d, 'photo', 'photo_label', 'vid', 'border-radius:14px;');
  if (!id && !edit) return '';
  const play = edit ? '' : `<button type="button" class="play" data-yt="${esc(id)}" aria-label="${es ? 'Ver el vídeo' : 'Play the video'}: ${esc(d.title_en || '')}"><i aria-hidden="true"></i></button>`;
  return `<section${bg(d)}><div class="wrap split" style="grid-template-columns:minmax(0,1fr) minmax(0,1.5fr)">${head(T, edit ? `<p style="margin:0;font-size:13px;color:#4a4a42">YouTube link: ${T('span', 'url', 'style="background:#fff;padding:2px 8px;border-radius:6px"')}</p>` : `<small style="color:#4a4a42">${es ? 'El vídeo se carga desde YouTube al pulsar.' : 'The video loads from YouTube when you press play.'}</small>`)}${p.open}${edit ? p.label : ''}${play}</div></div></section>`;
}
export const VIDEO_JS = `<script>document.querySelectorAll('[data-yt]').forEach(function(b){b.addEventListener('click',function(){var i=document.createElement('iframe');i.src='https://www.youtube-nocookie.com/embed/'+b.dataset.yt+'?autoplay=1&rel=0';i.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';i.allowFullscreen=true;i.title=b.getAttribute('aria-label');b.parentNode.appendChild(i);b.remove();i.focus()})});</script>`;

const SLOTS = 24;
export const src = (key) => '/media/' + encodeURI(key);
// The website's own photos have a bigger copy for printing and posters.
const large = (key) => src(/^site\/(cosmic-|finca-map|clay-hands|garden|oaks|long-table)/.test(key) ? key : key.replace(/^site\//, 'site/large/'));
export function gallery({ b, d, T, photo, es, edit, captions }) {
  const n = [...Array(SLOTS)].map((_, i) => i + 1), have = n.filter((i) => d['p' + i]);
  if (!have.length && !edit) return '';
  const free = n.find((i) => !d['p' + i]), dls = d.download === '1';
  const cap = (k) => captions.get(k) || '';
  const items = edit
    ? [...have, ...(free ? [free] : [])].map((i) => { const p = photo(b, { ...d, ['l' + i]: d['p' + i] ? cap(d['p' + i]) : 'Add a photo' }, 'p' + i, 'l' + i, '', 'aspect-ratio:4/3;'); return `<figure>${p.open}${p.label}</div>${d['p' + i] ? `<button type="button" class="gclear" data-clear="${b.id}:p${i}">Take out</button>` : ''}</figure>`; })
    : have.map((i) => { const k = d['p' + i], c = cap(k); return `<figure><button type="button" class="gph" data-full="${esc(src(k))}" aria-label="${es ? 'Ver más grande' : 'See it bigger'}${c ? ': ' + esc(c) : ''}"><img src="${esc(src(k))}" alt="${esc(c)}" loading="lazy"></button>${dls ? `<figcaption><span>${esc(c)}</span><a class="dl" href="${esc(large(k))}" download="finca-la-lola-${esc(k.split('/').pop())}">${es ? 'Descargar' : 'Download'}</a></figcaption>` : ''}</figure>`; });
  const all = dls && !edit ? `<div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap"><button type="button" class="btn" data-zip style="border:0;font:inherit;font-weight:700;cursor:pointer">${es ? 'Descargar todas' : 'Download them all'}</button><span data-zipmsg role="status" style="font-size:15px"></span></div>` : '';
  return `<section${bg(d)}><div class="wrap" style="display:flex;flex-direction:column;gap:28px">${head(T)}${all}<div class="gal${dls ? ' dls' : ' show'}">${items.join('')}</div>${T('p', 'note', 'style="font-size:15px;color:#4a4a42;margin:0"')}</div></section>`;
}
// Bigger pictures, and "Download them all": the photos are put into one zip file in the visitor's own browser.
export const GALLERY_JS = String.raw`<script>(function(){
var d=document.createElement('dialog'),all=[].slice.call(document.querySelectorAll('.gph')),at=0;d.className='gdlg';d.innerHTML='<img alt=""><button type="button" class="gx" aria-label="Close">×</button><button type="button" class="gp" aria-label="Previous">‹</button><button type="button" class="gn" aria-label="Next">›</button>';document.body.appendChild(d);
function show(i){at=(i+all.length)%all.length;var m=d.querySelector('img');m.src=all[at].dataset.full;m.alt=all[at].querySelector('img').alt}
all.forEach(function(b,i){b.addEventListener('click',function(){show(i);d.showModal()})});
d.addEventListener('click',function(e){if(e.target===d||e.target.className==='gx')d.close();else if(e.target.className==='gp')show(at-1);else if(e.target.className==='gn')show(at+1)});
d.addEventListener('keydown',function(e){if(e.key==='ArrowLeft')show(at-1);if(e.key==='ArrowRight')show(at+1)});
var T=[];for(var n=0;n<256;n++){var c=n;for(var k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;T[n]=c>>>0}
function crc(b){var c=0xFFFFFFFF;for(var i=0;i<b.length;i++)c=T[(c^b[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}
function zip(files){var out=[],dir=[],at=0,enc=new TextEncoder();files.forEach(function(f){var n=enc.encode(f.name),s=crc(f.data);
function part(sig,extra){var h=new Uint8Array(extra+n.length),v=new DataView(h.buffer),o=sig===0x02014b50?6:4;v.setUint32(0,sig,true);if(o===6)v.setUint16(4,20,true);v.setUint16(o,20,true);v.setUint16(o+2,0x0800,true);v.setUint16(o+8,0x21,true);v.setUint32(o+10,s,true);v.setUint32(o+14,f.data.length,true);v.setUint32(o+18,f.data.length,true);v.setUint16(o+22,n.length,true);if(o===6)v.setUint32(42,at,true);h.set(n,extra);return h}
var l=part(0x04034b50,30);dir.push(part(0x02014b50,46));out.push(l,f.data);at+=l.length+f.data.length});
var size=dir.reduce(function(a,x){return a+x.length},0),e=new Uint8Array(22),v=new DataView(e.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,dir.length,true);v.setUint16(10,dir.length,true);v.setUint32(12,size,true);v.setUint32(16,at,true);return new Blob(out.concat(dir,[e]),{type:'application/zip'})}
document.querySelectorAll('[data-zip]').forEach(function(b){b.addEventListener('click',function(){var s=b.closest('section'),msg=s.querySelector('[data-zipmsg]'),links=[].slice.call(s.querySelectorAll('a.dl')),done=0;b.disabled=true;msg.textContent='Getting the photos ready…';
Promise.all(links.map(function(a){return fetch(a.href).then(function(r){if(!r.ok)throw 0;return r.arrayBuffer()}).then(function(x){done++;msg.textContent=done+' of '+links.length+' ready…';return{name:a.getAttribute('download'),data:new Uint8Array(x)}})})).then(function(f){var a=document.createElement('a');a.href=URL.createObjectURL(zip(f));a.download='finca-la-lola-photos.zip';a.click();msg.textContent='Done. The photos are in your downloads.'}).catch(function(){msg.textContent='That didn’t work. Please try again, or download them one by one.'}).then(function(){b.disabled=false})})});
})();</script>`;

// The illustrated map of the land. Nothing shows to visitors until a map has been chosen and published.
export function landMap({ b, d, T, photo, es, edit }) {
  if (!d.photo && !edit) return '';
  const id = 'land' + b.id, alt = es ? 'Mapa ilustrado de la finca, con la casa, las piscinas, la plaza, el domo, las tiendas y los paseos.' : 'Illustrated map of the Finca, showing the house, the pools, the bullring, the dome, the bell tents and the walks.';
  let map;
  if (edit) { const p = photo(b, d, 'photo', 'photo_label', '', 'aspect-ratio:11/7;'); map = `${p.open}${p.label}</div>`; }
  else map = `<button type="button" class="mapbtn" onclick="document.getElementById('${id}').showModal()" aria-label="${es ? 'Ver el mapa más grande' : 'See the map bigger'}"><img src="${esc(src(d.photo))}" alt="${esc(alt)}" loading="lazy"></button><dialog id="${id}" class="mapdlg" onclick="if(event.target===this||event.target.closest('.dclose'))this.close()"><button type="button" class="dclose" aria-label="${HIDE(es)}">×</button><img src="${esc(src(d.photo))}" alt="${esc(alt)}"></dialog>`;
  return `<section${bg(d)}><div class="wrap" style="display:flex;flex-direction:column;gap:24px">${head(T)}${map}</div></section>`;
}

export function words({ d, T, es, edit }) {
  return `<section${bg(d)}><div class="wrap" style="display:flex;flex-direction:column;gap:28px">${head(T)}<div class="words">${[1, 2, 3, 4].filter((i) => d['x' + i + '_en']).map((i) => `<div class="word">${T('b', 't' + i)}${T('p', 'x' + i, '', true)}${edit ? '' : `<button type="button" data-copy>${es ? 'Copiar' : 'Copy'}</button>`}</div>`).join('')}</div></div></section>`;
}
export const WORDS_JS = `<script>document.querySelectorAll('[data-copy]').forEach(function(b){var was=b.textContent;b.addEventListener('click',function(){var p=b.parentNode.querySelector('p');function ok(){b.textContent=document.documentElement.lang==='es'?'Copiado':'Copied';setTimeout(function(){b.textContent=was},1800)}function pick(){var r=document.createRange();r.selectNodeContents(p);var s=getSelection();s.removeAllRanges();s.addRange(r)}if(navigator.clipboard)navigator.clipboard.writeText(p.innerText).then(ok,pick);else pick()})});</script>`;
