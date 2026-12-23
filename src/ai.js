// Text AI on Cloudflare, shared by the Add or change box and Enquiries. Give the answer a shape and check it: it can be wrong.
const MODELS = ['@cf/mistralai/mistral-small-3.1-24b-instruct', '@cf/meta/llama-3.3-70b-instruct-fp8-fast'];
function readJson(out) {
  const r = out && (out.response ?? out.result?.response ?? out.choices?.[0]?.message?.content);
  if (typeof r !== 'string') return r;
  const m = r.match(/[[{][\s\S]*[\]}]/);
  return m ? JSON.parse(m[0]) : null;
}
// Asks for JSON, trying the next model if one fails or its answer can't be used. Null when nothing worked.
export const asker = (env) => async (text, max, use = (x) => x) => {
  if (env.AI) for (const model of MODELS) {
    try { const x = use(readJson(await env.AI.run(model, { messages: [{ role: 'user', content: text }], max_tokens: max, temperature: 0.2 }))); if (x) return x; } catch (e) { /* try the next model */ }
  }
  return null;
};

// ---------- Rules for anything written for guests ----------
export const RULES = 'Plain, warm and practical, in short sentences. No sales talk, no em dashes, no exclamation marks. Avoid the words soulful, sacred, boutique, sanctuary, transformational and package. Never add a fact, date, price, teacher, discount or offer that you were not given.';
export const NEVER = /air.?con|aire acondicionado|yoga barn/i;
// A number that wasn't in what the AI was given is a made-up date or price, so that version is not used.
export const madeUp = (out, given) => { const ok = new Set(String(given).match(/\d+/g) || []); return (String(out).match(/\d+/g) || []).some((n) => !ok.has(n)); };
export const noDash = (s) => String(s || '').replace(/\s*—\s*/g, ', ').trim();
// An email as { subject, body }, or null when nothing usable came back.
export const writeLetter = (env, prompt, given) => asker(env)(prompt, 1600, (j) => (j && typeof j.subject === 'string' && typeof j.body === 'string' && j.body.length > 60 && !madeUp(j.subject + j.body, given) && !NEVER.test(j.subject + j.body) ? { subject: noDash(j.subject).slice(0, 200), body: noDash(j.body).slice(0, 8000) } : null));
