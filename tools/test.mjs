// Runs both games' tests and the release check side by side: node tools/test.mjs
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const tests = (dir) => readdirSync(root + dir).filter((f) => f.endsWith('.test.js')).map((f) => `${root}${dir}/${f}`);
const run = (name, args, cwd = root) => new Promise((resolve) => {
  let out = '';
  const p = spawn(process.execPath, args, { cwd });
  p.stdout.on('data', (d) => (out += d));
  p.stderr.on('data', (d) => (out += d));
  p.on('close', (code) => {
    const n = (k) => (out.match(new RegExp(`(?:#|ℹ) ${k} (\\d+)`)) || [])[1];
    console.log(`${code ? 'FAIL' : 'ok  '} ${name}${n('pass') ? `: ${n('pass')} passed, ${n('fail')} failed` : ''}`);
    if (code) console.log(out);
    resolve(code);
  });
});
const codes = await Promise.all([
  run('Scent Sort', ['--test', ...tests('games/scent-sort/test')], `${root}games/scent-sort`),
  run('Starhoop', ['--test', ...tests('games/starhoop/tests')], `${root}games/starhoop`),
  run('Shared files', ['tools/sync-shared.mjs', '--check']),
  run('Public release', ['tools/check-release.mjs']),
]);
process.exit(codes.some(Boolean) ? 1 : 0);
