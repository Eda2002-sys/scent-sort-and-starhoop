// Makes Signature Recipes through the real page, by touch, by mouse or by keyboard:
//   node tools/browser/recipes.mjs 390 844 [from to] [folder for pictures] [reduced|keys|look]
// Every board is won with the pours of a solution found on the page, no hint, undo or spare.
// look: only opens every board, checks that it fits, and leaves it for the next one.
import { launch, serve, sleep } from './cdp.mjs';
import { fileURLToPath } from 'node:url';

const [w = 390, h = 844, from = 1, to = 12, out = '', mode = ''] = process.argv.slice(2);
setTimeout(() => { console.log('TIMEOUT'); process.exit(3); }, 400000).unref();
const s = await serve(fileURLToPath(new URL(process.env.DIST ? '../../dist/scent-sort' : '../../games/scent-sort', import.meta.url)));
const b = await launch({ w: +w, h: +h, touch: +w < 1000, reduced: mode === 'reduced' });
let bad = 0;
const check = (name, ok, info = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', `${w}x${h}`, name, ok ? '' : JSON.stringify(info)); };
const shot = (n) => out && b.shot(`${out}/rc-${w}-${n}.png`);
const tall = () => b.ev(`const a = document.querySelector('.at'); return a && a.scrollHeight > a.clientHeight + 1 ? ['tall:' + (a.scrollHeight - a.clientHeight)] : []`);
const fit = async (name) => { const f = [...await b.fit('#overlay'), ...await tall()].filter((x) => !x.startsWith('cut:at at-reveal')) /* its glow is wider than the phone */; check(`${name} fits`, !f.length, f); await shot(name); };
const save = () => b.ev(`return JSON.parse(localStorage.getItem('perfumery.save'))`);
const key = async (k, code = k) => { for (const type of ['keyDown', 'keyUp']) await b.send('Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: { Enter: 13, Escape: 27, ArrowRight: 39, ArrowLeft: 37, ArrowDown: 40, ArrowUp: 38, Tab: 9 }[k], text: k === 'Enter' && type === 'keyDown' ? '\r' : undefined }); await sleep(25); };

const look = (i) => ({ bottle: ['harbor', 'drop', 'lantern', 'moon', 'column', 'shell'][i % 6], cap: ['crystal', 'brass', 'wood', 'bulb'][i % 4], label: ['arch', 'ink', 'wreath', 'wave', 'seal', 'stamp'][i % 6], accent: ['none', 'ribbon', 'tassel', 'sprig', 'charm'][i % 5] });
const TRIOS = [['tidemint', 'moonrose', 'driftcedar', 'Lamplight'], ['sunpeel', 'honeybloom', 'velvetbean', 'Honeyed Promenade'], ['rainfern', 'emberpetal', 'goldresin', 'Stove and Storm'], ['dewpear', 'lanternlily', 'nightmoss', 'Quiet Orchard Window']];
const creations = TRIOS.map(([top, heart, base, name], i) => ({ id: `p${i + 1}`, top, heart, base, name, ...look(i) }));
const stars = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [i, 3]));
const scenes = {}; for (let c = 1; c <= 5; c++) for (const k of ['open', 'mid', 'end']) scenes[`c${c}-${k}`] = true;
const start = { level: 40, perfumes: 4, stars, scenes, bottle: 2, seen: Object.fromEntries(['basics', 'frost', 'seal', 'grand', 'recipe', 'spareTaught', 'bonusSpare', 'starRule'].map((k) => [k, true])), ev: { petals: 24, intro: { touch: 1, drop: 1, race: 1, night: 1, order: 1 }, post: { last: new Date().toDateString(), day: 1 } }, atelier: { met: true, creations, display: ['p1', 'p2', 'p3'] } };
await b.goto(s.url + (process.env.DIST ? 'vercel.json' : 'package.json'), 200);
await b.ev(`localStorage.setItem('perfumery.save', ${JSON.stringify(JSON.stringify(start))})`);
await b.goto(s.url + '?flags=all:1', 1000);
await b.tap('.t-play', 1300);
await b.until(`document.querySelector('#overlay').hidden && window.__game.board.tubes.length`, 6000).catch(() => {});
const story = await b.ev(`return JSON.stringify(window.__game.board.tubes)`);
await b.tap('#btn-home', 700); await b.tap('[data-tab=Shelf]', 300);
await b.tap('.at-entry:not(.stories-entry)', 500); await fit('cabinet');
await b.tap('.rc-door', 400); await fit('list');
check('the harder tier is closed at first', await b.ev(`return document.querySelector('[data-r=r5]').disabled && document.querySelector('[data-r=r9]').disabled`));

for (let n = +from; n <= +to; n++) {
  const id = `r${n}`;
  const p = `p${((n - 1) % 4) + 1}`;
  // the tier before it, as if it had been made on another day
  await b.ev(`const g = window.__game.save.atelier.creations; const need = ${n > 8 ? `{ r1: 1, r2: 1, r5: 1, r6: 1 }` : n > 4 ? '{ r1: 1, r2: 1 }' : '{}'}; g[3].sig = { ...need, ...(g[3].sig || {}) }`);
  if (await b.ev(`return document.querySelector('[data-c=${p}]').getAttribute('aria-pressed') !== 'true'`)) await b.tap(`[data-c=${p}]`, 200);
  else await b.ev(`document.querySelector('[data-c=${p}]').click()`);
  await b.tap(`[data-r=${id}]`, 200);
  if (n === +from) await fit(`pick-${id}`);
  const purse = (x) => JSON.stringify([x.bottle, x.ev.petals, x.ev.bonusHints, x.stars, x.level, x.perfumes]);
  const before = purse(await save());
  if (mode === 'keys') await b.ev(`document.querySelector('.at-go').focus()`), await key('Enter'), await sleep(500);
  else await b.tap('.at-go', 500);
  if (mode === 'look' && n > +from) { if (n === +from + 1) await fit('leave question'); if (await b.ev(`return !!document.querySelector('#quit-daily')`)) await b.tap('#quit-daily', 500); }
  await b.until(`document.querySelector('#overlay').hidden && window.__game.board.theme.marks`, 5000);
  await sleep(700); await shot(`${id}-board`);
  check(`${id} board on screen`, await b.ev(`const B = window.__game.board; return B.slots.every((x) => x.x - B.bw / 2 > 0 && x.x + B.bw / 2 < B.w && x.y < B.h + 4 && x.y - B.bh > 0) && B.bw > 26 && document.querySelector('#recipe').getBoundingClientRect().right < innerWidth`), await b.ev(`const B = window.__game.board; return [B.bw, B.w, B.h, B.slots]`));
  if (mode === 'look') {
    if (n === +from) await b.ev(`document.querySelector('#btn-restart').click()`), await sleep(600), check('restart keeps the recipe', await b.ev(`return !!window.__game.board.theme.marks`));
    await b.tap('#btn-home', 600);
    await b.ev(`document.querySelector('[data-tab=Shelf]').click()`); await sleep(200);
    if (n < +to) { await b.tap('.at-entry:not(.stories-entry)', 400); await b.tap('.rc-door', 400); }
    continue;
  }
  if (n > +from && await b.ev(`return !!document.querySelector('#quit-daily')`)) check('no question after a win', false);
  const moves = await b.ev(`const g = window.__game, r = g.qa.solve(g.board.tubes, { rules: g.board.rules, limit: 200000 }); return r.moves`);
  if (mode === 'keys') await b.ev(`document.querySelector('#board').focus()`);
  let k = 0;
  for (const m of moves) {
    for (const i of m) {
      if (mode === 'keys') { for (let q = 0; q < 20 && (await b.ev(`return window.__game.board.cursor`)) !== i; q++) await key('ArrowRight'); await key('Enter'); } else {
        const c = await b.ev(`const B = window.__game.board, q = B.canvas.getBoundingClientRect(), x = B.slots[${i}]; return [q.left + x.x, q.top + x.y - B.bh * 0.4]`);
        await b.tapAt(...c); await sleep(25);
      }
    }
    if (++k === Math.floor(moves.length * 0.6)) { await sleep(900); await shot(`${id}-middle`); if (mode === 'keys') check('read out', /Bottle \d+ of \d+/.test(await b.ev(`return document.querySelector('#board-say').textContent`))); }
    await b.until(`!window.__game.board.anim`, 6000);
  }
  await b.until(`!!document.querySelector('.rc-finish')`, 6000).catch(() => {});
  if (n === +from && mode !== 'reduced') { await sleep(520); await shot(`${id}-fill`); await sleep(420); await shot(`${id}-blend`); }
  await b.until(`!!document.querySelector('.rc-finish.done')`, 6000).catch(() => {});
  await sleep(600);
  await fit(`${id}-done`);
  const after = await save();
  check(`${id} won in ${moves.length} pours with three stars, mark kept, nothing else paid`, after.atelier.creations.find((x) => x.id === p).sig?.[id] === 3 && purse(after) === before, after.atelier.creations.map((x) => x.sig));
  if (p === 'p4' && await b.ev(`return !!document.querySelector('.rc-show')`)) { await b.tap('.rc-show', 300); check('put in the window', (await save()).atelier.display.includes('p4')); }
  if (n < +to) await b.tap('.rc-more', 500);
}
// Back home: the story board is where it was left, the album shows the bottles.
if (mode !== 'look') await b.tap('.rc-home', 700);
await fit('home');
await b.ev(`document.querySelector('[data-tab=Events]').click()`); await sleep(200);
if (mode !== 'look' && await b.ev(`return !!document.querySelector('.activity[data-ev=album]')`)) { await b.tap('.activity[data-ev=album]', 500); await fit('album'); check('the album shows them', await b.ev(`return document.querySelectorAll('.al-own li').length > 0`)); await b.ev(`document.querySelector('#ev-ok').click()`); await sleep(400); }
if (mode === 'look') await b.tap('#shelf-go', 700), check('Continue goes back to the recipe', await b.ev(`return !!window.__game.board.theme.marks && document.querySelector('#overlay').hidden`));
else {
await b.tap('#shelf-go', 1200);
await b.until(`document.querySelector('#overlay').hidden && !window.__game.board.theme.marks`, 5000).catch(() => {});
check('the story goes on where it was', (await b.ev(`return JSON.stringify(window.__game.board.tubes)`)) === story);
await shot('room');
}
const errs = b.errors.filter((e) => !/404/.test(e));
check('no errors', !errs.length, errs.slice(0, 3));
await b.close(); s.close();
process.exit(bad ? 1 : 0);
