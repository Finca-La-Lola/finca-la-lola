// Finca La Lola: holding page for now. The website and dashboard grow from here.
const PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Finca La Lola</title>
<link href="https://fonts.googleapis.com/css2?family=Marcellus+SC&family=Figtree:wght@400;600&display=swap" rel="stylesheet">
<style>
body{margin:0;min-height:100vh;display:flex;flex-direction:column;background:#FBF8EF;color:#191919;font-family:Figtree,sans-serif}
main{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:48px 24px;gap:14px}
h1{font-family:'Marcellus SC',serif;font-weight:400;font-size:clamp(40px,8vw,72px);color:#A73E46;margin:0}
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/health") {
      const row = await env.DB.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type='table'").first();
      return Response.json({ ok: true, tables: row ? row.n : 0 });
    }
    return new Response(PAGE, { headers: { "content-type": "text/html; charset=utf-8" } });
  },
};
