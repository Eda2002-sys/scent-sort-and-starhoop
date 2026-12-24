// Drawings for the Perfume Atelier, all in SVG: the flacon in every combination, and
// the twelve notes. Glass is built from the same few layers a painter would use: the
// liquid, a dark edge where the glass is thick, a bright edge toward the window, and
// one long reflection. The light always comes from the upper left, like in the shop.
import { ingredient, tint, cleanName, TRAITS, profile, tierOf } from './atelier.js';

let uid = 0;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const escapeText = esc;
export function shade(hex, k) {
  const to = k < 0 ? 0 : 255;
  return `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) + (to - parseInt(hex.slice(i, i + 2), 16)) * Math.abs(k)).toString(16).padStart(2, '0')).join('')}`;
}

// Each body starts at the neck (y 72, 28 wide). fill: y of the liquid surface.
// label: center and width of the paper. cut: facet lines inside the glass.
const BODY = {
  harbor: { d: 'M66 72h28v5c0 9 38 4 38 26v84q0 19-19 19H47q-19 0-19-19v-84c0-22 38-17 38-26z', inner: 'M70 84c-3 10-34 8-34 22v78q0 14 14 14h60q14 0 14-14v-78c0-14-31-12-34-22z', fill: 100, label: [80, 150, 72], cut: 'M36 108v76M124 108v76' },
  drop: { d: 'M67 72h26c1 25 47 46 47 87 0 31-27 47-60 47s-60-16-60-47c0-41 46-62 47-87z', inner: 'M71 84c-6 25-43 45-43 75 0 26 24 39 52 39s52-13 52-39c0-30-37-50-43-75z', fill: 112, label: [80, 158, 70], cut: 'M44 128c-9 14-11 32-5 46' },
  lantern: { d: 'M66 72h28l36 28v78l-24 28H54l-24-28v-78z', inner: 'M70 82h20l32 24v68l-20 24H58l-20-24v-68z', fill: 102, label: [80, 146, 58], cut: 'M52 98v84M108 98v84M52 98l18-16M108 98l-18-16M52 182l6 16M108 182l-6 16M30 100l22-2M130 100l-22-2M30 178l22 4M130 178l-22 4' },
  moon: { d: 'M67 72h26v9a63 63 0 1 1-26 0z', inner: 'M71 86a55 55 0 1 0 18 0z', fill: 108, label: [80, 146, 70], cut: 'M34 122a52 52 0 0 0 4 52' },
  column: { d: 'M66 72h28c12 2 17 9 17 20v98q0 16-16 16H65q-16 0-16-16V92c0-11 5-18 17-20z', inner: 'M70 82h20c9 2 13 6 13 14v90q0 12-12 12H69q-12 0-12-12V96c0-8 4-12 13-14z', fill: 96, label: [80, 150, 48], cut: 'M66 84v112M94 84v112' },
  shell: { d: 'M67 72h26c3 13 53 25 53 66 0 22-13 36-29 52-4 12-9 16-19 16H62c-10 0-15-4-19-16-16-16-29-30-29-52 0-41 50-53 53-66z', inner: 'M71 86c-8 14-49 22-49 53 0 18 11 30 27 46 4 10 7 13 14 13h34c7 0 10-3 14-13 16-16 27-28 27-46 0-31-41-39-49-53z', fill: 110, label: [80, 150, 64], cut: 'M74 90C58 112 50 150 62 196M86 90c16 22 24 60 12 106M66 92C40 116 34 146 46 184M94 92c26 24 32 54 20 92' },
};

const CAP = {
  crystal: (c, id) => `<path d="M80 14l22 13-6 26H64l-6-26z" fill="${shade(c, 0.55)}" fill-opacity=".9"/>
    <path d="M80 14L69 28l11 25 11-25z" fill="#fff" fill-opacity=".55"/><path d="M58 27l11 1-5 25M102 27l-11 1 5 25" fill="${c}" fill-opacity=".28"/>
    <path d="M58 27l11 1h22l11-1M69 28l11 25 11-25M80 14L69 28M80 14l11 14" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width=".8"/>
    <path d="M80 14l22 13-6 26H64l-6-26z" fill="none" stroke="${shade(c, -0.35)}" stroke-opacity=".55" stroke-width="1.1" stroke-linejoin="round"/><path d="M64 26l8-6" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`,
  brass: (c, id) => `<rect x="60" y="20" width="40" height="34" rx="3" fill="url(#${id}m)"/>${[65, 70, 75, 80, 85, 90, 95].map((x) => `<path d="M${x} 24v27" stroke="#6d4a1c" stroke-opacity=".38" stroke-width="1"/>`).join('')}
    <ellipse cx="80" cy="20.5" rx="20" ry="3.6" fill="#f7e3ae"/><ellipse cx="80" cy="20.5" rx="14" ry="2.2" fill="#d9b26a"/><path d="M60 50.5h40" stroke="#6d4a1c" stroke-opacity=".5" stroke-width="1.2"/>`,
  wood: () => `<path d="M61 53c-3-10-6-15-2-24 4-8 12-13 22-12 11 1 20 6 21 16 1 8-2 13-4 20z" fill="#b48a60"/><path d="M61 53c-3-10-6-15-2-24 1-3 3-5 6-7-3 10-1 21 3 31z" fill="#7a5636" fill-opacity=".55"/>
    <path d="M72 20c-3 11 0 22 2 33M82 18c4 12 2 24 1 35M92 21c3 11 1 22-1 32" fill="none" stroke="#7d5735" stroke-opacity=".6" stroke-width="1.1"/><ellipse cx="86" cy="33" rx="4" ry="5.5" fill="none" stroke="#7d5735" stroke-opacity=".7" stroke-width="1.1"/><path d="M68 25c4-4 9-5 14-4" stroke="#f0d6b0" stroke-width="2" stroke-linecap="round" fill="none" stroke-opacity=".8"/>`,
  bulb: (c, id) => `<rect x="69" y="34" width="22" height="20" rx="3" fill="url(#${id}m)"/><rect x="73" y="27" width="14" height="8" rx="2" fill="#d9b26a"/><path d="M91 43c12-2 16-8 24-8" stroke="#a87a35" stroke-width="3.6" fill="none"/>
    <ellipse cx="129" cy="37" rx="17" ry="13" fill="${shade(c, -0.12)}"/><path d="M114 32c8 3 22 3 30 0M113 38c9 3 24 3 33 0M116 44c8 2 18 2 26 0" stroke="${shade(c, -0.45)}" stroke-opacity=".5" fill="none" stroke-width="1"/><path d="M119 30c4-3 9-4 13-3" stroke="#fff" stroke-opacity=".8" stroke-width="2.2" stroke-linecap="round" fill="none"/>
    <path d="M145 40c5 4 5 12 3 20M145 40c1 6 0 13-3 19M145 40c8 3 10 9 10 17" stroke="${shade(c, -0.3)}" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M69 39h-6" stroke="#8c6427" stroke-width="3" stroke-linecap="round"/>`,
};

// A name on one line, or on two when it is long.
function nameLines(name, w, size, max = 2) {
  const words = cleanName(name).split(' ');
  const wide = (s) => Array.from(s).length * 0.47;
  let lines = [words.join(' ')];
  if (words.length > 1 && max > 1 && wide(lines[0]) * size > w) {
    let best = null;
    for (let i = 1; i < words.length; i++) {
      const two = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
      const m = Math.max(...two.map(wide));
      if (!best || m < best.m) best = { m, two };
    }
    lines = best.two;
  }
  const fit = Math.min(size, w / Math.max(...lines.map(wide), 0.1));
  return { lines, size: Math.round(fit * 10) / 10 };
}
function text(name, cx, cy, w, size, color, { font = 'var(--serif)', style = 'italic', max = 2 } = {}) {
  const n = nameLines(name, w, size, max);
  const lh = n.size * 0.98;
  return n.lines.map((l, i) => `<text x="${cx}" y="${(cy + n.size * 0.32 + (i - (n.lines.length - 1) / 2) * lh).toFixed(1)}" text-anchor="middle" style="font-family:${font};font-style:${style};font-weight:700;font-size:${n.size}px" fill="${color}">${esc(l)}</text>`).join('');
}

const LABEL = {
  arch: ([x, y, w], n, c) => {
    const h = w * 0.86, l = x - w / 2, t = y - h / 2, r = w * 0.42;
    const p = (i) => `M${l + i} ${t + h - i}V${t + r}Q${l + i} ${t + i} ${x} ${t + i}T${l + w - i} ${t + r}V${t + h - i}z`;
    return `<path d="${p(0)}" fill="#fbf4e4"/><path d="${p(3)}" fill="none" stroke="#b58a45" stroke-width=".9"/><path d="M${x} ${t + 8}l2.5 4-2.5 4-2.5-4z" fill="${c}"/>${n ? text(n, x, y + 6, w - 13, 17, '#4a2a1b') : ''}`;
  },
  ink: ([x, y, w], n, c) => `<path d="M${x - w / 2 - 3} ${y - 17}h${w + 6}v34h${-w - 6}z" fill="#2a2433"/><path d="M${x - w / 2 - 3} ${y - 13.5}h${w + 6}M${x - w / 2 - 3} ${y + 13.5}h${w + 6}" stroke="#d9b26a" stroke-width=".9"/>${n ? text(n, x, y, w - 4, 16, '#f7e3ae', { max: 1 }) : `<path d="M${x - 12} ${y}h24" stroke="#d9b26a"/>`}`,
  wreath: ([x, y, w], n, c) => {
    const r = w * 0.48;
    let leaves = '';
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 - Math.PI / 2;
      if (i === 0) continue;
      const px = x + Math.cos(a) * (r - 4), py = y + Math.sin(a) * (r - 4);
      leaves += `<ellipse cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" rx="4.4" ry="1.9" transform="rotate(${((a * 180) / Math.PI + (i % 2 ? 62 : 118)).toFixed(0)} ${px.toFixed(1)} ${py.toFixed(1)})" fill="${i % 2 ? '#6e8a58' : '#8fa873'}"/>`;
    }
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="#fdf8ec"/>${leaves}<circle cx="${x}" cy="${y - r + 4}" r="3.6" fill="${c}"/><circle cx="${x}" cy="${y - r + 4}" r="1.3" fill="#fff3cf"/>${n ? text(n, x, y, w - 21, 15, '#41533a') : ''}`;
  },
  wave: ([x, y, w], n, c) => {
    const l = x - w / 2, h = w * 0.74, t = y - h / 2, s = w / 4;
    const crest = (yy) => `M${l} ${yy}${[0, 1, 2, 3].map(() => `q${s / 2} -6 ${s} 0`).join('')}`;
    return `<rect x="${l}" y="${t}" width="${w}" height="${h}" rx="2" fill="#f6f1e6"/><path d="${crest(t + h - 13)}V${t + h}H${l}z" fill="#7fb4c2"/><path d="${crest(t + h - 7)}V${t + h}H${l}z" fill="#3f7f97"/>${n ? text(n, x, y - 7, w - 8, 16, '#234a5b') : ''}`;
  },
  seal: ([x, y, w], n, c) => {
    const h = w * 0.7, l = x - w / 2, t = y - h / 2 - 3, sy = t + h;
    return `<path d="M${l} ${t}h${w}l-1.5 ${h}h${-w + 3}z" fill="#f1e3c4"/><path d="M${l + 3} ${t + 3}h${w - 6}" stroke="#a98652" stroke-width=".7"/>${n ? text(n, x, t + h * 0.44, w - 8, 15.5, '#4a2a1b', { font: "'Caveat',cursive", style: 'normal' }) : ''}
      <path d="M${x - 9} ${sy}c-2-6 3-10 9-10s12 3 10 9c3 6-3 11-9 11s-13-3-10-10z" fill="#a83244"/><circle cx="${x}" cy="${sy}" r="5.8" fill="none" stroke="#d6707c" stroke-width="1"/><path d="M${x} ${sy - 3.5}c2.5 2 2.5 5 0 7-2.5-2-2.5-5 0-7z" fill="#e79aa2"/>`;
  },
  stamp: ([x, y, w], n, c) => {
    const h = w * 0.82, l = x - w / 2, t = y - h / 2;
    let holes = '';
    const nx = Math.round(w / 5.5), ny = Math.round(h / 5.5);
    for (let i = 0; i <= nx; i++) for (const yy of [t, t + h]) holes += `<circle cx="${(l + (i * w) / nx).toFixed(1)}" cy="${yy.toFixed(1)}" r="1.5"/>`;
    for (let i = 1; i < ny; i++) for (const xx of [l, l + w]) holes += `<circle cx="${xx.toFixed(1)}" cy="${(t + (i * h) / ny).toFixed(1)}" r="1.5"/>`;
    return `<rect x="${l}" y="${t}" width="${w}" height="${h}" fill="#fcf6e8"/><g fill="${shade(c, -0.12)}">${holes}</g><rect x="${l + 4}" y="${t + 4}" width="${w - 8}" height="${h - 8}" fill="${shade(c, 0.72)}"/>
      <path d="M${l + 4} ${t + h - 12}q${(w - 8) / 4} -7 ${(w - 8) / 2} 0t${(w - 8) / 2} 0V${t + h - 4}H${l + 4}z" fill="${shade(c, 0.35)}"/><path d="M${x - 5} ${t + h - 11}h10l-2 3.5h-6zM${x} ${t + h - 12}v-8l5 7z" fill="#fff"/>${n ? text(n, x, y - 7, w - 13, 14.5, shade(c, -0.62)) : ''}`;
  },
};

// Gifts of Scent Detective.
Object.assign(LABEL, {
  letter: ([x, y, w], n, c) => {
    const h = w * 0.72, l = x - w / 2, t = y - h / 2;
    return `<path d="M${l} ${t + 2}l${w - 2}-3 2 ${h}-${w - 1} 3z" fill="#fff8ea"/><path d="M${l + 5} ${t + 9}h${w * 0.4}M${l + 5} ${t + h - 13}h${w - 11}M${l + 5} ${t + h - 8}h${w * 0.6}" stroke="#a9a0c4" stroke-width="1" stroke-linecap="round"/><path d="M${x + w * 0.33} ${t + 13}c-6-4-4-9 0-7 4-2 6 3 0 7z" fill="#c2415b"/>${n ? text(n, x, y - 1, w - 9, 18, '#3f2a63', { font: "'Caveat',cursive", style: 'normal' }) : ''}`;
  },
  chart: ([x, y, w], n, c) => {
    const h = w * 0.8, l = x - w / 2, t = y - h / 2;
    return `<rect x="${l}" y="${t}" width="${w}" height="${h}" rx="2" fill="#e9dcc0"/><path d="M${l} ${t + h * 0.62}q${w * 0.22} -9 ${w * 0.4} 1t${w * 0.6} -5V${t + h}H${l}z" fill="#a9c6c4"/><path d="M${l + 5} ${t + h - 6}q${w * 0.3} -14 ${w * 0.5} -7t${w * 0.32} -7" stroke="#a83244" stroke-width="1.2" stroke-dasharray="3 2.4" fill="none"/><path d="M${x + w * 0.3} ${t + h - 23}l5 5m0-5l-5 5" stroke="#a83244" stroke-width="1.6"/><g transform="translate(${l + 9} ${t + 9})"><circle r="5.4" fill="none" stroke="#7d5735" stroke-width=".8"/><path d="M0-6.500L1.700 0 0 6.500-1.700 0z" fill="#7d5735"/></g><rect x="${l + 2}" y="${t + 2}" width="${w - 4}" height="${h - 4}" fill="none" stroke="#7d5735" stroke-width=".7"/>${n ? text(n, x + 2, y - 5, w - 18, 14.5, '#4a2f1c') : ''}`;
  },
  beacon: ([x, y, w], n, c) => {
    const h = w * 0.92, l = x - w / 2, t = y - h / 2, bx = l + w * 0.2;
    return `<rect x="${l}" y="${t}" width="${w}" height="${h}" rx="4" fill="#1d2748"/><path d="M${bx} ${t + h * 0.26}L${l + w} ${t + 3}v${h * 0.34}z" fill="#ffd98a" fill-opacity=".45"/><circle cx="${l + w * 0.84}" cy="${t + h * 0.52}" r=".9" fill="#fff"/><circle cx="${l + w * 0.5}" cy="${t + 5}" r=".9" fill="#fff"/><path d="M${bx - 3} ${t + h - 8}l1.500-${(h * 0.5).toFixed(1)}h3l1.500 ${(h * 0.5).toFixed(1)}z" fill="#f4ead4"/><rect x="${bx - 3}" y="${t + h * 0.2}" width="6" height="6" rx="1" fill="#ffd36b"/><path d="M${l} ${t + h - 8}q${w / 4} -4 ${w / 2} 0t${w / 2} 0v5q0 3-3 3H${l + 3}q-3 0-3-3z" fill="#3f6f93"/><rect x="${l + 2}" y="${t + 2}" width="${w - 4}" height="${h - 4}" rx="3" fill="none" stroke="#d9b26a" stroke-width=".8"/>${n ? text(n, x + w * 0.13, y + 6, w * 0.66, 14.5, '#fbe7b5') : ''}`;
  },
});

const ACCENT = {
  none: () => '',
  ribbon: (c) => `<path d="M64 67h32v7H64z" fill="${shade(c, -0.2)}"/><path d="M80 71c-9-10-20-9-22-2s9 9 22 2c13 7 24 5 22-2s-13-8-22 2z" fill="${c}"/><path d="M80 71c-5-5-12-6-15-4 4 3 10 5 15 4 5 1 11-1 15-4-3-2-10-1-15 4z" fill="${shade(c, -0.3)}" fill-opacity=".55"/><path d="M78 73c-3 10-9 14-13 21l8-1 3 5c3-9 5-15 5-25zM82 73c2 9 7 14 12 19l-7 1-2 6c-3-8-5-17-5-26z" fill="${c}"/><rect x="76.5" y="67" width="7" height="8" rx="2.5" fill="${shade(c, -0.25)}"/>`,
  tassel: () => `<path d="M65 70h30" stroke="#a87a35" stroke-width="2.6"/><path d="M92 71c7 6 8 12 8 20" stroke="#c99b4c" stroke-width="1.7" fill="none"/><circle cx="100" cy="93" r="3.6" fill="#d9b26a"/><path d="M96.5 96h7l2.5 22H94z" fill="#c2934a"/><path d="M97.5 98l-1.5 19M100 98v20M102.5 98l1.5 19" stroke="#7d5724" stroke-width=".8"/><path d="M96 99h8" stroke="#8c6427" stroke-width="1.6"/>`,
  sprig: () => `<path d="M64 70h32M64 73h32" stroke="#b79a6a" stroke-width="1.5"/><path d="M69 76C76 64 88 58 104 56" stroke="#7d8a56" stroke-width="1.6" fill="none"/>${[[78, 66, -30], [84, 62, -20], [90, 60, 20], [96, 57.5, -15], [103, 56, 0], [81, 69, 35], [88, 64, 45], [95, 61, 45]].map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="4" ry="2.2" transform="rotate(${a} ${x} ${y})" fill="#a58cc9"/>`).join('')}`,
  charm: () => `<path d="M65 70h30" stroke="#8a6f58" stroke-width="1.7"/><path d="M70 71c-2 8-3 12-3 17" stroke="#8a6f58" stroke-width="1.2" fill="none"/><path d="M67 87c8 1 12 7 11 14-3 5-19 5-22 0-1-7 3-13 11-14z" fill="#f7dccb"/><path d="M67 88v16M67 88c-3 5-6 9-6 14M67 88c3 5 6 9 6 14" stroke="#d29a82" stroke-width="1" fill="none"/>`,
};

// The seal of a Signature Recipe at the foot of the bottle: one, two or three drops.
const drop = (x, y) => `<path d="M${x} ${y - 4}c2.600 3.200 3 4.600 3 5.600a3 3 0 0 1-6 0c0-1 .4-2.400 3-5.600z"/>`;
const SEAL = (n, id) => `<g class="fl-seal"><circle cx="80" cy="193" r="12" fill="url(#${id}m)"/><circle cx="80" cy="193" r="12" fill="none" stroke="#6d4a1c" stroke-width="1.200"/><circle cx="80" cy="193" r="9.800" fill="none" stroke="#fff3cf" stroke-opacity=".8" stroke-width=".8"/><g fill="#5c3312">${{ 1: drop(80, 192.5), 2: drop(76.4, 192.5) + drop(83.6, 192.5), 3: drop(80, 188.8) + drop(76, 195.4) + drop(84, 195.4) }[n]}</g></g>`;

// One finished flacon. fill 0 to 1; name '' leaves the label unwritten.
// anim: the parts get classes for the reveal. bands: colors of still unmixed layers, bottom first.
export function flaconSvg(d, { size = 120, fill = 1, name = d.name || '', plain = false, cls = '', cap = true, bands = null } = {}) {
  const id = `at${++uid}`;
  const b = BODY[d.bottle] || BODY.harbor;
  const c = d.top && d.heart && d.base ? tint(d) : '#e6d3b4';
  const top = b.fill + (1 - fill) * (198 - b.fill);
  return `<svg class="flacon ${cls}" ${plain ? 'xmlns="http://www.w3.org/2000/svg" ' : ''}width="${size}" height="${Math.round((size * 212) / 160)}" viewBox="0 0 160 212" aria-hidden="true">
    <defs>
      <clipPath id="${id}i"><path d="${b.inner}"/></clipPath><clipPath id="${id}b"><path d="${b.d}"/></clipPath>
      <linearGradient id="${id}l" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="${shade(c, 0.42)}"/><stop offset=".5" stop-color="${c}"/><stop offset="1" stop-color="${shade(c, -0.3)}"/></linearGradient>
      <linearGradient id="${id}g" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".62"/><stop offset=".16" stop-color="#fff" stop-opacity=".1"/><stop offset=".74" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="${shade(c, -0.5)}" stop-opacity=".34"/></linearGradient>
      <linearGradient id="${id}m" x1="0" x2="1"><stop offset="0" stop-color="#8c6427"/><stop offset=".24" stop-color="#fbe7b5"/><stop offset=".5" stop-color="#d9b26a"/><stop offset="1" stop-color="#7a5420"/></linearGradient>
    </defs>
    <ellipse cx="80" cy="207" rx="50" ry="3.6" fill="#2a120a" fill-opacity=".28"/>
    <path d="${b.d}" fill="#f4ece2" fill-opacity=".34"/>
    <g clip-path="url(#${id}i)"><g class="fl-liquid">${fill > 0 ? `<rect x="0" y="${top.toFixed(1)}" width="160" height="${(212 - top).toFixed(1)}" fill="url(#${id}l)"/><ellipse cx="80" cy="${top.toFixed(1)}" rx="66" ry="3.2" fill="${shade(c, 0.6)}" fill-opacity=".85"/>` : ''}${bands ? `<g class="fl-bands">${bands.map((h, i) => `<rect x="0" y="${(200 - ((i + 1) * (200 - top)) / bands.length).toFixed(1)}" width="160" height="${((200 - top) / bands.length + (i ? 0.5 : 12)).toFixed(1)}" fill="${h}"/>`).join('')}</g>` : ''}</g></g>
    <path d="${b.d}" fill="url(#${id}g)"/>
    <path d="${b.cut}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.3" stroke-linecap="round"/>
    <path d="${b.inner}" fill="none" stroke="${shade(c, -0.45)}" stroke-opacity=".3" stroke-width="1"/>
    <g clip-path="url(#${id}b)"><path d="${b.d}" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="4"/></g>
    <path d="${b.d}" fill="none" stroke="${shade(c, -0.55)}" stroke-opacity=".62" stroke-width="1.5" stroke-linejoin="round"/>
    <rect x="65" y="${cap ? 53 : 62}" width="30" height="${cap ? 19 : 10}" rx="2.5" fill="url(#${id}m)"/><path d="M65 68.5h30" stroke="#6d4a1c" stroke-opacity=".5" stroke-width="1"/>
    ${cap ? `<g class="fl-cap">${(CAP[d.cap] || CAP.crystal)(c, id)}</g>` : ''}
    <g class="fl-label">${(LABEL[d.label] || LABEL.arch)(b.label, name, c)}</g>
    <g class="fl-accent">${(ACCENT[d.accent] || ACCENT.none)(d.accent === 'ribbon' ? shade(c, -0.1) : c)}</g>${tierOf(d) ? SEAL(tierOf(d), id) : ''}
  </svg>`;
}

// ---------- the notes ----------
const petals = (n, r, w, fill, cx = 24, cy = 24, a0 = 0) => Array.from({ length: n }, (_, i) => `<ellipse cx="${cx}" cy="${cy - r * 0.62}" rx="${w}" ry="${r * 0.6}" fill="${fill}" transform="rotate(${a0 + (i * 360) / n} ${cx} ${cy})"/>`).join('');
const leaf = (x, y, l, a, f, vein = '#fff') => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 0C${l * 0.3} ${-l * 0.36} ${l * 0.75} ${-l * 0.3} ${l} 0 ${l * 0.75} ${l * 0.3} ${l * 0.3} ${l * 0.36} 0 0z" fill="${f}"/><path d="M1 0h${l * 0.8}" stroke="${vein}" stroke-opacity=".5" stroke-width=".9"/></g>`;
const GLYPH = {
  tidemint: () => `<path d="M24 46V16" stroke="#3b8f8a" stroke-width="1.8"/>${leaf(24, 38, 17, -28, '#4fb3a8')}${leaf(24, 38, 17, 208, '#3f9d95')}${leaf(24, 28, 14, -36, '#6cc9bb')}${leaf(24, 28, 14, 216, '#58b8ab')}${leaf(24, 19, 11, -52, '#92dccb')}${leaf(24, 19, 11, 232, '#7ccfbe')}`,
  sunpeel: () => `<path d="M9 25C9 12 24 5 34 12c9 7 6 21-4 23-8 2-14-6-9-12 3-4 9-2 8 2" fill="none" stroke="#dd9414" stroke-width="7.5" stroke-linecap="round"/><path d="M9 25C9 12 24 5 34 12c9 7 6 21-4 23-8 2-14-6-9-12 3-4 9-2 8 2" fill="none" stroke="#f7c843" stroke-width="5" stroke-linecap="round"/><path d="M11 21c2-7 9-12 17-10" stroke="#fff0b5" stroke-width="1.5" stroke-linecap="round" fill="none"/>`,
  rainfern: () => `<path d="M13 45C20 34 26 22 36 6" stroke="#3f7350" stroke-width="1.7" fill="none"/>${[[16, 40, 14], [20, 33, 14], [24, 26.5, 12], [28, 20, 10], [32, 13, 7]].map(([x, y, l]) => leaf(x, y, l, -4, '#6fae78') + leaf(x, y, l, 228, '#4f9160')).join('')}<circle cx="38" cy="30" r="2" fill="#a9d5e2"/><circle cx="8" cy="20" r="1.6" fill="#a9d5e2"/>`,
  dewpear: () => `<path d="M24 10c5 0 6 6 7 11 1 5 7 8 7 15 0 7-6 11-14 11S10 43 10 36c0-7 6-10 7-15 1-5 2-11 7-11z" fill="#b5cd5a"/><path d="M29 14c2 6 9 13 8 22-1 7-7 10-13 11 12-6 8-22 5-33z" fill="#8aa83e" fill-opacity=".7"/><path d="M24 11c0-4 1-6 3-8" stroke="#7d5a34" stroke-width="1.9" fill="none" stroke-linecap="round"/>${leaf(25, 7, 11, -8, '#6f9a45')}<path d="M16 31c-2 3-2 7 0 9" stroke="#f3f9cf" stroke-width="2.2" stroke-linecap="round" fill="none"/>`,
  moonrose: () => `${petals(6, 17, 8.5, '#e7a0b7')}${petals(6, 12.5, 6.5, '#f0bccb', 24, 24, 30)}<circle cx="24" cy="24" r="6.5" fill="#d97b9b"/><path d="M20.5 24a3.5 3.5 0 1 1 5 3.2M22.5 24.5a1.6 1.6 0 1 1 2 1.4" stroke="#fbe3ea" stroke-width="1.1" fill="none"/>`,
  honeybloom: () => `<path d="M24 47C23 38 24 34 24 28" stroke="#6d8a45" stroke-width="1.8" fill="none"/>${leaf(24, 43, 13, -30, '#84a457')}${petals(9, 17, 4.6, '#f3c562', 24, 21)}${petals(9, 11, 3.4, '#fbe09a', 24, 21, 20)}<circle cx="24" cy="21" r="5" fill="#b8741f"/><circle cx="22.5" cy="19.5" r="1.5" fill="#f0b552"/>`,
  lanternlily: () => `<path d="M12 46C12 24 18 10 33 7" stroke="#5f8353" stroke-width="1.9" fill="none"/>${[[20, 16, 1], [29, 10, 0.95], [14.5, 27, 1]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0c7 0 8 7 11 14-4-2-6 1-7 2-2-3-5-3-8 0-1-3-3-3-6-2C-6 7-6 0 0 0z" fill="#f4f0fb"/><path d="M4 1c4 3 5 8 7 13-3-1-5 0-7 2C5 11 5 5 4 1z" fill="#a9a2dc" fill-opacity=".75"/></g>`).join('')}${leaf(12, 45, 20, -52, '#7aa067')}`,
  emberpetal: () => `<path d="M24 46V28" stroke="#6d5a35" stroke-width="1.8"/>${[[-46, '#a92f22'], [46, '#a92f22'], [-23, '#cf4630'], [23, '#cf4630'], [0, '#ea6a3f']].map(([a, f]) => `<path d="M24 32c-8-6-8-17 0-28 8 11 8 22 0 28z" fill="${f}" transform="rotate(${a} 24 32)"/>`).join('')}<path d="M24 28c-3-4-3-10 0-15 3 5 3 11 0 15z" fill="#fbc56b"/>`,
  driftcedar: () => `<path d="M5 33c3-7 9-6 14-9s11-9 19-9c4 0 6 3 5 6-2 5-9 6-13 9-5 4-11 8-18 8-5 0-9-2-7-5z" fill="#b1845a"/><path d="M9 33c8 0 12-5 18-8s10-3 14-6M13 36c6-1 11-4 15-7" stroke="#7c5533" stroke-width="1.2" fill="none"/><ellipse cx="39" cy="18.5" rx="3.2" ry="4" fill="#e2bd8f"/><ellipse cx="39" cy="18.5" rx="1.4" ry="2" fill="none" stroke="#9c6f45" stroke-width=".8"/><path d="M20 23c-1-6 2-9 5-12" stroke="#94693f" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
  velvetbean: () => `<path d="M10 42C6 30 16 9 36 5c3 0 3 3 1 4C23 16 18 30 16 42c-1 3-5 3-6 0z" fill="#5a3826"/><path d="M12 41c-2-10 6-26 21-33" stroke="#a37650" stroke-width="1.4" fill="none"/><path d="M27 43c-2-9 1-20 12-27 2-1 4 1 3 3-6 8-8 15-9 23-1 4-5 4-6 1z" fill="#7b5138"/><path d="M29 42c-1-8 2-16 9-22" stroke="#c79a63" stroke-width="1.2" fill="none"/>`,
  goldresin: () => `<path d="M24 5c3 9 14 15 14 27 0 8-6 13-14 13s-14-5-14-13C10 20 21 14 24 5z" fill="#e09a2c"/><path d="M26 11c4 7 12 13 12 21 0 8-6 13-14 13 11-6 8-22 2-34z" fill="#a9620f" fill-opacity=".55"/><path d="M17 26c-3 4-3 9 0 13" stroke="#fff0bd" stroke-width="2.8" stroke-linecap="round" fill="none"/><path d="M27 30l4 2-3 4z" fill="#6e3c0c" fill-opacity=".65"/>`,
  nightmoss: () => `<path d="M4 41c1-11 9-14 13-11 2-9 14-10 17-2 6-3 11 4 10 13z" fill="#55663f"/><path d="M8 41c1-6 6-9 10-6 3-7 11-7 14 0 4-2 8 1 8 6z" fill="#7b9158"/>${[[12, 26], [20, 20], [28, 18], [36, 24]].map(([x, y]) => `<path d="M${x} ${y + 9}v-8" stroke="#8a7a4a" stroke-width="1.1"/><circle cx="${x}" cy="${y}" r="2.2" fill="#cdbf7c"/>`).join('')}`,
};
Object.assign(GLYPH, {
  fogpearl: () => `<path d="M8 27C6 41 15 45 25 44c10 0 17-6 15-16-5 5-11 7-17 6-7 0-11-3-15-7z" fill="#a78f8b"/><path d="M8 27c4 4 8 7 15 7 6 1 12-1 17-6-4-3-10-4-16-4-7 0-13 1-16 3z" fill="#eadbd6"/><circle cx="24" cy="22" r="9.500" fill="#dfe8ee"/><path d="M33 19c2 8-5 13-12 12 6-1 10-6 12-12z" fill="#93aabb" fill-opacity=".7"/><circle cx="20.500" cy="18" r="2.600" fill="#fff"/><path d="M6 12c5-3 9 2 14-1M28 8c5-3 8 2 13-1" stroke="#b9c9d6" stroke-width="2.200" fill="none" stroke-linecap="round"/>`,
  inkflower: () => `<path d="M24 46C25 38 22 34 24 27" stroke="#4c5b3a" stroke-width="1.800" fill="none"/>${leaf(24, 41, 14, -24, '#66794c')}${petals(5, 19, 6.6, '#3f378c', 24, 20)}${petals(5, 13, 4.4, '#7568c9', 24, 20, 36)}<circle cx="24" cy="20" r="3.600" fill="#f3e3b8"/><path d="M38 33c3 4 2 7 0 7s-3-3 0-7z" fill="#2a2433"/>`,
  beaconamber: () => `<path d="M10 32L14 15l11-8 12 7 3 17-10 11H17z" fill="#f0a440"/><path d="M25 7l12 7 3 17-10 11-5-16z" fill="#c26f16" fill-opacity=".75"/><path d="M14 15l11 11 5 16H17l-7-10z" fill="#ffc96b" fill-opacity=".8"/><path d="M14 15l11-8v19z" fill="#ffe6a6"/><path d="M24 1v3M42 9l-3 2M5 11l3 2" stroke="#f0a440" stroke-width="2" stroke-linecap="round"/>`,
});
export const noteGlyph = (id, size = 40) => `<svg class="note-glyph" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">${(GLYPH[id] || (() => ''))()}</svg>`;

// The scent rose: five petals, one per trait, as long as the blend is strong in it.
export function scentRose(d, size = 120, { words = true } = {}) {
  const p = profile(d);
  const step = 72, R = 34;
  const at = (k, r) => [60 + Math.sin((k * step * Math.PI) / 180) * r, 60 - Math.cos((k * step * Math.PI) / 180) * r];
  const ring = (r) => `<circle cx="60" cy="60" r="${r}" fill="none" stroke="#7a5236" stroke-opacity=".2" stroke-width=".8" stroke-dasharray="1.5 2.5"/>`;
  return `<svg class="scent-rose" width="${size}" height="${Math.round(size * 0.86)}" viewBox="-14 -1 148 122" role="img" aria-label="${TRAITS.map((t, k) => `${t.name} ${p[k]}`).join(', ')}">
    ${ring(R * 0.5)}${ring(R)}
    ${TRAITS.map((t, k) => {
      const l = Math.min(1, p[k] / 7) * R;
      return p[k] ? `<path d="M60 60C${60 - l * 0.52} ${60 - l * 0.42} ${60 - l * 0.4} ${60 - l} 60 ${60 - l}C${60 + l * 0.4} ${60 - l} ${60 + l * 0.52} ${60 - l * 0.42} 60 60z" fill="${t.color}" fill-opacity=".86" transform="rotate(${k * step} 60 60)"/>` : '';
    }).join('')}
    <circle cx="60" cy="60" r="3" fill="#fbf3e6" stroke="#8c6427" stroke-width="1"/>
    ${words ? TRAITS.map((t, k) => { const [x, y] = at(k, 48); return `<text x="${x.toFixed(1)}" y="${(y + 3.5).toFixed(1)}" text-anchor="middle" style="font:${p[k] ? 800 : 600} 10.5px var(--sans)" fill="${p[k] ? shade(t.color, -0.42) : '#8f7762'}">${t.name}</text>`; }).join('') : ''}
  </svg>`;
}

// The same drawing for the painted shop room, as an image that is ready later.
// Text is left out: at that size it would only be noise.
const cache = new Map();
export function roomImage(d, onReady) {
  const key = [d.top, d.heart, d.base, d.bottle, d.cap, d.label, d.accent, tierOf(d)].join();
  let im = cache.get(key);
  if (!im) {
    im = new Image();
    im.onload = () => onReady && onReady();
    im.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(flaconSvg(d, { size: 160, name: '', plain: true }))}`;
    cache.set(key, im);
  }
  return im.complete && im.naturalWidth ? im : null;
}
