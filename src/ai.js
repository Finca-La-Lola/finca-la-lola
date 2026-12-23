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
