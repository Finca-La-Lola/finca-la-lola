// The dashboard. Every route here is only reached after Cloudflare Access has signed the person in.
import { isShowing, setShowing, showingPage, SHOW_BUTTON } from './showing.js';
import { eventsPage, saveEventStatus } from './events.js';
import { claudeRoutes } from './claude.js';
import { esc, html, json, redirect, FONTS } from './lib.js';
import { TABLES } from './tables.js';
import { ICON_CSS } from './icons.js';
import { BRIEF_CSS } from './brief.js';
import { campaignRoutes } from './campaigns.js';
import { templateRoutes } from './letters.js';
import { agreementRoutes } from './agreements.js';
import { socialRoutes } from './social.js';
import { eventPlanPage, eventTabs, plansPage, seriesPage } from './event-plans.js';
import { policyRoutes } from './policies.js';
import { proposalRoutes } from './proposals.js';
import { deletePages, teacherRoutes, wroteCount } from './teacher.js';
import { newsRoutes } from './news.js';
import { addBox, addRoutes, addPopup, ADD_CSS } from './add.js';
import { UI_CSS, UI_JS, backLink, popup, rowAttrs, rowLink, dmy, cardGroup, photoCard, popPhoto } from './ui.js';
import { saveSnapshot } from './snapshot.js';
import { peopleRoutes, reviewCount } from './people.js';
import { bookingsRoutes } from './bookings.js';
import { opsRoutes, waitingPanel } from './ops.js';
import { projectsRoutes } from './projects.js';
import { financesRoutes } from './finances.js';
import { adminPanel } from './tasks.js';
import { planRoutes, marketingPanel } from './plan.js';
import { testimonialRoutes } from './testimonials.js';
import { mapRoutes } from './finca-map.js';
import { mediaApi, uploadFiles, libraryHtml, photoListCsv, LIB_CSS, normTags, cap, QUICK_UPLOAD_JS } from './photos.js';

const R = '#A73E46', G = '#3B4E3E', LY = '#F1DDA9', BG = '#F1EFDC';

const CSS = LIB_CSS + `
*{box-sizing:border-box}
body{margin:0;background:${BG};color:#191919;font-family:Figtree,sans-serif}
a{color:${G}}
.shell{display:flex;flex-wrap:wrap;min-height:100vh}
.side{flex:0 0 250px;background:${R};color:#F1EFDC;padding:24px 14px 0;display:flex;flex-direction:column;gap:2px}
@media (max-width:799px){.side{flex:1 0 100%}}
@media (min-width:800px){.shell{flex-wrap:nowrap}.side{position:sticky;top:0;height:100vh;overflow-y:auto}}
.side .brand{font-family:'Cinzel Decorative',serif;font-size:24px;color:#F1EFDC;text-decoration:none;padding:0 10px 18px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px;line-height:1.1}
.side .brand small{font-family:Figtree,sans-serif;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:${LY}}
.side .grp{display:flex;flex-direction:column}.side .grp[open]{padding-bottom:6px}.side .sec{font-size:16px;font-weight:600;padding:9px 10px;color:#F1EFDC;border-radius:8px;cursor:pointer;display:flex;align-items:center;list-style:none}.side .sec::-webkit-details-marker{display:none}.side .sec:hover{background:#96363e}.side .sec a{color:inherit;text-decoration:none}.side .sec::after{content:'';margin-left:auto;width:7px;height:7px;border:solid #F1EFDC;border-width:0 2px 2px 0;transform:rotate(-45deg);transition:transform .15s;opacity:.8}.side .grp[open]>.sec::after{transform:rotate(45deg)}.side .grp[open] .flag{display:none}
.side .sub{display:block;font-size:15px;color:#F1EFDC;text-decoration:none;border-radius:6px;padding:5px 10px 5px 26px}.side .i::before{margin-right:.6em;opacity:.85}
.side .on{background:#7a2a31;font-weight:600}
.side .who{margin-top:auto;position:sticky;bottom:0;background:${R};padding:16px 4px 18px;border-top:1px solid rgba(241,239,220,.22);display:flex;flex-direction:column;gap:10px}
.side .me{display:flex;align-items:center;gap:10px}
.side .me i{flex:none;width:38px;height:38px;border-radius:50%;background:${LY};color:${R};font-style:normal;font-weight:700;display:flex;align-items:center;justify-content:center}
.side .me b{display:block;font-size:15px}.side .me span{display:block;font-size:12px;color:${LY};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:170px}
.side .melinks{display:flex;gap:8px}.side .melinks a{flex:1;text-align:center;font-size:13px;color:#F1EFDC;text-decoration:none;border:1px solid rgba(241,239,220,.4);border-radius:8px;padding:7px 6px}
.side .melinks a:hover{background:#7a2a31}.side .melinks{flex-wrap:wrap}.side .melinks form{flex:1 1 100%}.side .showbtn{font:inherit;width:100%;font-size:13px;color:#F1EFDC;background:none;border:1px solid rgba(241,239,220,.4);border-radius:8px;padding:7px 6px;cursor:pointer}.side .showbtn:hover{background:#7a2a31}
.side div.grp .sec{cursor:default;font-size:15px}.side div.grp .sec::after{display:none}.side div.grp .sec:hover{background:none}.side .showon{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0;font-size:14px;font-weight:600;color:#F1EFDC}.side .showon button{font:inherit;color:#191919;background:#F1DDA9;border:0;border-radius:8px;padding:8px 14px;cursor:pointer}
.shell.full main{padding:0;gap:0}
.shell.full iframe{display:block;width:100%;height:100vh;border:0;background:#FBF8EF}
main{flex:999 1 560px;min-width:0;padding:32px;display:flex;flex-direction:column;gap:22px}
h1{font-family:'Cinzel Decorative',serif;font-weight:400;font-size:40px;margin:0;color:${R}}
h2{font-family:'Cinzel Decorative',serif;font-weight:400;font-size:24px;margin:0;color:${R}}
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
form.edit,div.edit{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px 22px}
form.edit label,div.edit label{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:600}
form.edit .wide{grid-column:1/-1}
input,select,textarea{font:inherit;font-size:15px;font-weight:400;padding:10px 12px;border:1px solid #cfc8a6;border-radius:8px;background:#fff}
textarea{min-height:90px;resize:vertical}
label.tick{flex-direction:row!important;align-items:center;gap:10px!important}
.checkbox{width:20px;height:20px}
.note{background:${LY};border-radius:10px;padding:12px 14px;font-size:14px}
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
.pfilters{display:flex;flex-wrap:wrap;gap:6px}
.pfilters a{font-size:13px;border:1px solid #cfc8a6;background:#fff;color:#191919;border-radius:999px;padding:5px 12px}
.pfilters a.on{background:${G};color:#fff;border-color:${G}}
.pfilters{margin:0 0 14px}.pfilters button{font:inherit;font-size:13px;border:1px solid #cfc8a6;background:#fff;border-radius:999px;padding:5px 12px;cursor:pointer}.pfilters button.on{background:${G};color:#fff;border-color:${G}}
.scards{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px}
.scard{position:relative;min-height:240px;border-radius:14px;background-size:cover;background-position:center;text-decoration:none;display:flex;flex-direction:column;justify-content:flex-end;padding:18px;overflow:hidden;border:1px solid #ddd8bd}
.scard:hover{box-shadow:0 8px 22px rgba(25,25,25,.18)}
.scard .badges{position:absolute;top:12px;left:12px;right:12px;display:flex;gap:6px;flex-wrap:wrap}
.scard .txt{display:flex;flex-direction:column;gap:4px}.scard b{font-family:'Cinzel Decorative',serif;font-weight:400;font-size:26px}.scard i{font-style:normal;font-size:15px}.scard small{font-size:13px;opacity:.9}
.scard .nophoto{position:absolute;top:34%;left:0;right:0;text-align:center;color:#4a4a42;font-size:13px}
.media{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:12px}
.media figure{margin:0;background:#fff;border:1px solid #ddd8bd;border-radius:10px;overflow:hidden}
.media .img{aspect-ratio:4/3;background-size:cover;background-position:center}
.media figcaption{font-size:12px;color:#4a4a42;padding:6px 8px;word-break:break-all}
`;

function firstName(email) {
  // Jordan signs in with the shared info@ address.
  const f = String(email || '').split('@')[0].split(/[._-]/)[0].replace(/^info$/i, 'jordan');
  return f ? f.charAt(0).toUpperCase() + f.slice(1) : 'You';
}

function nav(active, email) {
  const L = (href, label, key, pic, out) => `<a class="sub i i-${pic} ${key && active === key ? 'on' : ''}" href="${href}"${out ? ' target="_blank"' : ''}>${label}</a>`;
  const waiting = nav.review ? ` <span class="chip check" style="padding:1px 8px;margin-left:4px">${nav.review}</span>` : '';
  const wrote = nav.wrote ? ` <span class="chip check" style="padding:1px 8px;margin-left:4px">${nav.wrote}</span>` : '';
  const PIC = { Dashboard: 'home', Website: 'web', Marketing: 'plan', Enquiries: 'enquiry', Bookings: 'booking', People: 'people', Events: 'event', 'Finca La Lola': 'house', Projects: 'project', Finances: 'euro', Admin: 'settings' };
  // [heading, its pages, its own page]. Only the section you're in starts open.
  const sections = [
    ['Dashboard', [['/admin/tasks', 'Tasks', 'tasks', 'task']], 'home'],
    ['Website', [['/live/home', 'View live site', '', 'web', true], ['/admin/website', 'Edit mode', 'website', 'edit'], ['/admin/media', 'Photo library', 'media', 'photo']]],
    ['Marketing', [['/admin/marketing/overview', 'Overview', 'marketing_overview', 'year'], ['/admin/marketing', 'Plan', 'marketing', 'plan'], ['/admin/social', 'Social Media', 'social', 'photo'], ['/admin/campaigns', 'Email campaigns', 'campaigns', 'send'], ['/admin/newsletters', 'Newsletters', 'newsletters', 'mail'], ['/admin/templates', 'Template emails', 'templates', 'copy'], ['/admin/listings', 'Listings & platforms', 'listings', 'listing'], ['/admin/listings?kind=press', 'Press & promotion', 'listings_press', 'press'], ['/admin/testimonials', 'Testimonials', 'testimonials', 'quote']]],
    ['Enquiries', [['/admin/enquiries', 'All enquiries', 'enquiries', 'enquiry'], ['/admin/proposals', 'Proposals', 'proposals', 'file'], ['/admin/review', 'To review' + waiting, 'review', 'review'], ['/admin/ideas', 'Ideas', 'ideas', 'idea'], ['/admin/import', 'Import a list', 'import', 'upload']], null, waiting],
    ['Bookings', [['/admin/bookings', 'All bookings', 'bookings', 'booking'], ['/admin/agreements', 'Agreements', 'agreements', 'file'], ['/admin/calendar', 'Calendar', 'calendar', 'calendar']]],
    ['People', [['/admin/people', 'Everyone', 'people', 'people'], ['/admin/people?view=leaders', 'Retreat leaders', 'people_leaders', 'flower'], ['/admin/people?view=customers', 'Customers', 'people_customers', 'person'], ['/admin/people?view=subscribers', 'Subscribers', 'people_subscribers', 'mail'], ['/admin/organisations', 'Organisations', 'organisations', 'org'], ['/admin/organisations?kind=agency', 'Agencies', 'agencies', 'agency'], ['/admin/friends', 'Friends of La Lola', 'friends', 'heart']]],
    ['Events', [['/admin/events', 'All events', 'events', 'event'], ['/admin/events/plans', 'Event plans', 'event_plans', 'task'], ['/admin/events/proposals', 'Teacher proposals' + wrote, 'teacher_proposals', 'file']], null, wrote],
    ['Finca La Lola', [['/admin/rooms', 'Rooms', 'rooms', 'bed'], ['/admin/spaces', 'Facilities', 'spaces', 'space'], ['/admin/map', 'Map', 'map', 'map'], ['/admin/activities', 'Activities', 'activities', 'activity'], ['/admin/facts', 'House info', 'facts', 'info']]],
    ['Projects', [['/admin/projects', 'All projects', 'projects', 'project']]],
    ['Finances', [['/admin/finances', 'The year', 'finances', 'year'], ['/admin/finances/running', 'Running Costs', 'finances_running', 'running'], ['/admin/finances/projections', 'Projections', 'finances_projections', 'quote'], ['/admin/finances/suppliers', 'Suppliers', 'finances_suppliers', 'supplier'], ['/admin/finances/lines', 'All lines', 'finances_lines', 'lines']]],
    ['Admin', [['/admin/documents', 'Documents', 'documents', 'file'], ['/admin/policies', 'Policies & terms', 'policies', 'review'], ['/admin/claude', 'Claude', 'claude', 'claude']]],
  ].map(([name, pages, own, flag = '']) => {
    const open = active === own || pages.some((p) => p[2] === active);
    return `<details class="grp" name="menu"${open ? ' open' : ''}><summary class="sec${own && active === own ? ' on' : ''}">${own ? `<a class="i i-${PIC[name]}" href="/admin">${name}</a>` : `<span class="i i-${PIC[name]}">${name}</span>`}${flag ? `<span class="flag">${flag}</span>` : ''}</summary>${pages.map((p) => L(...p)).join('')}</details>`;
  }).join('\n');
  return `<nav class="side" aria-label="Main menu">
<a class="brand" href="/admin"><span>Finca La Lola</span><small>La Casera</small></a>
${sections}
<div class="who"><div class="me"><i aria-hidden="true">${esc(firstName(email).charAt(0))}</i><div><b>${esc(firstName(email))}</b><span>${esc(email)}</span></div></div><div class="melinks">${SHOW_BUTTON}<a href="/cdn-cgi/access/logout">Sign out</a></div></div>
</nav>`;
}

// The page frame without the real menu or the Add or change button, for showing.js.
const showFrame = (title, menu, content) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · La Casera · Finca La Lola</title><link rel="icon" href="/favicon.png"><meta name="theme-color" content="#A73E46">${FONTS}<style>${CSS}${UI_CSS}${ICON_CSS}</style></head><body><div class="shell">${menu}<main>${content}</main></div><script>${UI_JS}</script></body></html>`;

async function layoutAsync(env, title, active, email, content) {
  [nav.review, nav.wrote] = await Promise.all([reviewCount(env), wroteCount(env)]);
  return layout(title, active, email, content);
}
function layout(title, active, email, content, extraHead = '', full = false) {
  return html(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · La Casera · Finca La Lola</title><link rel="icon" href="/favicon.png"><link rel="manifest" href="/manifest.webmanifest"><meta name="theme-color" content="#A73E46">${FONTS}<style>${CSS}${UI_CSS}${ICON_CSS}${ADD_CSS}</style>${extraHead}</head><body><div class="shell${full ? ' full' : ''}">${nav(active, email)}<main>${full ? '' : `<div class="addbar noprint${active === 'home' ? ' lift' : ''}"><button class="btn i i-plus" type="button" data-pop="add" data-focus="text">Add or change</button></div>`}${content}</main></div>${addPopup}<script>${UI_JS}</script></body></html>`);
}

const KIND = { workshop: 'Workshop or class', treatment: 'Treatment', city: 'City or cultural visit', trip: 'Trip or day out', food: 'Food or evening', practice: 'Practice space', around: 'Around the Finca', house: 'The house & practical', project: 'Project, not built yet', room: 'Room', apartment: 'Apartment', bell_tent: 'Bell tent', pitch: 'Pitch', festival: 'Festival', retreat: 'Retreat', holistic_holiday: 'Holistic Holidays', day_event: 'Day event', private: 'Private', idea: 'Idea', planned: 'Planned', confirmed: 'Confirmed', 'on hold': 'On hold', past: 'Past', cancelled: 'Cancelled' };

function cell(name, v) {
  if (name === 'is_public') return v ? '<span class="chip pub">On the website</span>' : '<span class="chip hid">Hidden</span>';
  if (name === 'check_note') return v ? `<span class="chip check" title="${esc(v)}">To check</span>` : '';
  if (name === 'photo') return v ? `<span style="display:inline-block;width:64px;height:44px;border-radius:6px;background:url('/media/${encodeURI(v)}') center/cover"></span>` : '<span class="chip hid">No photo</span>';
  if (name === 'price_night' || name === 'price_week' || name === 'price_2weeks') return v === null || v === undefined || v === '' ? '' : '€' + esc(Number(v) ? Number(v).toLocaleString('en-GB') : v);
  if (name === 'kind') return esc(KIND[v] || v || '');
  if (typeof v === 'string' && v.length > 70) return esc(v.slice(0, 70)) + '…';
  return esc(v ?? '');
}

// What a card and its pop-up show. Everything else, the Spanish included, is on the edit page.
const CARD = {
  rooms: { sub: () => '', line: (r) => [r.sleeps && `Sleeps ${r.sleeps}`, Number(r.price_night) ? `€${Number(r.price_night).toLocaleString('en-GB')} a night` : ''] },
  spaces: { sub: (r) => r.tagline_en, line: (r) => [r.size, r.capacity && `Up to ${r.capacity} people`] },
  activities: { sub: (r) => r.short_en, line: (r) => [r.guide_price || r.price_band, r.duration] },
};
const NOT_IN_POP = ['name_en', 'kind', 'tagline_en', 'short_en', 'description_en', 'sort', 'beds24_id', 'is_public', 'photos'];
function cardsPage(name, email, results, onlyCheck, nCheck, saved) {
  const t = TABLES[name], c = CARD[name], first = t.groups[0][0], groupOf = (r) => (t.groups.some(([k]) => k === r.kind) ? r.kind : first);
  const card = (r) => photoCard({ id: r.id, href: `/admin/${name}/${r.id}`, photo: r.photo, title: r.name_en, sub: c.sub(r) || '', line: [...c.line(r), !r.is_public && 'Not on the website', r.check_note && 'To check'].filter(Boolean).join(' · ') });
  const body = t.groups.map(([k, label]) => cardGroup(label, results.filter((r) => groupOf(r) === k).map(card))).join('');
  const pops = results.map((r) => popup({ id: r.id, title: r.name_en, sub: c.sub(r) || '', pills: ['is_public', 'check_note'].map((f) => cell(f, r[f])).join(' '), href: `/admin/${name}/${r.id}`, open: 'Edit',
    rows: t.fields.filter((f) => !NOT_IN_POP.includes(f[0]) && !/_es$/.test(f[0]) && r[f[0]] !== null && r[f[0]] !== undefined && r[f[0]] !== '').map((f) => [f[0] === 'check_note' ? 'To check' : f[1].replace(' (English)', ''), /^price_(night|week|2weeks)$/.test(f[0]) ? cell(f[0], r[f[0]]) : `<span class="txt">${esc(KIND[r[f[0]]] || r[f[0]])}</span>`]),
    body: popPhoto(r.photo, r.name_en) + (r.description_en ? `<div class="txt">${esc(r.description_en)}</div>` : '') })).join('');
  return layout(t.title, name, email, `
<div class="top"><div><h1>${esc(t.title)}</h1><p class="lead">${esc(t.intro)}</p></div><div style="display:flex;gap:8px;flex-wrap:wrap">${nCheck || onlyCheck ? `<a class="btn2" href="/admin/${name}${onlyCheck ? '' : '?check=1'}">${onlyCheck ? 'Show all' : `Only things to check (${nCheck})`}</a>` : ''}<a class="btn i i-plus" href="/admin/${name}/new">Add ${/^[aeiou]/.test(t.single) ? 'an' : 'a'} ${esc(t.single)}</a></div></div>
${saved ? '<div class="note" style="background:#dfe7d8">Saved.</div>' : ''}
${body || '<p>Nothing here yet.</p>'}${pops}`);
}

async function listPage(env, name, email, url) {
  const t = TABLES[name];
  const onlyCheck = url.searchParams.get('check') === '1';
  const { results } = await env.DB.prepare(`SELECT * FROM ${name} WHERE ${t.where || '1'}${onlyCheck ? " AND COALESCE(check_note,'') <> ''" : ''} ORDER BY ${t.order}`).all();
  const labels = Object.fromEntries(t.fields.map((f) => [f[0], f[1]]));
  const nCheck = (await env.DB.prepare(`SELECT count(*) AS n FROM ${name} WHERE ${t.where || '1'} AND COALESCE(check_note,'') <> ''`).first()).n;
  if (t.cards) return cardsPage(name, email, results, onlyCheck, nCheck, url.searchParams.get('saved'));
  const head = t.list.map((c) => `<th>${esc(c === 'check_note' ? '' : (labels[c] || c).replace(' (English)', '').replace(' (e.g. Spring Saturdays)', '').replace('Price per night (€)', 'Night').replace('Price for a week (€)', 'Week').replace('Price for two weeks (€)', '2 weeks').replace('Show on the website', 'Website').replace(/^photo$/, 'Photo'))}</th>`).join('');
  // The line's name opens the pop-up: the first column, or the label where the first column is only a group.
  const main = name === 'facts' ? 'label' : t.list[0], nice = (c, v) => (/^\d{4}-\d\d-\d\d$/.test(v || '') ? dmy(v) : cell(c, v));
  const full = (f, v) => (f[2] === 'bool' ? (v ? 'Yes' : 'No') : typeof v === 'string' && v.length > 70 ? `<span class="txt">${esc(v.length > 400 ? v.slice(0, 390) + '…' : v)}</span>` : nice(f[0], v));
  const rows = results.map((r) => `<tr${rowAttrs(r.id)}>${t.list.map((c) => `<td>${c === main ? rowLink(r.id, `/admin/${name}/${r.id}`, r[c] || 'No name') : nice(c, r[c])}</td>`).join('')}</tr>`).join('');
  const pops = results.map((r) => popup({ id: r.id, title: r[main] || 'No name', pills: ['is_public', 'check_note'].map((c) => (c in r ? cell(c, r[c]) : '')).join(' '), href: `/admin/${name}/${r.id}`, open: 'Edit', rows: t.fields.filter((f) => !['photo', 'photos'].includes(f[2]) && !['is_public', main].includes(f[0]) && r[f[0]] !== null && r[f[0]] !== undefined && r[f[0]] !== '').map((f) => [f[0] === 'check_note' ? 'To check' : f[1], full(f, r[f[0]])]) })).join('');
  return layout(t.title, name, email, `
<div class="top"><div><h1>${esc(t.title)}</h1><p class="lead">${esc(t.intro)}</p></div><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn2" href="/admin/${name}${onlyCheck ? '' : '?check=1'}">${onlyCheck ? 'Show all' : `Only things to check (${nCheck})`}</a><a class="btn i i-plus" href="/admin/${name}/new">Add ${/^[aeiou]/.test(t.single) ? 'an' : 'a'} ${esc(t.single)}</a></div></div>
${url.searchParams.get('saved') ? '<div class="note" style="background:#dfe7d8">Saved.</div>' : ''}
<div class="panel tablebox"><table class="list"><thead><tr>${head}</tr></thead><tbody>${rows || `<tr><td colspan="${t.list.length}">Nothing here yet.</td></tr>`}</tbody></table></div>${pops}`);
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
<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><label class="btn i i-upload" style="cursor:pointer">Upload new<input id="pfile" type="file" accept="image/*" multiple hidden data-tags="${esc(nameTag)}" data-folder="${esc(['rooms', 'spaces'].includes(n) ? n : 'other')}"></label><span id="pupmsg" class="lead" style="margin:0"></span></div>
<div class="pfilters"><button type="button" data-f="__chosen">Chosen</button>${nameTag ? `<button type="button" data-f="__tagged">Tagged "${esc(cap(nameTag))}"</button>` : ''}<button type="button" data-f="" class="on">All</button>${folders.map((x) => `<button type="button" data-f="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>
<div class="ptiles">${tiles || ''}</div></div>${QUICK_UPLOAD_JS}
<script>(function(){var box=document.currentScript.previousElementSibling.previousElementSibling?document.currentScript.parentElement:document;var tiles=[].slice.call(document.querySelectorAll('.ptile'));
function count(){var n=document.querySelectorAll('.ptile input[type=checkbox]:checked').length;document.getElementById('pcount').textContent=n+' chosen';}
tiles.forEach(function(t){var cb=t.querySelector('input[type=checkbox]'),st=t.querySelector('input[type=radio]');cb.addEventListener('change',function(){t.dataset.chosen=cb.checked?1:0;if(!cb.checked&&st.checked)st.checked=false;count();});st.addEventListener('change',function(){if(st.checked){cb.checked=true;t.dataset.chosen=1;count();}});});
var pf=document.getElementById('pfile'),pm=document.getElementById('pupmsg'),box=document.querySelector('.ptiles');
function wire(t){var cb=t.querySelector('input[type=checkbox]'),st=t.querySelector('input[type=radio]');cb.addEventListener('change',function(){t.dataset.chosen=cb.checked?1:0;if(!cb.checked&&st.checked)st.checked=false;count();});st.addEventListener('change',function(){if(st.checked){cb.checked=true;t.dataset.chosen=1;count();}});}
pf.addEventListener('change',function(){var files=[].slice.call(pf.files);pf.value='';var chain=Promise.resolve();
files.forEach(function(f,i){chain=chain.then(function(){pm.textContent='Uploading '+(i+1)+' of '+files.length+'…';return window.fllUpload(f,pf.dataset.tags,pf.dataset.folder).then(function(a){
var k=a.r2_key.replace(/"/g,'&quot;'),t=document.createElement('div');t.className='ptile';t.dataset.chosen='1';t.dataset.tagged='1';t.dataset.folder=pf.dataset.folder;
t.innerHTML='<label class="psel"><input type="checkbox" name="photos" value="'+k+'" checked><span class="pimg" style="background-image:url(/media/'+encodeURI(a.r2_key)+')"></span><span class="ptick" aria-hidden="true">✓</span></label><label class="pstar" title="Make this the main photo"><input type="radio" name="main_photo" value="'+k+'"><span aria-hidden="true">★</span><span class="sr">Main photo</span></label>';
box.insertBefore(t,box.firstChild);tiles.push(t);wire(t);if(!document.querySelector('.ptile input[type=radio]:checked'))t.querySelector('input[type=radio]').checked=true;count();});});});
chain.then(function(){pm.textContent=files.length===1?'Uploaded and chosen. Save to keep it.':'Uploaded and chosen. Star the main one, then save.';}).catch(function(e){pm.textContent=e.message||'Upload failed, try again.';});});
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
${backLink('/admin/' + name, 'All ' + t.title.toLowerCase())}${name === 'events' && r ? eventTabs(r.id, 'details') : ''}
<div class="top"><h1>${esc(title)}</h1></div>
${saved ? '<div class="note" style="background:#dfe7d8">Saved.</div>' : ''}
${r && r.check_note ? `<div class="note"><b>To check:</b> ${esc(r.check_note)}</div>` : ''}
<form class="edit panel" method="post" action="/admin/${name}/${id}">
${fields}
<label class="wide" style="background:${LY};padding:12px;border-radius:10px">${esc(check[1])}: anything still to confirm. Clear it once it's right.<textarea name="check_note">${esc(r ? r.check_note ?? '' : '')}</textarea></label>
<div class="wide" style="display:flex;gap:10px;flex-wrap:wrap;justify-content:space-between"><div style="display:flex;gap:10px"><button class="btn" type="submit" name="__back" value="1">Save and back</button><button class="btn2" type="submit">Save and keep editing</button><a class="btn2" href="/admin/${name}">Cancel</a></div>
${r ? `<button class="btn-del i i-bin" type="submit" formaction="/admin/${name}/${id}/delete" onclick="return confirm('Delete this ${esc(t.single)}? This cannot be undone.')">Delete</button>` : ''}</div>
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

async function home(env, email, url) {
  const line = (href, title, about, end) => `<a class="tk" href="${href}"><div><b style="font-weight:600">${title}</b>${about ? `<span class="more">${about}</span>` : ''}</div><div class="end"><span class="by">${end}</span></div></a>`;
  // What needs checking in Rooms, Facilities, Activities, House info and Events, by page.
  const checks = [];
  for (const [name, t] of Object.entries(TABLES)) {
    const { results } = await env.DB.prepare(`SELECT id, ${name === 'facts' ? 'label' : t.list[0]} AS label FROM ${name} WHERE ${t.where || '1'} AND COALESCE(check_note,'') <> '' ORDER BY ${t.order}`).all();
    if (results.length) checks.push(line(`/admin/${name}?check=1`, esc(t.title), esc(results.slice(0, 3).map((r) => r.label).join(', ')) + (results.length > 3 ? ` and ${results.length - 3} more` : ''), `${results.length} to check`));
  }
  const drafts = (await env.DB.prepare("SELECT page_slug AS slug, count(*) AS n FROM blocks WHERE COALESCE(draft_json,'') <> COALESCE(live_json,'') GROUP BY page_slug ORDER BY n DESC, page_slug").all()).results
    .map((p) => line(`/admin/website?page=${encodeURIComponent(p.slug)}`, esc(p.slug.charAt(0).toUpperCase() + p.slug.slice(1).replace(/-/g, ' ')), '', `${p.n} ${p.n === 1 ? 'change' : 'changes'}`));
  const some = (list, empty) => list.slice(0, 6).join('') + (list.length > 6 ? `<details><summary class="tk" style="cursor:pointer">See ${list.length - 6} more</summary>${list.slice(6).join('')}</details>` : '') || `<p class="lead" style="margin:0">${empty}</p>`;
  const note = url && url.searchParams.get('snapshot');
  return layout('Dashboard', 'home', email, `
<div class="top"><div><h1>Welcome, ${esc(firstName(email))}</h1><p class="lead">What needs you today.</p></div></div>
${await addBox(env, url)}${await adminPanel(env)}${await marketingPanel(env)}${await waitingPanel(env)}
<section class="panel"><h2 style="margin:0 0 12px">Website</h2><div class="todo"><div><h3>Not published yet</h3>${some(drafts, 'Everything is published.')}</div><div><h3>Details to check</h3>${some(checks, 'Nothing to check.')}</div></div>
<details class="fed"${note ? ' open' : ''}><summary>Sunday review</summary><p class="lead">Each Sunday evening a copy of the website copy, rooms, facilities, activities, events and house info is saved for the review (no guest data). Save one now to include today's changes.</p>${note ? `<div class="note" style="margin:8px 0">${esc(note)}</div>` : ''}<form method="post" action="/admin/snapshot"><button class="btn2" type="submit">Save a snapshot now</button></form></details></section>`);
}

async function websitePage(env, email, url) {
  const slug = /^[a-z0-9-]{1,60}$/.test(url.searchParams.get('page') || '') ? url.searchParams.get('page') : 'home';
  const lang = url.searchParams.get('lang') === 'es' ? 'es' : 'en';
  // The page itself carries the floating bar (pages, EN/ES, Publish, back to Backstage).
  // Moving around inside it updates this address, so a refresh stays on the same page.
  return layout('Edit mode', 'website', email, `<iframe id="site" title="The website in Edit mode" src="/preview/${slug}?edit=1&lang=${lang}"></iframe>
<script>addEventListener('message',function(e){if(e.origin!==location.origin||!e.data||e.data.fll!=='page')return;var u='/admin/website?page='+encodeURIComponent(e.data.slug)+'&lang='+e.data.lang;if(location.pathname+location.search!==u)history.replaceState(null,'',u);});</script>`, '', true);
}

export async function handleAdmin(request, env, url, email) {
  if (url.pathname === '/admin/showing' && request.method === 'POST') return setShowing((await request.formData()).get('on') === '1');
  if (isShowing(request)) return showingPage(request, env, url, showFrame);
  const path = url.pathname.replace(/\/+$/, '') || '/admin';
  const parts = path.split('/').filter(Boolean); // ['admin', ...]
  const method = request.method;
  [nav.review, nav.wrote] = await Promise.all([reviewCount(env), wroteCount(env)]);

  // JSON API used by the website editor
  if (parts[0] === 'api') {
    if (parts[2] === 'media') return mediaApi(request, env, parts, url);
    if (parts[2] === 'map') return mapRoutes({ env, request, parts });
    if (parts[2] === 'recphoto' && method === 'POST') {
      // Edit mode: a photo clicked on a room, space, activity or event card becomes that record's main photo.
      const b = await request.json().catch(() => null);
      if (!b || !['rooms', 'spaces', 'activities', 'events'].includes(b.table) || !Number.isInteger(b.id) || typeof b.key !== 'string') return json({ error: 'bad request' }, 400);
      const m = await env.DB.prepare('SELECT 1 FROM media WHERE r2_key = ?').bind(b.key).first();
      if (!m) return json({ error: 'unknown photo' }, 400);
      await env.DB.batch([
        env.DB.prepare(`UPDATE ${b.table} SET photo = ? WHERE id = ?`).bind(b.key, b.id),
        env.DB.prepare('UPDATE photo_links SET is_main = 0 WHERE record_type = ? AND record_id = ?').bind(b.table, b.id),
        env.DB.prepare('DELETE FROM photo_links WHERE record_type = ? AND record_id = ? AND r2_key = ?').bind(b.table, b.id, b.key),
        env.DB.prepare('INSERT INTO photo_links (record_type, record_id, r2_key, is_main, sort) VALUES (?, ?, ?, 1, -1)').bind(b.table, b.id, b.key),
      ]);
      return json({ ok: true });
    }
    if (parts[2] === 'publish-all' && method === 'POST') {
      // Every page's drafts go live in one go.
      const { results } = await env.DB.prepare("SELECT DISTINCT page_slug FROM blocks WHERE COALESCE(draft_json,'') <> COALESCE(live_json,'')").all();
      await env.DB.batch([
        env.DB.prepare("UPDATE blocks SET live_json = draft_json WHERE COALESCE(draft_json,'') <> COALESCE(live_json,'')"),
        ...results.map((r) => env.DB.prepare("UPDATE pages SET status = 'live' WHERE slug = ?").bind(r.page_slug)),
      ]);
      return json({ ok: true, pages: results.length });
    }
    if (parts[2] === 'pending-all') {
      const r = await env.DB.prepare("SELECT count(*) AS n, count(DISTINCT page_slug) AS p FROM blocks WHERE COALESCE(draft_json,'') <> COALESCE(live_json,'')").first();
      return json({ n: r ? r.n : 0, pages: r ? r.p : 0 });
    }
    if (parts[2] === 'pending') {
      const slug = url.searchParams.get('page') || 'home';
      const r = await env.DB.prepare("SELECT count(*) AS n FROM blocks WHERE page_slug = ? AND COALESCE(draft_json,'') <> COALESCE(live_json,'')").bind(slug).first();
      return json({ n: r ? r.n : 0 });
    }
    if (parts[2] === 'publish' && method === 'POST') {
      const slug = url.searchParams.get('page') || 'home';
      await env.DB.batch([
        env.DB.prepare('UPDATE blocks SET live_json = draft_json WHERE page_slug = ?').bind(slug),
        env.DB.prepare("UPDATE pages SET status = 'live' WHERE slug = ?").bind(slug),
      ]);
      return json({ ok: true });
    }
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

  if (parts.length === 1) return home(env, email, url);
  if (parts[1] === 'snapshot' && method === 'POST') {
    const r = await saveSnapshot(env);
    return redirect('/admin?snapshot=' + encodeURIComponent(r.ok ? 'Snapshot saved for the Sunday review.' : r.error));
  }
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
  if (['calendar', 'listings', 'documents'].includes(section)) {
    const out = await opsRoutes({ env, request, url, parts, method, email, layout: (t, act, em, c) => layoutAsync(env, t, act, em, c) });
    if (out) return out;
  }
  if (section === 'map') return mapRoutes({ env, request, parts, email, layout: (t, act, em, c) => layoutAsync(env, t, act, em, c) });
  if (section === 'add') return addRoutes({ env, request, method, email, layout: (t, act, em, c) => layoutAsync(env, t, act, em, c) });
  if (section === 'claude') return claudeRoutes({ env, request, url, parts, method, email, layout: (t, act, em, c) => layoutAsync(env, t, act, em, c) });
  if (section === 'testimonials') return testimonialRoutes({ env, request, url, parts, method, email, layout: (t, act, em, c) => layoutAsync(env, t, act, em, c) });
  if (section === 'social') return socialRoutes({ env, request, url, parts, method, email, css: BRIEF_CSS, layout: (t, act, em, c) => layoutAsync(env, t, act, em, c) });
  if (section === 'policies') return policyRoutes({ env, request, url, parts, method, email, css: BRIEF_CSS, layout: (t, act, em, c) => layoutAsync(env, t, act, em, c) });
  if (section === 'agreements') return agreementRoutes({ env, request, url, parts, method, email, css: BRIEF_CSS, layout: (t, act, em, c) => layoutAsync(env, t, act, em, c) });
  if (section === 'proposals') return proposalRoutes({ env, request, url, parts, method, email, css: BRIEF_CSS, layout: (t, act, em, c) => layoutAsync(env, t, act, em, c) });
  if (section === 'campaigns' || section === 'templates') return (section === 'templates' ? templateRoutes : campaignRoutes)({ env, request, url, parts, method, email, css: BRIEF_CSS, layout: (t, act, em, c) => layoutAsync(env, t, act, em, c) });
  if (section === 'newsletters') return newsRoutes({ env, request, url, parts, method, email, layout: (t, act, em, c) => layoutAsync(env, t, act, em, c) });
  if (section === 'marketing') return planRoutes({ env, request, url, parts, method, email, layout: (t, act, em, c) => layoutAsync(env, t, act, em, c) });
  if (section === 'finances' || section === 'money') return financesRoutes({ env, request, url, parts, method, email, layout: (t, act, em, c) => layoutAsync(env, t, act, em, c) });
  if (section === 'projects') return projectsRoutes({ env, request, url, parts, method, email, layout: (t, act, em, c) => layoutAsync(env, t, act, em, c) });
  if (['organisations', 'bookings'].includes(section)) {
    const out = await bookingsRoutes({ env, request, url, parts, method, email, layout: (t, act, em, c) => layoutAsync(env, t, act, em, c) });
    if (out) return out;
  }
  if (['people', 'enquiries', 'review', 'import', 'tasks', 'ideas', 'file', 'files'].includes(section)) {
    const out = await peopleRoutes({ env, request, url, parts, method, email, layout: (t, act, em, c) => layoutAsync(env, t, act, em, c) });
    if (out) return out;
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
<div class="top"><div><h1>Friends of La Lola</h1><p class="lead">Everyone who has signed up on the website. They get the code below for 10% off 2027 bookings.</p></div><a class="btn2 i i-download" href="/admin/friends?csv=1">Download as a spreadsheet (CSV)</a></div>
<section class="keys"><div><b>${results.length}</b><span>Friends</span></div><div><b>${esc(code ? code.value_en : '')}</b><span>Discount code${code ? ` · <a href="/admin/facts/${code.id}">change</a>` : ''}</span></div><div><b>${results.filter((r) => r.lang === 'es').length}</b><span>Signed up in Spanish</span></div></section>
<div class="panel tablebox"><table class="list"><thead><tr><th>Email</th><th>Name</th><th>Language</th><th>Signed up</th></tr></thead><tbody>${results.map((r) => `<tr><td>${esc(r.email)}</td><td>${esc(r.name)}</td><td>${r.lang === 'es' ? 'Spanish' : 'English'}</td><td>${dmy(r.created_at)}</td></tr>`).join('') || '<tr><td colspan="4">No Friends yet. The sign-up goes live with the website.</td></tr>'}</tbody></table></div>`);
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
    if (section === 'events' && (id === 'proposals' || parts[3] === 'proposal')) return teacherRoutes({ env, request, url, parts, method, email, css: BRIEF_CSS, layout: (t, act, em, c) => layoutAsync(env, t, act, em, c) });
    if (section === 'events' && (id === 'plans' || id === 'series' || parts[3] === 'plan')) return (id === 'plans' ? plansPage : id === 'series' ? seriesPage : eventPlanPage)({ env, request, url, parts, method, email, css: BRIEF_CSS, layout });
    if (!id) return section === 'events' ? eventsPage(env, email, url, layout) : listPage(env, section, email, url);
    if (id !== 'new' && !/^\d+$/.test(id)) return html('Not found', 404);
    if (method === 'POST') {
      if (parts[3] === 'delete' && id !== 'new') { await env.DB.batch([env.DB.prepare(`DELETE FROM ${section} WHERE id = ?`).bind(id), env.DB.prepare('DELETE FROM photo_links WHERE record_type = ? AND record_id = ?').bind(section, id), ...(section === 'events' ? [env.DB.prepare('DELETE FROM event_plans WHERE key = ?').bind(String(id)), ...deletePages(env, Number(id))] : [])]); return redirect('/admin/' + section); }
      const fd = await request.formData();
      if (section === 'events' && fd.get('quick') && id !== 'new') return saveEventStatus(env, id, fd);
      const newId = await saveRecord(env, section, id, fd);
      if (fd.get('__back')) return redirect(`/admin/${section}?saved=${newId}`);
      return redirect(`/admin/${section}/${newId}?saved=1`);
    }
    return editPage(env, section, id, email, url.searchParams.get('saved') === '1');
  }
  return html('Not found', 404);
}
