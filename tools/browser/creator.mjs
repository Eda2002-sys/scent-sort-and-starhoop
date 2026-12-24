// Starforge Creator, played as people would: node tools/browser/creator.mjs [w h] [--shots dir]
//   one browser makes, proves, names and shares a sky; a second one, with a profile of its own and no
//   progress, opens the link, solves it, reloads and plays it again. 1280 800 uses a mouse, other sizes touch.
// node tools/browser/creator.mjs --examples   builds the five example skies in the editor and writes js/skies.js
import { launch, serve, sleep } from './cdp.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const args = process.argv.slice(2), examples = args.includes('--examples'), at = args.indexOf('--shots'), dir = at < 0 ? '' : args[at + 1], [W, H] = examples ? [390, 844] : [+args[0] || 390, +args[1] || 844], touch = W < 1000;
const file = (p) => fileURLToPath(new URL(`../../games/starhoop/${p}`, import.meta.url)), drafts = JSON.parse(readFileSync(file('tools/skies-drafts.json'), 'utf8'));
setTimeout(() => { console.log('TIMEOUT'); process.exit(3); }, 110000).unref();
const s = await serve(file('.')), card = `document.querySelector('#card').classList.contains('on')`, fails = []; let checks = 0;
const ok = (v, what) => { checks++; if (!v) { fails.push(what); console.log('FAIL', what); } };
const start = async (url, save) => { const b = await launch({ w: W, h: H, touch, dpr: 1 }); b.pic = (n) => dir ? b.shot(`${dir}/${n}-${W}.png`) : null;
  if (save) { await b.goto(s.url, 700); await b.ev(`const st={};for(let i=1;i<=34;i++)st[i]=2;localStorage.setItem('starhoop.v1',JSON.stringify({v:1,plays:40,unlocked:35,stars:st,constellations:[0,1,2],run:{seen:true},shower:{seen:true},catch:{seen:true},side:{}}))`); }
  await b.goto(url, 900); return b; };
// one pull that gives this aim
async function fly(b, aim, off = 0) {
  await b.until('SH.debug().ready && !SH.debug().comet', 6000);
  const a = (aim.angle + off) * Math.PI / 180, len = 14 + Math.sqrt(aim.power) * Math.max(150, Math.min(H * .36, 300)) + .5, dx = -Math.cos(a) * len, dy = -Math.sin(a) * len, all = await b.ev('return SH.Creator.at()'); let x = W / 2, y = H * .6;
  for (let k = 0; k < 900; k++) { x = 8 + Math.random() * (W - 16); y = 120 + Math.random() * (H - 200); if (x + dx > 4 && x + dx < W - 4 && y + dy > 4 && y + dy < H - 4 && y < H - 90 && all.every((p) => Math.hypot(p.sx - x, p.sy - y) > 92)) break; }
  await b.point('down', x, y); await sleep(20); for (let k = 1; k <= 9; k++) { await b.point('move', x + dx * k / 9, y + dy * k / 9); await sleep(14); } await sleep(110); await b.point('up', x + dx, y + dy);
  await b.until(`${card} || (SH.debug().ready && !SH.debug().comet)`, 11000); await sleep(150); return b.ev(`return ${card}`);
}
const solve = async (b, aim) => { for (const off of [0, .4, -.4, .8, -.8]) if (await fly(b, aim, off)) return true; return false; };
const same = (r, q) => r.join() === q.join();
async function build(b, want) {
  const goal = [[['start'], want.start], [['beacon'], want.beacon]].concat(want.hoops.map((o, i) => [['hoop', i], o]), want.parts.flatMap((o, i) => [[['part', i], o]].concat(o.k === 'gate' ? [[['part', i, 2], { x: o.x2, y: o.y2 }]] : [])));
  const now = async (ref) => (await b.ev('return SH.Creator.at()')).find((q) => same(q.ref, ref));
  const rect = await b.ev('return SH.boardRect()'), k = rect.w / 360;
  const drag = async (ref, to) => { const q = await now(ref), y1 = rect.y + to.y * k + (touch ? 34 : 0), x1 = rect.x + to.x * k;
    await b.point('down', q.sx, q.sy); await sleep(16); for (let i = 1; i <= 10; i++) { await b.point('move', q.sx + (x1 - q.sx) * i / 10, q.sy + (y1 - q.sy) * i / 10); await sleep(8); } await b.point('up', x1, y1); await sleep(40); };
  const off = async () => { for (const [x, y] of [[8, H * .3], [W - 8, H * .3], [8, H * .62], [W - 8, H * .62], [W / 2, H * .66], [8, H * .45], [W - 8, H * .45]]) { if (await b.ev(`return !!document.querySelector('#g-tools [data-add]')`)) return; await b.tapAt(x, y); await sleep(40); } };
  const add = async (kind) => { await off(); await b.tap('#g-tools [data-add]'); if (kind === 'bar' && b.pic) await b.pic('2-add'); await b.tap(`.cr-pick [data-k="${kind}"]`); };
  for (let i = 1; i < want.hoops.length; i++) await add('hoop'); for (const p of want.parts) await add(p.k);
  for (let pass = 0; pass < 10; pass++) { let left = 0; 
    for (const [ref, to] of goal) { let q = await now(ref); if (q.x !== to.x || q.y !== to.y) { left++; await drag(ref, to); q = await now(ref); }
      if ('a' in to && q.a !== to.a) { left++; if (pass > 2) { await drag(ref, { x: 180, y: 204 }); q = await now(ref); } /* no room to turn there: aside, turn, back */ await b.tapAt(q.sx, q.sy); await sleep(40); for (let n = 0; n < 12 && (await now(ref)).a !== to.a; n++) await b.tap('#g-tools [data-turn="1"]', 30); } }
    if (!left) return true; }
  return false;
}
let bad = [];
if (examples) {
  const b = await start(s.url + '?flags=creator:1', true), codes = [];
  for (const d of drafts) { await b.ev('SH.Creator.edit(SH.SkyCode.blank())'); ok(await build(b, d.board), 'built ' + d.board.title); ok(await solve(b, d.aim), 'flew ' + d.board.title); await b.ev(`document.querySelector('#cr-title').value=${JSON.stringify(d.board.title)}`); await b.tap('#cr-save'); codes.push(await b.ev(`return document.querySelector('#cr-code').value`)); }
  if (!fails.length) writeFileSync(file('js/skies.js'), `/* Five example skies, made in the Creator itself: node tools/browser/creator.mjs --examples */\n(function (root) {\n  const SKIES = ${JSON.stringify(codes, null, 4).replace(/\n]/, '\n  ]').replace(/"/g, "'")};\n  if (typeof module === 'object' && module.exports) module.exports = SKIES;\n  else { root.SH = root.SH || {}; root.SH.SKIES = SKIES; }\n})(typeof self !== 'undefined' ? self : this);\n`);
  bad = b.errors; await b.close(); console.log(codes.join('\n'));
} else {
  // ---------- the maker
  const a = await start(s.url + '?flags=creator:1', true), before = await a.ev(`return localStorage.getItem('starhoop.v1')`), d = drafts[1];
  await a.tap('#h-more').catch(() => {}); await a.tap(await a.ev(`return ${card}`) ? '#act-creator' : '#ev-creator'); await sleep(300); await a.pic('1-list'); ok(!(await a.fit('#sheet')).length, 'list fits ' + await a.fit('#sheet'));
  await a.tap('#cr-new'); await sleep(200); ok(await build(a, d.board), 'sky built by hand'); await a.pic('3-board'); ok(!(await a.fit('#hud')).length, 'editor fits ' + await a.fit('#hud'));
  ok(!(await fly(a, { angle: -20, power: .9 })), 'a miss does not offer to keep the sky'); ok(!(await a.ev(`return SH.Creator.store().mine.length`)), 'nothing kept before it is solved');
  await a.goto(s.url, 900); ok(await a.ev(`return JSON.stringify(SH.Creator.store().draft)`) === JSON.stringify(Object.assign({ title: '' }, { start: d.board.start, beacon: d.board.beacon, hoops: d.board.hoops, parts: d.board.parts.map((p) => p) })), 'the draft survives a reload');
  await a.ev('SH.Creator.open()'); await a.tap('#cr-new'); ok(await solve(a, d.aim), 'solved by the maker'); await a.pic('4-name');
  const evil = '<img src=x onerror=alert(1)>Mia\u202E\n sky'; await a.ev(`document.querySelector('#cr-title').focus()`); await a.send('Input.insertText', { text: 'Mia m sky' }); const sound = await a.ev('return JSON.parse(localStorage.getItem("starhoop.v1")).settings?.sound !== false'); ok(sound, 'typing m in a name does not mute the game');
  await a.ev(`document.querySelector('#cr-title').value=${JSON.stringify(evil)}`); await a.tap('#cr-save'); await a.pic('5-share'); const code = await a.ev(`return document.querySelector('#cr-code').value`), name = await a.ev(`return document.querySelector('#cr-name').textContent`);
  ok(/^SH1\.[\w-]{24,}$/.test(code), 'a code comes out'); ok(name === 'img srcx onerroralert1Mi' && !(await a.ev(`return document.querySelectorAll('#card img').length`)), 'markup in a name is only letters: ' + name);
  const after = JSON.parse(await a.ev(`return localStorage.getItem('starhoop.v1')`)), old = JSON.parse(before); ok(['unlocked', 'stars', 'dust', 'longSight', 'constellations', 'trails'].every((k) => JSON.stringify(after[k]) === JSON.stringify(old[k])), 'campaign progress is untouched');
  bad.push(...a.errors); await a.close();
  // ---------- the friend: another browser profile, first visit, arrives by the link
  const b = await start(`${s.url}?flags=creator:1#sky=${code}`), f = async (t) => b.ev(`document.querySelector('#cr-code').value=${JSON.stringify(t)}`);
  ok(await b.ev(`return ${card} && document.querySelector('#cr-name').textContent`) === name, 'the link opens on the sky'); await b.pic('6-arrived'); ok(!(await b.fit('#card')).length, 'arrival fits ' + await b.fit('#card')); ok(!(await b.ev('return location.hash')), 'the code leaves the address bar');
  await b.tap('#cr-play'); await sleep(200); ok(await solve(b, d.aim), 'solved by the friend'); await sleep(300); await b.pic('7-solved'); ok(!(await b.fit('#card')).length, 'solved card fits ' + await b.fit('#card'));
  await b.goto(s.url, 900); ok(await b.ev(`const q=SH.Creator.store().got[0]; return !!q && q.code===${JSON.stringify(code)} && q.best>0`), 'kept after a reload, with the best flight');
  await b.ev('SH.Creator.open()'); ok(await b.ev(`return document.querySelector('#cr-new').disabled`), 'making opens later for a new player'); await b.tap('.study[data-kind="got"]'); await b.tap('#cr-play'); await sleep(200); ok(await solve(b, d.aim), 'replayed'); ok(await b.ev(`return SH.Creator.store().got[0].n`) === 2, 'the replay is counted once');
  await b.ev('SH.Creator.open()'); await b.tap('#cr-in'); for (const [t, why] of [['', /Paste/], ['hello', /no sky code/], [code.slice(0, -4), /damaged/], [code.replace(/.$/, (c) => c === 'A' ? 'B' : 'A'), /damaged/], ['SH2.' + code.slice(4), /another version/], ['SH1.' + 'A'.repeat(3000), /too long/]]) { await f(t); await b.tap('#cr-go'); ok(why.test(await b.ev(`return document.querySelector('#cr-say')?.textContent||''`)), 'refused: ' + why); }
  await b.pic('8-refused'); await f('look at this ' + code + ' :)'); await b.tap('#cr-go'); ok(/have this sky/.test(await b.ev(`return document.querySelector('#card').textContent`)), 'the same sky is not kept twice');
  const best = await b.ev(`return JSON.parse(localStorage.getItem('starhoop.v1')||'{}').unlocked||1`); ok(best === 1, 'the friend has the same campaign as before');
  bad.push(...b.errors); await b.close();
}
s.close(); console.log(`creator ${W}x${H} ${touch ? 'touch' : 'mouse'}: ${checks - fails.length} of ${checks} checks, ${bad.length} page errors`, bad.join('\n')); process.exit(fails.length || bad.length ? 1 : 0);
