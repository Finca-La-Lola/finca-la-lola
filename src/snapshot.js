// Every Sunday evening, a copy of what's in Backstage (website copy, rooms, spaces, activities, events, house info)
// is saved to the private GitHub repo Finca-La-Lola/backstage-snapshots, so the Sunday review checks the real content.
// No guest data (Friends, enquiries) and no supplier contacts or costs are included.
// Needs a Worker secret SNAPSHOT_TOKEN (a GitHub token that can only write to that repo); without it, nothing happens.
const REPO = 'Finca-La-Lola/backstage-snapshots';
const PATH = 'backstage.json';

function b64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
const parse = (s) => { try { return s ? JSON.parse(s) : null; } catch (e) { return s; } };

export async function saveSnapshot(env) {
  if (!env.SNAPSHOT_TOKEN) return { ok: false, error: 'The snapshot is not set up yet (no SNAPSHOT_TOKEN).' };
  const q = async (sql) => (await env.DB.prepare(sql).all()).results;
  const data = {
    saved_at: new Date().toISOString(),
    pages: await q('SELECT slug, title_en, status, sort FROM pages ORDER BY sort'),
    blocks: (await q('SELECT id, page_slug, kind, sort, is_hidden, draft_json, live_json FROM blocks ORDER BY page_slug, sort'))
      .map(({ draft_json, live_json, ...b }) => ({ ...b, unpublished: (draft_json || '') !== (live_json || ''), draft: parse(draft_json), live: parse(live_json) })),
    rooms: await q('SELECT * FROM rooms ORDER BY sort, id'),
    spaces: await q('SELECT * FROM spaces ORDER BY sort, id'),
    activities: (await q('SELECT * FROM activities ORDER BY kind, sort, id')).map(({ provider_contact, provider_cost, ...a }) => a),
    events: await q('SELECT * FROM events ORDER BY starts_on'),
    facts: await q('SELECT * FROM facts ORDER BY group_name, sort'),
    // Counts only, no names or emails: for the Sunday review's People and enquiries checks.
    counts: (await q(`SELECT
      (SELECT count(*) FROM review_items WHERE status = 'pending') AS to_review,
      (SELECT min(created_at) FROM review_items WHERE status = 'pending') AS oldest_to_review,
      (SELECT count(*) FROM enquiries WHERE status NOT IN ('booked','lost','closed')) AS open_enquiries,
      (SELECT count(*) FROM enquiries WHERE status = 'new' AND COALESCE(received_on, created_at) < date('now','-2 days')) AS new_over_two_days,
      (SELECT count(*) FROM enquiries WHERE status NOT IN ('booked','lost','closed') AND COALESCE(next_step,'') = '') AS open_without_next_step,
      (SELECT count(*) FROM enquiries WHERE status NOT IN ('booked','lost','closed') AND next_step_on < date('now')) AS next_step_overdue,
      (SELECT count(*) FROM tasks WHERE done = 0 AND due_on < date('now')) AS tasks_overdue,
      (SELECT count(*) FROM enquiries e WHERE e.status = 'proposal' AND NOT EXISTS (SELECT 1 FROM files f WHERE f.enquiry_id = e.id AND f.kind = 'proposal')) AS proposal_sent_without_doc,
      (SELECT count(*) FROM people) AS people,
      (SELECT count(*) FROM people WHERE consent_marketing = 1) AS newsletter_ok`).catch(() => [{}]))[0],
  };
  const api = `https://api.github.com/repos/${REPO}/contents/${PATH}`;
  const h = { authorization: `Bearer ${env.SNAPSHOT_TOKEN}`, 'user-agent': 'finca-la-lola-worker', accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' };
  const cur = await fetch(api, { headers: h });
  const sha = cur.ok ? (await cur.json()).sha : undefined;
  const r = await fetch(api, { method: 'PUT', headers: { ...h, 'content-type': 'application/json' },
    body: JSON.stringify({ message: 'Backstage snapshot ' + data.saved_at.slice(0, 10), content: b64(JSON.stringify(data, null, 1)), sha }) });
  return r.ok ? { ok: true } : { ok: false, error: 'GitHub said ' + r.status + '. Check the token and that the backstage-snapshots repo exists.' };
}
