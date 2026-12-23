// Both games on many screens: phones, a notch, tablets, a turned phone and a computer.
//   node tools/browser/devices.mjs scent-sort | starhoop [size ...]     SHOT=dir saves pictures
// For each screen: opens with an early, a middle and a late save, and checks that the level and Home
// stay on screen, nothing under the notch, no small buttons, and that a tap still answers.
import { launch, serve, sleep } from './cdp.mjs';
import { fileURLToPath } from 'node:url';

const [game, ...only] = process.argv.slice(2);
setTimeout(() => { console.log('TIMEOUT'); process.exit(3); }, 110000).unref();
const SIZES = { small: [320, 568], android: [360, 640], se: [375, 667], phone: [390, 844], notch: [393, 852, { top: 59, bottom: 34 }], tall: [360, 800], big: [430, 932], fold: [280, 653], tablet: [768, 1024], turned: [844, 390], computer: [1280, 800, null, false], wide: [1920, 1080, null, false] };
const scent = (n) => { const stars = {}, scenes = {}; for (let i = 0; i < n; i++) stars[i] = i % 3 ? 3 : 2; for (let c = 1; c <= Math.floor(n / 10) + 1; c++) ['open', 'mid', 'end'].forEach((k) => (scenes[`c${c}-${k}`] = true)); return { level: n, bottle: 2, stars, scenes, perfumes: Math.floor(n / 10), seen: Object.fromEntries(['basics', 'frost', 'cork', 'crystal', 'order', 'spareTaught', 'bonusSpare', 'starRule'].map((k) => [k, true])), ev: { petals: 24, intro: { touch: 1, drop: 1, race: 1, night: 1, order: 1 } } }; };
const hoop = (n) => { const stars = {}; for (let i = 1; i <= n; i++) stars[i] = i % 3 ? 3 : 2; return { v: 1, unlocked: n + 1, stars, dust: 88, longSight: 2, giftedLongSight: true, trail: 'comet', trails: ['comet'], constellations: Array.from({ length: Math.floor(n / 10) }, (_, i) => i), streak: 2, bestStreak: 4, shower: { charge: 2, shots: 3, total: 0, seen: true }, run: { active: false, stage: 0, wins: 0, seen: true }, tips: { dust: 1 }, plays: n, wins: n, fails: 0, dustBest: {}, settings: {} }; };
const G = {
  'scent-sort': { key: 'perfumery.save', save: scent, at: [0, 13, 35], home: '#btn-home', homeOn: '.shop-home', back: '#shelf-go', root: '#app',
    play: `for (let k = 0; k < 14; k++) { const o = document.querySelector('#overlay'); if (o.hidden) break; (o.querySelector('.story-skip, .t-play, #go, #ev-ok, .btn:not(.ghost)') || o.querySelector('.story'))?.click(); await new Promise((r) => setTimeout(r, 450)); }`,
    inPlay: `document.querySelector('#overlay').hidden && window.__game.board.tubes.length > 0` },
  starhoop: { key: 'starhoop.v1', save: hoop, at: [0, 13, 35], home: '#g-back', homeOn: '#home', back: '#h-play', root: 'body',
    play: `const c = document.querySelector('#card'); for (let k = 0; k < 6; k++) { if (SH.debug().mode === 'play' && !c.classList.contains('on')) break; if (c.classList.contains('on')) (c.querySelector('#b-later') || c.querySelector('.btn.primary, .btn')).click(); else if (SH.debug().mode === 'home') document.querySelector('#h-play').click(); await new Promise((r) => setTimeout(r, 380)); }`,
    inPlay: `SH.debug().mode === 'play'` },
}[game];
const s = await serve(fileURLToPath(new URL(`../../games/${game}`, import.meta.url)));
let bad = 0;
for (const name of only.length ? only : Object.keys(SIZES)) {
  const [w, h, safe, touch = true] = SIZES[name];
  const b = await launch({ w, h, touch, dpr: 1 });
  if (safe) await b.send('Emulation.setSafeAreaInsetsOverride', { insets: safe });
  const out = [];
  for (const n of G.at) {
    await b.goto(s.url + 'package.json', 150);
    await b.ev(`localStorage.clear(); ${n ? `localStorage.setItem('${G.key}', ${JSON.stringify(JSON.stringify(G.save(n)))})` : ''}`);
    await b.goto(s.url, 1300);
    const look = async (what) => {
      const f = await b.fit(G.root);
      if (safe) f.push(...await b.ev(`return [...document.querySelectorAll('button')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').filter((e) => { const r = e.getBoundingClientRect(); const c = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return c && e.contains(c) && (r.top < ${safe.top} || r.bottom > innerHeight - ${safe.bottom} + 1); }).map((e) => 'notch:' + (e.id || e.className))`));
      if (f.length) out.push(`${n ? `after ${n}` : 'new'} ${what}: ${f.join(', ')}`);
      if (process.env.SHOT) await b.shot(`${process.env.SHOT}/${game}-${name}-${n}-${what}.png`);
    };
    try {
      if (!(name === 'turned')) {
        await b.ev(G.play);
        await b.until(G.inPlay, 6000); await sleep(400);
        await look('level');
        await b.tap(G.home, 700);
        if (await b.ev(`return !!document.querySelector('${G.homeOn}')?.getClientRects().length`)) { await look('home'); await b.tap(G.back, 700); await b.ev(G.play); if (!(await b.ev(`return ${G.inPlay}`))) out.push(`after ${n}: Play did not open the level`); }
        else out.push(`after ${n}: Home did not open`);
      } else await look('turned');
    } catch (e) { out.push(`after ${n}: ${e.message.split('\n')[0]}`); }
  }
  const errs = [...new Set(b.errors.filter((e) => !/404/.test(e)))];
  if (errs.length) out.push(...errs.slice(0, 2));
  if (out.length) bad++;
  console.log(out.length ? 'LOOK' : 'ok  ', name, `${w}x${h}`, out.join(' | '));
  await b.close();
}
s.close();
process.exit(bad ? 1 : 0);
