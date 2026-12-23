// Scent Detective on screen: the counter with the letters, one letter with its tray of
// samples, the answer, and the journal. It opens from the Customer orders tile at Home.
import * as A from './atelier.js';
import * as D from './detective.js';
import { flaconSvg, noteGlyph } from './atelier-art.js';
import { dots, words } from './atelier-ui.js';
import { portrait, castName } from './portraits.js';
import * as sfx from './audio.js';

const CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
const COUNT = ['no', 'one', 'two', 'three', 'four', 'five'];

// The samples of a letter: a few notes for each layer.
export const trayHtml = (tray, d) => `<div class="sd-tray">${A.LAYERS.map((l, k) => `<section class="at-shelf" role="group" aria-label="${l.name} note"><div class="at-row n${tray[k].length}"><h3>${l.name}</h3>${tray[k].map((id) => {
  const n = A.ingredient(id);
  return `<button type="button" class="at-note" data-l="${l.id}" data-id="${id}" aria-pressed="${d[l.id] === id}" aria-label="${n.name}: ${words(n)}">${noteGlyph(id, 40)}<b>${n.name}</b><span>${dots(n)}</span></button>`;
}).join('')}</div></section>`).join('')}</div>`;
// What a letter asks for: spelled out in tier 0, half of it in tier 1, nothing in tier 2.
export function asksHtml(b, d) {
  if (b.tier === 2) return 'The notebook explains every marked word.';
  const p = A.profile(d);
  return b.clues.map(([kind, trait], i) => {
    const k = A.TRAITS.findIndex((t) => t.id === trait);
    const word = b.tier === 0 ? A.TRAITS[k].name : D.phrases(b)[i].split(' ').slice(-1)[0];
    return `<span><b>${word}</b> ${D.STRENGTH[kind].rule}${b.tier === 0 ? `<i>now ${p[k]}</i>` : ''}</span>`;
  }).join('');
}
export const letterHtml = (b, marks = null) => {
  let i = 0;
  return b.letter.replace(/\{([^}]+)\}/g, (_, p) => `<mark class="${marks ? (marks[i].ok ? 'yes' : 'not') : ''}" data-c="${i++}">${p}</mark>`);
};
// The notebook with the meaning of every marked word, over the page it is opened from.
export function showNotebook(el) {
  const layer = document.createElement('div');
  layer.className = 'nb-layer';
  layer.innerHTML = `<div class="card nb-card sd-dict" role="dialog" aria-label="Notebook"><h2 class="nb-title">What people mean</h2>
    <dl>${A.TRAITS.map((t) => `<div><dt style="--c:${t.color}">${t.name}</dt><dd>${D.SCENT_WORDS[t.id].join(', ')}</dd></div>`).join('')}</dl>
    <dl class="how">${Object.values(D.STRENGTH).map((s) => `<div><dt>${s.words.join(', ')}</dt><dd>${s.rule}</dd></div>`).join('')}</dl>
    <p class="ev-small">Each dot on a note is one point. A blend adds up its three notes.</p>
    <button class="btn" type="button">Back to the letter</button></div>`;
  el.appendChild(layer);
  const b = layer.querySelector('.btn');
  b.onclick = () => (sfx.sfxTap(), layer.remove());
  b.focus({ preventScroll: true });
}

export function openLetters(root, save, ctx) {
  D.initDetective(save);
  save.detective.met = true;
  ctx.persist();
  return new Promise((resolve) => {
    root.innerHTML = '<div class="at sd" role="dialog" aria-label="Customer orders"></div>';
    root.hidden = false;
    const el = root.firstElementChild;
    const $ = (s) => el.querySelector(s);
    const onKey = (e) => {
      if (e.key === 'Escape') (el.querySelector('.at-back') || el.querySelector('.at-x'))?.click();
    };
    root.addEventListener('keydown', onKey);
    const leave = (then) => {
      root.removeEventListener('keydown', onKey);
      root.hidden = true;
      root.innerHTML = '';
      resolve(then && then());
    };
    const head = (title, back) => `<header class="at-head">${back ? `<button class="at-back" type="button">${back}</button>` : '<span></span>'}<h2>${title}</h2><button class="at-x" type="button" aria-label="Back to Home">${CLOSE}</button></header>`;
    const wire = (onBack) => {
      $('.at-x').onclick = () => (sfx.sfxTap(), leave());
      if ($('.at-back')) $('.at-back').onclick = () => (sfx.sfxTap(), onBack());
    };

    // ---------- the counter ----------
    function counter() {
      el.className = 'at sd sd-counter';
      const wait = D.waiting(save);
      const done = D.journal(save);
      const gift = D.nextGift(save);
      const left = gift ? gift.cases - done.length : 0;
      const o = ctx.order;
      el.innerHTML = `${head('Customer orders')}
        <div class="at-scroll">
          ${o ? `<p class="sd-now">${portrait(o.who, 'smile', 34)}<span><b>In this level</b>${o.done === false ? 'Another scent was finished first. No harm done.' : o.done ? 'Ready. Finish the level for 6 petals.' : `${o.colorName} first, for 6 petals.`}</span></p>` : ''}
          ${wait.length ? `<p class="at-sum">${done.length ? 'Letters on the counter' : 'The neighbors describe a perfume. You find the notes.'}</p>
          <div class="sd-pile">${wait.map((b, i) => `<button type="button" class="sd-env" data-id="${b.id}" style="--r:${[-1.4, 1.1, -0.5][i]}deg"><span class="sd-face">${portrait(b.who, 'smile', 46)}</span><span><b>${b.title}</b><small>${castName(b.who)}, ${D.TIERS[b.tier].toLowerCase()}</small></span><i class="sd-wax"></i></button>`).join('')}</div>`
        : `<p class="at-sum">${done.length === D.BRIEFS.length ? 'Every letter is answered. Rose Bay smells wonderful.' : 'No letters today. New neighbors write as your story goes on.'}</p>`}
          ${gift && wait.length ? `<p class="sd-next">${gift.kind === 'note' ? `${noteGlyph(gift.id, 30)}` : `<span class="sd-tag"></span>`}<span>${left === 1 ? 'The next answer' : `${left} more answers`} will bring a ${gift.kind === 'note' ? 'rare note' : 'new label'} for the Atelier.</span></p>` : ''}
          ${done.length ? `<section class="at-book"><h3>Journal <span>${done.length} of ${D.BRIEFS.length}</span></h3><ul>${done.map((b) => `<li><button type="button" class="sd-page" data-id="${b.id}"><b>${b.title}</b><span>${b.page}</span></button></li>`).join('')}</ul></section>` : ''}
        </div>`;
      wire();
      el.querySelectorAll('.sd-env').forEach((b) => (b.onclick = () => (sfx.sfxPage(), read(D.brief(b.dataset.id)))));
      el.querySelectorAll('.sd-page').forEach((b) => (b.onclick = () => (sfx.sfxPage(), page(D.brief(b.dataset.id)))));
    }

    // ---------- one letter ----------
    function read(b, d = {}) {
      el.className = `at sd sd-case t${b.tier}`;
      el.innerHTML = `${head(b.title, 'Letters')}
        <div class="sd-sender">${portrait(b.who, 'smile', 128)}</div>
        <div class="sd-paper"><div class="sd-text">${letterHtml(b)}<em>${castName(b.who)}</em></div></div>
        <div class="sd-asks" ${b.tier < 2 ? 'aria-live="polite"' : ''}></div>
        ${trayHtml(b.tray, d)}
        <div class="sd-foot"><button class="sd-book" type="button">Notebook</button><button class="btn sd-give" type="button">Offer this blend</button></div>`;
      wire(counter);
      const give = $('.sd-give');
      const asks = () => {
        give.disabled = !A.LAYERS.every((l) => d[l.id]);
        $('.sd-asks').innerHTML = asksHtml(b, d);
      };
      asks();
      el.querySelectorAll('.at-note').forEach((n) => {
        n.onclick = () => {
          const { l, id } = n.dataset;
          d[l] = id;
          sfx.sfxNoteDrop(2 - A.LAYERS.findIndex((x) => x.id === l));
          el.querySelectorAll(`[data-l=${l}]`).forEach((x) => x.setAttribute('aria-pressed', String(x === n)));
          asks();
        };
      });
      $('.sd-book').onclick = () => (sfx.sfxPage(), showNotebook(el));
      give.onclick = () => {
        give.disabled = true; // one delivery for one tap
        const r = D.deliver(save, b, d);
        if (r.solved) ctx.persist(); // kept before the scene plays
        result(b, d, r);
      };
    }

    // ---------- the answer ----------
    function result(b, d, r) {
      const face = D.reaction(b, r);
      const c = { ...d, bottle: ['harbor', 'moon', 'lantern'][b.tier], cap: b.who === 'marin' || b.who === 'ambrose' ? 'wood' : 'crystal', label: 'letter', accent: r.solved ? 'ribbon' : 'none' };
      if (r.solved) sfx.sfxFlaconDone();
      else sfx.sfxVoice(b.who);
      el.className = `at sd sd-result ${r.solved ? 'solved' : ''}`;
      el.innerHTML = `${head(b.title, r.solved ? '' : 'Letters')}
        <div class="sd-meet"><div class="sd-who">${portrait(b.who, face.mood, 168)}</div><div class="sd-gift">${flaconSvg(c, { size: 92, name: '' })}</div></div>
        <p class="sd-say" aria-live="polite">${face.text}</p>
        <ul class="sd-clues">${r.clues.map((x) => `<li class="${x.ok ? 'yes' : 'not'}"><i aria-hidden="true">${x.ok ? '✓' : ''}</i><span><b>${x.phrase}</b>${x.ok ? `${x.name} ${x.points}` : x.say}</span></li>`).join('')}</ul>
        ${r.solved ? `<div class="sd-memory"><p>${b.page}</p>${r.first ? '' : '<small>Already in your journal. Your new answer is kept.</small>'}</div>
          ${r.gifts.map((g) => `<p class="sd-won">${g.kind === 'note' ? noteGlyph(g.id, 40) : flaconSvg({ ...c, bottle: 'column', label: g.id, accent: 'none' }, { size: 34, name: '' })}<span><b>${g.name}</b>${g.kind === 'note' ? 'A rare note for your Atelier' : 'A new label for your Atelier'}</span></p>`).join('')}` : ''}
        <div class="sd-foot">${r.solved
          ? `<button class="btn sd-on" type="button">${D.waiting(save).length ? 'Back to the letters' : 'Close the journal'}</button>`
          : `<button class="btn sd-again" type="button">Try again</button>`}</div>`;
      wire(counter);
      if (r.solved) $('.sd-on').onclick = () => (sfx.sfxTap(), counter());
      else $('.sd-again').onclick = () => (sfx.sfxTap(), read(b, { ...d }));
      el.querySelector('.sd-foot .btn').focus({ preventScroll: true });
    }

    function page(b) {
      const d = save.detective.solved[b.id];
      const n = D.answers(b).length;
      el.className = 'at sd sd-journal';
      el.innerHTML = `${head(b.title, 'Back')}
        <div class="at-scroll"><div class="sd-paper open"><div class="sd-text">${letterHtml(b)}<em>${castName(b.who)}</em></div></div>
          <div class="sd-kept">${portrait(b.who, 'joy', 74)}<p>${b.page}</p></div>
          <p class="at-sum">Your answer: ${A.LAYERS.map((l) => A.ingredient(d[l.id]).name).join(', ')}.${n > 1 ? ` ${COUNT[n] ? COUNT[n][0].toUpperCase() + COUNT[n].slice(1) : n} blends are right.` : ' No other blend is right.'}</p></div>
        ${n > 1 ? '<button class="btn ghost sd-other" type="button">Find another answer</button>' : ''}`;
      wire(counter);
      if (n > 1) $('.sd-other').onclick = () => (sfx.sfxTap(), read(b));
    }

    sfx.sfxCardIn();
    counter();
  });
}
