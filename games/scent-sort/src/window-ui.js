// The Boutique Window on screen: the list of puzzles, one stage that all three kinds of
// puzzle and the free display share, and the finish. It opens from Shop style.
//
// Moving an object: drag it, or tap it and then tap a place. Both work everywhere.
import * as W from './window.js';
import { itemSvg } from './window-art.js';
import { flaconSvg } from './atelier-art.js';
import { portrait, castName } from './portraits.js';
import * as sfx from './audio.js';

const CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
const TURN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12a7 7 0 1 1-2.200-5.100M19.500 3v4.800h-4.800" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const FAM = { fresh: '#2f8fa6', floral: '#c4517b', warm: '#c96f17', woody: '#7a5636', sweet: '#a07d12' };
const DRAG = 7; // pixels a finger may tremble before a tap becomes a drag

// Width of an object standing in a window place, in places.
const standing = (o) => (o.perfume ? 0.84 : o.w === 1 ? 0.8 : 1.02);
const thing = (id, perfumes) => {
  if (!id.startsWith('p:')) return W.item(id);
  const c = perfumes.find((x) => `p:${x.id}` === id);
  return c && { id, name: c.name || 'Your perfume', w: 160, h: 212, perfume: c };
};
const art = (o, w) => (o.perfume ? flaconSvg(o.perfume, { size: w, name: '' }) : itemSvg(o.id, { w }));

// A window row without interaction.
export function rowHtml(row, perfumes, su) {
  return `<div class="bw-row" style="height:${su * 1.72}px">${row.map((id) => {
    const o = id && thing(id, perfumes);
    return `<span style="width:${su}px">${o ? art(o, standing(o) * su) : ''}</span>`;
  }).join('')}</div>`;
}

// ---------- the stage ----------
// cfg: kind, items [ids], fixed, at, cols, rows, blocked, perfumes, change(id), sub(o)
function makeStage(host, cfg) {
  const { kind } = cfg;
  const gift = kind === 'gift';
  const beam = kind === 'balance';
  const at = cfg.at;
  const turned = {};
  for (const id of cfg.items) turned[id] = at[id]?.[2] || 0;
  let picked = null;
  let drag = null;
  let locked = false;
  let g = null; // geometry
  host.className = `bw-stage ${kind}`;
  host.innerHTML = `<div class="bw-board"></div><div class="bw-names"></div><div class="bw-ghost" hidden></div>`;
  const boardEl = host.querySelector('.bw-board');
  const ghost = host.querySelector('.bw-ghost');
  const all = [...cfg.items, ...Object.keys(cfg.fixed || {})];
  const el = {};
  const ob = {};
  for (const id of all) {
    ob[id] = thing(id, cfg.perfumes || []);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'bw-piece';
    b.dataset.id = id;
    b.setAttribute('aria-label', ob[id].name + (cfg.fixed?.[id] != null ? ', stays where it is' : ''));
    if (cfg.fixed?.[id] != null) b.classList.add('fixed');
    host.appendChild(b);
    el[id] = b;
  }
  const placeOf = (id) => (cfg.fixed?.[id] != null ? [cfg.fixed[id], 0, 0] : at[id]);
  const dims = (id) => (gift ? [ob[id].w * g.u, ob[id].h * g.u] : [standing(ob[id]) * g.u, (standing(ob[id]) * g.u * ob[id].h) / ob[id].w]);

  function layout() {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    g = { w, h };
    if (gift) {
      g.boardH = Math.min(h * 0.6, Math.max(h * 0.44, h - 230));
      g.u = Math.min((w - 34) / cfg.cols, (g.boardH - 30) / cfg.rows, 92);
      g.x = (w - g.u * cfg.cols) / 2;
      g.y = (g.boardH - g.u * cfg.rows) / 2;
    } else if (beam) {
      g.u = Math.min(w / 7.8, 62);
      g.boardH = Math.min(h * 0.62, g.u * 1.75 + 150);
      g.y = g.boardH - 52;
    } else {
      g.u = Math.min((w - 16) / 5, 84, Math.max(46, (h * 0.47 - 36) / 1.72));
      g.boardH = g.u * 1.72 + 36;
      g.y = g.boardH - 18;
    }
    // the tray: every object has a home that never moves, with its name below
    const names = cfg.items.length <= 9;
    const labelH = names ? (cfg.sub ? 32 : 18) : 5;
    const room = h - g.boardH - 4;
    let rows;
    for (let s = 1; s > 0.3; s -= 0.04) {
      rows = [[]];
      let x = 0;
      let tall = 0;
      for (const id of cfg.items) {
        const [iw, ih] = dims(id);
        const bw = Math.max(iw * s + 6, names ? Math.min(82, ob[id].name.length * 6.4 + 7) : 45);
        if (x + bw > w && rows[rows.length - 1].length) (rows.push([]), (x = 0));
        rows[rows.length - 1].push({ id, bw, ih: ih * s });
        x += bw;
      }
      tall = rows.reduce((a, r) => a + Math.max(44 - labelH, ...r.map((c) => c.ih)) + labelH + 5, 0);
      g.s = s;
      g.used = tall;
      if (tall <= room) break;
    }
    g.home = {};
    let y = g.boardH + Math.max(0, Math.min(18, (room - g.used) / 2));
    let html = '';
    for (const r of rows) {
      const rh = Math.max(44 - labelH, ...r.map((c) => c.ih));
      const free = w - r.reduce((a, c) => a + c.bw, 0);
      const gap = Math.min(16, free / (r.length + 1));
      let x = (w - r.reduce((a, c) => a + c.bw, 0) - gap * (r.length - 1)) / 2;
      for (const c of r) {
        g.home[c.id] = [x + c.bw / 2, y + rh - c.ih / 2];
        if (names) html += `<span data-n="${c.id}" style="left:${x}px;top:${y + rh + 2}px;width:${c.bw}px"><b>${ob[c.id].name}</b>${cfg.sub ? cfg.sub(ob[c.id]) : ''}</span>`;
        x += c.bw + gap;
      }
      y += rh + labelH + 5;
    }
    host.querySelector('.bw-names').innerHTML = html;
    boardEl.style.height = `${g.boardH}px`;
    for (const id of all) {
      const [iw, ih] = dims(id);
      const e = el[id];
      e.style.width = `${iw}px`;
      e.style.height = `${ih}px`;
      e.style.margin = `${-ih / 2}px 0 0 ${-iw / 2}px`;
      // flat objects still get 44 pixels for a finger
      e.style.setProperty('--px', `${-Math.max(4, (46 / g.s - iw) / 2)}px`);
      e.style.setProperty('--py', `${-Math.max(4, (46 / g.s - ih) / 2)}px`);
      e.innerHTML = art(ob[id], gift ? iw * 0.94 : iw);
    }
    paint();
  }

  const angle = () => (beam ? Math.max(-7, Math.min(7, W.torque({ items: cfg.items, fixed: cfg.fixed }, at) * 1.2)) : 0);
  // Center of an object at a place, in stage pixels, and how it is turned.
  function spot(id, place) {
    const [iw, ih] = dims(id);
    if (gift) {
      const [cw, ch] = place[2] ? [ob[id].h, ob[id].w] : [ob[id].w, ob[id].h];
      return [g.x + (place[0] + cw / 2) * g.u, g.y + (place[1] + ch / 2) * g.u, place[2] ? 90 : 0];
    }
    if (!beam) return [g.w / 2 + (place[0] - 2) * g.u, g.y - ih / 2 + 1, 0];
    const a = (angle() * Math.PI) / 180;
    const dx = W.BEAM[place[0]] * g.u;
    const dy = g.y - 9 - ih / 2 - 3; // everything swings around the ring
    return [g.w / 2 + dx * Math.cos(a) - dy * Math.sin(a), 9 + dx * Math.sin(a) + dy * Math.cos(a), angle()];
  }
  function paint() {
    if (!g) return;
    for (const id of all) {
      if (drag?.on && drag.id === id) continue;
      const p = placeOf(id);
      const [x, y, r] = p ? spot(id, p) : [...g.home[id], 0];
      const flat = !p && gift && turned[id];
      el[id].style.transform = `translate(${x}px,${y}px) rotate(${flat ? 90 : r}deg) scale(${p ? 1 : flat ? g.s * Math.min(1, ob[id].w / ob[id].h + 0.25) : g.s})`;
      el[id].classList.toggle('placed', !!p);
      el[id].classList.toggle('picked', id === picked);
      el[id].setAttribute('aria-pressed', String(id === picked));
      host.querySelector(`[data-n="${id}"]`)?.classList.toggle('out', !!p);
    }
    const was = boardEl.querySelector('.bw-beam')?.style.transform;
    boardEl.innerHTML = board();
    const now = boardEl.querySelector('.bw-beam');
    if (now && was) {
      // the drawing is new each time: start it where the old one hung, so it swings
      const to = now.style.transform;
      now.style.transform = was;
      now.getBoundingClientRect();
      now.style.transform = to;
    }
    host.classList.toggle('holding', !!picked || !!drag?.on);
  }
  function board() {
    if (gift) {
      const c = [];
      for (let y = 0; y < cfg.rows; y++) for (let x = 0; x < cfg.cols; x++) {
        const card = cfg.blocked?.some((b) => b[0] === x && b[1] === y);
        c.push(`<i class="${card ? 'love' : ''}" style="left:${x * g.u}px;top:${y * g.u}px;width:${g.u}px;height:${g.u}px">${card ? '<b>With<br>love</b>' : ''}</i>`);
      }
      return `<div class="bw-box" style="left:${g.x}px;top:${g.y}px;width:${g.u * cfg.cols}px;height:${g.u * cfg.rows}px">${c.join('')}</div>`;
    }
    const taken = new Set([...Object.values(at).map((p) => p[0]), ...Object.values(cfg.fixed || {})]);
    if (beam) {
      const L = g.u * 3.5;
      const dots = W.BEAM.map((b, i) => {
        const id = all.find((k) => placeOf(k)?.[0] === i);
        const n = id ? ob[id].weight : 0;
        return `<g transform="translate(${b * g.u} 20)">${n ? Array.from({ length: n }, (_, k) => `<circle cx="${(k - (n - 1) / 2) * 9}" r="3.600" fill="#c98a2c" stroke="#7a4d12"/>`).join('') : '<path d="M-7 0H7" stroke="#b98a5c" stroke-width="2" stroke-linecap="round"/>'}</g>`;
      }).join('');
      return `<svg width="${g.w}" height="${g.boardH}"><circle cx="${g.w / 2}" cy="9" r="6" fill="#c98a2c"/><circle cx="${g.w / 2}" cy="9" r="2.200" fill="#fff3cf"/>
        <g class="bw-beam" style="transform:translate(${g.w / 2}px,9px) rotate(${angle()}deg) translate(0,${g.y - 9}px)"><path d="M0 ${9 - g.y}L${-L + 6} 0M0 ${9 - g.y}L${L - 6} 0" stroke="#b98a44" stroke-width="2"/><rect x="${-L}" y="-3" width="${2 * L}" height="11" rx="3" fill="#8a5a3a"/><rect x="${-L}" y="-3" width="${2 * L}" height="3.500" rx="1.700" fill="#c08c5c"/>${dots}</g></svg>`;
    }
    return `<div class="bw-pane"></div>${[0, 1, 2, 3, 4].map((i) => `<i class="bw-place ${taken.has(i) ? 'full' : ''}" style="left:${g.w / 2 + (i - 2.5) * g.u}px;width:${g.u}px;top:${g.y - g.u * 1.72}px;height:${g.u * 1.72}px"></i>`).join('')}<div class="bw-ledge" style="top:${g.y}px"></div>`;
  }

  // ---------- moving ----------
  const others = (id, x) => cfg.items.find((o) => o !== id && at[o]?.[0] === x);
  function set(id, place) {
    const from = at[id];
    if (gift) {
      const way = place && W.inWay(cfg, at, id, place);
      if (place && !way) return false;
      for (const o of way || []) delete at[o];
    } else if (place) {
      const o = others(id, place[0]);
      if (o) (from ? (at[o] = [...from]) : delete at[o]);
    }
    if (place) (at[id] = place), (turned[id] = place[2] || 0);
    else delete at[id];
    return true;
  }
  function commit(id, place, quiet) {
    const ok = set(id, place);
    if (!ok) sfx.sfxDeselect();
    else if (!quiet) place ? sfx.sfxNoteDrop(place[0] % 3) : sfx.sfxDeselect();
    picked = null;
    paint();
    if (ok) cfg.change(id);
  }
  // The place under a point: the center of the object that is being held.
  function near(id, x, y, loose) {
    if (y > g.boardH + (loose ? 0 : 26)) return null;
    if (gift) {
      const [w, h] = turned[id] ? [ob[id].h, ob[id].w] : [ob[id].w, ob[id].h];
      const fx = (x - g.x) / g.u - w / 2;
      const fy = (y - g.y) / g.u - h / 2;
      if (fx < -0.8 || fy < -0.8 || fx > cfg.cols - w + 0.8 || fy > cfg.rows - h + 0.8 || w > cfg.cols || h > cfg.rows) return null;
      return [Math.max(0, Math.min(cfg.cols - w, Math.round(fx))), Math.max(0, Math.min(cfg.rows - h, Math.round(fy))), turned[id]];
    }
    const list = beam ? W.BEAM : [-2, -1, 0, 1, 2];
    let best = null;
    list.forEach((b, i) => {
      const d = Math.abs(g.w / 2 + b * g.u - x);
      if (!Object.values(cfg.fixed || {}).includes(i) && d < g.u * 0.9 && (!best || d < best.d)) best = { d, i };
    });
    return best && [best.i, 0, 0];
  }
  const point = (e) => {
    const r = host.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  function showGhost(id, place) {
    ghost.hidden = !place;
    if (!place) return;
    const [x, y, r] = spot(id, place);
    const [iw, ih] = dims(id);
    const bad = gift && !W.inWay(cfg, at, id, place);
    ghost.className = `bw-ghost ${bad ? 'bad' : ''}`;
    Object.assign(ghost.style, { width: `${iw}px`, height: `${ih}px`, margin: `${-ih / 2}px 0 0 ${-iw / 2}px`, transform: `translate(${x}px,${y}px) rotate(${r}deg)` });
  }
  function turn(id) {
    if (!gift || !id || ob[id].w === ob[id].h || locked) return;
    sfx.sfxSelect();
    turned[id] = turned[id] ? 0 : 1;
    if (at[id]) {
      // stay if there is room, also one cell to a side; otherwise wait in the tray
      const [x, y] = at[id];
      const spots = [[x, y], [x - 1, y], [x, y - 1], [x + 1, y], [x, y + 1]].map(([a, b]) => [a, b, turned[id]]);
      const ok = spots.find((s) => W.inWay(cfg, at, id, s)?.length === 0);
      if (ok) at[id] = ok;
      else delete at[id];
      cfg.change(id);
    }
    paint();
  }
  function tapPiece(id) {
    if (picked && picked !== id && at[id]) return commit(picked, gift ? near(picked, ...spot(id, at[id])) || at[id] : [...at[id]]);
    if (picked === id) {
      if (gift && ob[id].w !== ob[id].h) return turn(id);
      if (at[id]) return commit(id, null);
      picked = null;
    } else picked = id;
    sfx.sfxSelect();
    paint();
    cfg.pick?.(picked);
  }
  host.addEventListener('pointerdown', (e) => {
    if (locked || drag || !e.isPrimary || (e.pointerType === 'mouse' && e.button)) return;
    const b = e.target.closest('.bw-piece');
    const [x, y] = point(e);
    const id = b && !b.classList.contains('fixed') ? b.dataset.id : null;
    drag = { id, x, y, pid: e.pointerId, on: false };
    if (id) {
      const p = at[id];
      const [cx, cy] = p ? spot(id, p) : g.home[id];
      Object.assign(drag, { dx: cx - x, dy: cy - y, touch: e.pointerType !== 'mouse' });
    }
    try { host.setPointerCapture(e.pointerId); } catch { /* a pointer that is already gone */ }
  });
  host.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.pid || !drag.id) return;
    const [x, y] = point(e);
    if (!drag.on) {
      if (Math.hypot(x - drag.x, y - drag.y) < DRAG) return;
      drag.on = true;
      picked = null;
      sfx.sfxSelect();
      paint();
      el[drag.id].classList.add('held');
    }
    // under a finger the object floats a little higher, so it can be seen
    const cx = x + drag.dx;
    const cy = y + drag.dy - (drag.touch ? 22 : 0);
    drag.c = [cx, cy];
    el[drag.id].style.transform = `translate(${cx}px,${cy}px) rotate(${gift && turned[drag.id] ? 90 : 0}deg) scale(1.05)`;
    drag.to = near(drag.id, cx, cy);
    showGhost(drag.id, drag.to);
  });
  const end = (e, cancel) => {
    if (!drag || e.pointerId !== drag.pid) return;
    const d = drag;
    drag = null;
    ghost.hidden = true;
    if (d.id) el[d.id].classList.remove('held');
    if (d.on) {
      if (cancel) return paint();
      if (!d.to && !at[d.id]) return sfx.sfxDeselect(), paint();
      return commit(d.id, d.to);
    }
    if (cancel) return;
    if (d.id) return tapPiece(d.id);
    if (picked) {
      const to = near(picked, d.x, d.y, true);
      if (to) commit(picked, to);
      else (picked = null), paint(), cfg.pick?.(null);
    }
  };
  host.addEventListener('pointerup', (e) => end(e, false));
  host.addEventListener('pointercancel', (e) => end(e, true));
  // Keyboard: Enter picks up, the arrows move, R turns, Backspace puts back.
  host.addEventListener('click', (e) => {
    const b = e.target.closest('.bw-piece');
    if (e.detail === 0 && b && !locked && !b.classList.contains('fixed')) tapPiece(b.dataset.id);
  });
  host.addEventListener('keydown', (e) => {
    if (!picked || locked) return;
    const id = picked;
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (e.key === 'r' || e.key === 'R') return turn(id);
    if (e.key === 'Backspace') return e.preventDefault(), commit(id, null);
    if (!step) return;
    e.preventDefault();
    const p = at[id];
    const n = beam ? 6 : 5;
    let to;
    if (gift) to = p ? [p[0] + step[0], p[1] + step[1], turned[id]] : [0, 0, turned[id]];
    else {
      let x = p ? p[0] + (step[0] || 0) : 0;
      while (Object.values(cfg.fixed || {}).includes(x)) x += step[0] || 1;
      to = x >= 0 && x < n ? [x, 0, 0] : null;
    }
    if (!to || (gift && !W.inWay(cfg, at, id, to))) return;
    commit(id, to);
    if (!locked) (picked = id), paint();
    el[id].focus();
  });
  const watch = new ResizeObserver(() => !drag && layout());
  watch.observe(host);
  layout();
  return {
    layout, paint, turn: () => turn(picked), picked: () => picked, commit,
    lock() { locked = true; picked = null; host.classList.add('done'); paint(); },
    stop: () => watch.disconnect(),
    glow(id) { el[id].classList.add('glow'); setTimeout(() => el[id]?.classList.remove('glow'), 1500); },
  };
}

// ---------- the pages ----------
export function openWindow(root, save, ctx) {
  W.initWindow(save);
  save.window.met = true;
  ctx.persist();
  const perfumes = () => ctx.perfumes();
  const row = () => W.windowRow(save, ctx.shown());
  return new Promise((resolve) => {
    root.innerHTML = '<div class="at bw" role="dialog" aria-label="Boutique window"></div>';
    root.hidden = false;
    const el = root.firstElementChild;
    const $ = (s) => el.querySelector(s);
    let stage = null;
    const onKey = (e) => {
      if (e.key === 'Escape') ($('.at-back') || $('.at-x'))?.click();
    };
    root.addEventListener('keydown', onKey);
    const page = (cls, html) => {
      stage?.stop();
      stage = null;
      el.className = `at bw ${cls}`;
      el.innerHTML = html;
    };
    const leave = () => {
      stage?.stop();
      root.removeEventListener('keydown', onKey);
      root.hidden = true;
      root.innerHTML = '';
      ctx.repaint();
      resolve();
    };
    const head = (title, back) => `<header class="at-head">${back ? `<button class="at-back" type="button">${back}</button>` : '<span></span>'}<h2>${title}</h2><button class="at-x" type="button" aria-label="Back to the shop">${CLOSE}</button></header>`;
    const wire = (onBack) => {
      $('.at-x').onclick = () => (sfx.sfxTap(), leave());
      if ($('.at-back')) $('.at-back').onclick = () => (sfx.sfxTap(), onBack());
    };

    function list() {
      const free = W.freeOpen(save);
      const r = row();
      page('bw-list', `${head('Boutique window')}<div class="at-scroll">
        <section class="bw-now"><div class="bw-pane"></div>${rowHtml(r, perfumes(), Math.min(58, (el.clientWidth - 60) / 5))}<div class="bw-ledge"></div></section>
        ${free ? '<button class="btn bw-free" type="button">Decorate the window</button>' : '<p class="at-sum">Finish the first puzzle of each kind, then decorate this window any way you like.</p>'}
        ${W.KINDS.map((k) => `<section class="bw-kind"><h3>${k.name}</h3><p>${k.tell}</p><div>${W.PUZZLES.filter((p) => p.kind === k.id).map((p) => {
          const st = W.stateOf(save, p);
          const on = st === 'open' || st === 'solved';
          const note = st === 'later' ? 'Later' : typeof st === 'number' ? `After Level ${st}` : p.title;
          return `<button type="button" class="bw-card ${st === 'solved' ? 'solved' : ''} ${st === 'open' ? 'open' : ''}" data-id="${p.id}" ${on ? '' : 'disabled'} aria-label="${p.title}${st === 'solved' ? ', done' : on ? '' : `, ${note}`}"><span>${itemSvg(p.gift, { w: W.item(p.gift).w * 23 })}</span><b>${note}</b></button>`;
        }).join('')}</div></section>`).join('')}</div>`);
      wire();
      el.querySelectorAll('.bw-card:not([disabled])').forEach((b) => (b.onclick = () => (sfx.sfxTap(), play(W.puzzle(b.dataset.id)))));
      if (free) $('.bw-free').onclick = () => (sfx.sfxTap(), decorate());
    }

    function play(p, again = false) {
      const solved = save.window.solved[p.id];
      const show = solved && !again && !save.window.draft[p.id];
      const at = show ? { ...solved } : { ...(save.window.draft[p.id] || {}) };
      let asked = 0;
      page(`bw-play k-${p.kind}`, `${head(p.title, 'Window')}
        ${p.who ? `<div class="bw-ask">${portrait(p.who, 'smile', 46)}<p>${p.text}</p></div>` : ''}
        ${p.rules ? `<ul class="bw-rules">${p.rules.map((r) => `<li><i aria-hidden="true"></i>${r[r.length - 1]}</li>`).join('')}</ul>` : ''}
        <p class="bw-tell" aria-live="polite"></p>
        <div class="bw-stage"></div>
        <div class="bw-foot"><button type="button" class="bw-link" data-do="hint">Hint</button>${p.kind === 'gift' ? `<button type="button" class="bw-link" data-do="turn" disabled>${TURN}Turn</button>` : ''}<button type="button" class="bw-link" data-do="clear">Start over</button></div>`);
      wire(list);
      const tell = $('.bw-tell');
      const state = () => {
        const c = W.check(p, at);
        el.querySelectorAll('.bw-rules li').forEach((li, i) => li.classList.toggle('yes', !!c.rules[i]));
        const left = p.items.filter((id) => !at[id]).length;
        if (p.kind === 'balance') tell.textContent = c.t ? `It leans to the ${c.t < 0 ? 'left' : 'right'}.` : left === p.items.length ? W.KINDS[0].tell : left ? `Level, with ${left === 1 ? 'one object' : `${left} objects`} still to place.` : '';
        else if (p.kind === 'gift') tell.textContent = left === p.items.length ? 'Fit everything into the box. A second tap turns an object.' : '';
        else tell.textContent = left === p.items.length && p.items.length > W.SLOTS ? `Five places. ${p.items.length - W.SLOTS === 1 ? 'One object stays' : `${p.items.length - W.SLOTS} objects stay`} behind.` : '';
        return c;
      };
      const kindSub = {
        balance: (o) => `<small class="wt">${'<i></i>'.repeat(o.weight)}</small>`,
        brief: (o) => `<small class="fam" style="--c:${FAM[o.fam]}">${o.fam}</small>`,
      }[p.kind];
      stage = makeStage($('.bw-stage'), {
        ...p, at, perfumes: [], sub: kindSub,
        pick: (id) => $('[data-do=turn]') && ($('[data-do=turn]').disabled = !id || W.item(id).w === W.item(id).h),
        change: () => {
          if ($('[data-do=turn]')) $('[data-do=turn]').disabled = true;
          const c = state();
          if (Object.keys(at).length) save.window.draft[p.id] = { ...at };
          else delete save.window.draft[p.id];
          if (c.done) {
            const r = W.finish(save, p, at);
            ctx.persist(); // kept before the animation
            return finished(p, at, r);
          }
          ctx.persist();
        },
      });
      state();
      if (show) return finished(p, at, null);
      $('[data-do=hint]').onclick = () => {
        sfx.sfxTap();
        if (!asked++) {
          tell.textContent = p.hint;
          tell.classList.add('hint');
          $('[data-do=hint]').textContent = 'Place one';
          return;
        }
        tell.classList.remove('hint');
        const m = W.nextMove(p, at);
        if (m) (stage.glow(m.id), stage.commit(m.id, m.place));
      };
      if ($('[data-do=turn]')) $('[data-do=turn]').onclick = () => stage.turn();
      $('[data-do=clear]').onclick = () => {
        sfx.sfxTap();
        delete save.window.draft[p.id];
        ctx.persist();
        play(p, true);
      };
    }

    function finished(p, at, r) {
      stage.lock();
      if (r) p.kind === 'balance' ? sfx.sfxRecipe() : sfx.sfxFlaconDone();
      el.classList.add('bw-won');
      const next = W.PUZZLES.filter((q) => W.stateOf(save, q) === 'open').sort((a, b) => (b.kind === p.kind) - (a.kind === p.kind))[0];
      const line = p.kind === 'balance' ? 'Perfectly level.' : p.kind === 'gift' ? 'Everything fits. Ready to give.' : { marin: 'I could read that from the far buoy.', fia: 'I am hungry. It works.', vito: 'Sorted. Not one letter out of place.', ambrose: 'Yes. A ship could steer by that.' }[p.who];
      $('.bw-tell').textContent = '';
      $('.bw-foot').classList.add('off'); // keeps its room, so nothing jumps
      const end = document.createElement('div');
      end.className = 'bw-end';
      end.innerHTML = `<p class="bw-line">${line}</p>
        ${r?.gift ? `<p class="bw-gift">${itemSvg(r.gift.id, { w: r.gift.w * 30 })}<span><b>${r.gift.name}</b>${r.free ? 'Yours. You can now decorate the window freely.' : 'Yours to use in the shop window'}</span></p>` : ''}
        <div>${p.kind === 'brief' ? '<button class="btn ghost" data-do="hang" type="button">Display it</button>' : r ? '' : '<button class="btn ghost" data-do="again" type="button">Arrange again</button>'}
        <button class="btn" data-do="next" type="button">${r?.free ? 'Decorate the window' : r && next ? 'Next puzzle' : 'Back to the list'}</button></div>`;
      el.appendChild(end);
      if (p.kind === 'brief' && !r) {
        const b = document.createElement('button');
        b.className = 'bw-link';
        b.type = 'button';
        b.textContent = 'Arrange again';
        b.onclick = () => (sfx.sfxTap(), play(p, true));
        end.appendChild(b);
      }
      const go = (s, f) => end.querySelector(s) && (end.querySelector(s).onclick = () => (sfx.sfxTap(), f()));
      go('[data-do=again]', () => play(p, true));
      go('[data-do=next]', () => (r?.free ? decorate() : r && next ? play(next) : list()));
      go('[data-do=hang]', () => {
        // objects of the brief that are not in the collection yet are lent by the customer
        const line = Array(W.SLOTS).fill(null);
        for (const id of p.items) if (at[id]) line[at[id][0]] = id;
        save.window.free = line;
        for (const id of ctx.shown()) ctx.show(id, false);
        ctx.persist();
        ctx.repaint();
        const b = end.querySelector('[data-do=hang]');
        b.textContent = 'On display';
        b.disabled = true;
      });
    }

    function decorate() {
      const made = perfumes();
      const shown = ctx.shown();
      const own = [...shown, ...made.map((c) => c.id).reverse().filter((id) => !shown.includes(id))].slice(0, 5).map((id) => `p:${id}`);
      const r = row();
      const items = [...new Set([...own, ...r.filter((id) => id && !id.startsWith('p:')), ...W.ownedItems(save).map((i) => i.id)])];
      const at = {};
      r.forEach((id, i) => id && (at[id] = [i, 0, 0]));
      page('bw-play bw-deco k-brief', `${head('Your window', 'Window')}
        <p class="bw-tell" aria-live="polite">${own.length ? 'Your own perfumes can stand here too.' : 'Any five objects, in any order.'}</p>
        <div class="bw-stage"></div><div class="bw-foot"><button type="button" class="bw-link" data-do="clear">Empty the window</button><button type="button" class="btn" data-do="done">Done</button></div>`);
      wire(list);
      const keep = () => {
        const line = Array(W.SLOTS).fill(null);
        for (const id of items) if (at[id]) line[at[id][0]] = id;
        save.window.free = line;
        const now = line.filter((id) => id?.startsWith('p:')).map((id) => id.slice(2));
        for (const id of ctx.shown()) if (!now.includes(id)) ctx.show(id, false);
        for (const id of now) if (!ctx.shown().includes(id)) ctx.show(id, true);
        ctx.persist();
        ctx.repaint();
      };
      const start = () => {
        stage = makeStage($('.bw-stage'), {
          kind: 'brief', items, at, perfumes: made,
          pick: (id) => ($('.bw-tell').textContent = id ? `${thing(id, made).name}. Tap a place in the window.` : ''),
          change: (id) => {
            // the window holds three perfumes, the same number as in the Atelier
            const p = items.filter((x) => at[x] && x.startsWith('p:'));
            if (p.length > ctx.max) {
              delete at[p.find((x) => x !== id)];
              stage.paint();
              $('.bw-tell').textContent = `Up to ${ctx.max} perfumes at a time.`;
            } else $('.bw-tell').textContent = '';
            keep();
          },
        });
      };
      start();
      $('[data-do=clear]').onclick = () => {
        sfx.sfxTap();
        for (const id of Object.keys(at)) delete at[id];
        stage.paint();
        keep();
      };
      $('[data-do=done]').onclick = () => (sfx.sfxTap(), leave());
    }

    sfx.sfxCardIn();
    list();
  });
}
