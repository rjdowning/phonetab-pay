// Copies src/ -> dist/, stamps the build date/commit, adds CNAME and .nojekyll.
import { cpSync, rmSync, readFileSync, writeFileSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const dist = join(root, 'dist');
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
cpSync(join(root, 'src'), dist, { recursive: true });
cpSync(join(root, 'CNAME'), join(dist, 'CNAME'));
writeFileSync(join(dist, '.nojekyll'), '');

let sha = process.env.GITHUB_SHA?.slice(0, 7) || 'local';
if (sha === 'local') { try { sha = execSync('git rev-parse --short HEAD', { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch {} }
const d = new Date();
const stamp = `${d.toISOString().slice(0, 16).replace('T', ' ')} UTC · ${sha}`;
const walk = (dir) => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
for (const f of walk(dist).filter((p) => p.endsWith('.html'))) {
  writeFileSync(f, readFileSync(f, 'utf8').replaceAll('__BUILD_STAMP__', stamp));
}
console.log(`built dist/ - ${stamp}`);
