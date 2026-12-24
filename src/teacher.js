// Events > Teacher proposals: a private page for one teacher and one event, with room for them to write their own sessions.
// The teacher's link only opens while it is switched on. Nothing is sent from here, and our costs and break-even are never on the page.
import { esc, html, redirect } from './lib.js';
import { backLink, dmy, pill } from './ui.js';
import { eventDates } from './events.js';
import { eventTabs } from './event-plans.js';
import { NEVER } from './ai.js';
import { contactOf, library, newToken, photoBox, PICK_DIALOG, PICK_JS, SAFE, shell } from './proposals.js';
import logo from '../public/logo-160.png';

const rows = async (env, sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results;
const one = (env, sql, ...b) => env.DB.prepare(sql).bind(...b).first();
const parse = (s, d) => { try { return JSON.parse(s) ?? d; } catch (e) { return d; } };
const str = (v, n = 1500) => String(v ?? '').replace(/\r/g, '').trim().slice(0, n);
const strs = (v, n = 30) => (Array.isArray(v) ? v : []).map((x) => str(x, 400)).filter(Boolean).slice(0, n);
const today = () => new Date().toISOString().slice(0, 10);
const euro = (n) => '€' + Number(n).toLocaleString('en-GB', { maximumFractionDigits: 2 });
const amount = (v) => { const s = String(v ?? '').replace(/[€\s]/g, '').replace(/,(?=\d{3}\b)/g, '').replace(',', '.'); return s && Number(s) >= 0 && Number(s) < 1e5 ? Number(s) : null; };
const HOME = '/admin/events/proposals';

// ---------- What a proposal holds. Only known fields are kept, from the page or from a file ----------
const cleanShared = (d) => ({ how_it_works: str(d.how_it_works), pay_status: str(d.pay_status, 300), pay_notes: strs(d.pay_notes), we_do: strs(d.we_do), you_do: strs(d.you_do), marketing_intro: str(d.marketing_intro), marketing_we: strs(d.marketing_we), marketing_you: strs(d.marketing_you), questions: strs(d.questions, 15), rain: str(d.rain), agree: strs(d.agree || d.for_jordan_to_agree) });
function clean(d) {
  const pay = d.pay || {}, seen = new Set(), objs = (v) => (Array.isArray(v) ? v : []).filter((x) => x && typeof x === 'object');
  return {
    title: str(d.title, 160), teacher: str(d.teacher, 120), when: str(d.when || d.date, 120), time: str(d.time, 60), places: str(d.places, 120), tickets: str(d.tickets, 160), opening: str(d.opening, 4000), hero: str(d.hero, 300), photo: str(d.photo, 300), photo_note: str(d.photo_note, 200),
    flow: objs(d.flow).slice(0, 30).map((x) => { let id = /^[a-z0-9]{1,12}$/.test(x.id || '') && !seen.has(x.id) ? x.id : 'n' + crypto.randomUUID().slice(0, 8); seen.add(id); return { id, time: str(x.time, 20), title: str(x.title, 120), text: str(x.text, 600), yours: !!(x.yours ?? x.teacher_fills), ideas: strs(x.ideas, 8) }; }).filter((x) => x.title || x.text),
    pay: { base: amount(pay.base), per_person: amount(pay.per_person), text: str(pay.text, 500), note: str(pay.note, 500), examples: (Array.isArray(pay.examples) ? pay.examples : []).map((n) => Math.round(Number(n))).filter((n) => n > 0 && n < 5000).slice(0, 6) },
    spaces: (Array.isArray(d.spaces) ? d.spaces : []).map((x) => (Array.isArray(x) ? { name: x[0], text: x[1] } : x || {})).slice(0, 6).map((x) => ({ name: str(x.name, 100), text: str(x.text, 500), photo: str(x.photo, 300) })).filter((x) => x.name),
    space_question: str(d.space_question, 200), we_extra: strs(d.we_extra), you_extra: strs(d.you_extra),
    marketing_when: (Array.isArray(d.marketing_when) ? d.marketing_when : []).filter(Array.isArray).slice(0, 8).map((x) => [str(x[0], 60), str(x[1], 200)]).filter((x) => x[1]),
    agree: strs(d.agree || (d.opening_check ? [d.opening_check] : [])),
  };
}
const read = (p) => clean(parse(p.data, {}));
const sharedRow = (env, lang) => one(env, 'SELECT * FROM teacher_proposals WHERE event_id = 0 AND lang = ?', lang);
// Once it's marked as sent, a page keeps the shared words it had that day.
async function wordsFor(env, p) { const kept = p.sent_on && parse(p.data, {}).shared, r = kept ? null : await sharedRow(env, p.lang); return cleanShared(kept || (r ? parse(r.data, {}) : {})); }
const photosOf = (d) => [...new Set([d.hero, d.photo, ...d.spaces.map((s) => s.photo)].filter(Boolean))];

// ---------- The teacher's page ----------
const T = {
  en: { hi: (n) => (n ? `Hi ${n},` : 'Hello,'), end: 'Here is a first idea of how it could work. Nothing is fixed, and there’s space for you to add your sessions.', date: 'Date', agree: 'to agree', time: 'Time', places: 'Places', tickets: 'Tickets', flow: 'The flow of the day', yours: 'The parts with a yellow border are for you to fill.', ideas: 'Some loose ideas.', tap: 'Tap one to add it, or write your own.', idea: 'Your idea for this part', spaces: 'Where it could happen', pay: 'How the pay could work', earn: 'What you’d earn', people: 'people', payQ: 'Does this feel right to you?', each: 'What we each do', you: 'You', fill: 'How we fill it', we: 'We will', could: 'You could', ask: 'A few things to ask you', more: 'Anything else you’d like to add or change?', like: 'Like the sound of it?', next: 'Fill in as much or as little as you like, then save it for Jordan to read. Or just call for a chat.', nextPrint: 'Send us your ideas by email or WhatsApp, or just call for a chat.', save: 'Save my ideas', saved: 'Saved. Jordan can read it now, and you can come back and change it.', unsaved: 'You have changes to save.', call: 'Message us on WhatsApp', mail: 'Send an email', print: 'Save as PDF', full: 'That was too long to save. Please shorten it and try again.', you_photo: 'A photo of you' },
  es: { hi: (n) => (n ? `Hola, ${n}:` : 'Hola:'), end: 'Esta es una primera idea de cómo podría funcionar. No hay nada cerrado, y tienes espacio para añadir tus sesiones.', date: 'Fecha', agree: 'por acordar', time: 'Horario', places: 'Plazas', tickets: 'Entradas', flow: 'Cómo sería el día', yours: 'Las partes con borde amarillo son para ti.', ideas: 'Algunas ideas sueltas.', tap: 'Toca una para añadirla, o escribe la tuya.', idea: 'Tu idea para esta parte', spaces: 'Dónde podría ser', pay: 'Cómo podría ser el pago', earn: 'Lo que ganarías', people: 'personas', payQ: '¿Te parece bien?', each: 'Qué hacemos cada parte', you: 'Tú', fill: 'Cómo llenamos el día', we: 'Nosotros', could: 'Tú podrías', ask: 'Algunas preguntas para ti', more: '¿Quieres añadir o cambiar algo más?', like: '¿Te gusta la idea?', next: 'Rellena lo que quieras y guárdalo para que Jordan lo lea. O llámanos y hablamos.', nextPrint: 'Mándanos tus ideas por correo o WhatsApp, o llámanos y hablamos.', save: 'Guardar mis ideas', saved: 'Guardado. Jordan ya puede leerlo, y puedes volver para cambiarlo.', unsaved: 'Tienes cambios sin guardar.', call: 'Escríbenos por WhatsApp', mail: 'Enviar un correo', print: 'Guardar como PDF', full: 'Es demasiado largo para guardarlo. Acórtalo un poco y prueba otra vez.', you_photo: 'Una foto tuya' },
};
const PAGE = `<style>h3{font-size:19px}.lead2{max-width:680px}.flow{list-style:none;margin:26px 0 0;padding:0}.flow>li{display:grid;grid-template-columns:76px minmax(0,1fr);gap:16px;padding:18px;border-top:1px solid #ddd3b4}.flow p{margin:0}.flow time{font-weight:700;color:#A73E46;font-size:19px}.flow>.you{background:#fff;border:2px solid #F0A33A;border-radius:14px;padding:22px 18px;margin:12px 0}.flow>.you+li{border-top:0}.flow>.you+.you{border-top:2px solid #F0A33A}
.tap{font-size:15px;margin:14px 0 8px!important}.ideas{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px}.ideas button{font:600 15px/1.35 Figtree,sans-serif;min-height:44px;background:#F5EEDB;color:#191919;border:1px solid #ddd3b4;border-radius:22px;padding:9px 16px;text-align:left;cursor:pointer}
form label{display:block;font-weight:600;margin-bottom:6px}textarea{width:100%;font:16px/1.5 Figtree,sans-serif;color:#191919;background:#FBF8EF;border:1px solid #b9ad84;border-radius:10px;padding:12px;resize:vertical}section:not(.alt) textarea{background:#fff}:focus-visible{outline:3px solid #F0A33A;outline-offset:2px}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:20px;margin:22px 0}.cards figure{margin:0;background:#fff;border-radius:14px;overflow:hidden;border-bottom:5px solid #F0A33A}.cards img{width:100%;aspect-ratio:3/2;object-fit:cover}.cards figcaption{padding:16px 18px}.cards p{margin:0;font-size:16px;color:#444}
.tag{display:inline-block;background:#F0A33A;color:#191919;font-weight:600;font-size:15px;border-radius:6px;padding:4px 12px;margin-bottom:14px}.bar{display:flex;gap:10px;align-items:center;margin:10px 0}.bar span{flex:0 0 96px}.bar i{height:30px;background:#A73E46;border-radius:0 6px 6px 0}
ul.dots{padding-left:20px;margin:10px 0 0}.dots li{margin:8px 0}.dots li::marker{color:#A73E46}.pic{margin:0}.pic img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:14px}.pic figcaption{font-size:15px;margin-top:8px}
.when{list-style:none;padding:0;margin:30px 0 0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,175px),1fr));gap:16px}.when li{border-top:4px solid #F0A33A;padding-top:10px}.when b{display:block;color:#A73E46}.qq{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,400px),1fr));gap:20px 28px;align-items:end}.qq>:last-child{grid-column:1/-1}
.ok{background:#dfe7d8;color:#191919;padding:14px 0;font-weight:600;text-align:center}.ok.bad{background:#f3d6d8}.go #dirty{min-height:26px;margin:14px auto 0}.bt:disabled{opacity:.6;cursor:default}.onlyprint{display:none}
@media(max-width:560px){.flow>li{grid-template-columns:minmax(0,1fr);gap:4px;padding:16px 4px}.flow>.you{padding:18px 14px}}
@media print{.go{padding:9px 0!important}.go h2{display:none}.go p{margin:0 auto}footer{padding:7px 0;font-size:11px}.qq{gap:6px 14px!important}h3{font-size:14px}.lead2,.flow p{margin-bottom:0}.big{font-size:13px}section{padding:14px 0}.onlyprint{display:block}.flow>li{padding:7px 10px;grid-template-columns:54px minmax(0,1fr);break-inside:avoid}.flow{margin-top:10px}.flow>.you{padding:10px;margin:6px 0}.flow time{font-size:13px}.tap{font-size:11px;margin:6px 0 4px!important}.ideas{gap:5px;margin-bottom:7px}.ideas button{font-size:11px;min-height:0;padding:3px 9px}textarea{font-size:12px;height:42px!important;padding:6px;border-radius:6px}form label{font-size:12px;margin-bottom:3px}.cards{grid-template-columns:repeat(3,1fr);gap:10px;margin:10px 0}.cards figure,.when li,.qq>div,.pic,.bar{break-inside:avoid}.cards figcaption{padding:8px 10px}.cards p,.pic figcaption,.tag{font-size:11px}.bar{margin:5px 0}.bar i{height:16px}.bar span{flex-basis:66px}.dots li{margin:3px 0}.when{grid-template-columns:repeat(5,1fr);gap:8px;margin-top:14px}.qq{grid-template-columns:1fr 1fr;gap:9px 14px}.pic img{aspect-ratio:4/3}.two{grid-template-columns:minmax(0,1.3fr) minmax(0,1fr)}.two.half{grid-template-columns:1fr 1fr}}</style>`;
// Every box they can write in: [what it's called when saved, the words above it].
const boxes = (d, sh, W) => [...d.flow.filter((x) => x.yours).map((x) => ['f:' + x.id, [x.time, x.title].filter(Boolean).join(' ')]), ...(d.space_question ? [['space', d.space_question]] : []), ['pay', W.payQ], ...sh.questions.map((q) => ['q:' + q, q]), ['more', W.more]];
function teacherPage(d, sh, lang, { pic, contact, mark, answers, action = '', msg = '' }) {
  const W = T[lang], first = d.teacher.split(/\s+/)[0], dots = (L) => (L.length ? `<ul class="dots">${L.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''), fact = (l, v) => (v ? `<div><dt>${l}</dt><dd>${esc(v)}</dd></div>` : ''), img = (k, alt) => (k ? `<img src="${esc(pic(k))}" alt="${esc(alt)}">` : '');
  let n = 0; const box = (key, l, r = 2) => { n += 1; return `<label for="b${n}">${esc(l)}</label><textarea id="b${n}" name="${esc(key)}" rows="${r}" maxlength="3000">${esc((answers[key] || {}).a || '')}</textarea>`; };
  const earn = d.pay.base === null && d.pay.per_person === null ? [] : d.pay.examples.map((k) => [k, (d.pay.base || 0) + (d.pay.per_person || 0) * k]), top = Math.max(1, ...earn.map((x) => x[1]));
  const phone = String(contact.phone || '').replace(/[^+\d]/g, '').replace(/^\+/, ''), we = [...sh.we_do, ...d.we_extra], you = [...sh.you_do, ...d.you_extra], subject = encodeURIComponent(d.title);
  const parts = [
    `<div class="two"><div class="letter">${esc([W.hi(first), d.opening, W.end, 'Jordan'].filter(Boolean).join('\n\n'))}</div><dl class="facts">${fact(W.date, d.when && `${d.when}, ${W.agree}`)}${fact(W.time, d.time)}${fact(W.places, d.places)}${fact(W.tickets, d.tickets)}</dl></div>`,
    d.flow.length && `<h2>${W.flow}</h2><p class="lead2">${esc(sh.how_it_works)}${d.flow.some((x) => x.yours) ? ` ${W.yours}` : ''}</p><ol class="flow">${d.flow.map((x) => `<li${x.yours ? ' class="you"' : ''}><time>${esc(x.time)}</time><div><h3>${esc(x.title)}</h3>${x.text ? `<p>${esc(x.text)}</p>` : ''}${x.yours ? `${x.ideas.length ? `<p class="tap">${W.ideas} <span class="noprint">${W.tap}</span></p><div class="ideas">${x.ideas.map((i) => `<button type="button" data-idea>${esc(i)}</button>`).join('')}</div>` : '<div style="height:12px"></div>'}${box('f:' + x.id, W.idea)}` : ''}</div></li>`).join('')}</ol>`,
    (d.spaces.length || sh.rain) && `<h2>${W.spaces}</h2>${sh.rain ? `<p class="lead2">${esc(sh.rain)}</p>` : ''}<div class="cards">${d.spaces.map((s) => `<figure>${img(s.photo, s.name)}<figcaption><h3>${esc(s.name)}</h3><p>${esc(s.text)}</p></figcaption></figure>`).join('')}</div>${d.space_question ? `<div>${box('space', d.space_question)}</div>` : ''}`,
    `<div class="two half"><div><h2>${W.pay}</h2>${sh.pay_status ? `<p class="tag">${esc(sh.pay_status)}</p>` : ''}${d.pay.text ? `<p class="big">${esc(d.pay.text)}</p>` : ''}${d.pay.note ? `<p>${esc(d.pay.note)}</p>` : ''}${dots(sh.pay_notes)}</div><div>${earn.length ? `<h3>${W.earn}</h3>${earn.map(([k, v]) => `<div class="bar"><span>${k} ${W.people}</span><i style="width:${Math.max(2, Math.round((v / top) * 58))}%"></i><b>${euro(v)}</b></div>`).join('')}<div style="height:14px"></div>` : ''}${box('pay', W.payQ, 3)}</div></div>`,
    (we.length || you.length) && `<h2>${W.each}</h2><div class="two half"><div><h3>Finca La Lola</h3>${dots(we)}</div><div><h3>${W.you}</h3>${dots(you)}</div></div>`,
    (sh.marketing_intro || sh.marketing_we.length || d.marketing_when.length) && `<div class="${d.photo ? 'two half' : ''}"><div><h2>${W.fill}</h2>${sh.marketing_intro ? `<p class="lead2">${esc(sh.marketing_intro)}</p>` : ''}<div class="${d.photo ? '' : 'two half'}"><div>${sh.marketing_we.length ? `<h3>${W.we}</h3>${dots(sh.marketing_we)}` : ''}</div><div${d.photo ? ' style="margin-top:20px"' : ''}>${sh.marketing_you.length ? `<h3>${W.could}</h3>${dots(sh.marketing_you)}` : ''}</div></div></div>${d.photo ? `<figure class="pic">${img(d.photo, W.you_photo)}${d.photo_note ? `<figcaption>${esc(d.photo_note)}</figcaption>` : ''}</figure>` : ''}</div>${d.marketing_when.length ? `<ol class="when">${d.marketing_when.map(([a, b]) => `<li><b>${esc(a)}</b>${esc(b)}</li>`).join('')}</ol>` : ''}`,
    `<h2>${W.ask}</h2><div class="qq">${sh.questions.map((q) => `<div>${box('q:' + q, q)}</div>`).join('')}<div>${box('more', W.more, 3)}</div></div>`,
  ].filter(Boolean);
  return shell(lang, d.title, `${PAGE}<header><div class="w logo"><img src="${esc(mark)}" alt="">Finca La Lola</div></header>${msg ? `<div class="ok noprint${msg === 'full' ? ' bad' : ''}" role="status"><div class="w">${W[msg]}</div></div>` : ''}<div class="hero"${d.hero ? ` style="background-image:url('${esc(pic(d.hero))}')"` : ''}><div><div class="w"><h1>${esc(d.title)}</h1><p>${esc([d.when, d.time].filter(Boolean).join(', '))}</p></div></div></div><div class="band"></div>
<main><form id="tp" method="post" action="${esc(action)}">${parts.map((p, i) => `<section${i % 2 ? ' class="alt"' : ''}><div class="w">${p}</div></section>`).join('')}<section class="go"><div class="w"><h2>${W.like}</h2><p class="noprint">${W.next}</p><p class="onlyprint">${W.nextPrint}</p><div class="noprint"><button class="bt"${action ? '' : ' disabled title="This works from the teacher’s own link"'}>${W.save}</button>${phone ? `<a class="bt q" href="https://wa.me/${esc(phone)}">${W.call}</a>` : `<a class="bt q" href="mailto:${esc(contact.email)}?subject=${subject}">${W.mail}</a>`}<button class="bt q" type="button" id="pdf">${W.print}</button><p id="dirty" role="status" data-say="${W.unsaved}"></p></div></div></section></form></main>
<footer><div class="w">Finca La Lola · ${esc(contact.address)}<br>${esc(contact.email)} · ${esc(contact.phone)}</div></footer><script>${PAGE_JS}</script>`, mark);
}
// Runs in the browser. No backticks or dollar-braces in here. A copy of unsaved writing stays on their own device until it's saved.
const PAGE_JS = String.raw`(function(){var f=document.getElementById('tp'),live=!!f.getAttribute('action'),K='lola-ideas-'+location.pathname,T=[].slice.call(f.querySelectorAll('textarea')),say=document.getElementById('dirty'),dirty=false;
function store(v){try{v?localStorage.setItem(K,JSON.stringify(v)):localStorage.removeItem(K)}catch(e){}}
function touch(){dirty=live;if(!live)return;say.textContent=say.dataset.say;var v={};T.forEach(function(t){v[t.name]=t.value});store(v)}
if(live){if(/[?&]saved=1/.test(location.search))store(null);else{try{var v=JSON.parse(localStorage.getItem(K)||'null');if(v){T.forEach(function(t){if(typeof v[t.name]==='string'&&v[t.name]!==t.value){t.value=v[t.name];dirty=true}});if(dirty)say.textContent=say.dataset.say}}catch(e){}}}
f.addEventListener('input',touch);f.addEventListener('submit',function(){dirty=false});addEventListener('beforeunload',function(e){if(dirty)e.preventDefault()});
f.addEventListener('click',function(e){var b=e.target.closest('[data-idea]');if(!b)return;var t=b.closest('li').querySelector('textarea'),x=b.textContent;if(t.value.indexOf(x)<0)t.value=(t.value.trim()?t.value.replace(/\s+$/,'')+'\n':'')+x;touch()});
document.getElementById('pdf').addEventListener('click',function(){print()})})();`;

// The teacher's link: /proposal/t/<token>, and its own photos under it. The same Cloudflare rule as guest proposals covers it.
export async function publicTeacher(env, url, request) {
  const [, , , token, kind, n] = url.pathname.split('/'), method = request.method, p = /^[\w-]{32}$/.test(token || '') ? await one(env, 'SELECT * FROM teacher_proposals WHERE token = ? AND shared = 1 AND event_id > 0', token) : null;
  if (!p) return html(shell('en', 'This page isn’t available', '<section><div class="w"><h1 style="font-size:40px">This page isn’t available</h1><p style="margin-top:16px">The link may have been switched off. Please ask us for a new one.</p><p>Esta página no está disponible. Pídenos un enlace nuevo.</p></div></section>'), 404, SAFE);
  const d = read(p), at = `/proposal/t/${p.token}`;
  if (method === 'POST' && !kind) {
    if (!(Number(request.headers.get('content-length')) <= 120000)) return redirect(at + '?saved=full');
    const f = await request.formData(), sh = await wordsFor(env, p), a = parse(p.answers, {});
    for (const [k, l] of boxes(d, sh, T[p.lang])) { if (!f.has(k)) continue; const v = str(f.get(k), 3000); if (v) a[k] = { q: l, a: v }; else delete a[k]; }
    await env.DB.prepare("UPDATE teacher_proposals SET answers = ?, answered_at = datetime('now') WHERE id = ?").bind(JSON.stringify(a), p.id).run();
    return redirect(at + '?saved=1');
  }
  if (!['GET', 'HEAD'].includes(method)) return new Response('Not found', { status: 404 });
  const pics = photosOf(d);
  if (kind === 'photo') {
    const key = /^\d+$/.test(n || '') ? pics[Number(n)] : null, obj = key && !key.startsWith('private/') ? await env.MEDIA.get(key) : null;
    return obj ? new Response(obj.body, { headers: { ...SAFE, 'content-type': obj.httpMetadata?.contentType || 'image/jpeg', 'cache-control': 'private, max-age=86400' } }) : new Response('Not found', { status: 404 });
  }
  if (kind === 'logo') return new Response(logo, { headers: { 'content-type': 'image/png', 'cache-control': 'private, max-age=86400' } });
  if (kind) return new Response('Not found', { status: 404 });
  const s = url.searchParams.get('saved');
  if (method === 'GET' && !s) await env.DB.prepare("UPDATE teacher_proposals SET opens = opens + 1, opened_at = datetime('now') WHERE id = ?").bind(p.id).run();
  return html(teacherPage(d, await wordsFor(env, p), p.lang, { pic: (k) => `${at}/photo/${pics.indexOf(k)}`, contact: await contactOf(env), mark: at + '/logo', answers: parse(p.answers, {}), action: at, msg: s === '1' ? 'saved' : s === 'full' ? 'full' : '' }), 200, SAFE);
}

// ---------- In Backstage ----------
const isNew = (p) => !!p.answered_at && (!p.seen_at || p.answered_at > p.seen_at);
export const wroteCount = async (env) => (await one(env, 'SELECT count(*) AS n FROM teacher_proposals WHERE event_id > 0 AND answered_at IS NOT NULL AND (seen_at IS NULL OR answered_at > seen_at)')).n;
const state = (p) => (isNew(p) ? pill('act', 'New ideas to read') : p.answered_at ? pill('good', 'They’ve written') : p.sent_on ? pill('good', `Sent ${dmy(p.sent_on)}`) : pill('wait', 'Draft'));
const add = async (env, eid, lang, d) => (await env.DB.prepare('INSERT INTO teacher_proposals (event_id, lang, token, data) VALUES (?, ?, ?, ?)').bind(eid, lang, newToken(), JSON.stringify(d)).run()).meta.last_row_id;
const low = (s) => String(s || '').trim().toLowerCase();
const longDate = (s) => new Date(s + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).replace(',', '');
// Photos come from Facilities, by the name of the space.
function withPhotos(d, lib, e) {
  const bare = (s) => low(s).replace(/^(el|la|the)\s+/, ''), find = (n) => (lib.spaces.find((s) => bare(s.name_en) === bare(n)) || {}).pic || '';
  d.spaces = d.spaces.map((s) => ({ ...s, photo: s.photo || find(s.name) }));
  d.hero = d.hero || (e && e.photo) || (d.spaces.find((s) => s.photo) || {}).photo || '';
  return d;
}
// Started from the event's plan: the timetable, places, tickets and spaces. Costs, pay and break-even stay behind.
async function fromPlan(env, e) {
  const r = await one(env, 'SELECT data FROM event_plans WHERE key = ?', String(e.id)), p = r ? parse(r.data, {}) : {}, who = (p.people || []).find((x) => x.name && /teach|lead|host/i.test(x.role)) || {}, tt = p.timetable || [], times = tt.map((x) => x.time).filter(Boolean), lib = await library(env);
  return withPhotos(clean({ title: who.name ? `${e.title_en} with ${who.name.split(/\s+/)[0]}` : e.title_en, teacher: who.name, when: e.starts_on && (!e.ends_on || e.ends_on === e.starts_on) ? longDate(e.starts_on) : eventDates(e), time: times.length > 1 ? `${times[0]} to ${times[times.length - 1]}` : times[0], places: p.places ? `Up to ${p.places} people` : '', tickets: (p.tickets || []).filter((t) => t.price).map((t) => `${euro(t.price)} ${t.name.toLowerCase()}`).join(', '), opening: p.feel, flow: tt.map((x) => ({ time: x.time, title: x.what, yours: !!(x.who && who.name && low(who.name).startsWith(low(x.who).split(' ')[0])) })), spaces: lib.spaces.filter((s) => low(p.spaces).includes(low(s.name_en))).map((s) => ({ name: s.name_en, text: s.description_en })) }), lib, e);
}

const lines = (s) => String(s || '').split('\n').map((x) => x.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean);
function fromForm(f, lib, old) {
  const g = (k) => f.getAll(k).map(String), one1 = (k) => f.get(k) || '', known = new Set([...lib.media.map((m) => m.r2_key), ...photosOf(old)]), pic = (v) => (known.has(v) ? v : ''), yours = new Set(g('w_yours')), [id, tm, tx, idea, sx, sp] = ['w_id', 'w_time', 'w_text', 'w_ideas', 's_text', 's_photo'].map(g);
  return clean({ ...Object.fromEntries(['title', 'teacher', 'when', 'time', 'places', 'tickets', 'opening', 'photo_note', 'space_question'].map((k) => [k, one1(k)])), hero: pic(one1('hero')), photo: pic(one1('photo')),
    flow: g('w_title').map((t, i) => ({ id: id[i], time: tm[i], title: t, text: tx[i], yours: yours.has(String(i)), ideas: lines(idea[i]) })), pay: { base: one1('pay_base'), per_person: one1('pay_per'), text: one1('pay_text'), note: one1('pay_note'), examples: one1('pay_examples').split(/[\s,;]+/) },
    spaces: g('s_name').map((n, i) => ({ name: n, text: sx[i], photo: pic(sp[i]) })), we_extra: lines(one1('we_extra')), you_extra: lines(one1('you_extra')), marketing_when: lines(one1('marketing_when')).map((x) => { const i = x.indexOf(':'); return i > 0 ? [x.slice(0, i), x.slice(i + 1)] : ['', x]; }), agree: lines(one1('agree')) });
}
const sharedFromForm = (f) => cleanShared(Object.fromEntries(SHARED.map(([k, , many]) => [k, many ? lines(f.get(k)) : f.get(k)])));
// [name, what it's called, one on each line]
const SHARED = [['how_it_works', 'How it works, above the flow of the day'], ['rain', 'If it rains'], ['pay_status', 'Label on the pay'], ['pay_notes', 'Notes about pay', 1], ['we_do', 'What we do', 1], ['you_do', 'What the teacher does', 1], ['marketing_intro', 'How we fill it, first lines'], ['marketing_we', 'Marketing: what we do', 1], ['marketing_you', 'Marketing: what they could do', 1], ['questions', 'Questions to ask them', 1], ['agree', 'For you only: things to agree before sending', 1]];

function checks(d, sh, p, e) {
  const words = JSON.stringify([d, sh.how_it_works, sh.pay_notes, sh.we_do, sh.you_do]).replace(/"agree":\[.*?\]/, ''), bare = d.spaces.filter((s) => !s.photo).map((s) => s.name), day = e.starts_on ? longDate(e.starts_on).split(' ').slice(1, 3).join(' ') : '';
  return [!d.teacher && 'There’s no teacher’s name yet, so the letter starts “Hello”.', !d.opening && 'The opening is empty.', !sh.we_do.length && !sh.you_do.length && `The words every proposal shares are empty. <a href="${HOME}/shared?lang=${p.lang}">Fill them in</a>, or load the file from the Events chat.`, p.lang === 'en' && day && d.when && !d.when.includes(day) && `The page says ${esc(d.when)}, but the event is on ${esc(eventDates(e))}.`, !d.flow.some((x) => x.yours) && 'None of the day is marked as theirs to fill.', !d.pay.text && 'There’s nothing about pay.', !d.hero && 'There’s no main photo.', bare.length && `No photo yet for ${esc(bare.join(', '))}.`, /\[[^\]"{}]+[a-z][^\]"{}]*\]/i.test([d.opening, d.pay.text, d.pay.note].join(' ')) && 'There’s still something in [square brackets] to fill in.', NEVER.test(words) && 'It mentions something we don’t promise: air conditioning or the Yoga Barn.', /break.?even|our (costs|margin|profit)/i.test(words) && 'It mentions our costs or break-even. Teachers will read this.', /still to come|coming soon|\bplanned\b/i.test(words) && 'It mentions something that isn’t finished yet. Check you’re happy to say so.'].filter(Boolean);
}
const CSS = `<style>.pw{display:grid;grid-template-columns:minmax(0,1fr) 410px;gap:22px;align-items:start}.pv{position:sticky;top:16px}.pv iframe{width:100%;height:calc(100vh - 110px);min-height:480px;border:1px solid #d9d2b0;border-radius:14px;background:#FBF8EF}.ef textarea{line-height:1.5}.chk{margin:0;padding-left:20px;font-size:14px;line-height:1.6}
.pps{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:14px}.pp{display:flex;flex-direction:column;gap:6px;font-size:13px}.pp i{display:block;aspect-ratio:3/2;border-radius:8px;background:#e6dcc0 center/cover}.pp .btn2{font-size:12px;padding:5px 9px}.wr{border:1px solid #e6e0c8;border-radius:12px;padding:12px;display:grid;grid-template-columns:90px minmax(0,1fr);gap:8px}.wr>:nth-child(n+4){grid-column:1/-1}.wr .pick{justify-self:start}
#ppick{border:0;border-radius:14px;padding:18px;width:min(820px,94vw);max-height:84vh}#ppick::backdrop{background:rgba(25,25,25,.55)}#ppick .g{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;margin-top:12px}#ppick .g button{aspect-ratio:3/2;border:0;border-radius:8px;background:#e6dcc0 center/cover;cursor:pointer;font-size:0}#ppick .g button:focus-visible{outline:3px solid #F0A33A}
.said{margin:0;display:grid;gap:14px}.said dt{font-size:13px;font-weight:700;color:#3B4E3E}.said dd{margin:3px 0 0;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.5}.side2{display:flex;flex-direction:column;gap:18px;min-width:0}@media(max-width:1100px){.pw{grid-template-columns:minmax(0,1fr)}.pv{position:static}.pv iframe{height:640px}}</style>`;
const MORE_JS = String.raw`document.addEventListener('click',function(e){var b=e.target.closest('[data-more]');if(!b)return;var box=document.getElementById(b.dataset.more),n=box.lastElementChild.cloneNode(true);n.querySelectorAll('input,textarea').forEach(function(x){if(x.type==='checkbox'){x.checked=false;x.value=Number(x.value)+1}else x.value=''});box.appendChild(n);n.querySelector('input:not([type=hidden])').focus()});`;

async function editPage(env, p, e, url, email, layout, css) {
  const d = read(p), sh = await wordsFor(env, p), at = `${HOME}/${p.id}`, sent = !!p.sent_on, link = `${url.origin}/proposal/t/${p.token}`, msg = url.searchParams.get('msg'), a = parse(p.answers, {}), fresh = isNew(p), others = await rows(env, 'SELECT id, data, lang FROM teacher_proposals WHERE event_id = ? AND id <> ? ORDER BY id', p.event_id, p.id);
  if (fresh) await env.DB.prepare('UPDATE teacher_proposals SET seen_at = answered_at WHERE id = ?').bind(p.id).run();
  const act = (v, l, cls = 'btn2') => `<form method="post" action="${at}" style="margin:0"><input type="hidden" name="do" value="${v}"><button class="${cls}">${l}</button></form>`, f = (l, k, v = d[k], more = '') => `<label>${l}<input name="${k}" value="${esc(v ?? '')}"${more}></label>`, area = (l, k, v = d[k], n = 3) => `<label class="w">${l}<textarea name="${k}" rows="${n}">${esc(Array.isArray(v) ? v.join('\n') : v)}</textarea></label>`;
  const flowRow = (x, i) => `<div class="wr"><input type="hidden" name="w_id" value="${esc(x.id || '')}"><input name="w_time" value="${esc(x.time || '')}" aria-label="Time" placeholder="Time"><input name="w_title" value="${esc(x.title || '')}" aria-label="What happens" placeholder="What happens"><textarea name="w_text" rows="2" aria-label="More about it" placeholder="More about it">${esc(x.text || '')}</textarea><label class="pick"><input type="checkbox" name="w_yours" value="${i}"${x.yours ? ' checked' : ''}>Theirs to fill</label><textarea name="w_ideas" rows="2" aria-label="Loose ideas, one on each line" placeholder="Loose ideas for them, one on each line">${esc((x.ideas || []).join('\n'))}</textarea></div>`;
  const spaceRow = (s) => photoBox('s_photo', s.photo, s.name || 'a new space', `<input name="s_name" value="${esc(s.name || '')}" aria-label="Space" placeholder="Add a space">`).replace(/<\/div>$/, `<textarea name="s_text" rows="3" aria-label="About it" placeholder="About it">${esc(s.text || '')}</textarea></div>`);
  const form = `<form class="ef" id="pform" method="post" action="${at}"><input type="hidden" name="do" value="save">
<fieldset><legend>Who and when</legend>${f('Heading', 'title', d.title, ' required')}${f('Teacher', 'teacher')}${f('Date, in words', 'when')}${f('Time', 'time')}${f('Places', 'places')}${f('Tickets', 'tickets')}</fieldset>
<fieldset><legend>The letter</legend>${area('Your opening. The page adds the greeting, a last line and your name.', 'opening', d.opening, 5)}</fieldset>
<fieldset><legend>Photos</legend><div class="w pps">${photoBox('hero', d.hero, 'main photo', '<b>Main photo</b>')}${photoBox('photo', d.photo, 'the teacher', '<b>The teacher</b>')}</div>${f('Words under the teacher’s photo', 'photo_note')}</fieldset>
<fieldset><legend>The flow of the day</legend><div class="w" id="flowrows" style="display:grid;gap:12px">${[...d.flow, {}].map(flowRow).join('')}</div><div class="w"><button class="btn2 i i-plus" type="button" data-more="flowrows">Add a part</button></div></fieldset>
<fieldset><legend>Spaces</legend><div class="w pps">${[...d.spaces, ...(d.spaces.length < 6 ? [{}] : [])].map(spaceRow).join('')}</div>${area('Question about the space', 'space_question', d.space_question, 1)}</fieldset>
<fieldset><legend>Pay</legend>${f('Set amount, €', 'pay_base', d.pay.base, ' inputmode="decimal"')}${f('For each person, €', 'pay_per', d.pay.per_person, ' inputmode="decimal"')}${f('Show examples for this many people', 'pay_examples', d.pay.examples.join(', '))}<p class="w enote">The amounts draw the “What you’d earn” bars. Leave both empty if it’s still to talk about.</p>${area('In words', 'pay_text', d.pay.text, 2)}${area('Still to settle with them', 'pay_note', d.pay.note, 2)}</fieldset>
<fieldset><legend>Just for this day, one on each line</legend>${area('We also do', 'we_extra', d.we_extra, 2)}${area('They also do', 'you_extra', d.you_extra, 2)}${area('Dates, written like “By 22 January: we agree the pay”', 'marketing_when', d.marketing_when.map((x) => x.filter(Boolean).join(': ')), 5)}${area('For you only: things to check before sending', 'agree', d.agree, 2)}</fieldset>
<div class="ebar"><button class="btn">Save and update the preview</button><span role="status" id="pdirty" style="font-size:13px"></span></div></form>`;
  const todo = sent ? [] : checks(d, sh, p, e), mine = [...d.agree, ...sh.agree], wrote = Object.values(a);
  const said = `<section class="panel"><h2 style="margin:0 0 10px">What they wrote</h2>${fresh ? `<p style="margin:0 0 8px">${pill('act', 'New')}</p>` : ''}${wrote.length ? `<p class="lead">Last saved ${dmy(p.answered_at)}.</p><dl class="said">${wrote.map((x) => `<div><dt>${esc(x.q)}</dt><dd>${esc(x.a)}</dd></div>`).join('')}</dl>` : '<p class="lead" style="margin:0">Nothing yet. Whatever they save on their page shows here.</p>'}</section>`;
  const share = `<section class="panel"><h2 style="margin:0 0 10px">Sending it</h2>${p.shared ? `<p class="lead">The link is on, so anyone who has it can open this page and write on it. Try it in a private window before you send it. ${p.opens ? `Opened ${p.opens} ${p.opens === 1 ? 'time' : 'times'}, last on ${dmy(p.opened_at)}.` : 'Not opened yet.'}</p><div class="ebar"><input id="plink" readonly value="${esc(link)}" aria-label="The teacher’s link" style="flex:1 1 260px"><button class="btn2 i i-copy" type="button" id="pcopy">Copy</button>${act('off', 'Switch the link off')}</div>` : `<p class="lead">The teacher’s link is off. You can switch it on here, or open the full page and press Save as PDF to attach it to an email.</p><div class="ebar">${act('on', 'Switch the link on')}</div>`}
<div class="ebar" style="margin-top:14px">${sent ? act('unlock', 'Make changes') : act('sent', 'I’ve sent it', 'btn')}<span style="font-size:13px">${sent ? 'Locked, so it stays as they saw it. If you change it, tell them.' : 'Locks the page so it stays as they saw it.'}</span></div></section>`;
  return layout(d.title || e.title_en, 'teacher_proposals', email, `<style>${css}</style>${CSS}${backLink(HOME, 'All teacher proposals')}${eventTabs(e.id, 'proposal')}
<div class="top"><div><h1>${esc(d.title || e.title_en)}</h1><p class="lead">${state(p)} For ${esc(d.teacher || 'a teacher you haven’t chosen yet')}${p.lang === 'es' ? ', in Spanish' : ''}.${others.length ? ` Also for this event: ${others.map((o) => `<a href="${HOME}/${o.id}">${esc(parse(o.data, {}).teacher || 'no name yet')}${o.lang !== p.lang ? ` (${o.lang === 'es' ? 'Spanish' : 'English'})` : ''}</a>`).join(', ')}.` : ''}</p></div><div class="ebar">${p.before && !sent ? act('undo', 'Undo the last change') : ''}<a class="btn2 i i-out" href="${at}/preview" target="_blank" rel="noopener">See the full page</a></div></div>
${msg ? `<div class="note" role="status" style="background:#dfe7d8">${esc(msg)}</div>` : ''}
${todo.length || (!sent && mine.length) ? `<div class="note">${mine.length && !sent ? `<b>Agree these yourself first.</b> The page suggests them, and the teacher doesn’t see this list.<ul class="chk">${mine.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${todo.length ? `<b${mine.length ? ' style="display:block;margin-top:10px"' : ''}>Check before you send it</b><ul class="chk">${todo.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}</div>` : ''}
<div class="pw"><div class="side2">${wrote.length || p.shared ? said : ''}${sent ? '' : form}${share}${sent ? '' : `<p style="margin:0;font-size:14px">The rest of the page uses <a href="${HOME}/shared?lang=${p.lang}">words every proposal shares</a>.</p>`}<details><summary style="cursor:pointer;font-size:13px">Make another for this event, or delete this one</summary><div class="ebar" style="margin-top:10px">${act('copy', 'Copy it for another teacher')}${sent ? '' : act('delete', 'Delete it for good', 'btn-del')}</div></details></div><div class="pv"><iframe src="${at}/preview" title="Preview, as it looks on a phone"></iframe></div></div>
${PICK_DIALOG}<script>(function(){${PICK_JS}})();${MORE_JS}</script>`);
}

async function listPage(env, url, email, layout) {
  const g = (k) => url.searchParams.get(k) || '', [list, sh] = await Promise.all([rows(env, "SELECT t.*, e.title_en, e.starts_on, e.ends_on, e.date_note FROM teacher_proposals t JOIN events e ON e.id = t.event_id ORDER BY COALESCE(e.starts_on, '9999'), t.id"), rows(env, 'SELECT lang FROM teacher_proposals WHERE event_id = 0')]), evs = await rows(env, "SELECT id, title_en FROM events WHERE COALESCE(status, '') NOT IN ('past', 'cancelled') AND id NOT IN (SELECT event_id FROM teacher_proposals) ORDER BY COALESCE(starts_on, '9999'), id");
  return layout('Teacher proposals', 'teacher_proposals', email, `<div class="top"><div><h1>Teacher proposals</h1><p class="lead">A private page for each teacher: the day, space for their sessions, the pay, and what you’d each do. Nothing is sent from here.</p></div>${sh.length ? `<a class="btn2 i i-edit" href="${HOME}/shared">Words they all share</a>` : ''}</div>
${g('err') ? `<div class="note" role="alert" style="background:#f3d6d8">${esc(g('err'))}</div>` : ''}${g('msg') ? `<div class="note" role="status" style="background:#dfe7d8">${esc(g('msg'))}</div>` : ''}
<section class="panel tablebox">${list.length ? `<table class="list"><thead><tr>${['Event', 'Teacher', 'Date', 'Link', 'Status'].map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${list.map((p) => `<tr><td><a class="rowlink" href="${HOME}/${p.id}">${esc(p.title_en)}</a>${p.lang === 'es' ? '<span class="sub">In Spanish</span>' : ''}</td><td>${esc(parse(p.data, {}).teacher || 'Nobody yet')}</td><td>${esc(eventDates(p))}</td><td>${p.shared ? `On${p.opens ? `, opened ${p.opens} ${p.opens === 1 ? 'time' : 'times'}` : ', not opened yet'}` : 'Off'}</td><td>${state(p)}</td></tr>`).join('')}</tbody></table>` : '<p class="lead" style="margin:0">None yet. Load the file from the Events chat, or start one from an event’s plan.</p>'}</section>
${evs.length ? `<section class="panel"><h2 style="margin:0 0 10px">Start one from an event’s plan</h2><form method="post" action="${HOME}" class="ebar" style="margin:0"><select name="event" aria-label="Event" style="flex:0 1 320px">${evs.map((e) => `<option value="${e.id}">${esc(e.title_en)}</option>`).join('')}</select><button class="btn2">Start it</button></form></section>` : ''}
<section class="panel"><h2 style="margin:0 0 10px">Load proposals from a file</h2><form method="post" action="${HOME}" enctype="multipart/form-data" style="display:flex;gap:10px 14px;flex-wrap:wrap;align-items:center;margin:0"><input type="file" name="file" accept=".json,application/json" required aria-label="Teacher proposals file"><button class="btn2 i i-upload">Load it</button><label style="display:flex;gap:6px;align-items:center;font-size:14px"><input type="checkbox" name="replace" value="1"> Replace the ones already here. Any you’ve sent stay as they are</label></form></section>`);
}
async function sharedPage(env, url, email, layout, css) {
  const lang = url.searchParams.get('lang') === 'es' ? 'es' : 'en', r = await sharedRow(env, lang), d = cleanShared(r ? parse(r.data, {}) : {});
  return layout('Words they all share', 'teacher_proposals', email, `<style>${css}</style>${CSS}${backLink(HOME, 'All teacher proposals')}<div class="top"><div><h1>Words they all share</h1><p class="lead">Change them once here and every proposal you haven’t sent yet changes too.${lang === 'es' ? ' These are the Spanish ones.' : ''}</p></div>${r && r.before ? `<form method="post" action="${HOME}/shared?lang=${lang}" style="margin:0"><input type="hidden" name="do" value="undo"><button class="btn2">Undo the last change</button></form>` : ''}</div>${url.searchParams.get('msg') ? `<div class="note" role="status" style="background:#dfe7d8">${esc(url.searchParams.get('msg'))}</div>` : ''}
<form class="ef" method="post" action="${HOME}/shared?lang=${lang}"><fieldset><legend>${lang === 'es' ? 'In Spanish' : 'In English'}</legend>${SHARED.map(([k, l, many]) => `<label class="w">${l}${many ? ', one on each line' : ''}<textarea name="${k}" rows="${many ? Math.max(3, d[k].length + 1) : 2}">${esc(many ? d[k].join('\n') : d[k])}</textarea></label>`).join('')}</fieldset><div class="ebar"><button class="btn">Save</button></div></form>`);
}
async function loadFile(env, f) {
  const file = f.get('file'), d = parse(file && file.text ? await file.text() : '', null), over = f.get('replace') === '1', back = (o) => redirect(HOME + '?' + new URLSearchParams(o));
  if (!d || d.type !== 'teacher_proposals' || !Array.isArray(d.days)) return back({ err: 'That isn’t a teacher proposals file. It should be the one from the Events chat, ending in .json.' });
  const lang = d.lang === 'es' ? 'es' : 'en', [evs, had, sh, lib] = await Promise.all([rows(env, 'SELECT id, title_en, photo FROM events'), rows(env, 'SELECT * FROM teacher_proposals WHERE event_id > 0 AND lang = ?', lang), sharedRow(env, lang), library(env)]), none = [], kept = []; let n = 0;
  const put = (id, x) => env.DB.prepare("UPDATE teacher_proposals SET before = data, data = ?, updated_at = datetime('now') WHERE id = ?").bind(JSON.stringify(x), id);
  if (d.shared && typeof d.shared === 'object') { const x = cleanShared(d.shared); if (!sh) await add(env, 0, lang, x); else if (over) await put(sh.id, x).run(); }
  for (const x of d.days.slice(0, 40)) {
    if (!x || typeof x !== 'object') continue;
    const e = evs.find((y) => low(y.title_en) === low(x.event)) || evs.find((y) => y.id === Number(x.event_id)); if (!e) { none.push(str(x.event, 80) || 'one with no name'); continue; }
    const same = had.filter((y) => y.event_id === e.id), h = same.find((y) => low(parse(y.data, {}).teacher) === low(x.teacher)) || (same.length === 1 && !parse(same[0].data, {}).teacher ? same[0] : null), c = clean(x);
    if (h && (!over || h.sent_on)) { kept.push(e.title_en); continue; }
    // Photos already chosen stay.
    if (h) { const o = read(h); c.hero = o.hero; c.photo = o.photo; c.photo_note = c.photo_note || o.photo_note; c.spaces = c.spaces.map((s) => ({ ...s, photo: (o.spaces.find((y) => y.name === s.name) || {}).photo || '' })); await put(h.id, withPhotos(c, lib, e)).run(); } else await add(env, e.id, lang, withPhotos(c, lib, e));
    n += 1;
  }
  return back({ msg: `${n} ${n === 1 ? 'proposal' : 'proposals'} loaded.${kept.length ? ` Already here, so left alone: ${kept.join(', ')}.` : ''}${none.length ? ` No event with this name: ${none.join(', ')}.` : ''}` });
}

// /admin/events/proposals, /admin/events/proposals/<id>, /admin/events/proposals/shared and /admin/events/<event>/proposal
export async function teacherRoutes({ env, request, url, parts, method, email, layout, css }) {
  const go = (id, msg) => redirect(`${HOME}/${id}${msg ? '?msg=' + encodeURIComponent(msg) : ''}`), id = parts[3];
  if (parts[2] !== 'proposals') {
    const e = await one(env, 'SELECT * FROM events WHERE id = ?', Number(parts[2]) || 0); if (!e) return html('Not found', 404);
    const p = await one(env, 'SELECT id FROM teacher_proposals WHERE event_id = ? ORDER BY id LIMIT 1', e.id); if (p) return go(p.id);
    return layout(`${e.title_en}: teacher proposal`, 'events', email, `${backLink('/admin/events', 'All events')}${eventTabs(e.id, 'proposal')}<div class="top"><div><h1>${esc(e.title_en)}</h1><p class="lead">${esc(eventDates(e) || 'No date yet')}</p></div></div><section class="panel"><p class="lead">No teacher proposal yet. It’s a private page with the day, space for their sessions, the pay, and what you’d each do. It starts from this event’s plan, without your costs.</p><form method="post" action="${HOME}" style="margin:0"><input type="hidden" name="event" value="${e.id}"><button class="btn">Start one</button></form></section>`);
  }
  if (!id) {
    if (method !== 'POST') return listPage(env, url, email, layout);
    const f = await request.formData(); if (f.has('file')) return loadFile(env, f);
    const e = await one(env, 'SELECT * FROM events WHERE id = ?', Number(f.get('event')) || 0); if (!e) return redirect(HOME);
    return go(await add(env, e.id, 'en', await fromPlan(env, e)), 'Started from the plan. Check each part, then save.');
  }
  if (id === 'shared') {
    const lang = url.searchParams.get('lang') === 'es' ? 'es' : 'en'; if (method !== 'POST') return sharedPage(env, url, email, layout, css);
    const f = await request.formData(), r = await sharedRow(env, lang);
    if (f.get('do') === 'undo') { if (r && r.before) await env.DB.prepare('UPDATE teacher_proposals SET data = before, before = data WHERE id = ?').bind(r.id).run(); return redirect(`${HOME}/shared?lang=${lang}&msg=Put+back+as+it+was.`); }
    if (r) await env.DB.prepare("UPDATE teacher_proposals SET before = data, data = ?, updated_at = datetime('now') WHERE id = ?").bind(JSON.stringify(sharedFromForm(f)), r.id).run(); else await add(env, 0, lang, sharedFromForm(f));
    return redirect(`${HOME}/shared?lang=${lang}&msg=Saved.`);
  }
  const p = await one(env, 'SELECT * FROM teacher_proposals WHERE id = ? AND event_id > 0', Number(id) || 0), e = p && await one(env, 'SELECT * FROM events WHERE id = ?', p.event_id); if (!p || !e) return html('Not found', 404);
  if (parts[4] === 'preview') return html(teacherPage(read(p), await wordsFor(env, p), p.lang, { pic: (k) => '/media/' + encodeURI(k).replace(/'/g, '%27'), contact: await contactOf(env), mark: '/logo-160.png', answers: parse(p.answers, {}) }), 200, SAFE);
  if (method !== 'POST') return editPage(env, p, e, url, email, layout, css);
  const f = await request.formData(), what = f.get('do'), set = (sql, ...b) => env.DB.prepare(`UPDATE teacher_proposals SET ${sql}, updated_at = datetime('now') WHERE id = ?`).bind(...b, p.id).run();
  if (what === 'save' && !p.sent_on) { await set('before = data, data = ?', JSON.stringify(fromForm(f, await library(env), read(p)))); return go(p.id, 'Saved.'); }
  if (what === 'undo' && !p.sent_on && p.before) { await set('data = before, before = data'); return go(p.id, 'Put back as it was.'); }
  if (what === 'on' || what === 'off') { await set('shared = ?', what === 'on' ? 1 : 0); return go(p.id, what === 'on' ? 'The link is on.' : 'The link is off. Nobody can open it now.'); }
  if (what === 'sent' && !p.sent_on) { await set('sent_on = ?, before = NULL, data = ?', today(), JSON.stringify({ ...read(p), shared: await wordsFor(env, p) })); return go(p.id, 'Marked as sent, and locked.'); }
  if (what === 'unlock' && p.sent_on) { await set('sent_on = NULL, data = ?', JSON.stringify(read(p))); return go(p.id, 'You can change it now. If the link is on, they’ll see your changes.'); }
  if (what === 'copy') return go(await add(env, p.event_id, p.lang, { ...read(p), teacher: '', photo: '', photo_note: '', title: e.title_en, opening: '' }), 'A copy with no name, letter or teacher’s photo. Fill those in and check the pay.');
  if (what === 'delete' && !p.sent_on) { await env.DB.prepare('DELETE FROM teacher_proposals WHERE id = ?').bind(p.id).run(); return redirect(HOME); }
  return go(p.id);
}
