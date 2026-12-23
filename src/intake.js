// Forwarded emails -> the "To review" queue. Nothing is added to People or Enquiries, and nothing is sent, until Jordan approves it in Backstage.
// To use: in Cloudflare, Email Routing for fincalalola.com, send an address such as backstage@fincalalola.com to this Worker.
// Only emails forwarded by addresses in the FORWARDERS setting are accepted (comma list); everything else is dropped.
import { addReviewThread } from './people.js';

const MODELS = ['@cf/mistralai/mistral-small-3.1-24b-instruct', '@cf/meta/llama-3.3-70b-instruct-fp8-fast'];

function decodeQP(s) { return s.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))); }
function decodeB64(s) { try { return new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s+/g, '')), (c) => c.charCodeAt(0))); } catch (e) { return ''; } }
function decodeWord(s) { // =?utf-8?B?...?= and =?utf-8?Q?...?= in headers
  return String(s || '').replace(/=\?[^?]+\?([BQ])\?([^?]*)\?=/gi, (_, enc, t) => (enc.toUpperCase() === 'B' ? decodeB64(t) : decodeQP(t.replace(/_/g, ' '))));
}
// Pull a readable plain-text body out of a raw email (first text/plain part, else stripped text/html).
// Attachments in a raw email: parts with a filename, base64 encoded.
export function attachments(raw) {
  const out = [];
  for (const part of raw.split(/\r?\n--[^\r\n]+\r?\n/)) {
    const i = part.search(/\r?\n\r?\n/);
    if (i < 0) continue;
    const head = part.slice(0, i).replace(/\r?\n[ \t]+/g, ' ');
    const fn = head.match(/filename\*?=(?:UTF-8'')?"?([^";\r\n]+)"?/i) || head.match(/name="?([^";\r\n]+)"?/i);
    if (!fn || !/base64/i.test(head) || /content-type:\s*multipart/i.test(head)) continue;
    const ct = (head.match(/content-type:\s*([^;\s]+)/i) || [])[1];
    try {
      const bin = atob(part.slice(i).replace(/\r?\n--[^\r\n]*\s*$/, '').replace(/\s+/g, ''));
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      out.push({ filename: decodeWord(decodeURIComponent(fn[1].trim())), mime: ct, bytes: bytes.buffer });
    } catch (e) { /* skip a broken part */ }
  }
  return out;
}

export function plainText(raw) {
  const parts = raw.split(/\r?\n--[^\r\n]+\r?\n/);
  let plain = '', htmlPart = '';
  for (const part of parts) {
    const i = part.search(/\r?\n\r?\n/);
    if (i < 0) continue;
    const head = part.slice(0, i).toLowerCase(), body = part.slice(i).trim();
    const dec = /base64/.test(head) ? decodeB64(body) : /quoted-printable/.test(head) ? decodeQP(body) : body;
    if (!plain && /content-type:\s*text\/plain/.test(head)) plain = dec;
    if (!htmlPart && /content-type:\s*text\/html/.test(head)) htmlPart = dec;
  }
  if (!plain && htmlPart) plain = htmlPart.replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<br\s*\/?>|<\/p>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
  if (!plain) { const i = raw.search(/\r?\n\r?\n/); plain = i > 0 ? raw.slice(i) : raw; }
  return plain.replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
}
// In a forwarded email, the original sender is in the "---------- Forwarded message ---------" block.
function originalSender(text) {
  const m = text.match(/(?:^|\n)\s*(?:From|De):\s*(?:"?([^"<\n]*?)"?\s*)?<?([^\s<>@]+@[^\s<>]+\.[a-z]{2,})>?/i);
  return m ? { name: (m[1] || '').trim(), email: m[2].toLowerCase() } : null;
}

async function suggest(env, subject, text) {
  if (!env.AI) return null;
  const prompt = `You help run Finca La Lola, a retreat venue near Archidona, Spain (retreat venue hire, Flexible Retreats, exclusive hire, Holistic Holidays, stays, whole-Finca rental, events and day events).
Read this email and reply with JSON only:
{"category":"open_loop|enquiry|person|idea|platform|money_admin|ignore","summary":"one plain sentence","name":"","email":"","phone":"","organisation":"","roles":"comma list from guest, retreat_leader, teacher, supplier, partner, agency, press, local, co_creator (artists, musicians, makers, hosts and organisers who might create things with us)","interests":"","stream":"venue_hire|flexible_retreat|exclusive_hire|holistic_holiday|stay|rental|event|day_event|other or empty","dates":"","people":"","task":"next step for Finca La Lola, or empty"}
Use "enquiry" for someone asking to book or hire; "open_loop" when they are waiting for a reply; "ignore" for newsletters, receipts and spam. Do not invent details.
Subject: ${subject}
${text.slice(0, 6000)}`;
  for (const model of MODELS) {
    try {
      const out = await env.AI.run(model, { messages: [{ role: 'user', content: prompt }], max_tokens: 400 });
      const t = String((out && (out.response ?? out.result?.response)) || '');
      const j = t.match(/\{[\s\S]*\}/);
      if (j) return JSON.parse(j[0]);
    } catch (e) { /* try the next model */ }
  }
  return null;
}

export async function receiveEmail(message, env) {
  const allowed = String(env.FORWARDERS || 'info@fincalalola.com').toLowerCase().split(',').map((x) => x.trim()).filter(Boolean);
  const from = String(message.from || '').toLowerCase();
  if (!allowed.includes(from)) { message.setReject && message.setReject('Not accepted'); return; }
  const raw = await new Response(message.raw).text();
  const subject = decodeWord(message.headers.get('subject') || '').replace(/^\s*(fwd?|rv|re):\s*/i, '');
  const text = plainText(raw);
  const orig = originalSender(text) || { name: '', email: '' };
  const s = (await suggest(env, subject, text)) || {};
  const today = new Date().toISOString().slice(0, 10);
  await addReviewThread(env, {
    source: 'forwarded', received_at: today, subject, thread_key: 'fwd-' + subject.toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 120),
    from_name: orig.name, from_email: orig.email,
    messages: [{ sent_at: today, direction: 'in', from_name: orig.name, from_email: orig.email, subject, body: text.slice(0, 60000), attachments: attachments(raw) }],
    category: s.category || 'person', summary: s.summary, name: s.name || orig.name, email: s.email || orig.email, phone: s.phone,
    organisation: s.organisation, roles: s.roles, interests: s.interests, stream: s.stream, dates: s.dates, people: s.people, task: s.task,
  }, null);
}
