// The public website renderer. Pages are built from blocks stored in D1.
// mode 'draft' shows draft_json (dashboard preview); 'live' shows live_json (the real site).
import { esc, FONTS } from './lib.js';

const R = '#A73E46', Y = '#F0A33A', LY = '#F1DDA9', CR = '#FBF8EF', INK = '#191919', GREY = '#4a4a42';

export const SITE_CSS = `
*{box-sizing:border-box}
body{margin:0;background:${CR};color:${INK};font-family:Figtree,sans-serif}
a{color:${R}}
.wrap{max-width:1200px;margin:0 auto;padding:88px 40px}
.serif{font-family:'Marcellus SC',serif;font-weight:400}
.eye{font-size:14px;letter-spacing:2px;text-transform:uppercase;color:${R};font-weight:600;margin:0}
.btn{display:inline-block;background:${R};color:${CR};text-decoration:none;font-weight:600;padding:14px 24px;border-radius:999px}
.btn2{display:inline-block;border:1.5px solid ${CR};color:${CR};text-decoration:none;font-weight:600;padding:13px 24px;border-radius:999px}
.band1{height:8px;background:${Y}}.band2{height:22px;background:${R}}
header.site{background:${CR};padding:18px 40px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px;border-bottom:1px solid #ece5cf}
header.site nav{display:flex;flex-wrap:wrap;gap:28px;font-size:16px}
header.site nav a{color:${INK};text-decoration:none}
.logo{display:flex;align-items:center;gap:12px;text-decoration:none}
.logo span{font-family:'Marcellus SC',serif;font-size:24px;color:${R};letter-spacing:1px}
.logo i{width:56px;height:56px;border-radius:50%;background:${LY};display:block}
.photo{position:relative;background:#e6dcc0;background-size:cover;background-position:center;display:flex;align-items:center;justify-content:center;color:${GREY};font-size:14px;text-align:center;border-radius:6px;overflow:hidden}
.photo.has-img .ph-label{display:none}
.hero{position:relative;height:640px;display:flex;align-items:flex-end}
.hero .photo{position:absolute;inset:0;border-radius:0;align-items:flex-start;padding-top:32px;background-color:#d8cfb4}
.hero .over{position:relative;width:100%;padding:160px 40px 72px;background:linear-gradient(to top,rgba(25,25,25,.78),rgba(25,25,25,.4) 60%,rgba(25,25,25,0));color:${CR}}
.hero h1{font-size:60px;line-height:1.05;margin:0;max-width:820px}
.hero p{font-size:20px;line-height:1.5;margin:16px 0 28px;max-width:640px}
.doors{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:32px}
.doors h3{font-size:28px;margin:14px 0 8px;color:${R}}
.doors p{margin:0;font-size:17px;line-height:1.55}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:20px}
.card{background:#fff;border:1px solid #ece5cf;border-radius:8px;padding:22px;display:flex;flex-direction:column;gap:8px;text-decoration:none;color:${INK}}
.card small{color:${R};font-weight:600;font-size:14px}.card b{font-size:20px}.card span{color:${GREY};font-size:15px;line-height:1.5}
.split{display:grid;grid-template-columns:repeat(auto-fit,minmax(360px,1fr));gap:56px;align-items:center}
.rows{white-space:pre-line;font-size:17px;line-height:2}
.figs{background:${R};color:${CR};padding:72px 40px}
.figs .g{max-width:1200px;margin:0 auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));text-align:center}
.figs .g>div{padding:0 16px}.figs .g>div+div{border-left:2px solid ${Y}}
.figs .n{font-family:'Marcellus SC',serif;font-size:44px}
.quote{max-width:900px;margin:0 auto;padding:96px 40px;text-align:center}
.quote p{font-family:'Marcellus SC',serif;font-size:30px;line-height:1.35;margin:0}
.cta{background:${Y}}
.cta .split{max-width:1200px;margin:0 auto;gap:0;align-items:stretch}
.cta .txt{padding:80px 40px;display:flex;flex-direction:column;gap:16px;justify-content:center}
.cta .photo{min-height:420px;border-radius:0}
footer.site .cols{max-width:1200px;margin:0 auto;padding:56px 40px;display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:32px;font-size:15px}
h2.big{font-size:42px;margin:0}
[data-missing]{background:rgba(240,163,58,.35)}
@media (max-width:700px){.hero h1{font-size:40px}.hero{height:560px}h2.big{font-size:32px}.wrap{padding:56px 22px}header.site{padding:14px 20px}.figs .g>div+div{border-left:0;margin-top:24px}}
`;

const EDIT_CSS = `
[data-field]{cursor:text;border-radius:3px}
[data-field]:hover{outline:2px dashed ${Y};outline-offset:4px}
[data-field]:focus{outline:2px solid ${Y};outline-offset:4px}
[data-photo]{cursor:pointer}
[data-photo]::after{content:'Change photo';position:absolute;top:14px;right:14px;background:${INK};color:${CR};font:600 13px Figtree,sans-serif;padding:7px 12px;border-radius:999px;opacity:0;transition:opacity .15s}
[data-photo]:hover::after{opacity:1}
#toast{position:fixed;bottom:18px;left:50%;transform:translateX(-50%);background:#3B4E3E;color:#F1EFDC;font:600 14px Figtree,sans-serif;padding:10px 16px;border-radius:999px;opacity:0;transition:opacity .2s;z-index:50}
#picker{position:fixed;inset:0;background:rgba(25,25,25,.45);display:none;align-items:center;justify-content:center;z-index:60}
#picker .box{background:#fff;border-radius:14px;padding:20px;width:min(760px,92vw);max-height:80vh;overflow:auto;font-family:Figtree,sans-serif}
#picker .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;margin-top:12px}
#picker button.img{border:2px solid transparent;border-radius:8px;padding:0;cursor:pointer;aspect-ratio:4/3;background-size:cover;background-position:center}
#picker button.img:hover{border-color:#3B4E3E}
`;

function editScript() {
  return `<script>
(function(){
  var toast=document.getElementById('toast');
  function say(t){toast.textContent=t;toast.style.opacity=1;clearTimeout(say.t);say.t=setTimeout(function(){toast.style.opacity=0},1600);}
  function save(block, body){return fetch('/api/admin/blocks/'+block,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}).then(function(r){if(!r.ok)throw new Error();say('Saved to draft');parent.postMessage({fll:'saved'},'*');}).catch(function(){say('Could not save, try again');});}
  document.querySelectorAll('[data-field]').forEach(function(el){
    el.setAttribute('contenteditable','true');
    el.dataset.orig=el.innerText;
    el.addEventListener('keydown',function(e){if(e.key==='Enter'&&!el.dataset.multi){e.preventDefault();el.blur();}});
    el.addEventListener('blur',function(){var v=el.innerText.trim();if(v===el.dataset.orig)return;el.dataset.orig=v;el.removeAttribute('data-missing');save(el.dataset.block,{field:el.dataset.field,value:v});});
    el.addEventListener('click',function(e){if(el.closest('a'))e.preventDefault();});
  });
  document.querySelectorAll('a').forEach(function(a){a.addEventListener('click',function(e){e.preventDefault();});});
  var picker=document.getElementById('picker'),grid=picker.querySelector('.grid'),target=null;
  picker.addEventListener('click',function(e){if(e.target===picker||e.target.dataset.close)picker.style.display='none';});
  document.querySelectorAll('[data-photo]').forEach(function(el){
    el.addEventListener('click',function(e){
      if(e.target.closest('[data-field]'))return;
      target=el;grid.innerHTML='Loading photos...';picker.style.display='flex';
      fetch('/api/admin/media').then(function(r){return r.json();}).then(function(d){
        if(!d.items.length){grid.innerHTML='<p>No photos yet. Add some in the Photo library first.</p>';return;}
        grid.innerHTML='';
        d.items.forEach(function(m){var b=document.createElement('button');b.className='img';b.title=m.r2_key;b.style.backgroundImage='url(/media/'+encodeURI(m.r2_key)+')';
          b.onclick=function(){picker.style.display='none';target.style.backgroundImage='url(/media/'+encodeURI(m.r2_key)+')';target.classList.add('has-img');save(target.dataset.block,{field:target.dataset.photo,value:m.r2_key,raw:true});};
          grid.appendChild(b);});
      });
    });
  });
})();
</script>`;
}

function photo(block, d, field, labelField, cls, extra) {
  const key = d[field];
  const style = key ? `background-image:url('/media/${encodeURI(key)}');` : '';
  return { open: `<div class="photo ${cls || ''} ${key ? 'has-img' : ''}" style="${style}${extra || ''}" data-block="${block.id}" data-photo="${field}">`, label: `<span class="ph-label">${esc(d[labelField] || 'Photo')}</span>` };
}

function makeT(block, d, lang, edit) {
  // returns an editable text element; language fields end in _en / _es, others are shared
  return (tag, field, attrs, multi) => {
    const es = lang === 'es';
    const isLang = d[field + '_en'] !== undefined || d[field + '_es'] !== undefined;
    let shown, isMissing = false, key = field;
    if (isLang) {
      key = field + '_' + lang;
      const v = d[key];
      shown = (v !== undefined && v !== null && v !== '') ? v : (d[field + '_en'] ?? '');
      isMissing = es && !d[field + '_es'];
    } else {
      shown = d[field] ?? '';
    }
    const miss = (isMissing && edit) ? ' data-missing="1"' : '';
    const ed = edit ? ` data-block="${block.id}" data-field="${key}"${multi ? ' data-multi="1"' : ''}` : '';
    return `<${tag}${attrs ? ' ' + attrs : ''}${miss}${ed}>${esc(shown)}</${tag}>`;
  };
}

const MENU = [['Retreats', '/retreats'], ['Events', '/events'], ['Stay', '/stay'], ['About', '/about'], ['Contact', '/contact']];
const MENU_ES = { Retreats: 'Retiros', Events: 'Eventos', Stay: 'Alójate', About: 'Sobre nosotros', Contact: 'Contacto' };

function fmtDates(e) { return e.date_note || e.starts_on || ''; }

export async function renderPage(env, slug, { mode = 'live', lang = 'en', edit = false } = {}) {
  const page = await env.DB.prepare('SELECT * FROM pages WHERE slug = ?').bind(slug).first();
  if (!page) return null;
  const col = mode === 'draft' ? 'draft_json' : 'live_json';
  const { results: blocks } = await env.DB.prepare(`SELECT id, kind, sort, is_hidden, ${col} AS data FROM blocks WHERE page_slug = ? ORDER BY sort`).bind(slug).all();
  const { results: events } = await env.DB.prepare("SELECT * FROM events WHERE is_public = 1 AND COALESCE(status,'') NOT IN ('past','parked') ORDER BY COALESCE(starts_on,'9999') LIMIT 4").all();
  const es = lang === 'es';
  let body = '';
  for (const b of blocks) {
    if (b.is_hidden) continue;
    const d = b.data ? JSON.parse(b.data) : {};
    const T = makeT(b, d, lang, edit);
    if (b.kind === 'hero') {
      const p = photo(b, d, 'photo', 'photo_label');
      body += `<section class="hero">${p.open}${p.label}</div><div class="over" style="pointer-events:none">${T('h1', 'title', 'class="serif" style="pointer-events:auto"')}${T('p', 'sub', 'style="pointer-events:auto"')}<div style="display:flex;flex-wrap:wrap;gap:12px;pointer-events:auto"><a class="btn" href="/events">${T('span', 'btn1')}</a><a class="btn2" href="/retreats">${T('span', 'btn2')}</a></div></div></section><div class="band1"></div><div class="band2"></div>`;
    } else if (b.kind === 'intro') {
      body += `<section class="wrap" style="padding-bottom:32px;text-align:center">${T('p', 'eyebrow', 'class="eye" style="margin-bottom:12px"')}${T('h2', 'title', 'class="serif big"')}</section>`;
    } else if (b.kind === 'doors') {
      const links = ['/retreats', '/events', '/stay'];
      body += `<section class="wrap" style="padding-top:16px"><div class="doors">${[1, 2, 3].map((i) => { const p = photo(b, d, 'p' + i, 'p' + i + '_label', '', 'aspect-ratio:4/5;'); return `<a href="${links[i - 1]}" style="text-decoration:none;color:inherit;display:block">${p.open}${p.label}</div>${T('h3', 't' + i, 'class="serif"')}${T('p', 'x' + i)}</a>`; }).join('')}</div></section>`;
    } else if (b.kind === 'events') {
      body += `<section style="background:#fff"><div class="wrap" style="display:flex;flex-direction:column;gap:28px"><div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap">${T('h2', 'title', 'class="serif big"')}<a href="/events" style="font-weight:600">${T('span', 'link')}</a></div><div class="cards">${events.map((e) => `<a class="card" href="/events"><small>${esc(fmtDates(e))}</small><b>${esc(es && e.title_es ? e.title_es : e.title_en)}</b><span>${esc(es && e.summary_es ? e.summary_es : (e.summary_en || ''))}</span></a>`).join('')}</div>${edit ? '<p style="margin:0;font-size:13px;color:#4a4a42">These cards come from Events in the dashboard. Change dates and wording there.</p>' : ''}</div></section>`;
    } else if (b.kind === 'day') {
      const p = photo(b, d, 'photo', 'photo_label', '', 'aspect-ratio:4/5;');
      body += `<section class="wrap split">${p.open}${p.label}</div><div style="display:flex;flex-direction:column;gap:18px">${T('p', 'eyebrow', 'class="eye"')}${T('h2', 'title', 'class="serif big"')}${T('div', 'rows', 'class="rows"', true)}<a class="btn" href="/stay" style="align-self:flex-start">${T('span', 'btn')}</a></div></section>`;
    } else if (b.kind === 'figures') {
      body += `<section class="figs"><div class="g">${[1, 2, 3, 4].map((i) => `<div>${T('div', 'n' + i, 'class="n"')}${T('div', 'l' + i, 'style="font-size:15px"')}</div>`).join('')}</div></section>`;
    } else if (b.kind === 'quote') {
      body += `<section class="quote">${T('p', 'quote')}${T('div', 'who', 'style="font-size:15px;color:#4a4a42;margin-top:16px"')}</section>`;
    } else if (b.kind === 'cta') {
      const p = photo(b, d, 'photo', 'photo_label');
      body += `<section class="cta"><div class="split"><div class="txt">${T('p', 'eyebrow', 'class="eye" style="color:#191919"')}${T('h2', 'title', 'class="serif big"')}${T('p', 'text', 'style="font-size:18px;line-height:1.55;margin:0"')}<a class="btn" href="/retreats" style="align-self:flex-start">${T('span', 'btn')}</a></div>${p.open}${p.label}</div></div></section>`;
    }
  }
  if (!blocks.length) body = `<section class="wrap"><h1 class="serif big">${esc(page.title_en)}</h1><p>This page has not been built yet.</p></section>`;
  const menu = MENU.map(([t, h]) => `<a href="${h}">${esc(es ? MENU_ES[t] : t)}</a>`).join('');
  return `<!doctype html><html lang="${es ? 'es' : 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(page.title_en)} · Finca La Lola</title>${FONTS}<style>${SITE_CSS}${edit ? EDIT_CSS : ''}</style></head><body>
<header class="site"><a class="logo" href="/"><i></i><span>Finca La Lola</span></a><nav>${menu}</nav><div style="display:flex;align-items:center;gap:14px"><span style="font-size:14px;color:#4a4a42"><b style="color:#191919">${es ? 'ES' : 'EN'}</b></span><a class="btn" href="/stay" style="padding:12px 20px;font-size:15px">${es ? 'Reservar' : 'Book a stay'}</a></div></header>
${body}
<footer class="site"><div class="band1"></div><div class="band2"></div><div class="cols"><div style="display:flex;flex-direction:column;gap:10px"><span class="serif" style="font-size:22px;color:${R}">Finca La Lola</span><span>Venta Aguas Malas, A-7200<br>29315 Archidona, Málaga</span><a href="mailto:info@fincalalola.com">info@fincalalola.com</a></div><div style="display:flex;flex-direction:column;gap:8px"><b>${es ? 'Explora' : 'Explore'}</b>${menu}</div><div><b>${es ? 'Únete a la comunidad' : 'Join the community'}</b><p style="margin:8px 0 0">${es ? 'Noticias, fechas y un 10% de descuento al reservar directamente.' : 'News, dates and 10% off direct bookings.'}</p></div></div></footer>
${edit ? '<div id="toast"></div><div id="picker"><div class="box"><div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:18px">Choose a photo</b><button data-close="1" style="font:inherit;border:0;background:none;font-size:22px;cursor:pointer">×</button></div><div class="grid"></div><p style="font-size:13px;color:#4a4a42;margin:12px 0 0">Add new photos in the dashboard\'s Photo library.</p></div></div>' + editScript() : ''}
</body></html>`;
}
