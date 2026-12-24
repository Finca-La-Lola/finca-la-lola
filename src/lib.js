export const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const html = (body, status = 200, headers = {}) => new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', ...headers } });
export const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
export const redirect = (to) => new Response(null, { status: 303, headers: { location: to } });
// The fonts come from our own site, never from Google. Proposal pages load them from under /proposal, the only path open to guests.
const face = (base, family, weight, file, range) => `@font-face{font-family:'${family}';font-weight:${weight};font-style:normal;font-display:swap;src:url(${base}/${file}.woff2) format('woff2')${range ? `;unicode-range:${range}` : ''}}`;
const EXT = 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF';
const fonts = (base, more = '') => `<style>${face(base, 'Figtree', '300 900', 'figtree')}${face(base, 'Figtree', '300 900', 'figtree-ext', EXT)}${face(base, 'Cinzel Decorative', '400', 'cinzel-400')}${face(base, 'Cinzel Decorative', '700', 'cinzel-700')}${more}</style>`;
export const FONTS = fonts('/fonts');
export const PROPOSAL_FONTS = fonts('/proposal/fonts', face('/proposal/fonts', 'Caveat', '400 700', 'caveat'));
// A photo by its key. Ones under site/ come with the website's own files (assets/site); all the others are in the Photo library's storage.
export async function getPhoto(env, key) {
  const o = await env.MEDIA.get(key);
  if (o || !key.startsWith('site/') || !env.ASSETS) return o;
  const a = await env.ASSETS.fetch(new Request('https://assets.local/' + key));
  return a.ok ? { body: a.body, httpMetadata: { contentType: a.headers.get('content-type') } } : null;
}
