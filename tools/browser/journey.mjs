// The play notes on the real page: first visit, a win, a visit cut short, no connection,
// a return the next day, the report page and switching the notes off.
//   node tools/browser/journey.mjs scent-sort | starhoop      (DIST=1 checks the built file)
import { launch, serve, sleep } from './cdp.mjs';
import { fileURLToPath } from 'node:url';

const game = process.argv[2];
setTimeout(() => { console.log('TIMEOUT'); process.exit(3); }, 90000).unref();
const G = {
  'scent-sort': { key: 'perfumery.journey', file: process.env.DIST ? 'vercel.json' : 'package.json',
    begin: `for (let k = 0; k < 12; k++) { const o = document.querySelector('#overlay'); if (o.hidden) break; (o.querySelector('.story-skip, .t-play, #go, #ev-ok, #next, .btn:not(.ghost)') || o.querySelector('.story'))?.click(); await new Promise((r) => setTimeout(r, 500)); }`,
    win: `const g = window.__game, B = g.board; const r = g.qa.solve(B.tubes, { rules: B.rules }); for (const [f, t] of r.moves) B.queue.push(f, t); B.tap(B.queue.shift()); B.tap(B.queue.shift());`,
    won: `!!document.querySelector('#next')`, next: '#next' },
  starhoop: { key: 'starhoop.journey', file: process.env.DIST ? 'vercel.json' : 'package.json',
    begin: `const c = document.querySelector('#card'); for (let k = 0; k < 4 && c.classList.contains('on'); k++) { c.querySelector('.btn.primary, .btn').click(); await new Promise((r) => setTimeout(r, 400)); } if (SH.debug().mode === 'home') document.querySelector('#h-play').click(); await new Promise((r) => setTimeout(r, 400));`,
    win: `const id = Number(document.querySelector('#g-num').textContent); SH.shoot(SH.LEVELS[id - 1].witness);`,
    won: `!!document.querySelector('#card.on #b-next')`, next: '#b-next' },
}[game];
let bad = 0;
const ok = (name, v, more = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', name, v ? '' : JSON.stringify(more)); };
const s = await serve(fileURLToPath(new URL(process.env.DIST ? `../../dist/${game}` : `../../games/${game}`, import.meta.url)));
const b = await launch({ dpr: 1 });
const notes = () => b.ev(`return (JSON.parse(localStorage.getItem('${G.key}') || '{}').log || [])`);
await b.send('Network.enable');
await b.goto(s.url + G.file, 200);
await b.ev('localStorage.clear()');
await b.goto(s.url, 1500);
await b.ev(G.begin);
await sleep(600);
await b.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
await b.ev(G.win); await b.until(G.won, 25000); await sleep(900);
ok('a level can be won with no connection', true);
await b.tap(G.next, 900); await b.ev(G.begin); await sleep(1800);
let n = await notes();
ok('first visit, tutorial and win are noted', ['session', 'tutorial', 'level_start', 'level_end'].every((e) => n.some((x) => x.e === e)) && n.filter((x) => x.e === 'level_start').length === 2, n);
await b.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
await b.goto(s.url, 1500); // cut short in level 2
n = await notes();
ok('a reload is the same visit and time was counted', n.filter((x) => x.e === 'session').length === 1 && n.some((x) => x.e === 'active' && x.ms > 2000), n);
await b.goto(s.url + G.file, 200);
await b.ev(`const v = JSON.parse(localStorage.getItem('${G.key}')); v.log.forEach((e) => (e.t -= 26 * 3600e3)); localStorage.setItem('${G.key}', JSON.stringify(v));`);
await b.goto(s.url, 1500); await sleep(1700);
n = await notes();
ok('a day later is a return visit', n.filter((x) => x.e === 'session').at(-1)?.returning === true && n.filter((x) => x.e === 'session').at(-1).days === 1, n.filter((x) => x.e === 'session'));
await b.goto(s.url + '?report', 1500);
const text = await b.ev(`return document.querySelector('.jr').innerText`);
ok('the report reads well', /play notes/.test(text) && /finished/.test(text) && !/NaN|undefined|null|\[object/.test(text), text);
ok('the report fits a phone', !(await b.ev(`return document.querySelector('.jr').parentElement.scrollWidth > innerWidth`)));
if (process.env.SHOT) await b.shot(`${process.env.SHOT}/report-${game}.png`);
await b.tap('[data-do=clear]'); await b.tap('[data-do=clear]');
ok('notes can be deleted', !(await notes()).length);
await b.tap('[data-do=off]');
await b.goto(s.url, 1500); await b.ev(G.begin); await sleep(2000);
ok('switched off stays off', !(await notes()).length);
const hosts = await b.ev(`return performance.getEntriesByType('resource').map((r) => new URL(r.name).host).filter((h) => h !== location.host)`);
ok('no address but the page itself, and the font files Scent Sort has always used', hosts.every((h) => /^fonts\.(googleapis|gstatic)\.com$/.test(h)), hosts);
ok('no errors', !b.errors.filter((e) => !/404/.test(e)).length, b.errors);
await b.close(); s.close();
process.exit(bad ? 1 : 0);
