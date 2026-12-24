// Finca La Lola: one Worker for the public site, the dashboard and photos.
import figtree from '../assets/fonts/figtree.woff2';
import figtreeExt from '../assets/fonts/figtree-ext.woff2';
import cinzel400 from '../assets/fonts/cinzel-400.woff2';
import cinzel700 from '../assets/fonts/cinzel-700.woff2';
import caveat from '../assets/fonts/caveat.woff2';
import { html, json, FONTS, getPhoto } from './lib.js';
import { handleAdmin } from './admin.js';
import { renderPage } from './site.js';
import { saveSnapshot } from './snapshot.js';
import { upsertPerson, addTimeline } from './people.js';
import { campaignForTag } from './plan.js';
import { receiveEmail } from './intake.js';
import { publicProposal } from './proposals.js';
import { publicTeacher } from './teacher.js';
import { claudePublic } from './claude.js';
import { countVisit } from './visits.js';
import { isShowing } from './showing.js';
import { mapScript } from './finca-map.js';
import logo160 from '../public/logo-160.png';
import logo320 from '../public/logo-320.png';
import favicon from '../public/favicon.png';
import mapPng from '../public/explore-andalusia.png';
import icon192 from '../public/app-icon-192.png';
import icon512 from '../public/app-icon-512.png';

const FONT = { 'figtree.woff2': figtree, 'figtree-ext.woff2': figtreeExt, 'cinzel-400.woff2': cinzel400, 'cinzel-700.woff2': cinzel700, 'caveat.woff2': caveat };
const STATIC = { '/logo-160.png': logo160, '/logo-320.png': logo320, '/favicon.png': favicon, '/explore-andalusia.png': mapPng, '/app-icon-192.png': icon192, '/app-icon-512.png': icon512 };

// Lets Backstage be installed as an app (Chrome: menu, then Install app or Add to home screen).
const MANIFEST = JSON.stringify({
  name: 'La Casera · Finca La Lola', short_name: 'La Casera', start_url: '/admin', scope: '/', display: 'standalone',
  background_color: '#F1EFDC', theme_color: '#A73E46',
  icons: [{ src: '/app-icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/app-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }],
});

const HOLDING = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Finca La Lola</title><link rel="icon" href="/favicon.png">
${FONTS}
<style>
body{margin:0;min-height:100vh;display:flex;flex-direction:column;background:#FBF8EF;color:#191919;font-family:Figtree,sans-serif}
main{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:48px 24px;gap:14px}
h1{font-family:'Cinzel Decorative',serif;font-weight:400;font-size:clamp(40px,8vw,72px);color:#A73E46;margin:0}
p{font-size:19px;line-height:1.5;max-width:560px;margin:0}
a{color:#A73E46;font-weight:600}
.z1{height:8px;background:#F0A33A}.z2{height:28px;background:#A73E46}
</style></head><body>
<main><h1>Finca La Lola</h1>
<p>Retreats, gatherings and slow holidays near Archidona, Andalucía.</p>
<p>Our new website is on its way.</p>
<p><a href="mailto:info@fincalalola.com">info@fincalalola.com</a></p></main>
<div class="z1"></div><div class="z2"></div>
</body></html>`;

const NEEDS_LOGIN = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Login needed</title>
<style>body{font-family:system-ui,sans-serif;max-width:640px;margin:80px auto;padding:0 24px;line-height:1.6;color:#191919}h1{color:#A73E46}</style></head><body>
<h1>The dashboard is locked</h1>
<p>La Casera only opens for people signed in through Cloudflare Access, and it wasn't told who you are.</p>
<p>Reload this page and sign in if you are asked. If you still see this, the fault is in the website, not in your sign-in: tell the Backstage build chat.</p>
</body></html>`;

async function signedInEmail(ctx) {
  // Cloudflare Access fills ctx.access only after it has checked the person's login.
  if (!ctx || !ctx.access) return null;
  try {
    const id = await ctx.access.getIdentity();
    return (id && id.email) || null;
  } catch (e) {
    return null;
  }
}

export default {
  // Forwarded emails (once fincalalola.com's email routing points here). They only ever land in To review.
  async email(message, env, ctx) {
    await receiveEmail(message, env);
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(saveSnapshot(env));
  },

  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const p = url.pathname;

    if (p === '/manifest.webmanifest') return new Response(MANIFEST, { headers: { 'content-type': 'application/manifest+json', 'cache-control': 'public, max-age=3600' } });

    if (STATIC[p]) return new Response(STATIC[p], { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400' } });

    const font = p.match(/^(?:\/proposal)?\/fonts\/([a-z0-9-]+\.woff2)$/);
    if (font) return FONT[font[1]] ? new Response(FONT[font[1]], { headers: { 'content-type': 'font/woff2', 'cache-control': 'public, max-age=31536000, immutable' } }) : new Response('Not found', { status: 404 });

    // The drawing of the Finca. It holds no places or words: those come with the page.
    if (p === '/finca-map.js') return mapScript(url);

    if (p === '/api/health') {
      const row = await env.DB.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type='table'").first();
      return json({ ok: true, tables: row ? row.n : 0 });
    }

    // Adds one to the website's totals. Only the public pages call it.
    if (p === '/api/seen') return countVisit(request, env, ctx, url);

    if (p === '/api/friends' && request.method === 'POST') {
      const b = await request.json().catch(() => null);
      const es = b && b.lang === 'es';
      if (!b || b.website) return json({ ok: false, error: 'Something went wrong.' }, 400);
      const email = String(b.email || '').trim().toLowerCase().slice(0, 200);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ ok: false, error: es ? 'Revisa tu email.' : 'Please check your email address.' }, 400);
      if (!b.consent) return json({ ok: false, error: es ? 'Marca la casilla para unirte.' : 'Please tick the box to join.' }, 400);
      const consent = 'Yes, send me news and dates from Finca La Lola. I can unsubscribe at any time.';
      await env.DB.prepare('INSERT INTO friends (email, name, lang, consent_text, source) VALUES (?, ?, ?, ?, ?) ON CONFLICT(email) DO NOTHING')
        .bind(email, String(b.name || '').trim().slice(0, 120) || null, es ? 'es' : 'en', consent, 'website').run();
      const fp = await upsertPerson(env, { name: String(b.name || '').trim().slice(0, 120), email, lang: es ? 'es' : 'en', roles: 'friend', source: 'friends sign-up', consent: true, consent_text: consent });
      await env.DB.prepare('UPDATE people SET no_news = 0 WHERE id = ?').bind(fp).run();
      await addTimeline(env, { person_id: fp, kind: 'form', summary: 'Joined the Friends of La Lola on the website' });
      const code = await env.DB.prepare("SELECT value_en FROM facts WHERE key = 'friends_code'").first();
      const c = code && code.value_en ? code.value_en : '';
      const message = es
        ? `¡Bienvenido a los Amigos de La Lola!${c ? ' Tu código para un 10% de descuento en 2027: ' + c : ''}`
        : `Welcome to the Friends of La Lola!${c ? ' Your code for 10% off bookings in 2027: ' + c : ''}`;
      return json({ ok: true, message });
    }

    if (p === '/api/enquiry' && request.method === 'POST') {
      const b = await request.json().catch(() => null);
      const es = b && b.lang === 'es';
      if (!b || b.website) return json({ ok: false, error: 'Something went wrong.' }, 400);
      const email = String(b.email || '').trim().toLowerCase().slice(0, 200);
      const name = String(b.name || '').trim().slice(0, 120);
      const message = String(b.message || '').trim().slice(0, 5000);
      if (!name || !message) return json({ ok: false, error: es ? 'Escribe tu nombre y un mensaje.' : 'Please add your name and a message.' }, 400);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ ok: false, error: es ? 'Revisa tu email.' : 'Please check your email address.' }, 400);
      const f = (k, n) => String(b[k] || '').trim().slice(0, n) || null;
      const topic = f('topic', 80) || '';
      // The campaign tag from the link they came in on, if there was one.
      const link = (v, n) => String(v || '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '').slice(0, n) || null;
      const tag = link(b.utm_campaign, 60);
      const stream = /^Event:|^An event/i.test(topic) ? 'event' : /^Hosting/i.test(topic) ? 'venue_hire' : /^Renting/i.test(topic) ? 'rental' : /^A stay/i.test(topic) ? 'stay' : 'other';
      const pid = await upsertPerson(env, { name, email, phone: f('phone', 60), lang: es ? 'es' : 'en', source: 'website form', interests: stream === 'other' ? '' : stream.replace('_', ' '),
        consent: !!b.friend, consent_text: 'Ticked "Also make me a Friend of La Lola" on the contact form.', roles: b.friend ? 'friend' : '' });
      if (b.friend) await env.DB.prepare('UPDATE people SET no_news = 0 WHERE id = ?').bind(pid).run();
      const er = await env.DB.prepare("INSERT INTO enquiries (name, email, phone, topic, dates, people, message, lang, source, person_id, stream, campaign_id, campaign_tag, campaign_source, campaign_content, received_on) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, date('now'))")
        .bind(name, email, f('phone', 60), topic || null, f('dates', 120), f('people', 40), message, es ? 'es' : 'en', 'website', pid, stream, await campaignForTag(env, tag), tag, link(b.utm_source, 40), link(b.utm_content, 40)).run();
      await addTimeline(env, { person_id: pid, enquiry_id: er.meta.last_row_id, kind: 'form', summary: 'Enquiry from the website: ' + topic });
      await env.DB.prepare("INSERT INTO messages (person_id, enquiry_id, thread_key, direction, sent_at, from_name, from_email, subject, body, source) VALUES (?, ?, ?, 'in', datetime('now'), ?, ?, ?, ?, 'website form')")
        .bind(pid, er.meta.last_row_id, 'enquiry-' + er.meta.last_row_id, name, email, topic || 'Website enquiry', message).run();
      if (b.friend) {
        await env.DB.prepare('INSERT INTO friends (email, name, lang, consent_text, source) VALUES (?, ?, ?, ?, ?) ON CONFLICT(email) DO NOTHING')
          .bind(email, name, es ? 'es' : 'en', 'Ticked "Also make me a Friend of La Lola" on the contact form.', 'contact form').run();
      }
      return json({ ok: true, title: es ? '¡Gracias!' : 'Thank you!', message: es ? 'Hemos recibido tu mensaje y te responderemos en uno o dos días.' : 'We have your message and will get back to you within a day or two.' });
    }

    if (p.startsWith('/media/')) {
      const key = decodeURIComponent(p.slice(7));
      if (key.startsWith('private/')) return new Response('Not found', { status: 404 }); // emails' attachments: only through Backstage
      const obj = await getPhoto(env, key);
      if (!obj) return new Response('Not found', { status: 404 });
      return new Response(obj.body, { headers: { 'content-type': obj.httpMetadata?.contentType || 'application/octet-stream', 'cache-control': 'public, max-age=31536000, immutable' } });
    }

    // Claude's private connector. It has its own keys: see claude.js.
    if (p === '/mcp' || p.startsWith('/mcp/') || p.startsWith('/.well-known/')) return (await claudePublic(request, env, url)) || new Response('Not found', { status: 404 });

    // A guest's own proposal. It only opens with its long private link, and only while that link is on.
    if (p.startsWith('/proposal/t/')) return publicTeacher(env, url, request); // a teacher's, where they can also save their ideas
    if (p.startsWith('/proposal/')) return publicProposal(env, url, request.method);

    // Everything below shows drafts or changes data: signed-in people only.
    if (p === '/admin' || p.startsWith('/admin/') || p.startsWith('/api/admin/') || p.startsWith('/preview/') || p === '/live' || p.startsWith('/live/')) {
      const email = await signedInEmail(ctx);
      if (!email) return html(NEEDS_LOGIN, 403);
      if (p === '/live' || p.startsWith('/live/')) {
        // The published version of each page, for signed-in people until the site goes public.
        const slug = p.slice(6).replace(/\/+$/, '') || 'home';
        const out = await renderPage(env, slug, { mode: 'live', lang: url.searchParams.get('lang') === 'es' ? 'es' : 'en', liveView: true });
        return out ? html(out) : html('Page not found', 404);
      }
      if (p.startsWith('/preview/') && !isShowing(request)) {
        const slug = p.slice(9).replace(/\/+$/, '') || 'home';
        const out = await renderPage(env, slug, { mode: 'draft', lang: url.searchParams.get('lang') === 'es' ? 'es' : 'en', edit: url.searchParams.get('edit') === '1' });
        if (out) return html(out);
        return html(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Not built yet</title><style>body{font-family:Figtree,system-ui,sans-serif;background:#FBF8EF;color:#191919;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:90vh;gap:12px;text-align:center}a{color:#A73E46;font-weight:600}</style></head><body><h1 style="font-weight:400;color:#A73E46">This page isn't built yet</h1><p>It's on the list. For now, go back to a page that exists.</p><a href="/preview/home?edit=1">Back to Home</a></body></html>`, 404);
      }
      return handleAdmin(request, env, url, email);
    }

    // Public site: holding page until launch.
    return html(HOLDING, 200, { 'cache-control': 'public, max-age=300' });
  },
};
