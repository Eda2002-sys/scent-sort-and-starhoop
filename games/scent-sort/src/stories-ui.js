// Rose Bay Stories on screen: the album, and one episode step by step. Every step can be
// left; the episode waits where it was. Dialogue uses the scene player of the campaign,
// letters use the page of Scent Detective.
import * as A from './atelier.js';
import * as D from './detective.js';
import * as S from './stories.js';
import { memorySvg } from './stories-art.js';
import { flaconSvg, noteGlyph } from './atelier-art.js';
import { trayHtml, asksHtml, letterHtml, showNotebook } from './detective-ui.js';
import { dots } from './atelier-ui.js';
import { portrait, castName } from './portraits.js';
import { playLines } from './story.js';
import * as sfx from './audio.js';

const CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';

export function openStories(root, save, ctx) {
  S.initStories(save);
  return new Promise((resolve) => {
    let el;
    const $ = (s) => el.querySelector(s);
    const page = (cls, title, body, back = '') => {
      root.innerHTML = `<div class="at rs ${cls}" role="dialog" aria-label="Rose Bay Stories"><header class="at-head">${back ? `<button class="at-back" type="button">${back}</button>` : '<span></span>'}<h2>${title}</h2><button class="at-x" type="button" aria-label="Back to the shop">${CLOSE}</button></header>${body}</div>`;
      root.hidden = false;
      el = root.firstElementChild;
      $('.at-x').onclick = () => (sfx.sfxTap(), leave());
      if (back) $('.at-back').onclick = () => (sfx.sfxTap(), album());
    };
    const onKey = (e) => {
      if (e.key === 'Escape') (root.querySelector('.at-back') || root.querySelector('.at-x'))?.click();
    };
    root.addEventListener('keydown', onKey);
    const leave = () => {
      root.removeEventListener('keydown', onKey);
      root.hidden = true;
      root.innerHTML = '';
      ctx.persist();
      ctx.repaint();
      resolve();
    };

    // ---------- the album ----------
    function album() {
      for (const e of S.fresh(save)) save.stories.met.push(e.id);
      ctx.persist();
      page('rs-album', 'Rose Bay Stories', `<div class="at-scroll">${S.EPISODES.map((e) => {
        const st = S.stateOf(save, e);
        const t = save.stories.told[e.id];
        const run = save.stories.runs[e.id];
        const o = t && S.optionOf(e, t);
        const wait = typeof st === 'number';
        return `<section class="rs-ep ${st}" data-id="${e.id}"><div class="rs-photo">${t ? memorySvg(`${e.id}-${t.choice}`, 96) : wait ? '' : portrait(e.who, 'smile', 74)}</div>
          <div><h3>${wait ? 'A story for later' : e.title}</h3><p>${t ? o.page : wait ? `After Level ${st}` : e.teaser}</p>
          ${wait ? '' : `<button type="button" class="${t && !run ? 'bw-link' : 'btn'}">${run ? 'Go on' : t ? 'Tell it again' : 'Begin'}</button>`}</div></section>`;
      }).join('')}</div>`);
      el.querySelectorAll('.rs-ep button').forEach((b) => (b.onclick = () => {
        sfx.sfxTap();
        const e = S.episode(b.closest('.rs-ep').dataset.id);
        S.start(save, e);
        ctx.persist();
        step(e);
      }));
    }

    // ---------- one episode ----------
    function next(e) {
      S.advance(e, save.stories.runs[e.id]);
      ctx.persist();
      step(e);
    }
    async function talk(e, lines) {
      const how = await playLines(root, lines, { later: true });
      if (how === 'later') return album();
      next(e);
    }
    function step(e) {
      const run = save.stories.runs[e.id];
      const o = S.optionOf(e, run);
      if (run.step === 'open') return talk(e, e.open(S.choices(save)));
      if (run.step === 'reply') return talk(e, o.reply);
      if (run.step === 'after') return talk(e, o.after);
      if (run.step === 'choice') return choice(e, run);
      if (run.step === 'blend') return blend(e, run);
      if (run.step === 'swap') return swap(e, run, o);
      if (run.step === 'bottle') return bottle(e, run, o);
      return last(e, run, o);
    }

    function choice(e, run) {
      page('rs-choice', e.title, `<div class="rs-ask"><div class="sd-who">${portrait(e.who, 'thinking', 150)}</div><p>${e.ask}</p></div>
        <div class="rs-options">${Object.entries(e.options).map(([k, o]) => `<button type="button" data-k="${k}"><b>${o.title}</b><span>${o.sub}</span></button>`).join('')}</div>
        <p class="at-sum">Both are right. The story goes on differently.</p>`, 'Stories');
      el.querySelectorAll('.rs-options button').forEach((b) => (b.onclick = () => {
        el.querySelectorAll('.rs-options button').forEach((x) => (x.disabled = true));
        b.classList.add('on');
        sfx.sfxSelect();
        S.choose(e, run, b.dataset.k);
        next(e);
      }));
    }

    function blend(e, run) {
      const b = S.briefOf(e, run);
      const d = { ...(run.blend || {}) };
      page(`sd sd-case t${b.tier}`, e.title, `<div class="sd-sender">${e.brief ? '' : portrait(b.who, 'smile', 118)}</div>
        <div class="sd-paper"><div class="sd-text">${letterHtml(b)}<em>${e.brief ? 'C.' : castName(b.who)}</em></div></div>
        <div class="sd-asks" aria-live="polite"></div>${trayHtml(b.tray, d)}
        <div class="sd-foot"><button class="sd-book" type="button">Notebook</button><button class="btn sd-give" type="button">Blend it</button></div>`, 'Stories');
      const give = $('.sd-give');
      const asks = () => {
        give.disabled = !A.LAYERS.every((l) => d[l.id]);
        $('.sd-asks').innerHTML = asksHtml(b, d);
      };
      asks();
      el.querySelectorAll('.at-note').forEach((n) => (n.onclick = () => {
        d[n.dataset.l] = n.dataset.id;
        sfx.sfxNoteDrop(2 - A.LAYERS.findIndex((x) => x.id === n.dataset.l));
        el.querySelectorAll(`[data-l=${n.dataset.l}]`).forEach((x) => x.setAttribute('aria-pressed', String(x === n)));
        el.querySelectorAll('.sd-text mark').forEach((m) => (m.className = ''));
        asks();
      }));
      $('.sd-book').onclick = () => (sfx.sfxPage(), showNotebook(el));
      give.onclick = () => {
        const r = D.judge(b, d);
        if (r.solved) {
          give.disabled = true;
          run.blend = { ...d };
          sfx.sfxRecipe();
          return next(e);
        }
        // not yet: the letter itself shows which words are met, and the first thing to change
        sfx.sfxInvalid();
        el.querySelectorAll('.sd-text mark').forEach((m, i) => (m.className = r.clues[i].ok ? 'yes' : 'not'));
        const miss = r.clues.find((c) => !c.ok);
        $('.sd-asks').innerHTML = `<span class="rs-miss"><b>${r.met} of ${r.clues.length}.</b> ${miss.say}</span>`;
        give.disabled = true;
      };
    }

    function swap(e, run, o) {
      page('rs-swap', e.title, `<div class="rs-ask"><div class="sd-who">${portrait('elodie', 'smile', 130)}</div><p>Which flower is mine?</p></div>
        <div class="rs-hearts">${o.swap.map((id) => {
          const n = A.ingredient(id);
          return `<button type="button" class="at-note" data-id="${id}">${noteGlyph(id, 58)}<b>${n.name}</b><span>${dots(n)}</span></button>`;
        }).join('')}</div>
        <p class="at-sum">It takes the place of ${A.ingredient(run.blend.heart).name}. There is no wrong answer.</p>`, 'Stories');
      el.querySelectorAll('.rs-hearts button').forEach((b) => (b.onclick = () => {
        sfx.sfxNoteDrop(1);
        el.querySelectorAll('.rs-hearts button').forEach((x) => (x.disabled = true));
        run.swap = b.dataset.id;
        next(e);
      }));
    }

    function bottle(e, run, o) {
      page('rs-bottle', o.name, `<p class="at-sum">Choose a bottle.</p>
        <div class="rs-hero"></div>
        <div class="rs-looks">${o.looks.map((_, i) => `<button type="button" data-i="${i}">${flaconSvg(S.designOf(e, { ...run, look: i }), { size: 74, name: '' })}</button>`).join('')}</div>
        <button class="btn rs-go" type="button">Bottle it</button>`, 'Stories');
      const show = () => {
        $('.rs-hero').innerHTML = flaconSvg(S.designOf(e, run), { size: 190 });
        el.querySelectorAll('.rs-looks button').forEach((b, i) => {
          b.setAttribute('aria-pressed', String(i === run.look));
          b.setAttribute('aria-label', A.BOTTLES.find((x) => x.id === o.looks[i][0]).name);
        });
      };
      show();
      el.querySelectorAll('.rs-looks button').forEach((b) => (b.onclick = () => (sfx.sfxTap(), (run.look = Number(b.dataset.i)), show())));
      $('.rs-go').onclick = (ev) => {
        ev.target.disabled = true;
        sfx.sfxCork(1);
        next(e);
      };
    }

    // The last page. The first telling is kept at once; a second one asks which to keep.
    function last(e, run, o) {
      const was = save.stories.told[e.id];
      const other = was && was.choice !== run.choice;
      const design = S.designOf(e, run);
      const shelf = save.atelier.display.length < A.DISPLAY_MAX || save.atelier.display.includes(`story-${e.id}`);
      if (!other) {
        S.keep(save, e);
        ctx.persist();
        ctx.repaint();
      }
      sfx.sfxFlaconDone();
      page('rs-last', e.title, `<div class="rs-memory"><div class="rs-frame">${memorySvg(`${e.id}-${run.choice}`, 210)}</div><div class="rs-perfume">${flaconSvg(design, { size: 84 })}</div></div>
        <p class="rs-page">${o.page}</p>
        ${other ? '' : `<p class="at-sum">The picture hangs in the shop. ${o.name} ${shelf ? 'stands in the window' : 'is in your Atelier'}.</p>`}
        ${other ? `<button class="btn" data-keep="new" type="button">Keep this ending</button><button class="btn ghost" data-keep="old" type="button">Keep the first ending</button>` : '<button class="btn rs-done" type="button">Back to the album</button>'}`, other ? '' : 'Stories');
      if (!other) return ($('.rs-done').onclick = () => (sfx.sfxTap(), album()));
      el.querySelectorAll('[data-keep]').forEach((b) => (b.onclick = () => {
        sfx.sfxTap();
        if (b.dataset.keep === 'new') S.keep(save, e);
        else S.drop(save, e);
        ctx.persist();
        ctx.repaint();
        album();
      }));
    }

    sfx.sfxCardIn();
    album();
  });
}
