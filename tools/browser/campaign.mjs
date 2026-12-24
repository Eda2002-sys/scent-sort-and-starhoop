// Plays a whole campaign through the real page, from an empty save to the ending:
//   node tools/browser/campaign.mjs scent-sort | starhoop [--from N] [--to N] [--speed 12]
// Time runs faster inside the page, so 50 levels take about a minute. Every few levels the
// page is reloaded, to prove that progress, currencies and cards survive it.
import { launch, serve, sleep } from './cdp.mjs';
import { fileURLToPath } from 'node:url';

const [game, ...rest] = process.argv.slice(2);
const opt = (n, d) => { const i = rest.indexOf(`--${n}`); return i < 0 ? d : Number(rest[i + 1]); };
const from = opt('from', 1), to = opt('to', 50), speed = opt('speed', 12), limit = opt('limit', 110);
setTimeout(() => { console.log('TIMEOUT', JSON.stringify(log.at(-1))); process.exit(3); }, limit * 1000).unref();
const log = [];
const s = await serve(fileURLToPath(new URL(`../../games/${game}`, import.meta.url)));
const start = s.url + (process.env.FLAGS ? `?flags=${process.env.FLAGS}` : ''); // FLAGS=all:1 plays with the features in development on
const b = await launch({ w: 390, h: 844, dpr: 1 });
await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const K = ${speed}; const n = performance.now.bind(performance), t0 = n(); performance.now = () => t0 + (n() - t0) * K;
  const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf(() => f(performance.now()));
  const st = window.setTimeout.bind(window), si = window.setInterval.bind(window); window.setTimeout = (f, ms, ...a) => st(f, (ms || 0) / K, ...a); window.setInterval = (f, ms, ...a) => si(f, (ms || 0) / K, ...a); })()` });

const BOTS = {
  'scent-sort': {
    key: 'perfumery.save',
    seed: (n) => { const stars = {}; for (let i = 0; i < n - 1; i++) stars[i] = 3; const scenes = {}; for (let c = 1; c <= Math.floor((n - 1) / 10); c++) ['open', 'mid', 'end'].forEach((k) => (scenes[`c${c}-${k}`] = true)); return { level: n - 1, bottle: 2, stars, scenes, perfumes: Math.floor((n - 1) / 10), seen: {} }; },
    step: `const g = window.__game, o = document.querySelector('#overlay'); const vis = (e) => e && e.getClientRects().length;
      if (o && !o.hidden) { const x = o.querySelector('.at-x'); if (x) { x.click(); return 'left a side page'; } const st = o.querySelector('.story, .ceremony'); if (st) { st.click(); return 'story'; }
        const pick = o.querySelector('.chapter-pick .style-opt'); if (pick && !window.__picked) { window.__picked = 1; pick.click(); return 'pick'; }
        const btn = o.querySelector('#next, #go, #ev-ok, #style-continue, #shelf-go, #epi-go, .t-play, .btn:not(.ghost)'); const n = btn && (btn.id || 'btn'); if (n === 'epi-go') { btn.click(); return 'epilogue'; }
        if (btn && vis(btn) && !btn.disabled) { if (o.querySelector('.shop-home') ) return 'home'; if (o.querySelector('.fail-card')) return 'FAIL'; if (n !== 'style-continue') window.__picked = 0; btn.click(); } return 'card:' + n; }
      document.querySelector('.flow')?.dispatchEvent(new Event('pointerdown'));
      const B = g.board; if (B.anim || B.locked || !B.tubes.length || B.queue.length) return 'busy';
      const r = g.qa.solve(B.tubes, { rules: B.rules, limit: 200000 }); if (!r.solvable || !r.moves.length) return 'unsolvable';
      for (const [f, t] of r.moves.slice(0, 7)) B.queue.push(f, t); B.tap(B.queue.shift()); B.tap(B.queue.shift()); return 'pour';`,
    state: `const v = window.__game.save; return { level: v.level, cleared: Object.keys(v.stars).length, stars: Object.values(v.stars).reduce((a, x) => a + x, 0), petals: v.ev.petals, spare: v.bottle, perfumes: v.perfumes };`,
    done: (st, n) => st.cleared >= n,
  },
  starhoop: {
    key: 'starhoop.v1',
    seed: (n) => { const stars = {}; for (let i = 1; i < n; i++) stars[i] = 3; return { v: 1, unlocked: n, stars, constellations: Array.from({ length: Math.floor((n - 1) / 10) }, (_, i) => i), run: { seen: true }, shower: { seen: true }, catch: { seen: true } }; },
    step: `const c = document.querySelector('#card'), S = window.SH; const pick = (q) => { const e = c.querySelector(q); if (e && e.getClientRects().length) { e.click(); return true; } return false; };
      if (c.classList.contains('on')) { if (pick('#b-later')) return 'later'; const w = c.querySelector('#b-retry') ? 'FAIL' : c.querySelector('#b-next') ? 'win' : 'card'; if (pick('#b-next, #b-mechanic, #b-wear, #sky-home, .btn.primary, .btn')) return w; return 'stuck card'; }
      const d = S.debug(); if (d.mode === 'home') { const p = document.querySelector('#h-play'); p.click(); return 'home'; }
      if (d.ready && !d.comet) { const id = Number(document.querySelector('#g-num').textContent); return S.shoot(S.LEVELS[id - 1].witness) ? 'shoot' : 'no shot'; } return 'fly';`,
    state: `const v = JSON.parse(localStorage.getItem('starhoop.v1')); return { level: v.unlocked, cleared: Object.keys(v.stars).length, stars: Object.values(v.stars).reduce((a, x) => a + x, 0), dust: v.dust, sight: v.longSight, sky: v.constellations.length };`,
    done: (st, n) => st.cleared >= n,
  },
};
const B = BOTS[game];
await b.goto(start, 1500);
if (from > 1) { await b.ev(`localStorage.setItem('${B.key}', ${JSON.stringify(JSON.stringify(B.seed(from)))})`); await b.goto(start, 1500); }
let last = null, fails = 0, reloads = 0, same = 0, prev = '';
for (;;) {
  const did = await b.ev(B.step);
  if (did === 'FAIL') fails++;
  same = did === prev ? same + 1 : 0; prev = did;
  if (did === 'unsolvable' || same > 900) { console.log('STUCK at', did, last, await b.ev('const B = window.__game?.board; return JSON.stringify(B && { anim: B.anim && { ...B.anim }, locked: B.locked, queue: B.queue, tubes: B.tubes, hidden: B.hidden, rules: B.rules, time: B.time }) + document.body.innerText.slice(0, 400)')); break; }
  const st = await b.ev(B.state);
  if (last && st.cleared > last.cleared) {
    log.push(st);
    if (st.cleared % 5 === 0) console.log(JSON.stringify(st));
    if (st.cleared % 7 === 0) { // reload right on the win
      await b.goto(start, 1100); reloads++;
      const after = await b.ev(B.state);
      for (const k of Object.keys(st)) if (after[k] < st[k]) console.log(`LOST ${k} after a reload at ${st.cleared}: ${st[k]} -> ${after[k]}`);
    }
  }
  last = st;
  if (B.done(st, to)) { for (let k = 0; k < 60; k++) { const d = await b.ev(B.step); if (d === 'epilogue') { console.log('ending reached'); break; } await sleep(60); } break; }
  await sleep(did === 'busy' || did === 'fly' ? 25 : 12);
}
console.log(JSON.stringify({ game, end: await b.ev(B.state), fails, reloads, errors: [...new Set(b.errors)].slice(0, 5) }));
await b.close(); s.close(); process.exit(0);
