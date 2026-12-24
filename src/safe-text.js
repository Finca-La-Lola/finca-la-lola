// Hides names and contact details in free text before Claude sees it.
// It works from what is allowed: a capitalised word is hidden unless it is an ordinary word, a place, or the name of
// something public (a listing site, a public event, a space). Names in People, Enquiries, Friends, emails and
// testimonials are hidden however they are written. Text that is likely to hold guest details is never sent at all: see claude-read.js.
import { WORDS } from './words.js';

const NAME = '[name]', CONTACT = '[contact]', LINK = '[link]';
const L = (s) => s.split(/\s+/);
const plain = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/’/g, "'").toLowerCase();
const words = new Set(L(WORDS));
// Places, months, days and everyday brands. No people, apart from Jordan.
const FINE = new Set(L(plain(`a i ok jordan claude backstage casera finca bodega domo plaza tienta tientas torcal archidona antequera malaga andalucia andalusia andalusian granada cordoba sevilla seville ronda nerja marbella madrid barcelona spain espana spanish english european europe uk usa london paris dublin france germany german french italian italy portugal portuguese dutch netherlands costa sol sierra norte sur mediterranean african
january february march april may june july august september october november december jan feb mar apr jun jul aug sep sept oct nov dec monday tuesday wednesday thursday friday saturday sunday mondays tuesdays wednesdays thursdays fridays saturdays sundays mon tue wed thu fri sat sun
christmas easter semana santa new year iva vat nif cif seo pdf csv json faq cta url qr tv wifi dj ai pr pov diy am pm eu gdpr id app apps airbnb vrbo expedia instagram facebook whatsapp linkedin tiktok youtube google meta mailchimp squarespace starlink cloudflare beds24 smoobu eventbrite github stripe paypal excel word powerpoint canva reels reel
qigong yoga tai chi kung fu glamping paella butane marketplace offsite offsites didn't doesn't don't isn't aren't wasn't can't won't it's that's there's we're we've we'll you're you'll i'm i'll i've let's what's who's here's`)));
// Ordinary words that show up in people's names too. Never hidden on their own.
const BRAND = new Set(L('retreat retreats yoga house holiday holidays company travel team events event festival festivals wellness group club studio centre center the and of for la el los las de del y e van von di da san santa may march april june august spring summer autumn winter saturday saturdays sunday new year january february july september october november december weekend leaders dance cosmic open finca lola'));

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const parts = (s) => String(s || '').match(/[\p{L}\p{M}][\p{L}\p{M}'’]*/gu) || [];
const bare = (w) => plain(w).replace(/'s$/, '').replace(/^'+|'+$/g, '');
const ordinary = (w) => { const p = bare(w); return FINE.has(p) || FINE.has(plain(w)) || words.has(p) || (p.endsWith('s') && words.has(p.slice(0, -1))); };

// people: names of real people. groups: names of their businesses. open: names of public things, kept as they are.
export function makeMask({ people = [], groups = [], open = [] }) {
  const known = new Set(), soft = new Set(), whole = new Set();
  for (const n of [...people, ...groups]) if (parts(n).length > 1 && !parts(n).every((w) => BRAND.has(bare(w)))) whole.add(parts(n).map(plain).join(' '));
  for (const n of people) for (const w of parts(n).map(bare)) {
    if (w.length < 2 || BRAND.has(w) || w === 'jordan') continue;
    (words.has(w) || FINE.has(w) ? soft : known).add(w);
  }
  for (const n of groups) for (const w of parts(n).map(bare)) if (w.length > 2 && !BRAND.has(w) && !words.has(w) && !FINE.has(w)) known.add(w);
  const isKnown = (w) => known.has(bare(w));
  const keep = [...new Set(['Finca La Lola', 'La Lola', ...open.map((s) => String(s || '').replace(/\s*\(.*?\)/g, '').trim())])]
    .filter((s) => s.length > 2 && !whole.has(parts(s).map(plain).join(' ')) && (s.endsWith('La Lola') || !parts(s).some(isKnown))).sort((a, b) => b.length - a.length);
  const keepRe = new RegExp(`(?<![\\p{L}\\p{M}])(?:${keep.map(esc).join('|')})(?![\\p{L}\\p{M}])`, 'giu');

  return function mask(text) {
    if (text === null || text === undefined || text === '') return null;
    let s = String(text).normalize('NFC').replace(/[\uE000-\uF8FF]/g, '');
    s = s.replace(/[^\s@<>()]+@[^\s@<>()]+/g, CONTACT).replace(/\b(?:https?:\/\/|www\.)\S+/gi, LINK)
      .replace(/\b[A-Z]{2}\d{2}(?:[ -]?[A-Z0-9]{4}){3,}[ -]?[A-Z0-9]{0,4}\b/g, CONTACT)
      .replace(/(?<![\d€£$.,])(?!\d{4}-\d\d-\d\d(?!\d))\+?\(?\d(?:[ ().\-/]{0,2}\d){8,}(?!\d)/g, CONTACT);
    const held = [];
    s = s.replace(keepRe, (m) => { held.push(m); return String.fromCharCode(0xE000 + (held.length - 1) % 6000); });
    // Full names first, so a name made of ordinary words goes too.
    const list = [...s.matchAll(/[\p{L}\p{M}][\p{L}\p{M}'’]*/gu)].map((m) => ({ w: m[0], at: m.index, end: m.index + m[0].length }));
    const hide = new Array(list.length).fill(false);
    list.forEach((x, i) => {
      let run = '';
      for (let j = i; j < Math.min(list.length, i + 6); j++) {
        if (j > i && /[\n.!?:;\uE000-\uF8FF]/.test(s.slice(list[j - 1].end, list[j].at))) break;
        run += (run ? ' ' : '') + plain(list[j].w);
        if (whole.has(run) || whole.has(run.replace(/'s$/, ''))) for (let k = i; k <= j; k++) hide[k] = true;
      }
    });
    list.forEach((x, i) => {
      const p = bare(x.w), before = s.slice(0, x.at), cap = /^\p{Lu}/u.test(x.w), start = /(^|[\n.!?:•"“(]|(^|\n)\s*[-*\d.)]+)\s*$/.test(before);
      if (known.has(p)) hide[i] = true;
      else if (cap && soft.has(p) && !start) hide[i] = true;
      else if (cap && !ordinary(x.w)) hide[i] = true;
    });
    // "[contact]" and "[link]" are ours, and lower case, so they are never touched above.
    let out = '', at = 0;
    list.forEach((x, i) => { if (hide[i]) { out += s.slice(at, x.at) + NAME + (/['’]s$/.test(x.w) ? '’s' : ''); at = x.end; } });
    out += s.slice(at);
    return out.replace(/\[name\](?:[\s-]+\[name\])+/g, NAME).replace(/[\uE000-\uF8FF]/g, (c) => held[c.charCodeAt(0) - 0xE000] ?? '');
  };
}
export const HIDDEN_MARKS = [NAME, CONTACT, LINK];

// The names to hide, straight from Backstage. If any of these can't be read, nothing is sent: the error stops the request.
const PEOPLE = [['people', 'name'], ['enquiries', 'name'], ['friends', 'name'], ['messages', 'from_name'], ['review_items', 'from_name'], ['testimonials', 'name'], ['testimonials', 'shown_as']];
const GROUPS = [['people', 'organisation'], ['bookings', 'organisation']];
const OPEN = [['listings', 'platform'], ['spaces', 'name_en'], ['pages', 'title_en'], ['events', 'title_en', "is_public = 1 AND COALESCE(kind, '') <> 'private'"]];
export async function maskFor(env) {
  const names = async (list) => (await env.DB.batch(list.map(([t, c, only]) => env.DB.prepare(`SELECT DISTINCT ${c} AS n FROM ${t} WHERE COALESCE(${c}, '') <> ''${only ? ' AND ' + only : ''}`)))).flatMap((r) => r.results.map((x) => x.n));
  const [p, g, o] = [await names(PEOPLE), await names(GROUPS), await names(OPEN)];
  const platforms = new Set(o.map(plain)), notOpen = (n) => !platforms.has(plain(n));
  return makeMask({ people: p.filter(notOpen), groups: g.filter(notOpen), open: o });
}
