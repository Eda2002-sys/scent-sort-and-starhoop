// The Perfume Atelier screen: choose three notes, dress the bottle, name it, watch it
// being made, and keep it. It opens from the Shelf at Home and covers the page.
import * as A from './atelier.js';
import { flaconSvg, noteGlyph, scentRose, escapeText } from './atelier-art.js';
import * as sfx from './audio.js';

const STEPS = [['notes', 'Notes'], ['bottle', 'Bottle'], ['name', 'Name']];
const LOOKS = [['bottle', 'Shape', A.BOTTLES], ['cap', 'Stopper', A.CAPS], ['label', 'Label', A.LABELS], ['accent', 'Detail', A.ACCENTS]];
const CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';

// ctx: { persist, repaint, reduced }. Resolves when the player leaves.
// start: 'new' opens the workbench even when there are perfumes already.
export function openAtelier(root, save, ctx, start = '') {
  A.initAtelier(save);
  return new Promise((resolve) => {
    root.innerHTML = '<div class="at" role="dialog" aria-label="Perfume Atelier"></div>';
    root.hidden = false;
    const el = root.firstElementChild;
    const $ = (s) => el.querySelector(s);
    const leave = (result) => {
      ctx.persist();
      root.removeEventListener('keydown', onKey);
      root.hidden = true;
      root.innerHTML = '';
      ctx.repaint();
      resolve(result);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') (el.querySelector('.at-back') || el.querySelector('.at-x'))?.click();
    };
    root.addEventListener('keydown', onKey);
    const head = (title, back) => `<header class="at-head">${back ? `<button class="at-back" type="button">${back}</button>` : '<span></span>'}<h2>${title}</h2><button class="at-x" type="button" aria-label="Back to Home">${CLOSE}</button></header>`;
    const wire = (onBack) => {
      $('.at-x').onclick = () => (sfx.sfxTap(), leave());
      const b = $('.at-back');
      if (b) b.onclick = () => (sfx.sfxTap(), onBack());
    };

    // ---------- the workbench ----------
    let step = 0;
    let look = 0;
    let tries = 0;
    function bench() {
      const d = A.draftOf(save);
      const ready = A.validDesign(d);
      if (!ready) step = 0;
      const any = save.atelier.creations.length > 0;
      el.className = `at at-step-${STEPS[step][0]}`;
      el.innerHTML = `${head('Perfume Atelier', any ? 'My perfumes' : '')}
        <div class="at-stage">
          <div class="at-flacon"></div>
          <div class="at-read" aria-live="polite"></div>
        </div>
        <nav class="at-steps" aria-label="Steps">${STEPS.map(([, n], i) => `<button type="button" data-s="${i}" ${i && !ready ? 'disabled' : ''} aria-current="${i === step ? 'step' : 'false'}"><i>${i + 1}</i>${n}</button>`).join('')}</nav>
        <div class="at-work"></div>
        <button class="btn at-go" type="button"></button>`;
      wire(cabinet);
      el.querySelectorAll('.at-steps button').forEach((b) => (b.onclick = () => (sfx.sfxTap(), (step = +b.dataset.s), bench())));
      [notesWork, bottleWork, nameWork][step](d);
      stage(d);
    }
    function stage(d) {
      const n = A.LAYERS.filter((l) => d[l.id]).length;
      $('.at-flacon').innerHTML = flaconSvg(d, { size: 150, fill: n / 3, cap: step > 0, name: step > 1 ? d.name : '' });
      const accord = A.accordOf(d);
      $('.at-read').innerHTML = step === 0
        ? `${scentRose(d, 136)}<p>${n === 3 ? A.describe(d) : ['Pick one note from each shelf.', 'Two more to go.', 'One more.'][n]}</p>${n === 3 && accord ? '<em>These three know each other.</em>' : ''}`
        : `${scentRose(d, 104, { words: false })}<ul>${A.LAYERS.map((l) => `<li>${noteGlyph(d[l.id], 22)}${A.ingredient(d[l.id]).name}</li>`).join('')}</ul>`;
      const go = $('.at-go');
      go.disabled = n < 3;
      go.textContent = step === 0 ? 'Choose the bottle' : step === 1 ? 'Name it' : 'Make this perfume';
      go.onclick = () => {
        sfx.sfxTap();
        if (step < 2) return step++, bench();
        make();
      };
    }

    function notesWork(d) {
      const w = $('.at-work');
      w.innerHTML = A.LAYERS.map((l) => `<section class="at-shelf" role="group" aria-label="${l.name} note">
          <h3>${l.name}<span>${l.means}</span></h3>
          <div class="at-row${A.INGREDIENTS.some((i) => i.cases && i.layer === l.id && A.owned(save, i)) ? ' more' : ''}">${A.INGREDIENTS.filter((i) => i.layer === l.id && (!i.cases || A.owned(save, i))).map((i) => (A.owned(save, i)
            ? `<button type="button" class="at-note" data-l="${l.id}" data-id="${i.id}" aria-pressed="${d[l.id] === i.id}" aria-label="${i.name}: ${words(i)}">${noteGlyph(i.id, 42)}<b>${i.name}</b><span>${dots(i)}</span></button>`
            : `<div class="at-note locked" aria-label="${i.name}, after level ${i.level}">${noteGlyph(i.id, 42)}<b>${i.name}</b><span>Level ${i.level}</span></div>`)).join('')}</div>
        </section>`).join('') + '<p class="at-tell" aria-live="polite"></p>';
      // a fifth note scrolls sideways; the chosen one is always in view
      w.querySelectorAll('.more').forEach((r) => (r.scrollLeft = r.querySelector('[aria-pressed=true]')?.offsetLeft - r.clientWidth / 2 || 0));
      const last = A.LAYERS.map((l) => d[l.id]).filter(Boolean).pop();
      tell(last);
      w.querySelectorAll('button.at-note').forEach((b) => {
        b.onclick = () => {
          const { l, id } = b.dataset;
          d[l] = id;
          sfx.sfxNoteDrop(2 - A.LAYERS.findIndex((x) => x.id === l));
          ctx.persist();
          w.querySelectorAll(`[data-l=${l}]`).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          tell(id);
          stage(d);
          el.querySelectorAll('.at-steps button').forEach((x) => (x.disabled = !!+x.dataset.s && !A.validDesign(d)));
        };
      });
      function tell(id) {
        const i = A.ingredient(id);
        w.querySelector('.at-tell').innerHTML = i ? `<b>${i.name}</b> ${i.from}` : 'Dots show how strongly a note carries each trait.';
      }
    }

    function bottleWork(d) {
      const w = $('.at-work');
      const [key, , every] = LOOKS[look];
      const list = every.filter((o) => A.owned(save, o));
      w.innerHTML = `<div class="at-looks" role="group" aria-label="Part of the bottle">${LOOKS.map(([, n], i) => `<button type="button" data-i="${i}" aria-pressed="${i === look}">${n}</button>`).join('')}</div>
        <div class="at-picks n${list.length}">${list.map((o) => `<button type="button" class="at-pick" data-id="${o.id}" aria-pressed="${d[key] === o.id}">${flaconSvg({ ...d, [key]: o.id }, { size: 74, name: '' })}<b>${o.name}</b></button>`).join('')}</div>`;
      w.querySelectorAll('.at-looks button').forEach((b) => (b.onclick = () => (sfx.sfxTap(), (look = +b.dataset.i), bottleWork(d))));
      w.querySelectorAll('.at-pick').forEach((b) => {
        b.onclick = () => {
          d[key] = b.dataset.id;
          sfx.sfxCork(2);
          ctx.persist();
          w.querySelectorAll('.at-pick').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          stage(d);
        };
      });
    }

    function nameWork(d) {
      if (!d.name) d.name = A.suggestName(d, tries);
      const w = $('.at-work');
      w.innerHTML = `<label class="at-name"><span>What is it called?</span><input type="text" maxlength="${A.NAME_MAX}" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done"></label>
        <button type="button" class="at-idea">Suggest another name</button>
        <p class="at-story">${A.describe(d)}</p>`;
      const input = w.querySelector('input');
      input.value = d.name;
      input.oninput = () => {
        d.name = input.value;
        ctx.persist();
        stage(d);
      };
      input.onkeydown = (e) => e.key === 'Enter' && input.blur();
      w.querySelector('.at-idea').onclick = () => {
        sfx.sfxPage();
        d.name = A.suggestName(d, ++tries);
        input.value = d.name;
        ctx.persist();
        stage(d);
      };
    }

    // ---------- the reveal ----------
    function make() {
      const r = A.bottleDraft(save);
      if (!r) return;
      ctx.persist(); // kept before the first frame: a reload from here on loses nothing
      const d = r.made;
      const quiet = ctx.reduced;
      el.className = `at at-reveal${quiet ? ' quiet' : ''}`;
      el.innerHTML = `<div class="at-glow" style="--c:${A.tint(d)}"></div>
        <div class="at-fall" aria-hidden="true">${['base', 'heart', 'top'].map((l, i) => `<i style="--n:${i}">${noteGlyph(d[l], 54)}</i>`).join('')}</div>
        <div class="at-hero">${flaconSvg(d, { size: 214, cls: 'making' })}</div>
        <div class="at-card" aria-live="polite">
          <h2>${escapeText(d.name)}</h2>
          <p>${A.LAYERS.map((l) => A.ingredient(d[l.id]).name).join(', ')}</p>
          ${r.accord ? `<div class="at-accord"><b>${r.accord.name}</b><span>${r.accord.line}</span><i>${r.fresh ? `Signature accord found, ${A.foundAccords(save).length} of ${A.ACCORDS.length}` : 'A signature accord you know well'}</i></div>` : `<p class="at-story">${A.describe(d)}</p>`}
          <p class="at-where">${save.atelier.display.includes(d.id) ? 'It now stands in your shop window.' : 'Kept in your collection.'}</p>
          <button class="btn at-done" type="button">See my perfumes</button>
        </div>`;
      const timers = [];
      const later = (ms, f) => timers.push(setTimeout(f, ms));
      const settle = () => {
        timers.forEach(clearTimeout);
        el.classList.add('done');
        el.querySelector('.at-done')?.focus({ preventScroll: true });
      };
      if (quiet) {
        sfx.sfxFlaconDone();
        settle();
      } else {
        [0, 1, 2].forEach((i) => later(420 + i * 520, () => sfx.sfxNoteDrop(i)));
        later(2350, () => sfx.sfxCork(4));
        later(2800, () => sfx.sfxFlaconDone());
        later(3100, settle);
        // A later tap skips to the end (not the tap that started it, which still bubbles).
        later(350, () => (el.onclick = () => !el.classList.contains('done') && settle()));
      }
      el.querySelector('.at-done').onclick = (e) => {
        if (!el.classList.contains('done')) return;
        e.stopPropagation();
        el.onclick = null;
        sfx.sfxTap();
        cabinet();
      };
    }

    // ---------- the collection ----------
    function cabinet() {
      const a = save.atelier;
      if (!a.creations.length) return bench();
      el.className = 'at at-cabinet';
      const all = a.creations.slice().reverse();
      const rows = [];
      for (let i = 0; i < all.length; i += 3) rows.push(all.slice(i, i + 3));
      const found = A.foundAccords(save);
      el.innerHTML = `${head('My perfumes', '')}
        <p class="at-sum">${all.length} made, ${a.display.length} of ${A.DISPLAY_MAX} in the shop window</p>
        <div class="at-scroll">
          ${ctx.recipes ? `<button type="button" class="rc-door">${flaconSvg(all.find((c) => A.tierOf(c)) || all[0], { size: 40, name: '' })}<span><b>Signature Recipes</b><small>${ctx.recipes.line()}</small></span></button>` : ''}
          ${rows.map((r) => `<div class="at-board">${r.map((c) => `<button type="button" class="at-own" data-id="${c.id}">${a.display.includes(c.id) ? '<i class="at-pin" title="In the shop"></i>' : ''}${flaconSvg(c, { size: 92 })}<b>${escapeText(c.name)}</b></button>`).join('')}</div>`).join('')}
          <section class="at-book"><h3>Signature accords <span>${found.length} of ${A.ACCORDS.length}</span></h3>
            ${found.length ? `<ul>${found.map((x) => `<li><b>${x.name}</b><span>${x.line}</span></li>`).join('')}</ul>` : '<p>Some notes belong together. When you find such a three, it is written here.</p>'}</section>
        </div>
        <button class="btn at-go" type="button">${validDraft() ? 'Back to the workbench' : 'Create a new perfume'}</button>`;
      wire(leave);
      $('.at-go').onclick = () => (sfx.sfxTap(), (step = 0), bench());
      if ($('.rc-door')) $('.rc-door').onclick = () => (sfx.sfxTap(), recipes());
      el.querySelectorAll('.at-own').forEach((b) => (b.onclick = () => (sfx.sfxTap(), detail(b.dataset.id))));
    }
    const validDraft = () => !!save.atelier.draft && A.LAYERS.some((l) => save.atelier.draft[l.id]);

    function detail(id) {
      const c = save.atelier.creations.find((x) => x.id === id);
      const accord = A.accordOf(c);
      const shown = save.atelier.display.includes(id);
      el.className = 'at at-detail';
      el.innerHTML = `${head(escapeText(c.name), 'Back')}
        <div class="at-hero">${flaconSvg(c, { size: 190 })}</div>
        <div class="at-facts">${scentRose(c, 132)}<ul>${A.LAYERS.map((l) => `<li>${noteGlyph(c[l.id], 28)}<span><b>${A.ingredient(c[l.id]).name}</b>${l.name}</span></li>`).join('')}</ul></div>
        <p class="at-story">${accord ? `${accord.name}: ${accord.line}` : A.describe(c)}</p>
        <div class="at-acts"><button class="btn at-show" type="button">${shown ? 'Take out of the window' : 'Put in the shop window'}</button><button class="btn ghost at-ren" type="button">Rename</button></div>
        ${ctx.recipes ? '<button class="btn at-blend" type="button">Make it at the sorting table</button>' : ''}
        <p class="at-where" aria-live="polite">${shown ? 'In your shop window.' : save.atelier.display.length >= A.DISPLAY_MAX ? 'The window holds three. The one that has stood longest makes room.' : 'Kept in your collection.'}</p>`;
      wire(cabinet);
      $('.at-show').onclick = () => {
        A.toggleDisplay(save, id);
        sfx.sfxCork(3);
        ctx.persist();
        ctx.repaint();
        detail(id);
      };
      if ($('.at-blend')) $('.at-blend').onclick = () => (sfx.sfxTap(), recipes(id));
      $('.at-ren').onclick = () => {
        sfx.sfxTap();
        const acts = $('.at-acts');
        acts.innerHTML = `<label class="at-name"><span>New name</span><input type="text" maxlength="${A.NAME_MAX}" autocomplete="off" spellcheck="false" enterkeyhint="done"></label><button class="btn at-save" type="button">Save the name</button>`;
        const input = acts.querySelector('input');
        input.value = c.name;
        input.focus();
        const done = () => {
          if (!A.rename(save, id, input.value)) return input.focus();
          sfx.sfxPage();
          ctx.persist();
          detail(id);
        };
        input.onkeydown = (e) => e.key === 'Enter' && done();
        acts.querySelector('.at-save').onclick = done;
      };
    }

    // The sorting table shares this page; a chosen recipe closes it and opens the board.
    const recipes = (id) => ctx.recipes.open(el, { head, wire, id, back: () => (id ? detail(id) : cabinet()), play: (p) => leave({ play: p }) });

    const seedDraft = start === 'new' || !save.atelier.creations.length;
    if (!save.atelier.met) {
      save.atelier.met = true;
      ctx.persist();
    }
    if (start.startsWith?.('recipes') && ctx.recipes && save.atelier.creations.length) recipes(start.slice(8));
    else if (seedDraft) bench();
    else cabinet();
    sfx.sfxCardIn();
  });
}

export const words = (i) => A.TRAITS.filter((_, k) => i.t[k]).map((t) => `${t.name.toLowerCase()} ${i.t[A.TRAITS.indexOf(t)]}`).join(', ');
// The character of a note in words, and its four points as dots in the trait colors.
export const dots = (i) => {
  const t = A.TRAITS.map((x, k) => ({ ...x, v: i.t[k] })).filter((x) => x.v).sort((a, b) => b.v - a.v);
  return `<em>${t.map((x, k) => (k ? x.name.toLowerCase() : x.name)).join(', ')}</em>${t.map((x) => `<i style="--c:${x.color}"></i>`.repeat(x.v)).join('')}`;
};
