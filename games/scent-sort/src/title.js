// Title screen: the first thing a player sees. Rose Bay at dusk through the shop
// window: the sea, the lighthouse turning, gulls, and the five perfumes of the
// story on the windowsill. The one being made stands in front in its own color;
// the others show how far the player has come (finished, filling, or still a
// silhouette). One big button continues where the player left off; its tap also
// unlocks sound on phones.
import { PERFUMES, collectionFlacon, perfumeState, noteLayers } from './story.js';
import { portrait } from './portraits.js';
import * as sfx from './audio.js';

function blossom(x, s, d) {
  const petals = [0, 72, 144, 216, 288]
    .map((a) => `<ellipse cx="0" cy="-7" rx="4.6" ry="7.5" fill="#fffdf8" stroke="#f1dcc6" stroke-width=".8" transform="rotate(${a})"/>`)
    .join('');
  return `<g class="t-bloom" style="--x:${x}%;--d:${d}s;--s:${s}"><svg viewBox="-12 -12 24 24" width="${22 * s}" height="${22 * s}">${petals}<circle r="3.2" fill="#f2b33d"/></svg></g>`;
}

const HERO_TPL = `<svg class="t-flacon" viewBox="0 0 160 230" aria-hidden="true">
  <defs>
    <radialGradient id="tg" cx="50%" cy="55%" r="55%"><stop offset="0" stop-color="#fff1c9" stop-opacity=".95"/><stop offset=".5" stop-color="#ffcf7a" stop-opacity=".35"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient>
    <linearGradient id="tl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{L}"/><stop offset=".55" stop-color="{C}"/><stop offset="1" stop-color="{D}"/></linearGradient>
    <linearGradient id="tglass" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".25" stop-color="#fff" stop-opacity=".08"/><stop offset=".8" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#fff" stop-opacity=".35"/></linearGradient>
    <linearGradient id="tgold" x1="0" x2="1"><stop offset="0" stop-color="#8a5a1e"/><stop offset=".35" stop-color="#fbe3a2"/><stop offset=".6" stop-color="#d1a04c"/><stop offset="1" stop-color="#7a4e1a"/></linearGradient>
    <linearGradient id="tcrys" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{XL}"/><stop offset=".5" stop-color="{C}"/><stop offset="1" stop-color="{XD}"/></linearGradient>
    <clipPath id="tbody"><path d="M58 92 C30 100 22 124 22 150 L22 196 C22 212 32 220 48 220 L112 220 C128 220 138 212 138 196 L138 150 C138 124 130 100 102 92 Z"/></clipPath>
  </defs>
  <circle cx="80" cy="150" r="80" fill="url(#tg)"/>
  <path d="M58 92 C30 100 22 124 22 150 L22 196 C22 212 32 220 48 220 L112 220 C128 220 138 212 138 196 L138 150 C138 124 130 100 102 92 Z" fill="rgba(255,255,255,.18)" stroke="rgba(255,255,255,.75)" stroke-width="2.5"/>
  <g clip-path="url(#tbody)">
    <path class="t-liquid" d="M0 140 Q40 132 80 140 T160 140 V240 H0 Z" fill="url(#tl)"/>
    <circle cx="60" cy="190" r="3" fill="#fff" opacity=".6"><animate attributeName="cy" values="205;150" dur="3.2s" repeatCount="indefinite"/><animate attributeName="opacity" values=".7;0" dur="3.2s" repeatCount="indefinite"/></circle>
    <circle cx="100" cy="200" r="2" fill="#fff" opacity=".6"><animate attributeName="cy" values="210;150" dur="2.6s" repeatCount="indefinite"/><animate attributeName="opacity" values=".7;0" dur="2.6s" repeatCount="indefinite"/></circle>
  </g>
  <path d="M58 92 C30 100 22 124 22 150 L22 196 C22 212 32 220 48 220 L112 220 C128 220 138 212 138 196 L138 150 C138 124 130 100 102 92 Z" fill="url(#tglass)"/>
  <path d="M34 128 C30 146 30 176 34 198" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".75"/>
  <rect x="58" y="76" width="44" height="18" rx="4" fill="url(#tgold)"/>
  <rect x="64" y="64" width="32" height="14" rx="3" fill="rgba(255,255,255,.35)" stroke="rgba(255,255,255,.8)" stroke-width="1.5"/>
  <path d="M80 6 L104 26 L98 58 L62 58 L56 26 Z" fill="url(#tcrys)" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>
  <path d="M80 6 L80 58 M56 26 L104 26 M62 58 L80 26 L98 58" stroke="#fff" stroke-width="1" opacity=".45" fill="none"/>
  <path d="M66 22 L72 14" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".9"/>
  <g transform="translate(80 172)">
    <path d="M-30 -16 h60 l6 6 v26 l-6 6 h-60 l-6 -6 v-26 z" fill="#fff8ec" stroke="#c99a4a" stroke-width="1.5"/>
    <text y="-1" text-anchor="middle" font-family="Cormorant Garamond, serif" font-style="italic" font-weight="700" font-size="{FS}" fill="#5a2f1c">{N1}</text>
    <text y="12" text-anchor="middle" font-family="Cormorant Garamond, serif" font-style="italic" font-weight="700" font-size="{FS}" fill="#5a2f1c">{N2}</text>
  </g>
</svg>`;

// Mix a hex color toward white (t > 0) or black (t < 0).
function shade(hex, t) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => Math.round(t > 0 ? c + (255 - c) * t : c * (1 + t)));
  return `rgb(${ch.join(',')})`;
}

// The hero flacon is the perfume the player is making now, in its color and
// with its name on the label; once all five are done it is the shop's own.
function hero(perfume) {
  const color = perfume ? perfume.color : '#e0506e';
  const words = perfume ? perfume.title.split(' ') : ['Maison', 'Celeste'];
  const cut = Math.ceil(words.length / 2);
  const n1 = words.slice(0, cut).join(' ');
  const n2 = words.slice(cut).join(' ');
  const fs = Math.max(n1.length, n2.length) > 8 ? 11 : 13;
  return HERO_TPL.replace(/\{L\}/g, shade(color, 0.45))
    .replace(/\{XL\}/g, shade(color, 0.7))
    .replace(/\{C\}/g, color)
    .replace(/\{D\}/g, shade(color, -0.3))
    .replace(/\{XD\}/g, shade(color, -0.45))
    .replace(/\{N1\}/g, n1)
    .replace(/\{N2\}/g, n2)
    .replace(/\{FS\}/g, fs);
}

export function showTitle(root, { level, perfumes, onPlay, complete }) {
  const blooms = [
    [8, 0, 0.8], [30, 3.5, 0.6], [72, 1.6, 0.75], [90, 6.2, 0.65],
  ].map(([x, d, s]) => blossom(x, s, d)).join('');
  const done = Math.min(perfumes, PERFUMES.length);
  const notes = Math.max(0, Math.min(10, level - done * 10));
  // The four other perfumes flank the hero, two each side, in story order.
  const others = PERFUMES.map((p, k) => k).filter((k) => k !== Math.min(done, PERFUMES.length - 1));
  const mini = (k) => {
    const { state, fill } = perfumeState(k, done, notes);
    return `<div class="t-mini ${state}">${collectionFlacon(PERFUMES[k], state, { fill, size: 60, tone: 'dark', layers: noteLayers(k, state === 'done' ? 10 : notes) })}</div>`;
  };
  root.innerHTML = `<div class="title">
      <div class="t-sky"><i></i><i></i><i></i><i></i><i></i><i></i></div>
      <div class="t-blooms">${blooms}</div>
      <div class="t-top">
        <div class="t-kicker">A perfume shop by the sea</div>
        <h1 class="t-logo">Scent Sort</h1>
        <div class="t-rule"><span></span><i></i><span></span></div>
        <p class="t-tagline">Sort the scents. Bottle the memories.</p>
      </div>
      <div class="t-hero">
        <div class="t-sea"><div class="t-sun"></div><div class="t-path"></div></div>
        <svg class="t-town" viewBox="0 0 220 44" aria-hidden="true"><path fill="#3a2a4a" d="M0 44 V30 h10 v-8 l7 -6 l7 6 v8 h8 v-12 h12 v12 h6 v-16 l8 -7 l8 7 v16 h10 v-10 l6 -5 l6 5 v10 h12 v-6 h10 v6 h8 v-14 h3 v-6 h3 v6 h3 v14 h12 v-8 l9 -6 l9 6 v8 h14 v-4 q20 -3 40 4 V44 Z"/><rect class="win" x="13" y="27" width="2" height="3"/><rect class="win" x="36" y="24" width="2" height="3"/><rect class="win" x="58" y="21" width="2" height="3"/><rect class="win" x="63" y="28" width="2" height="3"/><rect class="win" x="84" y="30" width="2" height="2"/><rect class="win" x="120" y="27" width="2" height="3"/><rect class="win" x="146" y="31" width="2" height="2"/><rect class="win" x="152" y="31" width="2" height="2"/></svg>
        <svg class="t-light" viewBox="0 0 60 90" aria-hidden="true"><defs><linearGradient id="tray" x1="1" x2="0"><stop offset="0" stop-color="#fff0c8" stop-opacity=".55"/><stop offset="1" stop-color="#fff0c8" stop-opacity="0"/></linearGradient></defs><path class="t-beamray" d="M31 18 L-110 4 L-110 30 Z" fill="url(#tray)"/><path d="M24 90 L27 22 L35 22 L38 90 Z" fill="#f3ead9"/><path d="M25.2 62 h11.6 l.5 9 h-12.6 Z M26 40 h10 l.4 8 h-10.8 Z" fill="#b8433f"/><rect x="25" y="14" width="12" height="9" rx="1.5" fill="#ffe7a8"/><path d="M23 14 L31 6 L39 14 Z" fill="#3b2a3e"/><path d="M8 90 Q30 74 54 90 Z" fill="#2b2238"/></svg>
        <svg class="t-gulls" viewBox="0 0 120 40" aria-hidden="true"><path d="M10 20 q6 -6 12 0 q6 -6 12 0" /><path d="M60 8 q4 -4 8 0 q4 -4 8 0" /><path d="M88 26 q3 -3 6 0 q3 -3 6 0" /></svg>
        <div class="t-character">${portrait('elodie','smile',70)}<div><b>Meet Elodie</b><span>Rose Bay's new perfumer</span></div></div>
        <div class="t-row">
          ${mini(others[0])}${mini(others[1])}
          <div class="t-stage">${hero(PERFUMES[done] || null)}</div>
          ${mini(others[2])}${mini(others[3])}
        </div>
        <div class="t-sparkles"><i></i><i></i><i></i><i></i><i></i></div>
      </div>
      <div class="t-ground">
        <div class="t-bottom">
          <p class="t-mission">${complete ? 'Five perfumes finished. The shop is yours.' : 'Finish five promised perfumes, restore Maison Celeste, and uncover a mystery.'}</p>
          <button class="btn t-play" type="button">${complete ? 'Return to the shop' : level > 0 ? `Continue <small>Level ${Math.min(50,level + 1)}</small>` : 'Open the shop'}</button>
          <div class="t-progress">${PERFUMES.map((p, k) => `<span class="${k < done ? 'on' : ''}" style="--c:${p.color}"></span>`).join('')}</div>
          <div class="t-sub">${done} of 5 perfumes finished</div>
        </div>
      </div>
    </div>`;
  root.hidden = false;
  document.body.classList.add('on-title');
  root.querySelector('.t-play').onclick = () => {
    sfx.unlockAudio();
    sfx.sfxTap();
    sfx.sfxCardIn();
    const t = root.querySelector('.title');
    t.classList.add('leaving');
    document.body.classList.remove('on-title');
    setTimeout(() => {
      root.hidden = true;
      root.innerHTML = '';
      root.classList.remove('boot'); // out of sight now, so later cards fade in again
      onPlay();
    }, 420);
  };
}
