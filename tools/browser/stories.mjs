// Plays Rose Bay Stories by touch: both endings, leaving, reloading, telling it again.
//   PART=1|2 node tools/browser/stories.mjs 390 844 [folder for pictures] [reduced]
import { launch, serve, sleep } from './cdp.mjs';
import { fileURLToPath } from 'node:url';
import * as S from '../../games/scent-sort/src/stories.js';

const [w = 390, h = 844, out = '', mode = ''] = process.argv.slice(2);
const part = process.env.PART || '12'; // 1: first endings with leaving and reloading, 2: second endings and telling again
setTimeout(() => { console.log('TIMEOUT'); process.exit(3); }, 100000).unref();
const s = await serve(fileURLToPath(new URL(process.env.DIST ? '../../dist/scent-sort' : '../../games/scent-sort', import.meta.url)));
const b = await launch({ w: +w, h: +h, reduced: mode === 'reduced' });
let bad = 0;
const check = (name, ok, info = '') => { if (!ok) bad++; if (!ok || !name.endsWith('fits')) console.log(ok ? 'ok  ' : 'FAIL', `${w}x${h}`, name, ok ? '' : JSON.stringify(info)); };
const fit = async (name, shot = true) => { await sleep(shot ? 700 : 60); const f = [...await b.fit('#overlay'), ...await b.ev(`const a = document.querySelector('.at'); const o = a && a.scrollHeight > a.clientHeight + 1 ? ['tall:' + (a.scrollHeight - a.clientHeight)] : []; const p = document.querySelector('.story-text'); if (p && p.scrollHeight > p.clientHeight + 2) o.push('text'); return o`)]; check(`${name} fits`, !f.length, f); if (out && shot) await b.shot(`${out}/rs-${w}-${name}.png`); };
const save = () => b.ev(`return JSON.parse(localStorage.getItem('perfumery.save'))`);
const seed = (level, extra = {}) => ({ level, perfumes: Math.floor(level / 10), seen: { basics: 1, frost: 1, seal: 1, grand: 1, recipe: 1, starRule: 1 }, scenes: Object.fromEntries(['c1', 'c2', 'c3', 'c4', 'c5'].flatMap((c) => ['open', 'mid', 'end'].map((x) => [`${c}-${x}`, 1]))), stars: Object.fromEntries(Array.from({ length: level }, (_, i) => [i, 3])), decor: { curtains: 'linen', plant: 'lemon', wall: 'damask', lamp: 'lanterns' }, atelier: { met: true }, detective: { met: true }, window: { met: true }, ev: { petals: 11, intro: { touch: 1, drop: 1, race: 1, order: 1, night: 1 }, post: { last: new Date().toDateString(), day: 1 } }, ...extra });
const boot = async (sv, flags) => {
  if (sv) { await b.goto(s.url + (process.env.DIST ? 'vercel.json' : 'package.json'), 150); await b.ev(`localStorage.setItem('perfumery.save', ${JSON.stringify(JSON.stringify(sv))})`); }
  await b.goto(s.url + (flags ? `?flags=${flags}` : ''), 500); await b.until(`!!window.__game`); await sleep(400);
  await b.tap('.t-play', 900); await b.ev(`window.__game.openHome()`); await sleep(400); await b.ev(`document.querySelector('[data-tab=Shelf]').click()`); await sleep(200);
};
const enter = () => b.tap('.stories-entry', 500);
const begin = (id) => b.tap(`.rs-ep[data-id=${id}] button`, 350);
const inTalk = () => b.ev(`return !!document.querySelector('.story')`);
// Reads a conversation line by line and checks that every line fits.
const talk = async (name) => { let n = 0; while (await inTalk() && n++ < 24) { await b.tapAt(+w / 2, +h * 0.45); await sleep(40); if (!(await inTalk())) break; await fit(`${name} line`, false); await b.tapAt(+w / 2, +h * 0.45); await sleep(40); } await sleep(150); };
const answer = async (e, run) => { const a = S.firstAnswer(S.briefOf(e, run)); for (const id of [a.top, a.heart, a.base]) await b.tap(`.sd-tray [data-id=${id}]`, 60); };
const told = async () => (await save()).stories.told;
const play = async (id, choice, { shots = '', careful = false } = {}) => {
  const e = S.episode(id); const run = { choice };
  await begin(id); if (shots) await fit(`${shots}-talk`); await talk(id);
  if (e.brief) { if (shots) await fit(`${shots}-blend`); await answer(e, run); await b.tap('.sd-give', 250); }
  await fit(`${shots || id}-choice`, !!shots);
  if (careful) { await b.tap('.at-x', 400); await boot(null); await enter(); check('the story waits where it was left', await b.ev(`return document.querySelector('.rs-ep[data-id=${id}] button').innerText === 'Go on'`)); await begin(id); }
  await b.ev(`const o = document.querySelector('[data-k=${choice}]'); o.click(); o.click()`); await sleep(250);
  if (id !== 'snow') {
    await talk(id); 
    if (careful) { const w1 = S.briefOf(e, run).tray; for (const [i, l] of ['top', 'heart', 'base'].entries()) await b.tap(`.sd-tray [data-l=${l}][data-id=${w1[i][1]}]`, 50); await b.tap('.sd-give', 200); await fit(`${shots}-miss`); check('a miss explains itself and costs nothing', await b.ev(`return /of \\d\\./.test(document.querySelector('.rs-miss').innerText)`)); }
    await answer(e, run); if (shots) await fit(`${shots}-blend`); await b.tap('.sd-give', 250);
    await fit(`${shots || id}-bottle`, !!shots); await b.tap('.rs-looks [data-i="1"]', 80); await b.ev(`const g = document.querySelector('.rs-go'); g.click(); g.click()`); await sleep(200);
  } else if (S.episode(id).options[choice].swap) { await fit(`${shots || id}-swap`, !!shots); await b.tap('.rs-hearts [data-id=inkflower]', 250); }
  await talk(id); await sleep(shots ? 0 : 700); await fit(`${shots || id}-last`, !!shots);
};
const home = async (name) => { await b.tap('.at-x', 500); if (out) { await b.shot(`${out}/rs-${w}-${name}-home.png`); await b.ev(`document.querySelector('#overlay').hidden = true`); await sleep(300); await b.shot(`${out}/rs-${w}-${name}-room.png`); } };

if (part.includes('1')) {
  await boot(seed(22), 'stories:1'); await enter(); await fit('album0');
  await b.tap('.rs-ep[data-id=baker] button', 300); await b.tap('.story-later', 300); check('Later leaves the talk', await b.ev(`return !!document.querySelector('.rs-album')`));
  await play('baker', 'garden', { shots: 'baker', careful: true });
  const sv = await save(); check('one page, one perfume, nothing else', Object.keys(sv.stories.told).length === 1 && sv.atelier.creations.length === 1 && sv.level === 22 && sv.ev.petals === 11, [sv.stories, sv.atelier]);
  await b.tap('.rs-done', 200);
  await boot(seed(50, { stories: sv.stories, atelier: sv.atelier })); await enter();
  await play('snow', 'hers', { shots: 'snow' }); await b.tap('.rs-done', 200);
  await play('lanterns', 'pier', { shots: 'lanterns' }); await b.tap('.rs-done', 200); await fit('album');
  const t = await told(); check('three stories told', ['baker', 'snow', 'lanterns'].every((id) => t[id]));
  await home('first');
}
if (part.includes('2')) {
  await boot(seed(50), 'all:1'); await enter();
  await play('baker', 'train'); await b.tap('.rs-done', 200);
  await play('snow', 'mine', { shots: 'mine' }); await b.tap('.rs-done', 200);
  await begin('lanterns'); let seen = ''; for (let n = 0; n < 14 && await inTalk(); n++) { await b.tapAt(+w / 2, +h * 0.45); await sleep(30); seen += await b.ev(`return document.querySelector('.story-text')?.textContent || ''`); await b.tapAt(+w / 2, +h * 0.45); await sleep(30); }
  check('a later story remembers the first choice', /long coat/.test(seen), seen.slice(0, 200)); await b.tap('.at-back', 250);
  await b.tap('.rs-ep[data-id=lanterns] button', 200); await b.ev(`document.querySelector('[data-k=dawn]').click()`); await sleep(200); await talk('lanterns'); await answer(S.episode('lanterns'), { choice: 'dawn' }); await b.tap('.sd-give', 250); await b.tap('.rs-go', 250); await talk('lanterns'); await fit('dawn-last'); await b.tap('.rs-done', 200);
  await play('baker', 'garden'); check('telling again changes nothing by itself', (await told()).baker.choice === 'train'); await fit('again'); await b.tap('[data-keep=old]', 200); check('the first ending can stay', (await told()).baker.choice === 'train');
  await play('baker', 'garden'); await b.tap('[data-keep=new]', 200);
  const sv = await save(); check('or be replaced, without a second perfume', sv.stories.told.baker.choice === 'garden' && sv.atelier.creations.length === 3 && sv.atelier.creations[0].name === 'Orange Blossom Row', sv.atelier.creations);
  await home('second'); await boot(null); check('kept after a reload', (await told()).baker.choice === 'garden');
}
const errs = b.errors.filter((e) => !/404/.test(e));
check('no errors', !errs.length, errs.slice(0, 3));
await b.close(); s.close(); console.log(bad ? `${bad} problems` : 'done');
process.exit(bad ? 1 : 0);
