// Plays the Perfume Atelier by touch from an earned save to the shop shelf:
//   node tools/browser/atelier.mjs 390 844 [folder for pictures] [reduced]
import { launch, serve, sleep } from './cdp.mjs';
import { fileURLToPath } from 'node:url';

const [w = 390, h = 844, out = '', mode = ''] = process.argv.slice(2);
setTimeout(() => { console.log('TIMEOUT'); process.exit(3); }, 90000).unref();
const s = await serve(fileURLToPath(new URL(process.env.DIST ? '../../dist/scent-sort' : '../../games/scent-sort', import.meta.url)));
const b = await launch({ w: +w, h: +h, reduced: mode === 'reduced' });
// Content that is cut at the bottom of the screen.
const tall = () => b.ev(`const a = document.querySelector('.at'); return a && a.scrollHeight > a.clientHeight + 1 ? ['tall:' + (a.scrollHeight - a.clientHeight)] : []`);
let bad = 0;
const check = (name, ok, info = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', `${w}x${h}`, name, ok ? '' : JSON.stringify(info)); };
const fit = async (name) => { const f = [...await b.fit('.at'), ...await tall()]; check(`${name} fits`, !f.length, f); if (out) await b.shot(`${out}/at-${w}-${name}.png`); };
const save = () => b.ev(`return JSON.parse(localStorage.getItem('perfumery.save'))`);
const stars = JSON.stringify(Object.fromEntries(Array.from({ length: 5 }, (_, i) => [i, 3])));

// Finish level 6 for real: the invitation comes once.
await b.goto(s.url + (process.env.DIST ? 'vercel.json' : 'package.json'), 200);
await b.ev(`localStorage.setItem('perfumery.save', JSON.stringify({ level: 5, seen: { basics: 1, starRule: 1 }, scenes: { 'c1-open': 1 }, stars: ${stars}, ev: { intro: {}, post: { last: new Date().toDateString(), day: 1 } } }))`);
await b.goto(s.url + '?flags=atelier:1&level=6', 900);
await b.until(`!!window.__game`);
const PLAY = `const g = window.__game, B = g.board, t0 = Date.now();
  while (!document.querySelector('#next') && Date.now() - t0 < 12000) {
    await new Promise((r) => setTimeout(r, 80));
    const go = document.querySelector('#overlay:not([hidden]) #go'); if (go) { go.click(); continue; }
    document.querySelector('.flow')?.dispatchEvent(new Event('pointerdown'));
    if (B.anim || B.locked || !B.tubes.length || B.queue.length) continue;
    const r = g.qa.solve(B.tubes, { rules: B.rules, limit: 200000 }); if (!r.solvable || !r.moves.length) continue;
    for (const [f, t] of r.moves.slice(0, 7)) B.queue.push(f, t); B.tap(B.queue.shift()); B.tap(B.queue.shift());
  }`;
await b.ev(PLAY).catch((e) => check('level 6 played', false, e.message));
await b.until(`!!document.querySelector('#next')`, 9000);
await b.tap('#next', 700);
check('invitation after level 6', await b.ev(`return !!document.querySelector('#at-open')`));
await fitCard('invite');
async function fitCard(n) { const f = await b.fit('#overlay'); check(`${n} fits`, !f.length, f); if (out) await b.shot(`${out}/at-${w}-${n}.png`); }
await b.tap('#at-open', 600);
check('nothing chosen, cannot go on', await b.ev(`return document.querySelector('.at-go').disabled`));
await fit('empty');
await b.tap('[data-id=tidemint]', 200); await b.tap('[data-id=moonrose]', 200);
await b.goto(s.url, 900); // leave in the middle: the two notes are still there
check('the draft survives a reload', (await save()).atelier.draft?.heart === 'moonrose');
await b.tap('.t-play', 1200); await b.tap('#btn-home', 600); await b.tap('[data-tab=Shelf]', 300);
await fitCard('shelf');
await b.tap('.at-entry', 500); await b.tap('[data-id=driftcedar]', 250);
await fit('notes');
await b.tap('.at-go', 300); await fit('shape');
await b.tap('[data-id=shell]', 150);
for (const [i, id] of [[1, 'bulb'], [2, 'wreath'], [3, 'ribbon']]) { await b.tap(`.at-looks [data-i="${i}"]`, 200); await b.tap(`.at-pick[data-id=${id}]`, 200); }
await fit('detail');
await b.tap('.at-go', 300);
await b.ev(`const i = document.querySelector('.at-name input'); i.value = 'Lanterns <i>at</i> Sea'; i.dispatchEvent(new Event('input'))`);
await fit('name');
await b.ev(`const g = document.querySelector('.at-go'); g.click(); g.click()`);
let a = (await save()).atelier;
check('one perfume stored at once, on the shelf', a.creations.length === 1 && a.display.length === 1 && !a.draft, a);
await sleep(250);
check('the making plays, it is not skipped by its own tap', await b.ev(`return ${mode === 'reduced'} || !document.querySelector('.at-reveal').classList.contains('done')`));
if (out) { await sleep(1000); await b.shot(`${out}/at-${w}-pour.png`); }
await b.until(`document.querySelector('.at-reveal').classList.contains('done')`, 5000);
await sleep(600); await fit('reveal');
check('no markup from the name', await b.ev(`return !document.querySelector('.at-card h2 i')`));
await b.tap('.at-done', 400); await fit('cabinet');
await b.tap('.at-own', 400); await fit('one');
await b.tap('.at-show', 200); check('taken off', !(await save()).atelier.display.length);
await b.tap('.at-show', 200); check('back on', (await save()).atelier.display.length === 1);
await b.tap('.at-ren', 200); await b.ev(`document.querySelector('.at-name input').value = 'Lamplight'`); await b.tap('.at-save', 200);
check('renamed', (await save()).atelier.creations[0].name === 'Lamplight');
// Fill the collection and look at a full cabinet, then the room.
await b.ev(`const s = window.__game.save; for (let i = 0; i < 40; i++) s.atelier.creations.push({ ...s.atelier.creations[0], id: 'x' + i, name: 'Number ' + i, bottle: ['harbor','drop','lantern','moon','column','shell'][i % 6], cap: ['crystal','brass','wood','bulb'][i % 4], label: ['arch','ink','wreath','wave','seal','stamp'][i % 6], heart: i % 2 ? 'honeybloom' : 'moonrose' }); s.atelier.display = ['p1', 'x2', 'x3']`);
await b.tap('.at-back', 400); await fit('full');
await b.tap('.at-x', 700); check('back at Home, Shelf', await b.ev(`return document.querySelector('[data-tab=Shelf]').getAttribute('aria-pressed') === 'true'`));
await b.tap('#shelf-go', 700);
if (out) await b.shot(`${out}/at-${w}-room.png`);
await b.goto(s.url, 900);
a = (await save()).atelier;
check('all 41 are there after a reload', a.creations.length === 41, a.creations.length);
// Off: nothing of it shows, and what was made is kept.
await b.goto(s.url + '?flags=atelier:0', 900); await b.tap('.t-play', 1100); await b.tap('#btn-home', 500); await b.tap('[data-tab=Shelf]', 250);
check('flag off hides it and keeps the perfumes', await b.ev(`return !document.querySelector('.at-entry')`) && (await save()).atelier.creations.length === 41);
const errs = b.errors.filter((e) => !/404/.test(e));
check('no errors', !errs.length, errs.slice(0, 3));
await b.close(); s.close();
process.exit(bad ? 1 : 0);
