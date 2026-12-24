// One build for both games: node tools/build.mjs
// Writes only to dist/, which is not committed. The public files at the root
// (index.html, scent-sort.html, starhoop.html) are never written by a build.
//   dist/scent-sort/index.html   dist/starhoop/index.html
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const GAMES = [
  { id: 'scent-sort', script: 'tools/build-single.mjs', out: 'dist/scent-sort.html' },
  { id: 'starhoop', script: 'tools/build.js', out: 'dist/index.html' },
];
for (const g of GAMES) {
  execFileSync(process.execPath, [g.script], { cwd: `${root}games/${g.id}`, stdio: 'inherit' });
  mkdirSync(`${root}dist/${g.id}`, { recursive: true });
  copyFileSync(`${root}games/${g.id}/${g.out}`, `${root}dist/${g.id}/index.html`);
  // Development previews stay out of search engines.
  writeFileSync(`${root}dist/${g.id}/vercel.json`, JSON.stringify({ headers: [{ source: '/(.*)', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }, { key: 'Cache-Control', value: 'no-store' }] }] }, null, 2) + '\n');
}
