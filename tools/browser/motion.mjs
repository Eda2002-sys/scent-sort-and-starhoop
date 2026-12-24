// Plays the Celestial Motion boards by hand: sets the moment on the slider, then pulls.
//   node tools/browser/motion.mjs [w h] [from to] [--shots dir]     (1280 800 uses a mouse)
import { launch, serve, sleep } from './cdp.mjs';
import { fileURLToPath } from 'node:url';
const args = process.argv.slice(2), at = args.indexOf('--shots'), dir = at < 0 ? '' : args.splice(at, 2)[1], [W, H, from, to] = [390, 844, 1, 18].map((d, i) => +args[i] || d), touch = W < 1000;
setTimeout(() => { console.log('TIMEOUT'); process.exit(3); }, 170000).unref();
const s = await serve(fileURLToPath(new URL('../../games/starhoop', import.meta.url))), b = await launch({ w: W, h: H, touch, dpr: 1 }), card = `document.querySelector('#card').classList.contains('on')`, reach = Math.max(150, Math.min(H * .36, 300));
await b.goto(s.url, 700); await b.ev(`const st={};for(let i=1;i<=34;i++)st[i]=2;localStorage.setItem('starhoop.v1',JSON.stringify({v:1,plays:40,unlocked:35,stars:st,constellations:[0,1,2],run:{seen:true},shower:{seen:true},catch:{seen:true},side:{}}))`);
await b.goto(s.url + '?flags=motion:1', 900); const save = `const v=JSON.parse(localStorage.getItem('starhoop.v1'));return JSON.stringify([v.unlocked,v.stars,v.dust,v.longSight])`, before = await b.ev(save);
const pic = (n) => dir ? b.shot(`${dir}/${n}-${W}.png`) : null, bad = [], say = (v, what) => { if (!v) { bad.push(what); console.log('FAIL', what); } };
await b.ev('SH.Motion.open()'); await sleep(300); await pic('m-list'); say(!(await b.fit('#sheet')).length, 'list fits ' + await b.fit('#sheet'));
let won = 0, flights = 0;
for (let i = from - 1; i < to; i++) {
  const q = await b.ev(`SH.Motion.play(SH.MOTION[${i}].id); return SH.MOTION[${i}]`), w = q.witness; await sleep(250); let ok = false;
  if (q.cycle) { const r = await b.ev(`const r=document.querySelector('#mo-at').getBoundingClientRect();return [r.left,r.width,r.top+r.height/2]`), X = (n) => r[0] + 12 + (r[1] - 24) * n / (q.cycle - 1); // by finger on the slider, then the last few steps on the keyboard
    await b.tap('#mo-play'); // hold the sky first, then slide
    const now = (w.clock + q.cycle / 2) % q.cycle; await b.point('down', X(now), r[2]); await sleep(20); await b.point('move', X((now + w.clock) / 2), r[2]); await sleep(20); await b.point('move', X(w.clock), r[2]); await sleep(20); await b.point('up', X(w.clock), r[2]); await sleep(60);
    const got = await b.ev('return SH.Motion.clock()'); say(Math.abs(got - w.clock) < 26, `${q.id} slider set ${got}, wanted ${w.clock}`); }
  say(!(await b.fit('#hud')).length, q.id + ' fits ' + await b.fit('#hud'));
  for (const off of [.6, 0, -.6, 0]) {
    await b.until('SH.debug().ready && !SH.debug().comet', 9000); const a = (w.angle + off) * Math.PI / 180, len = 14 + Math.sqrt(w.power) * reach + .5, dx = -Math.cos(a) * len, dy = -Math.sin(a) * len; let x = W / 2, y = H * .5;
    for (let k = 0; k < 900; k++) { x = 8 + Math.random() * (W - 16); y = 130 + Math.random() * (H - 280); if (x + dx > 4 && x + dx < W - 4 && y + dy > 4 && y + dy < H - 4) break; }
    await b.point('down', x, y); await sleep(20); for (let k = 1; k <= 9; k++) { await b.point('move', x + dx * k / 9, y + dy * k / 9); await sleep(14); } await sleep(120); if (off === .6) await pic('m-' + q.id); await b.point('up', x + dx, y + dy); flights++;
    await b.until(`${card} || (SH.debug().ready && !SH.debug().comet)`, 12000).catch(async (e) => { console.log(q.id, off, JSON.stringify(await b.ev('const d=SH.debug();return {ready:d.ready,comet:d.comet,clock:SH.Motion.clock(),card:document.querySelector("#card").className}')), b.errors.join('\n')); await pic('m-stuck'); throw e; }); await sleep(150); if (await b.ev(`return ${card}`)) { ok = true; break; }
  }
  if (ok) won++; else say(false, q.id + ' solved'); if (i === from - 1) { await sleep(300); await pic('m-won'); say(!(await b.fit('#card')).length, 'card fits ' + await b.fit('#card')); }
}
// the precision panel and the moment slider together
await b.ev('SH.Motion.play("g4")'); await sleep(200); await b.tap('#g-aim-open'); await sleep(200); await pic('m-panel'); { const f = (await b.fit('#hud')).filter((q) => !/g-aim-|g-angle|g-power/.test(q)); say(!f.length, 'panel fits ' + f); }
{ const hit = await b.ev(`const a=document.querySelector('#g-moment').getBoundingClientRect(),c=document.querySelector('#g-aim-dock').getBoundingClientRect();return a.bottom>c.top+1&&a.top<c.bottom-1`); say(!hit, 'the slider and the panel do not cover each other'); }
say(await b.ev(save) === before, 'campaign progress is untouched'); await b.goto(s.url, 800); say(Object.keys(await b.ev('return SH.Motion.done')).length === won, 'solved boards are kept after a reload');
console.log(`motion ${W}x${H} ${touch ? 'touch' : 'mouse'}: solved ${won} of ${to - from + 1} in ${flights} flights, ${bad.length} failed checks, ${b.errors.length} page errors`, b.errors.join('\n')); await b.close(); s.close(); process.exit(bad.length || b.errors.length ? 1 : 0);
