// Solves the Boutique Window by touch: dragging, tapping, hints, turning, the free display.
//   PART=1|2 node tools/browser/window.mjs 390 844 [folder for pictures] [reduced]
import { launch, serve, sleep } from './cdp.mjs';
import { fileURLToPath } from 'node:url';
import * as W from '../../games/scent-sort/src/window.js';

const [w = 390, h = 844, out = '', mode = ''] = process.argv.slice(2);
const part = process.env.PART || '12'; // 1: the first puzzles and the careful checks, 2: all twelve and the free display
setTimeout(() => { console.log('TIMEOUT'); process.exit(3); }, 100000).unref();
const s = await serve(fileURLToPath(new URL(process.env.DIST ? '../../dist/scent-sort' : '../../games/scent-sort', import.meta.url)));
const b = await launch({ w: +w, h: +h, reduced: mode === 'reduced' });
let bad = 0;
const check = (name, ok, info = '') => { if (!ok) bad++; if (!ok || !name.endsWith('fits')) console.log(ok ? 'ok  ' : 'FAIL', `${w}x${h}`, name, ok ? '' : JSON.stringify(info)); };
// Off screen, cut, covered names, names over objects, small targets.
const extra = () => b.ev(`const a = document.querySelector('.at'); if (!a) return []; const o = []; if (a.scrollHeight > a.clientHeight + 1) o.push('tall:' + (a.scrollHeight - a.clientHeight));
  const st = document.querySelector('.bw-stage'); if (st && !st.classList.contains('done')) { const R = st.getBoundingClientRect(); const P = [...st.querySelectorAll('.bw-piece')].map((e) => [e.dataset.id, e.getBoundingClientRect(), e.classList.contains('placed')]);
    for (const [id, r] of P) if (r.left < -2 || r.right > innerWidth + 2 || r.bottom > R.bottom + 3 || r.top < 0) o.push('out:' + id);
    P.forEach(([a1, r, p], i) => P.slice(i + 1).forEach(([b1, q, p2]) => { const x = Math.min(r.right, q.right) - Math.max(r.left, q.left), y = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top); if (!p && !p2 && x > 3 && y > 3) o.push('over:' + a1 + '/' + b1); }));
    const N = [...st.querySelectorAll('.bw-names span')].map((e) => [e.dataset.n, e.querySelector('b').getBoundingClientRect()]); N.forEach(([a1, r], i) => N.slice(i + 1).forEach(([b1, q]) => { if (Math.min(r.right, q.right) - Math.max(r.left, q.left) > 2 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 2) o.push('names:' + a1 + '/' + b1); })); }
  // a finger that lands 20 pixels from the middle of an object still finds it
  if (st && !st.classList.contains('done')) for (const e of st.querySelectorAll('.bw-piece:not(.placed):not(.fixed)')) { const r = e.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; if (![[0, -20], [0, 20], [-20, 0], [20, 0]].every(([i, j]) => document.elementFromPoint(x + i, y + j)?.closest('.bw-piece'))) o.push('small:' + e.dataset.id); }
  const end = document.querySelector('.bw-end'); if (end && end.getBoundingClientRect().top < document.querySelector('.bw-board').getBoundingClientRect().bottom - 6) o.push('end over board');
  return o`);
const fit = async (name, shot = true) => { await sleep(shot ? 420 : 60); const f = [...(await b.fit('#overlay')).filter((x) => !x.startsWith('small:bw-piece')), ...await extra()]; check(`${name} fits`, !f.length, f); if (out && shot) await b.shot(`${out}/bw-${w}-${name}.png`); };
const save = () => b.ev(`return JSON.parse(localStorage.getItem('perfumery.save'))`);
const seed = (level, extraSave = {}) => ({ level, perfumes: Math.floor(level / 10), seen: { basics: 1, frost: 1, seal: 1, grand: 1, recipe: 1, starRule: 1 }, scenes: Object.fromEntries(['c1', 'c2', 'c3', 'c4', 'c5'].flatMap((c) => ['open', 'mid', 'end'].map((x) => [`${c}-${x}`, 1]))), stars: Object.fromEntries(Array.from({ length: level }, (_, i) => [i, 3])), decor: { curtains: 'linen', plant: 'lemon', wall: 'damask', lamp: 'lanterns' }, atelier: { met: true }, ev: { petals: 11, intro: { touch: 1, drop: 1, race: 1, order: 1, night: 1 }, post: { last: new Date().toDateString(), day: 1 } }, ...extraSave });
const boot = async (sv, flags) => {
  if (sv) { await b.goto(s.url + (process.env.DIST ? 'vercel.json' : 'package.json'), 150); await b.ev(`localStorage.setItem('perfumery.save', ${JSON.stringify(JSON.stringify(sv))})`); }
  await b.goto(s.url + (flags ? `?flags=${flags}` : ''), 500); await b.until(`!!window.__game`); await sleep(400);
  await b.tap('.t-play', 900); await b.ev(`window.__game.openHome()`); await sleep(400); await b.ev(`document.querySelector('[data-tab=Shelf]')?.click(); document.querySelector('.style-entry')?.click()`); await sleep(300);
};
const enter = async () => { await b.tap('.window-row', 400); };
const card = async (id) => { await b.tap(`.bw-card[data-id=${id}]`, 450); };
const mid = (sel) => b.ev(`const r = document.querySelector('${sel}').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]`);
// Where a place is on the screen, measured from the board itself.
const target = (p, id, place) => b.ev(`const st = document.querySelector('.bw-stage').getBoundingClientRect(); const u = ${p.kind === 'gift' ? `document.querySelector('.bw-box i').getBoundingClientRect().width` : 0};
  if ('${p.kind}' === 'gift') { const r = document.querySelector('.bw-box').getBoundingClientRect(); const s = ${JSON.stringify(p.kind === 'gift' ? W.size(id, place[2]) : 0)}; return [r.left + (${place[0]} + s[0] / 2) * u, r.top + (${place[1]} + s[1] / 2) * u]; }
  if ('${p.kind}' === 'brief') { const r = document.querySelectorAll('.bw-place')[${place[0]}].getBoundingClientRect(); return [r.left + r.width / 2, r.bottom - 30]; }
  const u2 = Math.min(st.width / 7.8, 62); return [st.left + st.width / 2 + ${W.BEAM[place[0]]} * u2, st.top + document.querySelector('.bw-board').clientHeight - 80];`);
const dragTo = async (p, id, place) => {
  const isTurned = () => b.ev(`return /rotate\\(90deg\\)/.test(document.querySelector('.bw-piece[data-id=${id}]').style.transform) ? 1 : 0`);
  if (p.kind === 'gift' && (await isTurned()) !== place[2]) { await b.tap(`.bw-piece[data-id=${id}]`, 60); await b.tap('[data-do=turn]', 380); await b.tapAt(4, 4); }
  const from = await mid(`.bw-piece[data-id=${id}]`); const to = await target(p, id, place);
  await b.drag(from[0], from[1], to[0], to[1] + 22); await sleep(90);
};
const tapTo = async (p, id, place) => { await b.tap(`.bw-piece[data-id=${id}]`, 60); const t = await target(p, id, place); await b.tapAt(t[0], t[1]); await sleep(90); };
const place = async (p, move) => { for (const [id, at] of Object.entries(W.solutions(p)[0])) await move(p, id, at); await sleep(250); };
const done = () => b.ev(`return !!document.querySelector('.bw-end')`);

if (part.includes('1')) {
  await boot(seed(10), 'atelier:1,window:1');
  if (out) await b.shot(`${out}/bw-${w}-style.png`);
  await enter(); await fit('list');
  check('no free display yet, one puzzle of each kind open', await b.ev(`return !document.querySelector('.bw-free') && document.querySelectorAll('.bw-card:not([disabled])').length === 3`));
  await card('b1'); await fit('balance');
  const p = W.puzzle('b1'); await dragTo(p, 'amber', [0, 0, 0]); await sleep(450);
  check('a wrong place leans', await b.ev(`return /leans to the left/.test(document.querySelector('.bw-tell').innerText)`)); await fit('leaning');
  await b.tap('.at-back', 200); await b.ev(`document.querySelector('.at-x').click()`); await sleep(200);
  await boot(null); await enter(); await card('b1');
  check('an unfinished arrangement survives a reload', await b.ev(`return document.querySelector('.bw-piece[data-id=amber]').classList.contains('placed')`));
  // accidental touches: a short tremble is a tap, a drop outside goes home, a second finger is ignored
  let c = await mid('.bw-piece[data-id=shell]'); await b.drag(c[0], c[1], c[0] + 4, c[1] + 3); await sleep(80);
  check('a tremble only selects', await b.ev(`return document.querySelector('.bw-piece[data-id=shell]').classList.contains('picked')`)); await b.tapAt(4, 4); await sleep(60);
  c = await mid('.bw-piece[data-id=shell]'); await b.drag(c[0], c[1], c[0] + 60, +h - 90); await sleep(400);
  const c2 = await mid('.bw-piece[data-id=shell]'); check('a drop outside goes home', Math.hypot(c2[0] - c[0], c2[1] - c[1]) < 3, [c, c2]);
  await b.tap('[data-do=hint]', 100); check('the first hint is only a thought', await b.ev(`return document.querySelector('.bw-tell').innerText.includes('light object') && document.querySelectorAll('.placed').length === 1`));
  for (let n = 0; n < 4 && !(await done()); n++) await b.tap('[data-do=hint]', 150);
  check('hints finish the puzzle', await done()); await sleep(1500); await fit('level');
  check('solved and paid once', JSON.stringify(Object.keys((await save()).window.solved)) === '["b1"]');
  await b.tap('.at-back', 200); await card('w1'); await fit('brief'); await place(W.puzzle('w1'), tapTo); check('a brief by tapping', await done()); await sleep(1500); await fit('window');
  await b.tap('[data-do=hang]', 100); await b.tap('.at-back', 200); await card('g1'); await fit('gift'); await place(W.puzzle('g1'), dragTo); check('a gift by dragging', await done()); await sleep(1500); await fit('wrapped');
  check('decorating opens', await b.ev(`return /Decorate/.test(document.querySelector('[data-do=next]').innerText)`));
  await b.tap('.at-x', 400); await b.ev(`document.querySelector('#styles-back').click()`); await sleep(500); if (out) await b.shot(`${out}/bw-${w}-home.png`);
  await b.ev(`document.querySelector('#overlay').hidden = true`); await sleep(300); if (out) await b.shot(`${out}/bw-${w}-room.png`);
}
if (part.includes('2')) {
  await boot(seed(50, { atelier: { met: true, creations: [{ id: 'c1', top: 'tidemint', heart: 'moonrose', base: 'driftcedar', bottle: 'moon', cap: 'crystal', label: 'arch', accent: 'ribbon', name: 'Low Tide' }, { id: 'c2', top: 'sunpeel', heart: 'honeybloom', base: 'velvetbean', bottle: 'lantern', cap: 'brass', label: 'ink', accent: 'none', name: 'Oven' }], display: ['c1'] } }), 'atelier:1,window:1');
  await enter();
  let k = 0;
  for (const p of W.PUZZLES) {
    await card(p.id); await fit(`play-${p.id}`, ['b4', 'w4', 'g3', 'g4'].includes(p.id));
    await place(p, k++ % 2 || p.kind === 'gift' ? dragTo : tapTo);
    if (!(await done())) { check(`${p.id} solved`, false, await b.ev(`return [...document.querySelectorAll('.bw-piece')].map((e) => e.dataset.id + e.classList.contains('placed'))`)); if (out) await b.shot(`${out}/bw-${w}-stuck.png`); }
    if (['w4', 'g4'].includes(p.id)) { await sleep(1300); await fit(`won-${p.id}`); }
    await b.tap('.at-back', 200);
  }
  let sv = await save(); check('all twelve solved by touch', Object.keys(sv.window.solved).length === 12, Object.keys(sv.window.solved));
  await fit('full'); await b.tap('.bw-free', 450); await fit('decorate');
  const f = { kind: 'brief' };
  await dragTo(f, 'p:c2'.replace(':', '\\\\:'), [0, 0, 0]).catch((e) => check('drag a perfume', false, String(e))); await tapTo(f, 'boat', [1, 0, 0]); await dragTo(f, 'hatbox', [3, 0, 0]); await tapTo(f, 'candle', [4, 0, 0]); await fit('decorated');
  sv = await save(); check('the free display is kept, with the perfumes', JSON.stringify(sv.window.free) === '["p:c2","boat","p:c1","hatbox","candle"]' && sv.atelier.display.length === 2, [sv.window.free, sv.atelier.display]);
  await b.tap('[data-do=done]', 500); await b.ev(`document.querySelector('#styles-back').click()`); await sleep(500); await b.ev(`document.querySelector('#overlay').hidden = true`); await sleep(300); if (out) await b.shot(`${out}/bw-${w}-shelf.png`);
  await boot(null); sv = await save(); check('still there after a reload', sv.window.free[3] === 'hatbox');
  await enter(); await card('g4'); check('a solved puzzle opens as it was left', await done()); await b.tap('[data-do=again]', 300); check('it can be arranged again', !(await done()));
}
const errs = b.errors.filter((e) => !/404/.test(e));
check('no errors', !errs.length, errs.slice(0, 3));
await b.close(); s.close(); console.log(bad ? `${bad} problems` : 'done');
process.exit(bad ? 1 : 0);
