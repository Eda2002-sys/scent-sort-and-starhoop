// The Signature Recipes page inside the Atelier: pick one of your perfumes, pick a recipe.
// And the last moment of a recipe: the sorted ingredients become the finished bottle.
import * as A from './atelier.js';
import * as R from './recipes.js';
import { flaconSvg, noteGlyph, escapeText } from './atelier-art.js';
import { drawGlyph } from './marks.js';
import * as sfx from './audio.js';

// The mark of an ingredient, the same one that is etched on its liquid.
const marks = new Map();
const MARK = { tidemint: 2, sunpeel: 6, rainfern: 14, dewpear: 1, fogpearl: 7, moonrose: 8, honeybloom: 13, lanternlily: 5, emberpetal: 3, inkflower: 4, driftcedar: 11, velvetbean: 10, goldresin: 12, nightmoss: 9, beaconamber: 15 };
const markOf = (id) => MARK[id];
const FAMILY = ['fresh', 'floral', 'warm', 'woody', 'warm'];
const familyOf = (id) => { const { t } = A.ingredient(id); return FAMILY[t.indexOf(Math.max(...t))]; };
export function chip(id, size = 22) {
  const key = `${id}${size}`;
  if (!marks.has(key)) {
    const c = document.createElement('canvas');
    c.width = c.height = size * 3;
    const x = c.getContext('2d');
    x.scale(3, 3);
    x.fillStyle = R.LIQUID[id];
    x.beginPath();
    x.arc(size / 2, size / 2, size / 2 - 1, 0, 7);
    x.fill();
    x.strokeStyle = 'rgba(70,35,15,.55)';
    x.stroke();
    drawGlyph(x, markOf(id), size / 2, size / 2, size * 0.27, R.LIQUID[id]);
    marks.set(key, c.toDataURL());
  }
  return `<img class="rc-chip" src="${marks.get(key)}" width="${size}" height="${size}" alt="">`;
}

// The board's colors, names and marks for one level.
export const themeFor = (base, ids) => ({ ...base, colors: ids.map((id) => R.LIQUID[id]), names: ids.map((id) => A.ingredient(id).name), marks: ids.map(markOf), families: ids.map(familyOf), always: true });

const note = (d, x) => d[{ B: 'base', H: 'heart', T: 'top' }[x]];
// A crystal flacon with the doses of a recipe, base at the bottom.
const doses = (d, r) => `<span class="rc-doses" aria-hidden="true">${[...r.doses].map((x) => `<i style="--c:${R.LIQUID[note(d, x)]}"></i>`).join('')}</span>`;
const inWords = (d, r) => [...new Set(r.doses)].map((x) => `${r.doses.split(x).length - 1} ${A.ingredient(note(d, x)).name}`).join(', ');
const twist = (r) => [`${r.colors} ingredients`, r.hidden && 'frosted glass', r.seals && (r.seals > 1 ? `${r.seals} wax seals` : 'wax seal'), r.capacity === 5 && 'grand bottles'].filter(Boolean).join(', ');
const stars = (n) => `<em class="rc-stars" aria-hidden="true">${[1, 2, 3].map((k) => `<i class="${k <= n ? 'on' : ''}">★</i>`).join('')}</em>`;

export function recipesPage(el, save, { head, wire, back, play, id, persist }) {
  const all = save.atelier.creations.slice().reverse();
  let c = all.find((x) => x.id === id) || all[0];
  let pick = null;
  save.recipes.met = true;
  persist();
  const first = () => R.RECIPES.find((r) => R.stateOf(save, r) === 'open' && !c.sig?.[r.id] && !R.refusal(c, r)) || R.RECIPES.find((r) => R.stateOf(save, r) === 'open');
  const $ = (s) => el.querySelector(s);
  pick = first().id;
  function page(focus) {
    const at = $('.rc-list')?.scrollTop || 0;
    const strip = $('.rc-strip')?.scrollLeft || 0;
    const r = R.recipe(pick);
    el.className = 'at rc';
    el.innerHTML = `${head('Signature Recipes', 'Back')}
      ${all.length > 1 ? `<div class="rc-strip" role="group" aria-label="Your perfumes">${all.map((x) => `<button type="button" data-c="${x.id}" aria-pressed="${x === c}" aria-label="${escapeText(x.name)}">${flaconSvg(x, { size: 40, name: '' })}</button>`).join('')}</div>` : ''}
      <div class="rc-top"><div class="rc-hero">${flaconSvg(c, { size: 104 })}</div>
        <div><h3>${escapeText(c.name)}</h3><ul>${[...A.LAYERS].map((l) => `<li>${chip(c[l.id])}${noteGlyph(c[l.id], 22)}<span><b>${A.ingredient(c[l.id]).name}</b>${l.name}</span></li>`).join('')}</ul></div></div>
      <div class="rc-list at-scroll">${R.TIERS.map((t) => {
        const of = R.RECIPES.filter((x) => x.tier === t.id);
        return `<section aria-label="${t.name}"><h3>${t.name}<span>${t.means}</span></h3><div class="rc-grid">${of.map((x) => {
          const st = R.stateOf(save, x);
          const why = st === 'open' ? R.refusal(c, x) : st;
          const got = c.sig?.[x.id] || 0;
          return `<button type="button" class="rc-card" data-r="${x.id}" aria-pressed="${x.id === pick && !why}" ${why ? 'disabled' : ''} aria-label="${x.name}, ${why || `${inWords(c, x)}, ${twist(x)}${got ? `, made with ${got} ${got === 1 ? 'star' : 'stars'}` : ''}`}">
            ${doses(c, x)}<span><b>${x.name}</b><small>${why || twist(x)}</small>${got ? stars(got) : ''}</span></button>`;
        }).join('')}</div></section>`;
      }).join('')}</div>
      <p class="rc-tell" aria-live="polite">${inWords(c, r)}</p>
      <button class="btn at-go" type="button">${c.sig?.[pick] ? `Make ${r.name} again` : `Make ${r.name}`}</button>`;
    wire(back);
    $('.rc-list').scrollTop = at;
    if ($('.rc-strip')) $('.rc-strip').scrollLeft = strip;
    if (focus) $(focus)?.focus({ preventScroll: true });
    el.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => {
      sfx.sfxCork(2);
      c = all.find((x) => x.id === b.dataset.c);
      pick = first().id;
      page(`[data-c="${c.id}"]`);
    }));
    el.querySelectorAll('.rc-card:not([disabled])').forEach((b) => (b.onclick = () => {
      sfx.sfxSelect();
      pick = b.dataset.r;
      page(`[data-r="${pick}"]`);
    }));
    $('.at-go').onclick = () => {
      sfx.sfxTap();
      const go = $('.at-go');
      go.disabled = true;
      go.textContent = 'Setting the table'; // proving a frosted board can take a moment
      setTimeout(() => {
        if (!go.isConnected) return; // left meanwhile
        const made = R.build(c, pick, save);
        if (made.ok) return play({ creation: c.id, recipe: pick, level: made.level });
        // A pair that cannot give a fair board never opens: it says so and stays here.
        page('.at-go');
        $('.rc-tell').textContent = made.why;
      }, 40);
    };
  }
  page();
  $('.rc-card[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' });
  if ($('.rc-strip')) $('.rc-strip [aria-pressed=true]').scrollIntoView({ inline: 'center', block: 'nearest' });
}

export const doorLine = (save) => {
  const n = R.madeIds(save).length;
  return !R.isOpen(save) ? `Opens after Level ${R.OPENS_AT}` : n ? `${n} of ${R.RECIPES.length} recipes made` : 'Sort the ingredients of your own perfume';
};

// out: from finish(). ctx: { reduced, stars, pours, shown, full, show }. Resolves 'more' or 'home'.
export function openFinish(root, out, ctx) {
  const c = out.creation;
  const r = out.recipe;
  const bands = [...r.doses].map((x) => R.LIQUID[note(c, x)]);
  return new Promise((resolve) => {
    root.innerHTML = `<div class="at at-reveal rc-finish${ctx.reduced ? ' quiet' : ''}" role="dialog" aria-label="${escapeText(c.name)} is finished">
      <div class="at-glow" style="--c:${A.tint(c)}"></div>
      <div class="at-hero">${flaconSvg(c, { size: 214, cls: 'making', bands: ctx.reduced ? null : bands })}</div>
      <div class="at-card" aria-live="polite">
        <h2>${escapeText(c.name)}</h2>
        <p class="rc-line">${r.name}, ${R.TIERS[r.tier - 1].name}</p>
        <div role="img" aria-label="${ctx.stars} of 3 stars">${stars(ctx.stars)}</div>
        <p>${ctx.pours} pours. ${out.risen ? `The bottle now carries the ${R.TIERS[r.tier - 1].name} seal.` : out.first ? 'A new recipe for this perfume.' : out.better ? 'Your best result with this recipe.' : 'As good as ever.'}</p>
        ${out.opened ? '<p class="rc-new">New recipes are open.</p>' : ''}
        <p class="at-where">${ctx.shown() ? 'It stands in your shop window.' : 'Kept in your collection.'}</p>
        ${ctx.shown() ? '' : '<button class="btn ghost rc-show" type="button">Put it in the shop window</button>'}
        <button class="btn rc-more" type="button">More recipes</button>
        <button class="btn ghost rc-home" type="button">Back to the shop</button>
      </div></div>`;
    root.hidden = false;
    const el = root.firstElementChild;
    const $ = (s) => el.querySelector(s);
    const timers = [];
    const later = (ms, f) => timers.push(setTimeout(f, ms));
    const settle = () => {
      timers.forEach(clearTimeout);
      el.classList.add('done');
      $('.rc-more').focus({ preventScroll: true });
    };
    if (ctx.reduced) {
      sfx.sfxFlaconDone();
      settle();
    } else {
      later(100, () => sfx.sfxNote(3));
      later(1650, () => sfx.sfxCork(4));
      later(2050, () => sfx.sfxFlaconDone());
      later(2300, settle);
      later(300, () => (el.onclick = () => !el.classList.contains('done') && settle()));
    }
    const end = (v) => (e) => {
      if (!el.classList.contains('done')) return;
      e.stopPropagation();
      sfx.sfxTap();
      root.hidden = true;
      root.innerHTML = '';
      resolve(v);
    };
    $('.rc-more').onclick = end('more');
    $('.rc-home').onclick = end('home');
    if ($('.rc-show')) $('.rc-show').onclick = (e) => {
      e.stopPropagation();
      if (!el.classList.contains('done')) return;
      sfx.sfxCork(3);
      ctx.show();
      $('.at-where').textContent = 'It stands in your shop window.';
      $('.rc-show').remove();
      $('.rc-more').focus({ preventScroll: true });
    };
  });
}
