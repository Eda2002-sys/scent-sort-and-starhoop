// The public release may only change on purpose. This compares the root files with
// release.json, which names the release and the checksum of every public file.
// To publish a new release: copy the build over the public file, then run
//   node tools/check-release.mjs --accept "2027-01-15 first development release"
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const FILES = ['index.html', 'scent-sort.html', 'starhoop.html', 'media/scent-sort-cover.jpg', 'media/starhoop-cover.jpg'];
const now = Object.fromEntries(FILES.map((f) => [f, createHash('sha256').update(readFileSync(root + f)).digest('hex')]));
const accept = process.argv.indexOf('--accept');
if (accept > 0) {
  writeFileSync(root + 'release.json', JSON.stringify({ release: process.argv[accept + 1] || 'unnamed', files: now }, null, 2) + '\n');
  console.log('release.json updated');
} else {
  const { release, files } = JSON.parse(readFileSync(root + 'release.json', 'utf8'));
  const changed = FILES.filter((f) => files[f] !== now[f]);
  if (changed.length) {
    console.error(`Public files changed without a release: ${changed.join(', ')}`);
    process.exit(1);
  }
  console.log(`Public files match release: ${release}`);
}
