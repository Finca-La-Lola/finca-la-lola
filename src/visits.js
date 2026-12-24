// The visit counter for the public website. It adds one to a total and keeps nothing about the visitor.
// The script goes on public pages only (see renderPage in site.js), so /admin, /live, /preview, Edit mode, proposals,
// the holding page and pages that aren't found are never counted.

export const madrid = (at = new Date()) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(at).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
};

const ROBOT = /bot\b|bot\/|crawl|spider|slurp|preview|headless|lighthouse|monitor|uptime|facebookexternalhit|whatsapp|curl|wget|python|java\/|go-http|axios|node-fetch|scrapy|phantom|puppeteer|playwright|archiver|validator|fetcher|scanner/i;
const SEARCH = /(^|\.)(google|bing|duckduckgo|ecosia|yahoo|qwant|startpage|yandex|baidu)\.[a-z.]{2,6}$|(^|\.)search\.brave\.com$/;
const SOCIAL = /(^|\.)(instagram|facebook|messenger|threads)\.(com|net)$|^(fb\.me|fb\.com)$/;
const MAIL = /^(mail|outlook|webmail)\.|(^|\.)(mail\.google\.com|outlook\.live\.com|outlook\.office\.com|mail\.yahoo\.com)$/;
const host = (v) => { const s = String(v || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split(/[/?#:]/)[0]; return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(s) && s.length <= 60 ? s : ''; };

// What kind of place someone came from. listings: [{ id, hosts }].
export function sourceOf({ from, tag, ad }, listings = []) {
  if (ad || tag === 'google') return 'google_ads';
  if (tag === 'meta') return 'meta_ads';
  if (['social', 'instagram', 'facebook'].includes(tag)) return 'social';
  if (['email', 'newsletter'].includes(tag)) return 'email';
  const h = host(from);
  if (!h) return 'direct';
  const l = listings.find((x) => x.hosts.some((y) => h === y || h.endsWith('.' + y)));
  if (l) return 'listing:' + l.id;
  return SOCIAL.test(h) ? 'social' : MAIL.test(h) ? 'site:' + h : SEARCH.test(h) ? 'search' : 'site:' + h;
}

// No more than this many a minute from each copy of the Worker, so nobody can run the numbers up quickly.
const MOST = 240; let minute = 0, used = 0;
const none = () => new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });

export async function countVisit(request, env, ctx, url) {
  const h = (k) => request.headers.get(k) || '';
  if (request.method !== 'POST' || h('origin') !== url.origin || Number(h('content-length')) > 2000) return none();
  if (ROBOT.test(h('user-agent')) || !h('user-agent') || /(^|;\s*)fll_skip=1/.test(h('cookie'))) return none();
  const now = Math.floor(Date.now() / 60000);
  if (now !== minute) { minute = now; used = 0; }
  if (++used > MOST) return none();
  const b = await request.json().catch(() => null);
  if (!b || typeof b !== 'object') return none();
  ctx.waitUntil(add(env, b, url.hostname).catch(() => {}));
  return none();
}

async function add(env, b, own) {
  const page = String(b.page || '').replace(/^\/+|\/+$/g, '') || 'home', word = (v, n) => String(v || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, n);
  if (!/^[a-z0-9-]{1,80}$/.test(page)) return;
  const from = host(b.from), inside = !!from && from === host(own), again = b.again === true;
  const outside = from && !inside ? (await env.DB.prepare("SELECT id, website, url FROM listings WHERE COALESCE(website, url, '') <> ''").all()).results.map((l) => ({ id: l.id, hosts: [host(l.website), host(l.url)].filter(Boolean) })) : [];
  const source = inside ? '' : sourceOf({ from, tag: word(b.source, 20), ad: b.ad === true }, outside), t = madrid();
  // Only a page that is really on the website, a campaign that is really in the plan and a post that really exists.
  await env.DB.prepare(`INSERT INTO site_visits (day, hour, page, lang, source, campaign, post, views, visits)
    SELECT ?1, ?2, slug, ?4, ?5, COALESCE((SELECT tag FROM campaigns WHERE tag = ?6 AND ?6 <> '' LIMIT 1), ''), COALESCE((SELECT 'post-' || id FROM marketing_posts WHERE 'post-' || id = ?7), ''), 1, ?8 FROM pages WHERE slug = ?3 AND status = 'live'
    ON CONFLICT (day, hour, page, lang, source, campaign, post) DO UPDATE SET views = views + 1, visits = visits + excluded.visits`)
    .bind(t.day, t.hour, page, b.lang === 'es' ? 'es' : 'en', source, word(b.campaign, 60), word(b.post, 20), inside || again ? 0 : 1).run();
}

// Sends the page, the language, the NAME of the site they came from (never its full address) and any tag in the link.
// It doesn't store or read anything on their device, and if it fails the page carries on as normal.
export const COUNT_JS = `<script>(function(){function go(){try{if(navigator.webdriver)return;var q=new URLSearchParams(location.search),r='',n=(performance.getEntriesByType('navigation')[0]||{}).type;try{r=document.referrer?new URL(document.referrer).hostname:''}catch(e){}
fetch('/api/seen',{method:'POST',keepalive:true,headers:{'content-type':'application/json'},body:JSON.stringify({page:location.pathname,lang:document.documentElement.lang,from:r,again:n==='reload'||n==='back_forward',source:q.get('utm_source')||'',campaign:q.get('utm_campaign')||'',post:q.get('utm_content')||'',ad:q.has('gclid')||q.has('gbraid')||q.has('wbraid')})}).catch(function(){})}catch(e){}}
if(document.prerendering)document.addEventListener('prerenderingchange',go,{once:true});else go()})();</script>`;

export const skipCookie = (on) => `fll_skip=${on ? 1 : 0}; Path=/; Max-Age=${on ? 34560000 : 0}; HttpOnly; Secure; SameSite=Lax`;
export const isSkipped = (request) => /(^|;\s*)fll_skip=1/.test(request.headers.get('cookie') || '');
