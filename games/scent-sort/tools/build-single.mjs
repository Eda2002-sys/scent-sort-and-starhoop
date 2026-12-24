// Builds dist/scent-sort.html: the whole game in one file (CSS and every module
// inline), so it opens with a double click, from any server, or on a phone, with
// no module loading. Usage: node tools/build-single.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'src');
const modules = readdirSync(src).filter((f) => f.endsWith('.js'));

function transform(name, code) {
  const names = [];
  const out = code
    .split('\n')
    .map((line) => {
      let m = line.match(/^import \* as (\w+) from '\.\/([\w-]+)\.js';$/);
      if (m) return `const ${m[1]} = __r('${m[2]}');`;
      m = line.match(/^import \{([^}]+)\} from '\.\/([\w-]+)\.js';$/);
      if (m) return `const {${m[1].replace(/(\w+) as (\w+)/g, '$1: $2')}} = __r('${m[2]}');`;
      if (/^import /.test(line)) throw new Error(`${name}: unsupported import: ${line}`);
      m = line.match(/^export (async function\*?|function\*?|class|const|let|var) (\w+)/);
      if (m) {
        names.push(m[2]);
        return line.replace(/^export /, '');
      }
      if (/^export /.test(line)) throw new Error(`${name}: unsupported export: ${line}`);
      return line;
    })
    .join('\n');
  return `__m['${name}'] = function (exports) {\n'use strict';\n${out}\nObject.assign(exports, { ${names.join(', ')} });\n};`;
}

const bundle = [
  'const __m = {};',
  'const __c = {};',
  "function __r(n) { if (!__c[n]) { __c[n] = {}; __m[n](__c[n]); } return __c[n]; }",
  ...modules.map((f) => transform(f.replace('.js', ''), readFileSync(join(src, f), 'utf8'))),
  "__r('main');",
].join('\n\n');

let html = readFileSync(join(root, 'index.html'), 'utf8');
const css = readFileSync(join(src, 'game.css'), 'utf8');
html = html.replace('<link rel="stylesheet" href="src/game.css" />', () => `<style>\n${css}\n</style>`);
html = html.replace('<script type="module" src="src/main.js"></script>', () => `<script>\n${bundle.replace(/<\/script/gi, '<\\/script')}\n</script>`);
if (/(src|href)="src\//.test(html)) throw new Error('index.html still points at src/');
mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist', 'scent-sort.html'), html);
console.log(`dist/scent-sort.html ${(html.length / 1024).toFixed(0)} KB, ${modules.length} modules`);
