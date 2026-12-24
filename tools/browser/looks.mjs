// The same moments of the game as pictures, for looking at a change before and after:
//   node tools/browser/looks.mjs <folder> <name> 390 844 [scene,scene] [game folder]
// Scenes: early, bright, frost, seal, recipe, grand, hint, pour, cork, sig, settings, and
// contrast. cvd=deuteranopia (or protanopia, tritanopia, achromatopsia) paints the page as
// a color-blind player sees it.
import { launch, serve, sleep } from './cdp.mjs';
import { fileURLToPath } from 'node:url';

const [out, name, w = 390, h = 844, list = 'early,frost,seal,recipe,grand,hint,pour,cork', game] = process.argv.slice(2);
setTimeout(() => process.exit(3), 170000).unref();
const s = await serve(game || fileURLToPath(new URL('../../games/scent-sort', import.meta.url)));
const b = await launch({ w: +w, h: +h, touch: +w < 1000 });
const stars = Object.fromEntries(Array.from({ length: 45 }, (_, i) => [i, 3]));
const scenes = {}; for (let c = 1; c <= 5; c++) for (const k of ['open', 'mid', 'end']) scenes[`c${c}-${k}`] = true;
const start = { level: 45, perfumes: 4, stars, scenes, bottle: 2, seen: Object.fromEntries(['basics', 'frost', 'seal', 'grand', 'recipe', 'spareTaught', 'bonusSpare', 'starRule'].map((k) => [k, true])), ev: { petals: 24, intro: { touch: 1, drop: 1, race: 1, night: 1, order: 1 }, post: { last: new Date().toDateString(), day: 1 } } };
await b.goto(s.url + 'package.json', 200);
await b.ev(`localStorage.setItem('perfumery.save', ${JSON.stringify(JSON.stringify(start))})`);
await b.goto(s.url, 1000);
await b.tap('.t-play', 1200);
if (process.env.CVD) await b.send('Emulation.setEmulatedVisionDeficiency', { type: process.env.CVD });
if (process.env.CONTRAST) await b.ev(`window.__game.save.settings.contrast = true; window.__game.board.contrast = true; document.body.classList.add('contrast')`);
const LEVEL = { early: 3, bright: 6, frost: 13, seal: 24, recipe: 9, grand: 33, hint: 6, pour: 6, cork: 6 };
const open = async (n) => { await b.ev(`const g = window.__game; g.startLevel(${n}, { skipIntro: true }); document.querySelector('#overlay').hidden = true; g.board.intro = 1`); await sleep(500); };
const shot = (n) => b.shot(`${out}/${name}-${w}-${n}.png`);
const play = (k) => b.ev(`const g = window.__game, B = g.board; for (let i = 0; i < ${k}; i++) { const m = g.qa.solve(B.tubes, { rules: B.rules, limit: 200000 }).moves; if (!m) break; B.tap(m[0][0]); B.tap(m[0][1]); while (B.anim) await new Promise((r) => setTimeout(r, 30)); } return 1`);
for (const sc of list.split(',')) {
  await open(LEVEL[sc] ?? 6);
  if (['seal', 'recipe', 'frost', 'grand'].includes(sc)) await play(3);
  if (sc === 'hint') { await b.tap('#btn-hint', 500); }
  if (sc === 'pour') { await b.ev(`const g = window.__game, B = g.board, m = g.qa.solve(B.tubes, { rules: B.rules }).moves[0]; B.tap(m[0]); B.tap(m[1])`); for (const k of [1, 2, 3, 4]) { await sleep(90); await shot(`pour${k}`); } continue; }
  if (sc === 'cork') { await play(40).catch(() => {}); await sleep(100); }
  await sleep(200);
  await shot(sc);
}
if (b.errors.length) console.log(b.errors.slice(0, 3));
await b.close(); s.close();
process.exit(0);
