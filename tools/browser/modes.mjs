// Plays every board of the optional Starhoop modes with real pulls, by touch or by mouse:
//   node tools/browser/modes.mjs OBSERVATORY|ATLAS|FORGE [w h] [from to]     (1280 800 uses a mouse)
// Each board starts with a careless pull that is off by up to a third of the measured tolerance.
import { launch, serve, sleep } from './cdp.mjs';
import { fileURLToPath } from 'node:url';
const [set, w = 390, h = 844, from = 1, to = 99] = process.argv.slice(2), W = +w, H = +h, dir = process.env.DIST ? 'dist' : 'games';
const s = await serve(fileURLToPath(new URL(`../../${dir}/starhoop`, import.meta.url))), b = await launch({ w: W, h: H, touch: W < 1000, dpr: 1 });
setTimeout(() => { console.log('TIMEOUT'); process.exit(3); }, 100000).unref();
const OPEN = { OBSERVATORY: 'Observatory', ATLAS: 'Atlas', FORGE: 'Forge' }[set], card = `document.querySelector('#card').classList.contains('on')`;
await b.goto(s.url + '?flags=all:1', 900);
await b.ev(`const st={},f={};for(let i=1;i<=50;i++)st[i]=3;SH.PUZZLES.FORGE.forEach(p=>f[p.id]={n:1,best:3,centre:0,angle:p.witness.angle,power:p.witness.power,parts:p.answer});
  localStorage.setItem('starhoop.v1',JSON.stringify({v:1,unlocked:51,stars:st,constellations:[0,1,2,3,4],run:{seen:true},shower:{seen:true},catch:{seen:true},side:${set === 'FORGE' ? '{forge:{done:f}}' : '{}'}}))`);
await b.goto(s.url, 1000);
await b.ev(`const o = SH.Sim.createShot; SH.Sim.createShot = function (L, a, p) { if (SH.debug().ready || SH.debug().drag) window.__l = [a, p]; return o.apply(this, arguments); }`);
const n = Math.min(+to, await b.ev(`return SH.PUZZLES.${set}.length`)), reach = Math.max(150, Math.min(H * .36, 300)); let won = 0, flights = 0; const bad = [];
for (let i = from - 1; i < n; i++) {
  await b.ev(`SH.${OPEN}.play(${set === 'OBSERVATORY' ? `SH.PUZZLES.OBSERVATORY[${i}].id` : i})`); await sleep(120); if (await b.ev(`return ${card} && !!document.querySelector('#m-skip')`)) await b.tap('#m-skip', 200);
  const q = await b.ev(`return SH.PUZZLES.${set}[${i}].witness`); let ok = false; const seen = [];
  for (const off of [.5, 0, -.5, 0]) {
    await b.until(`SH.debug().ready && !SH.debug().comet`, 6000);
    const a = (q.angle + off) * Math.PI / 180, len = 17 + Math.sqrt(q.power) * reach, dx = -Math.cos(a) * len, dy = -Math.sin(a) * len;
    // start where the whole pull fits and no movable part is under the finger
    const parts = set === 'FORGE' ? await b.ev(`return SH.Forge.parts()`) : []; let x0, y0;
    for (let k = 0; k < 400; k++) { x0 = 8 + Math.random() * (W - 16); y0 = 130 + Math.random() * (H - 200); if (x0 + dx > 3 && x0 + dx < W - 3 && y0 + dy > 3 && y0 + dy < H - 3 && !(y0 > H - 90) && parts.every((p) => Math.hypot(p.sx - x0, p.sy - y0) > 90)) break; }
    await b.point('down', x0, y0); await sleep(20); for (let k = 1; k <= 9; k++) { await b.point('move', x0 + dx * k / 9, y0 + dy * k / 9); await sleep(14); }
    await sleep(110); await b.point('up', x0 + dx, y0 + dy); flights++; // a short rest, as a person does
    try { await b.until(`${card} || (SH.debug().ready && !SH.debug().comet)`, 9000); } catch { break; }
    seen.push([off, await b.ev(`const l = window.__l; return l`)]);
    await sleep(150); if (await b.ev(`return ${card}`)) { ok = true; break; }
  }
  if (process.env.LOG) console.log(q, seen);
  if (ok) won++; else bad.push(i + 1);
}
console.log(set, W < 1000 ? 'touch' : 'mouse', `${W}x${H}`, `boards ${from} to ${n}: solved ${won} of ${n - from + 1} in ${flights} flights`, bad.length ? 'not solved: ' + bad : '', 'errors', b.errors.length); if (b.errors.length) console.log(b.errors); await b.close(); s.close(); process.exit(bad.length || b.errors.length ? 1 : 0);
