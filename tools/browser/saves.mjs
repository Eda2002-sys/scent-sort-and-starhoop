// Opens a game with old, partial and damaged saves, presses Play and checks that a level opens:
//   node tools/browser/saves.mjs scent-sort | starhoop
import { launch, serve } from './cdp.mjs';
import { fileURLToPath } from 'node:url';

const game = process.argv[2];
setTimeout(() => { console.log('TIMEOUT'); process.exit(3); }, 100000).unref();
const G = {
  'scent-sort': { key: 'perfumery.save',
    saves: { empty: null, 'not json': '{oops', 'null': 'null', list: '[]', text: '"x"', 'stars null': '{"level":3,"stars":null}', 'event data null': '{"level":3,"ev":null}', 'level too high': '{"level":99,"stars":{"0":3}}', 'level negative': '{"level":-4}', 'level as text': '{"level":"abc"}', 'parts null': '{"level":2,"seen":null,"scenes":null,"settings":null,"decor":null}', 'broken board': '{"level":2,"seen":{"basics":1},"stars":{"0":3,"1":3},"resume":{"level":2,"tubes":null}}', 'partial events': '{"level":14,"perfumes":1,"stars":{"0":3},"ev":{"petals":7}}', 'bad counters': '{"level":14,"bottle":null,"ev":{"petals":null,"bonusHints":"x","touch":-3}}', 'first public save': '{"level":12,"bottle":3,"seen":{"basics":true,"frost":true},"scenes":{"c1-open":true,"c1-mid":true,"c1-end":true,"c2-open":true},"perfumes":1,"stars":{"0":3,"1":2,"2":3,"3":3,"4":1,"5":3,"6":2,"7":3,"8":3,"9":3,"10":3,"11":2}}' },
    play: `const o = document.querySelector('#overlay'); for (let k = 0; k < 14 && !o.hidden; k++) { const st = o.querySelector('.story .story-skip'); const e = st || o.querySelector('.t-play, #go, #ev-ok, #next, #shelf-go, .btn:not(.ghost)'); e?.click(); await new Promise((r) => setTimeout(r, 650)); }`,
    ok: `return window.__game ? { lv: document.querySelector('#level-label').textContent, bottles: window.__game.board.tubes.length, tools: document.querySelector('#bottle-count').textContent + '/' + document.querySelector('#hint-count').textContent, text: document.body.innerText.match(/NaN|undefined|null/)?.[0] || '' } : null`, good: (r) => r && r.bottles > 0 && !r.text && !/NaN|null|undefined/.test(r.tools + r.lv) },
  starhoop: { key: 'starhoop.v1',
    saves: { empty: null, 'not json': '{oops', 'null': 'null', list: '[]', 'other version': '{"v":7,"unlocked":9}', 'stars null': '{"v":1,"unlocked":3,"stars":null}', 'parts null': '{"v":1,"unlocked":9,"stars":{"1":3},"shower":null,"run":null,"settings":null,"tips":null,"catch":null}', 'unlocked too high': '{"v":1,"unlocked":400,"stars":{"1":3}}', 'unlocked as text': '{"v":1,"unlocked":"x","stars":{}}', 'unknown trail': '{"v":1,"unlocked":4,"stars":{"1":3},"trail":"gone","trails":null}', 'bad dust': '{"v":1,"unlocked":4,"stars":{"1":3},"dust":null,"longSight":"a"}', 'catch partial': '{"v":1,"unlocked":20,"stars":{"1":3},"catch":{"rounds":1}}', 'first public save': '{"v":1,"unlocked":12,"stars":{"1":3,"2":2,"3":3},"dust":44,"longSight":2,"giftedLongSight":true,"trail":"rose","trails":["comet","rose"],"constellations":[0],"streak":2,"bestStreak":4,"shower":{"charge":2,"shots":0,"total":0,"seen":true},"run":{"active":false,"stage":0,"wins":0,"seen":false},"tips":{},"plays":14,"wins":11,"fails":2,"dustBest":{},"settings":{"sound":true,"haptics":true}}' },
    play: `const c = document.querySelector('#card'); for (let k = 0; k < 5; k++) { if (c.classList.contains('on')) (c.querySelector('#b-later') || c.querySelector('.btn.primary, .btn'))?.click(); else if (window.SH?.debug?.().mode === 'home') document.querySelector('#h-play').click(); await new Promise((r) => setTimeout(r, 350)); }`,
    ok: `return window.SH?.debug ? { mode: window.SH.debug().mode, lv: document.querySelector('#g-num').textContent, dust: document.querySelector('#h-dust b').textContent, sight: document.querySelector('#h-sight b').textContent, text: document.body.innerText.match(/NaN|undefined|null/)?.[0] || '' } : null`, good: (r) => r && r.mode === 'play' && !r.text && !/NaN|null|undefined/.test(r.dust + r.sight + r.lv) },
}[game];
const s = await serve(fileURLToPath(new URL(`../../games/${game}`, import.meta.url)));
const b = await launch({ dpr: 1 });
let bad = 0;
for (const [name, raw] of Object.entries(G.saves)) {
  await b.goto(s.url + 'package.json', 150);
  await b.ev(`localStorage.clear(); ${raw == null ? '' : `localStorage.setItem('${G.key}', ${JSON.stringify(raw)})`}`);
  b.errors.length = 0;
  await b.goto(s.url + (process.env.FLAGS ? `?flags=${process.env.FLAGS}` : ''), 900);
  let r = null, err = '';
  try { await b.ev(G.play); r = await b.ev(G.ok); } catch (e) { err = e.message.split('\n')[0]; }
  const errs = b.errors.filter((e) => !/404/.test(e)).map((e) => String(e).split('\n').slice(0, 2).join(' '));
  const ok = G.good(r) && !err && !errs.length;
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : JSON.stringify({ r, err, errs: errs.slice(0, 2) }));
}
await b.close(); s.close();
console.log(bad ? `${bad} saves break the game` : 'every save opens');
process.exit(bad ? 1 : 0);
