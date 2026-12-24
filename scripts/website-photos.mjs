// Runs with every deploy. Puts the website's own photos (assets/site) into the Photo library's storage, under site/.
// They can't be served with Cloudflare's "assets" setting: with it on, the Worker isn't told who is signed in, and La Casera locks everyone out.
//   node scripts/website-photos.mjs check    before the deploy: stops it if that setting has come back
//   node scripts/website-photos.mjs          after the deploy: uploads the photos that are new or have changed
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

if (process.argv.includes('check')) {
  if (/^\s*"assets"\s*:/m.test(readFileSync('wrangler.jsonc', 'utf8'))) { console.error('Stopped: "assets" in wrangler.jsonc would lock everyone out of La Casera. See scripts/website-photos.mjs.'); process.exit(1); }
  process.exit(0);
}

const run = promisify(execFile), BUCKET = 'finca-la-lola-media', LIST = `${BUCKET}/private/website-photos.json`, where = process.argv.includes('--local') ? '--local' : '--remote';
const r2 = (...a) => run('npx', ['wrangler', 'r2', 'object', ...a, where], { maxBuffer: 1e8 });
const list = join(mkdtempSync(join(tmpdir(), 'photos-')), 'list.json');
let had = {};
try { await r2('get', LIST, '--file', list); had = JSON.parse(readFileSync(list, 'utf8')); } catch (e) { /* the first time there is no list, so everything goes up */ }

const files = readdirSync('assets/site', { recursive: true }).map((f) => 'site/' + String(f)).filter((f) => f.endsWith('.jpg'));
const now = Object.fromEntries(files.map((f) => [f, createHash('sha256').update(readFileSync('assets/' + f)).digest('hex')]));
const todo = files.filter((f) => had[f] !== now[f]), failed = [];
const put = async (f) => { for (let i = 0; i < 3; i++) try { await r2('put', `${BUCKET}/${f}`, '--file', 'assets/' + f, '--content-type', 'image/jpeg'); had[f] = now[f]; return; } catch (e) { if (i === 2) { failed.push(f); console.error(f, String(e.stderr || e).slice(0, 500)); } } };
const next = async () => { for (let f; (f = todo.shift());) await put(f); };
console.log(`Website photos: ${todo.length} of ${files.length} to upload`);
const any = todo.length;
await Promise.all(Array.from({ length: where === '--local' ? 1 : 6 }, next));
if (any) { writeFileSync(list, JSON.stringify(had)); await r2('put', LIST, '--file', list, '--content-type', 'application/json'); }
if (failed.length) { console.error(`${failed.length} photos didn't upload`); process.exit(1); }
