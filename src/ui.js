// The shared look of Backstage: back links, tabs along the top, lists with clickable lines, pop-up summaries, buttons and status pills.
import { esc } from './lib.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dmy = (d) => { const s = String(d || '').slice(0, 10), x = new Date(s + 'T12:00:00Z'); return !s ? '' : isNaN(x) ? s : `${x.getUTCDate()} ${MONTHS[x.getUTCMonth()]} ${x.getUTCFullYear()}`; };

// ---------- Top of the page ----------
// Goes first on a page, above the heading.
export const backLink = (href, label) => `<nav class="pgbar noprint" aria-label="Back"><a class="backlink" data-back href="${esc(href)}"><span aria-hidden="true">‹</span> ${esc(label)}</a></nav>`;
export const tabBar = (label, on, tabs, extra = '') => `<nav class="pgbar pgtabs noprint" aria-label="${esc(label)}">${tabs.map(([k, href, l]) => `<a${k === on ? ' class="on" aria-current="page"' : ''} href="${esc(href)}">${esc(l)}</a>`).join('')}${extra}</nav>`;

// ---------- Status pills ----------
// Tones: good (green), wait (amber), act (red), info (blue), off (grey). Always with the word as well.
export const pill = (tone, text) => `<span class="hp ${tone}">${esc(text)}</span>`;

// ---------- Lists and pop-ups ----------
export const webLink = (w, text) => { const s = String(w || '').trim(); return s ? `<a href="${esc(/^https?:\/\//i.test(s) ? s : 'https://' + s)}" target="_blank" rel="noopener">${esc(text || s.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, ''))}</a>` : ''; };
export const reach = (p) => [p.email && `<a href="mailto:${esc(p.email)}">${esc(p.email)}</a>`, p.phone && `<a href="tel:${esc(String(p.phone).replace(/\(0\)/, '').replace(/[^+\d]/g, ''))}">${esc(p.phone)}</a>`, webLink(p.website), p.instagram && 'Instagram: ' + esc(p.instagram)].filter(Boolean).join(' · ');
// A line opens its pop-up from anywhere on it. The name is a link, so it works from the keyboard, and in a new tab opens the full page.
export const rowAttrs = (id) => ` data-pop="${esc(id)}"`;
export const rowLink = (id, href, text) => `<a class="rowlink" data-pop="${esc(id)}" href="${esc(href)}" aria-haspopup="dialog">${esc(text)}</a>`;
// A photo card that opens its pop-up. tag: html for a small label at the top. The same on Rooms, Facilities, Activities and Events, and while showing someone.
const cssUrl = (key) => `url('/media/${encodeURI(key).replace(/'/g, '%27')}')`;
export const photoCard = ({ id, href = '#', photo, title, sub = '', line = '', tag = '' }) => `<a class="scard" data-pop="${esc(id)}" href="${esc(href)}" aria-haspopup="dialog" style="${photo ? `background-image:linear-gradient(to top, rgba(25,25,25,.82), rgba(25,25,25,.15) 65%), ${cssUrl(photo)}` : 'background:#d8cfb4'}">${tag ? `<span class="badges">${tag}</span>` : ''}<span class="txt" style="color:${photo ? '#FBF8EF' : '#191919'}"><b>${esc(title)}</b>${sub ? `<i>${esc(sub)}</i>` : ''}<small>${esc(line)}</small></span></a>`;
export const cardGroup = (label, cards) => (cards.length ? `<section style="display:flex;flex-direction:column;gap:12px"><h2>${esc(label)}</h2><div class="scards">${cards.join('')}</div></section>` : '');
export const popPhoto = (photo, title) => (photo ? `<div role="img" aria-label="${esc(title)}" style="height:240px;border-radius:12px;background:#e6dcc0 ${cssUrl(photo)} center/cover"></div>` : '');
// icon: html before the sub-heading. rows: [label, html]; empty ones are left out. body: html after them.
export const popup = ({ id, icon = '', title, sub = '', pills = '', rows = [], notes = '', body = '', wide = false, href, open = 'Open the full page' }) => {
  const shown = rows.filter(([, v]) => v || v === 0);
  return `<template id="pop-${esc(id)}"${wide ? ' data-wide' : ''}><div class="hd"><div><h2 id="pop-h">${esc(title)}</h2>${sub ? `<p class="lead">${icon}${esc(sub)}</p>` : ''}${pills ? `<div class="go" style="margin-top:8px">${pills}</div>` : ''}</div><form method="dialog"><button class="btn2">Close</button></form></div>
<div class="bd">${shown.length ? `<dl>${shown.map(([l, v]) => `<div><dt>${esc(l)}</dt><dd>${v}</dd></div>`).join('')}</dl>` : ''}${body}${notes ? `<div><h3>Notes</h3><div class="txt">${esc(notes)}</div></div>` : ''}${href ? `<div class="go"><a class="btn" href="${esc(href)}">${esc(open)}</a><button class="btn2" type="button" data-close>Close</button></div>` : ''}</div></template>`;
};

export const UI_CSS = `
.pgbar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:-6px}
.backlink{font-size:14px;font-weight:600;text-decoration:none;border:1px solid #cfc8a6;background:#fbfaf1;border-radius:8px;padding:7px 13px 7px 10px}.backlink:hover{background:#fff;border-color:#3B4E3E}
.pgtabs{gap:0 4px;border-bottom:2px solid #d9d2b0;padding:0}
.pgtabs a,.pgtabs button{font:inherit;font-size:15px;color:#4a4a42;text-decoration:none;background:none;border:0;border-radius:8px 8px 0 0;padding:9px 14px;margin-bottom:-2px;border-bottom:3px solid transparent;cursor:pointer}
.pgtabs a:hover,.pgtabs button:hover{background:#e9e4c9}.pgtabs a.on,.pgtabs button.on{color:#A73E46;font-weight:700;border-bottom-color:#A73E46}
.top>div:first-child:not(:last-child){flex:1 1 300px;min-width:0}
.btn,.btn2,.btn-del{font-weight:600;line-height:1.3;padding:9px 15px;border:1px solid transparent;border-radius:8px}
.btn2{border-color:#3B4E3E}.btn-del{border-color:#7a2a31}
.btn:hover{background:#2c3b2f}.btn2:hover{background:#e7ecdf}.btn-del:hover{background:#f8e4e2}
.btn:disabled,.btn2:disabled,.btn-del:disabled{opacity:.45;cursor:default}
.btn:focus-visible,.btn2:focus-visible,.btn-del:focus-visible,.backlink:focus-visible,.pgtabs a:focus-visible,.pgtabs button:focus-visible,.rowlink:focus-visible,.pfilters a:focus-visible{outline:3px solid #F0A33A;outline-offset:2px}
.hp,.chip{display:inline-block;font:inherit;font-size:13px;font-weight:600;line-height:1.3;border:1px solid transparent;border-radius:999px;padding:3px 10px;white-space:nowrap}
.chip{white-space:normal}select.hp{cursor:pointer;padding:5px 8px;max-width:100%}.hp option{background:#fff;color:#191919}
.hp.good,.hp.booked,.hp.s-booked,.chip.pub{background:#d6e8d1;color:#22502a;border-color:#a6c79f}
.hp.wait,.hp.warm,.hp.s-proposal,.chip.check{background:#fbe4b4;color:#6a4200;border-color:#e2c078}
.hp.act,.hp.hot,.hp.s-new{background:#f8d9d5;color:#8a1c17;border-color:#e3aaa4}
.hp.info,.hp.cold,.hp.s-replied{background:#d8e6f3;color:#1c4870;border-color:#a9c4dd}
.hp.off,.hp.closed,.hp.s-lost,.hp.s-closed,.chip.hid{background:#e6e4da;color:#4a4a42;border-color:#c9c5b3}
input[type=file]{max-width:100%}label:has(>input[type=file]),form.edit>*{min-width:0}
table{border-collapse:separate;border-spacing:0}
thead th{background:#3B4E3E;color:#FBF8EF;font-size:13px;font-weight:600;padding:11px 10px;border:0;vertical-align:middle}
thead th:first-child{border-radius:10px 0 0 10px}thead th:last-child{border-radius:0 10px 10px 0}thead th:only-child{border-radius:10px}
.list td{padding:11px 10px}.list .sub{display:block;font-size:13px;color:#4a4a42;margin-top:2px}.list .num,.list .chip{white-space:nowrap}.list form{margin:0}
.list tbody tr:last-child td{border-bottom:0}.list tr[data-pop] td{cursor:pointer}.list tr[data-pop]:hover td{background:#f4efd8}
.rowlink{font-weight:700;text-underline-offset:2px}
.pop{width:min(760px,calc(100vw - 24px));max-height:calc(100vh - 32px);max-height:calc(100dvh - 32px);border:0;border-radius:16px;padding:0;background:#fbfaf1;color:#191919;box-shadow:0 20px 60px rgba(25,25,25,.35)}
.pop .hd{position:sticky;top:0;z-index:1;background:#fbfaf1;display:flex;justify-content:space-between;gap:12px;align-items:flex-start;padding:18px 20px 12px;border-bottom:1px solid #e6e0c8}
.pop h2{font-size:22px;overflow-wrap:anywhere}.pop h3{margin:0 0 6px;font-size:15px}.pop .bd{padding:16px 20px 20px;display:flex;flex-direction:column;gap:18px}
.pop dl{margin:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:12px 18px}.pop dt{font-size:12px;color:#4a4a42}.pop dd{margin:2px 0 0;overflow-wrap:anywhere}
.pop .txt{white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px;line-height:1.5}
.pop .say{white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px;line-height:1.5;background:#F1EFDC;border-radius:10px;padding:10px 12px;max-height:220px;overflow:auto}.pop .say.out{background:#e7ecdf}
.pop .set{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:12px 16px;background:#fff;border:1px solid #e6e0c8;border-radius:12px;padding:14px}
.pop .set label{display:flex;flex-direction:column;gap:5px;font-size:13px;font-weight:600;min-width:0}.pop .set input,.pop .set select{width:100%}
.pop .go{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.bs-err{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:20;background:#8a1c17;color:#fff;border-radius:10px;padding:12px 18px;font-weight:600;max-width:90vw}.bs-err:empty{display:none}
@media (max-width:760px){
.pgtabs{flex-wrap:nowrap;overflow-x:auto}.pgtabs a,.pgtabs button{white-space:nowrap;padding:9px 11px}
.list,.list tbody{display:block}.list thead{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.list tr{display:grid;grid-template-columns:1fr 1fr;gap:10px 14px;padding:14px 0;border-bottom:1px solid #ddd8bd}.list td{display:block;border:0;padding:0!important;min-width:0;overflow-wrap:anywhere;text-align:left!important;white-space:normal!important}
.list tbody tr:last-child{border-bottom:0}.list td:first-child,.list td.wide{grid-column:1/-1}.list td:empty{display:none}.list .hp,.list .chip{white-space:normal}.list td[data-l]::before{content:attr(data-l);display:block;font-size:12px;font-weight:400;color:#4a4a42;margin-bottom:2px}.list tr[data-pop]:hover td{background:none}
}
/* Add or change, at the top right of every page. */
.addbar{position:sticky;top:12px;z-index:5;display:flex;justify-content:flex-end;margin:-14px 0 -8px;pointer-events:none}.addbar .btn{pointer-events:auto;box-shadow:0 2px 10px rgba(25,25,25,.22)}
.addbar:has(+.pgbar:not(.pgtabs)),.addbar.lift{margin-bottom:-62px}
@media print{.pgbar,.noprint{display:none}thead th{color:#191919;background:none;border-bottom:1px solid #191919}}
`;

// Runs on every Backstage page. No backticks or dollar-braces in here: it sits inside a template string.
export const UI_JS = String.raw`(function(){
var dlg,L=location,typed=false;
document.addEventListener('input',function(e){if(!(dlg&&dlg.contains(e.target))&&!e.target.closest('[data-auto],.add'))typed=true});
// On a phone each cell is shown with its column's name.
document.querySelectorAll('table.list').forEach(function(t){var h=[].map.call(t.querySelectorAll('thead th'),function(x){return x.textContent.trim()});t.querySelectorAll('tbody tr').forEach(function(r){[].forEach.call(r.children,function(c,i){if(i&&h[i]&&!c.dataset.l&&c.colSpan<2)c.dataset.l=h[i]})})});
// Back goes to the list as it was, with its search and filters.
document.querySelectorAll('a[data-back]').forEach(function(a){try{var r=new URL(document.referrer);if(r.origin===L.origin&&r.pathname===a.pathname&&r.pathname!==L.pathname&&(!a.search||r.search.indexOf(a.search.slice(1))>=0))a.href=r.href}catch(e){}});
function show(id,focus,tabName,ready){var t=document.getElementById('pop-'+id);if(!t)return false;
if(!dlg){dlg=document.createElement('dialog');dlg.className='pop';dlg.setAttribute('aria-labelledby','pop-h');document.body.appendChild(dlg);
dlg.addEventListener('click',function(e){if(e.target===dlg){if(dlg.dataset.id==='add')return;var r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()}else if(e.target.closest('[data-close]')){e.preventDefault();dlg.close()}});
// After something was added, the page behind is drawn again, unless something is half typed there.
dlg.addEventListener('close',function(){if(dlg.dataset.fresh&&!dlg.open&&!typed)L.reload()})}
var from=dlg.open?dlg.dataset.id:'';if(dlg.open)dlg.close();dlg.replaceChildren(t.content.cloneNode(true));dlg.dataset.id=id;dlg.classList.toggle('wide',t.hasAttribute('data-wide'));var hd=dlg.querySelector('.hd form');if(from&&from!==String(id)&&hd&&dlg.dataset.back!==String(id)&&id!=='add'&&from!=='add'&&document.getElementById('pop-'+from)){var bk=document.createElement('button');bk.type='button';bk.className='btn2';bk.dataset.pop=from;bk.textContent='‹ Back';hd.prepend(bk,' ');dlg.dataset.back=from}else delete dlg.dataset.back;
dlg.showModal();dlg.scrollTop=0;
var at=function(){if(tabName)tab(dlg,tabName);if(focus){var f=dlg.querySelector('[name='+focus+']');if(f){var p=f.closest('[data-panel]');if(p)tab(dlg,p.dataset.panel);f.focus();f.scrollIntoView({block:'center'})}}if(ready)ready()};
// A long summary is fetched when it is opened, so the page itself stays quick.
var far=dlg.querySelector('[data-load]');if(!far){at();return true}
fetch(far.dataset.load).then(function(r){if(!r.ok||r.redirected)throw 0;return r.text()}).then(function(h){if(dlg.dataset.id!==String(id)||!dlg.contains(far))return;var d=new DOMParser().parseFromString(h,'text/html'),c=d.querySelector('[data-tabs]');if(!c)throw 0;far.replaceWith(c);at()}).catch(function(){var s=far.querySelector('[role=status]');if(s)s.textContent='This didn’t open. Check the connection, then reload the page.'});return true}
function tab(box,k){box.querySelectorAll('[data-panel]').forEach(function(p){p.hidden=p.dataset.panel!==k});box.querySelectorAll('[role=tab]').forEach(function(b){b.setAttribute('aria-selected',b.dataset.tab===k)})}
document.addEventListener('click',function(e){var b=e.target.closest('[data-tab]');if(!b)return;var box=b.closest('[data-tabs]');tab(box,b.dataset.tab);if(b.dataset.kind){box.querySelector('[name=kind]').value=b.dataset.kind;plain(box)}});
function plain(box){var f=box.querySelector('form.mail'),m=JSON.parse(f.dataset.emails)[box.querySelector('[name=kind]').value];f.elements.email_subject.value=m.subject;f.elements.email_body.value=m.body;box.querySelector('[data-panel=email] [data-said]').textContent=''}
document.addEventListener('change',function(e){if(e.target.name==='kind'&&e.target.closest('[data-panel=email]'))plain(e.target.closest('[data-tabs]'))});
// Fill in an enquiry from its emails, or write one. Either way the person reads it, then saves or copies it.
function ask(b,url,data,done){var said=b.parentNode.querySelector('[data-said]');b.disabled=true;said.textContent='Reading…';fetch(url,{method:'POST',body:data}).then(function(r){if(!r.ok||r.redirected)throw 0;return r.json()}).then(function(j){said.textContent=done(j)}).catch(function(){said.textContent='That didn’t work. Try again in a moment.'}).then(function(){b.disabled=false})}
document.addEventListener('click',function(e){var b=e.target.closest('[data-fill]');if(!b)return;var f=b.closest('form');
ask(b,b.dataset.fill,new FormData(),function(j){if(!j.ok)return 'That didn’t work. Try again in a moment, or fill it in yourself.';var n=0,d=j.details;
Object.keys(d).forEach(function(k){if(k==='activities'){f.querySelectorAll('[name=activities]').forEach(function(x){if(!x.checked&&d[k].indexOf(x.value)>=0){x.checked=true;x.closest('label').classList.add('new');n++}});return}
var x=f.elements[k];if(!x||x.value||(k==='dates'||k==='nights')&&f.elements.start_on.value)return;x.value=d[k];if(x.value){x.classList.add('new');n++}});
f.querySelectorAll('.new').forEach(function(x){for(var p=x.closest('details');p&&f.contains(p);p=p.parentElement.closest('details'))p.open=true});return n?n+(n===1?' thing':' things')+' filled in, outlined in orange. Check them, then save.':'Nothing new found in their emails.'})});
document.addEventListener('click',function(e){var b=e.target.closest('[data-write]');if(!b)return;var box=b.closest('[data-panel]'),d=new FormData(),f=box.querySelector('form.mail');d.set('kind',box.querySelector('[name=kind]').value);
ask(b,b.dataset.write,d,function(j){f.elements.email_subject.value=j.subject;f.elements.email_body.value=j.body;return j.plain?'This is the standard email. It couldn’t be fitted to their message this time.':/\[[^\]\n]+\]/.test(j.body)?'Written. Fill in the parts in [square brackets].':'Written. Read it before you use it.'})});
document.addEventListener('click',function(e){if(e.defaultPrevented||e.button||e.ctrlKey||e.metaKey||e.shiftKey)return;
var b=e.target.closest('[data-pop]');if(!b)return;
if(b.tagName==='TR'||b.classList.contains('tk')){if(e.target.closest('a:not(.rowlink),select,option,input,button,form,label,summary')||String(getSelection()))return;var k=b.querySelector('.rowlink');if(k)k.focus({preventScroll:true})}
if(show(b.dataset.pop,b.dataset.focus))e.preventDefault()});
// Saves without leaving the place on the page, then draws the page again so totals are right.
// The second request checks the answer came from Backstage and not from a sign-in page.
function save(f,again){var bk=f.querySelector('select[name=status] option[value=booked]'),go=bk&&bk.selected&&!bk.defaultSelected&&/\/admin\/enquiries\/\d+$/.test(f.action);var said=f.querySelector('[role=status]')||document.querySelector('.bs-err');if(!said){said=document.createElement('div');said.className='bs-err';said.setAttribute('role','alert');document.body.appendChild(said)}
if(again)said.textContent='Saving…';
fetch(f.action,{method:'POST',body:new FormData(f),redirect:'manual'}).then(function(r){if(r.type!=='opaqueredirect')throw 0;return fetch(L.pathname,{redirect:'manual'})}).then(function(r){if(!r.ok)throw 0;if(go){L.href=f.action+'/confirm';return}var on=f.closest('[data-panel]');if(again||on)try{sessionStorage.setItem('pop',L.pathname+' '+(again||'')+' '+(on?on.dataset.panel:''))}catch(x){}L.reload()}).catch(function(){said.textContent='Not saved. Check the connection, reload the page and try again.'})}
document.addEventListener('change',function(e){var f=e.target.form;if(f&&f.hasAttribute('data-auto'))save(f)});
document.addEventListener('submit',function(e){if(e.target.hasAttribute('data-quick')){e.preventDefault();save(e.target,dlg&&dlg.open&&dlg.dataset.id)}});
// Email copy: put it on the clipboard, or open it in the person's own email program. Nothing is sent.
document.addEventListener('click',function(e){var b=e.target.closest('[data-copy],[data-mail]');if(!b)return;var f=b.closest('form'),v=function(n){return f.elements[n].value},said=f.querySelector('[role=status]'),t=f.elements.email_body;
var go=function(ok){if(b.hasAttribute('data-mail')){var u='mailto:'+encodeURIComponent(v('email_to')).replace(/%40/g,'@')+'?subject='+encodeURIComponent(v('email_subject')),full=u+'&body='+encodeURIComponent(v('email_body').replace(/\n/g,'\r\n')),fits=full.length<1900;said.textContent=fits?'':ok?'It is long, so paste it into the email: it has been copied.':'It is long, so copy it from here into the email.';L.href=fits?full:u}else said.textContent=ok?'Copied.':'Select the text and copy it.';if(!ok)t.select()};
if(navigator.clipboard)navigator.clipboard.writeText(t.value).then(function(){go(true)},function(){go(false)});else go(false)});
// Add or change something: every step happens in the pop-up, on whatever page it was opened from.
function sync(c){var s=c.querySelector('select[name$=".type"]'),k=c.querySelector('[name$=".skip"]');
if(s)c.querySelectorAll('[data-type]').forEach(function(x){var on=x.dataset.type===s.value;x.hidden=!on;if(x.tagName==='FIELDSET')x.disabled=!on});if(k)c.classList.toggle('off',k.checked)}
document.querySelectorAll('.it').forEach(sync);
document.addEventListener('change',function(e){var c=e.target.closest('.it');if(c)sync(c)});
document.addEventListener('submit',function(e){var f=e.target;if(f.getAttribute('action')!=='/admin/add'||e.defaultPrevented)return;
var d=new FormData(f),b=e.submitter,text=f.elements.text;if(b&&b.name)d.set(b.name,b.value);d.set('at',L.pathname);
if(!(dlg&&dlg.open&&dlg.dataset.id==='add')){if(!show('add'))return;if(text)dlg.querySelector('[name=text]').value=text.value}
e.preventDefault();var bd=dlg.querySelector('.bd'),h=dlg.querySelector('#pop-h'),was=h.textContent;h.textContent=d.has('count')||d.has('undo')?'Saving…':'Working it out…';if(d.has('pick'))h.textContent='Looking…';bd.classList.add('busy');
var old=bd.querySelector('.addbad');if(old)old.remove();
fetch('/admin/add',{method:'POST',body:d}).then(function(r){if(!r.ok)throw 0;return r.text()}).then(function(t){var p=new DOMParser().parseFromString(t,'text/html'),n=p.querySelector('[data-addpage]'),done=p.querySelector('[data-added]');
if(!n&&!p.querySelector('.add'))throw 0;
if(n){h.textContent=n.querySelector('h1').textContent;n.querySelectorAll('h1,.pgbar').forEach(function(x){x.remove()});bd.replaceChildren(n)}
else{if(done)dlg.dataset.fresh='1';h.textContent=done?'Saved':'Nothing was changed';var go=document.createElement('div');go.className='go';go.innerHTML='<button class="btn" type="button" data-pop="add" data-focus="text">Add or change something else</button><button class="btn2" type="button" data-close>Close</button>';bd.replaceChildren.apply(bd,done?[done,go]:[go]);
document.querySelectorAll('main .add textarea').forEach(function(x){x.value=''})}
bd.classList.remove('busy');dlg.scrollTop=0;bd.querySelectorAll('.it').forEach(sync)
}).catch(function(){h.textContent=was;bd.classList.remove('busy');var m=document.createElement('div');m.className='note addbad';m.setAttribute('role','alert');m.textContent='That didn’t go through. Check the connection and try again. If it happens again, reload the page.';bd.prepend(m)})});
// Lists that fold remember whether they were open.
document.querySelectorAll('details[data-keep]').forEach(function(d){try{var k='open '+d.dataset.keep,w=sessionStorage.getItem(k);if(w)d.open=w==='1';d.addEventListener('toggle',function(){try{sessionStorage.setItem(k,d.open?'1':'0')}catch(x){}})}catch(x){}});
try{var s=(sessionStorage.getItem('pop')||'').split(' ');sessionStorage.removeItem('pop');if(s[0]===L.pathname){var ok=function(box){var o=(s[2]&&box.querySelector('[data-panel='+s[2]+'] form.mail [role=status],[data-panel='+s[2]+'] form [role=status]:not([data-said])'))||box.querySelector('[role=status]:not([data-said])');if(o)o.textContent='Saved.'};if(s[1])show(s[1],'',s[2],function(){ok(dlg)});else if(s[2]){var pg=document.querySelector('main [data-tabs]');if(pg){tab(pg,s[2]);ok(pg)}}}}catch(x){}
var q=new URLSearchParams(L.search).get('open');if(q&&show(q))history.replaceState(null,'',L.pathname);
})();`;
