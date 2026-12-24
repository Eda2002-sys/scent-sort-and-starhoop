// Answers the letters of Scent Detective by touch, wrong first, then right:
//   node tools/browser/detective.mjs 390 844 [folder for pictures] [reduced]
import { launch, serve, sleep } from './cdp.mjs';
import { fileURLToPath } from 'node:url';
import * as D from '../../games/scent-sort/src/detective.js';

const [w = 390, h = 844, out = '', mode = ''] = process.argv.slice(2);
const part = process.env.PART || '12'; // 1: the first letter, 2: all fifteen
setTimeout(() => { console.log('TIMEOUT'); process.exit(3); }, 100000).unref();
const s = await serve(fileURLToPath(new URL(process.env.DIST ? '../../dist/scent-sort' : '../../games/scent-sort', import.meta.url)));
const b = await launch({ w: +w, h: +h, reduced: mode === 'reduced' });
// Content that is cut at the bottom of the screen.
const tall = () => b.ev(`const a = document.querySelector('.at'); return a && a.scrollHeight > a.clientHeight + 1 ? ['tall:' + (a.scrollHeight - a.clientHeight)] : []`);
let bad = 0, sv;
const check = (name, ok, info = '') => { if (!ok) bad++; if (!ok || !name.endsWith('fits')) console.log(ok ? 'ok  ' : 'FAIL', `${w}x${h}`, name, ok ? '' : JSON.stringify(info)); };
const fit = async (name, shot = true) => { await sleep(shot ? 250 : 60); const f = [...await b.fit('#overlay'), ...await tall()]; check(`${name} fits`, !f.length, f); if (out && shot) await b.shot(`${out}/sd-${w}-${name}.png`); };
const save = () => b.ev(`return JSON.parse(localStorage.getItem('perfumery.save'))`);
const seed = (level, extra = {}) => ({ level, perfumes: Math.floor(level / 10), seen: { basics: 1, frost: 1, seal: 1, grand: 1, recipe: 1, starRule: 1 }, scenes: Object.fromEntries(['c1', 'c2', 'c3', 'c4', 'c5'].flatMap((c) => ['open', 'mid', 'end'].map((x) => [`${c}-${x}`, 1]))), stars: Object.fromEntries(Array.from({ length: level }, (_, i) => [i, 3])), decor: { curtains: 'linen', plant: 'lemon', wall: 'damask', lamp: 'lanterns' }, atelier: { met: true }, ev: { petals: 11, intro: { touch: 1, drop: 1, race: 1, order: 1, night: 1 }, post: { last: new Date().toDateString(), day: 1 } }, ...extra });
const open = async (sv, flags) => {
  if (sv) { await b.goto(s.url + (process.env.DIST ? 'vercel.json' : 'package.json'), 150); await b.ev(`localStorage.setItem('perfumery.save', ${JSON.stringify(JSON.stringify(sv))})`); }
  await b.goto(s.url + (flags ? `?flags=${flags}` : ''), 500); await b.until(`!!window.__game`); await sleep(500); await b.tap('.t-play', 1200);
  if (!(await b.ev(`return document.querySelector('#overlay').hidden`))) await b.ev(`document.querySelector('#overlay #go, #overlay #ev-ok')?.click()`);
  await sleep(300); await b.ev(`if (document.querySelector('#overlay').hidden) document.querySelector('#btn-home').click()`); await sleep(500);
};
const pick = async (d) => { for (const id of [d.top, d.heart, d.base]) await b.tap(`.sd-tray [data-id=${id}]`, 60); };
const right = async (br, a = D.answers(br)[0]) => { await b.tap(`.sd-env[data-id=${br.id}]`, 150); await pick(a); await b.ev(`const g = document.querySelector('.sd-give'); g.click(); g.click()`); await sleep(120); };

if (part.includes('1')) {
// A player at level 15: the tile, the first letter, a wrong answer, a reload, the right one.
await open(seed(14), 'detective:1');
check('one Customer orders tile, with three letters', await b.ev(`const t = [...document.querySelectorAll('.activity[data-ev=order]')]; return t.length === 1 && /3 letters/.test(t[0].innerText)`));
await b.tap('.activity[data-ev=order]', 400); await fit('counter');
await b.tap('.sd-env[data-id=rainy]', 300); await fit('letter');
check('cannot offer an empty blend', await b.ev(`return document.querySelector('.sd-give').disabled`));
await b.tap('.sd-book', 300); await fit('notebook'); await b.tap('.sd-dict .btn', 200);
const before = JSON.stringify((await save()).ev);
await pick({ top: 'sunpeel', heart: 'moonrose', base: 'velvetbean' }); await b.tap('.sd-give', 500); await fit('wrong');
check('advice for each clue that fails', await b.ev(`return [...document.querySelectorAll('.sd-clues .not')].length > 0 && [...document.querySelectorAll('.sd-clues .not span')].every((x) => /blend|needs|missing|lead|should/.test(x.innerText))`));
await b.tap('.sd-again', 300); check('the choice is still there', await b.ev(`return document.querySelectorAll('.sd-tray [aria-pressed=true]').length === 3`));
await pick(D.answers(D.brief('rainy'))[0]); await fit('ready'); await b.ev(`const g = document.querySelector('.sd-give'); g.click(); g.click()`); await fit('right');
sv = await save();
check('solved once, nothing else paid', Object.keys(sv.detective.solved).length === 1 && JSON.stringify(sv.ev) === before && sv.level === 14, sv.detective);
await open(null); check('still solved after a reload', Object.keys((await save()).detective.solved).length === 1);
}
if (part.includes('2')) {
// The end of the campaign: all fifteen, one after another, through the screens.
await open(seed(50, { endingPending: false, detective: { met: true, solved: {} } }), 'detective:1');
await b.ev(`window.__game.openHome()`); await sleep(300); await b.tap('.activity[data-ev=order]', 400);
const gifts = [];
for (let n = 0; n < 15; n++) {
  const id = await b.ev(`return document.querySelector('.sd-env').dataset.id`); const br = D.brief(id);
  if (out && [6, 11].includes(n)) { await b.tap(`.sd-env[data-id=${id}]`, 200); await fit(`tier${br.tier}`); await b.tap('.at-back', 150); }
  await b.tap(`.sd-env[data-id=${id}]`, 150); await fit(`letter ${id}`, false);
  await pick(D.answers(br)[0]); await b.ev(`document.querySelector('.sd-give').click()`);
  await fit(n === 3 ? 'gift' : `answer ${id}`, n === 3);
  gifts.push(...await b.ev(`return [...document.querySelectorAll('.sd-won b')].map((x) => x.innerText)`));
  await b.tap('.sd-on', 150);
}
check('fifteen answered, six gifts, once each', gifts.join() === 'Fog Pearl,Love letter,Inkflower,Sea chart,Beacon Amber,Night beacon', gifts);
await fit('journal');
await b.tap('.sd-page[data-id=rainy]', 250); await fit('page');
await b.tap('.sd-other', 200); await pick(D.answers(D.brief('rainy'))[2]); await b.tap('.sd-give', 300);
sv = await save();
check('another answer is kept and pays nothing', Object.keys(sv.detective.solved).length === 15 && sv.detective.solved.rainy.top === D.answers(D.brief('rainy'))[2].top && !(await b.ev(`return document.querySelector('.sd-won')`)));
await b.tap('.at-x', 400); await b.ev(`document.querySelector('[data-tab=Shelf]').click(); document.querySelector('.at-entry').click()`);
await fit('rare'); check('the rare notes are in the Atelier', await b.ev(`return ['fogpearl', 'inkflower', 'beaconamber'].every((i) => document.querySelector('.at-note[data-id=' + i + ']'))`));
await b.tap('[data-id=fogpearl]', 80); await b.tap('[data-id=inkflower]', 80); await b.tap('[data-id=beaconamber]', 80); await b.tap('.at-go', 200); await b.tap('.at-looks [data-i="2"]', 200); await fit('labels');
await b.tap('[data-id=beacon]', 100); await b.tap('.at-go', 200); await fit('named');
}
const errs = b.errors.filter((e) => !/404/.test(e));
check('no errors', !errs.length, errs.slice(0, 3));
await b.close(); s.close(); console.log(bad ? `${bad} problems` : 'done');
process.exit(bad ? 1 : 0);
