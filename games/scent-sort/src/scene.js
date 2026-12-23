// The perfumery behind the board, painted once per size into its own canvas:
// a plaster wall in late afternoon light, an arched window onto the sea, blurred
// shelves of perfume bottles (depth of field), and a brass lamp.
import { rng } from './solver.js';

// One mood per chapter, matched to its perfume: Harbor Dawn is morning, Sunday Fig
// is midday, Violet Ink is a rainy afternoon, Amber Lantern is night with the
// lighthouse on, The Unsent Rose is sunset. The shop changes as the story moves.
const MOODS = [
  { sky: ['#a9c8e8', '#fbd9c0', '#fcd0a8', '#5a93b8', '#2f6189'], sun: { x: 0.68, y: 0.58, core: '255,246,220', halo: '255,226,170', r: 0.45 }, shaft: 0.22, tint: null },
  { sky: ['#6fb0e4', '#bfe0f4', '#e4f1f6', '#3f8fc0', '#1f5f8e'], sun: { x: 0.72, y: 0.16, core: '255,255,245', halo: '255,244,210', r: 0.5 }, shaft: 0.26, tint: 'rgba(255,250,235,0.06)' },
  { sky: ['#7d899b', '#aab2bf', '#bfc4cc', '#5d6f80', '#3b4b5c'], sun: null, rain: true, shaft: 0.07, tint: 'rgba(70,80,120,0.16)' },
  { sky: ['#0d1736', '#1f2a55', '#353b6a', '#16244a', '#0b1530'], moon: true, night: true, shaft: 0, tint: 'rgba(20,24,70,0.34)' },
  { sky: ['#e98c6a', '#f6b483', '#ffcf8a', '#c46a5a', '#5a3a5a'], sun: { x: 0.62, y: 0.6, core: '255,236,190', halo: '255,170,110', r: 0.6 }, shaft: 0.3, tint: 'rgba(255,130,80,0.08)' },
];

export function paintScene(canvas, { chapter = 0, display = null, decor = {}, bouquets = [], creations = [], row = null, frames = [], preview = false } = {}) {
  const mood = MOODS[Math.max(0, Math.min(MOODS.length - 1, chapter))];
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const W = rect.width;
  const H = rect.height;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const rand = rng(42);

  // Wall: warm plaster, lit from the window on the upper left.
  const wall = ctx.createLinearGradient(0, 0, W * 0.4, H);
  wall.addColorStop(0, '#f3dcc4');
  wall.addColorStop(0.45, '#e2b99a');
  wall.addColorStop(1, '#9c6a58');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, H);

  // Plaster texture: soft blotches.
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = `rgba(${rand() > 0.5 ? '255,240,225' : '120,70,60'},${0.03 + rand() * 0.04})`;
    ctx.beginPath();
    ctx.arc(rand() * W, rand() * H, 8 + rand() * 40, 0, Math.PI * 2);
    ctx.fill();
  }

  if (decor.wall) drawWallpaper(ctx, W, H, decor.wall);

  // Arched window with the sea, upper left.
  const wx = W * 0.06;
  const wy = H * 0.05;
  const ww = W * 0.46;
  const wh = H * 0.36;
  const arch = (inset) => {
    ctx.beginPath();
    const x = wx + inset;
    const y = wy + inset;
    const w = ww - inset * 2;
    const h = wh - inset;
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + w / 2);
    ctx.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
  };
  // Deep window frame.
  arch(-8);
  ctx.fillStyle = '#c99a7c';
  ctx.fill();
  arch(0);
  ctx.save();
  ctx.clip();
  const sky = ctx.createLinearGradient(0, wy, 0, wy + wh);
  const [s0, s1, s2, sea0, sea1] = mood.sky;
  sky.addColorStop(0, s0);
  sky.addColorStop(0.5, s1);
  sky.addColorStop(0.62, s2);
  sky.addColorStop(0.63, sea0);
  sky.addColorStop(1, sea1);
  ctx.fillStyle = sky;
  ctx.fillRect(wx, wy, ww, wh);
  if (mood.sun) {
    const m = mood.sun;
    const sun = ctx.createRadialGradient(wx + ww * m.x, wy + wh * m.y, 2, wx + ww * m.x, wy + wh * m.y, ww * m.r);
    sun.addColorStop(0, `rgba(${m.core},1)`);
    // Softer halo: on a real phone the sun washed out the top shelf's light liquids (14 Dec).
    sun.addColorStop(0.12, `rgba(${m.halo},0.62)`);
    sun.addColorStop(1, `rgba(${m.halo},0)`);
    ctx.fillStyle = sun;
    ctx.fillRect(wx, wy, ww, wh);
  }
  if (mood.night) {
    // Stars and a moon over a dark sea.
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(255,250,230,${0.4 + rand() * 0.6})`;
      ctx.beginPath();
      ctx.arc(wx + rand() * ww, wy + rand() * wh * 0.58, 0.6 + rand() * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    const mx = wx + ww * 0.7;
    const my = wy + wh * 0.3;
    const mg = ctx.createRadialGradient(mx, my, 0, mx, my, ww * 0.3);
    mg.addColorStop(0, 'rgba(255,250,225,0.5)');
    mg.addColorStop(1, 'rgba(255,250,225,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(wx, wy, ww, wh);
    ctx.fillStyle = '#fff8e2';
    ctx.beginPath();
    ctx.arc(mx, my, ww * 0.06, 0, Math.PI * 2);
    ctx.fill();
  }
  // Glints on the water (moonlight at night, none in the rain).
  if (!mood.rain) {
    for (let i = 0; i < 40; i++) {
      const sx = wx + ww * (0.45 + rand() * 0.45);
      const sy = wy + wh * (0.65 + rand() * 0.3);
      ctx.fillStyle = mood.night ? `rgba(230,235,255,${0.2 + rand() * 0.4})` : `rgba(255,235,200,${0.3 + rand() * 0.5})`;
      ctx.fillRect(sx, sy, 3 + rand() * 8, 1.2);
    }
  }
  // A far island and a sail.
  ctx.fillStyle = 'rgba(70,100,130,0.6)';
  ctx.beginPath();
  ctx.ellipse(wx + ww * 0.22, wy + wh * 0.63, ww * 0.2, wh * 0.035, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,250,240,0.9)';
  ctx.beginPath();
  ctx.moveTo(wx + ww * 0.4, wy + wh * 0.7);
  ctx.lineTo(wx + ww * 0.4, wy + wh * 0.6);
  ctx.lineTo(wx + ww * 0.45, wy + wh * 0.7);
  ctx.closePath();
  ctx.fill();
  // The lighthouse on the far island; at night its beam sweeps the bay.
  {
    const tx = wx + ww * 0.16;
    const ty = wy + wh * 0.62;
    ctx.fillStyle = mood.night ? '#d9d2c8' : 'rgba(250,245,235,0.9)';
    ctx.fillRect(tx - 2, ty - 16, 4, 16);
    ctx.fillStyle = mood.night ? '#ffd27a' : '#b8433c';
    ctx.fillRect(tx - 3, ty - 20, 6, 4);
    if (mood.night) {
      const beam = ctx.createLinearGradient(tx, ty - 18, tx + ww * 0.9, ty - 40);
      beam.addColorStop(0, 'rgba(255,220,140,0.75)');
      beam.addColorStop(1, 'rgba(255,220,140,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(tx, ty - 18);
      ctx.lineTo(tx + ww * 0.9, ty - 60);
      ctx.lineTo(tx + ww * 0.9, ty - 6);
      ctx.closePath();
      ctx.fill();
      const lg = ctx.createRadialGradient(tx, ty - 18, 0, tx, ty - 18, 14);
      lg.addColorStop(0, 'rgba(255,230,160,1)');
      lg.addColorStop(1, 'rgba(255,230,160,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(tx - 14, ty - 32, 28, 28);
    }
  }
  if (mood.rain) {
    // Rain on the glass: slanted streaks and a few drops.
    ctx.strokeStyle = 'rgba(235,240,250,0.35)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 70; i++) {
      const x = wx + rand() * ww;
      const y = wy + rand() * wh;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 12 + rand() * 10);
      ctx.stroke();
    }
    for (let i = 0; i < 26; i++) {
      const x = wx + rand() * ww;
      const y = wy + rand() * wh;
      const r = 1.5 + rand() * 2.5;
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.8, r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillRect(x - r * 0.3, y - r * 0.5, 1, 1);
    }
  }
  ctx.restore();
  // Mullions.
  ctx.save();
  arch(0);
  ctx.clip();
  ctx.strokeStyle = '#f5e6d6';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(wx + ww / 2, wy);
  ctx.lineTo(wx + ww / 2, wy + wh);
  ctx.moveTo(wx, wy + wh * 0.55);
  ctx.lineTo(wx + ww, wy + wh * 0.55);
  ctx.stroke();
  ctx.restore();
  arch(0);
  ctx.strokeStyle = '#f5e6d6';
  ctx.lineWidth = 6;
  ctx.stroke();
  // Window sill.
  ctx.fillStyle = '#f3e3d0';
  ctx.fillRect(wx - 14, wy + wh, ww + 28, 9);
  ctx.fillStyle = 'rgba(90,50,40,0.25)';
  ctx.fillRect(wx - 14, wy + wh + 9, ww + 28, 5);
  // A small vase with lavender on the sill.
  const vx = wx + ww * 0.82;
  const vy = wy + wh;
  ctx.fillStyle = '#5d7fa6';
  ctx.beginPath();
  ctx.ellipse(vx, vy - 12, 9, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6f8a4f';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i - 3) * 0.16;
    ctx.beginPath();
    ctx.moveTo(vx, vy - 22);
    ctx.lineTo(vx + Math.cos(a) * 34, vy - 22 + Math.sin(a) * 34);
    ctx.stroke();
    ctx.fillStyle = '#9a7fd1';
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.arc(vx + Math.cos(a) * (24 + k * 3), vy - 22 + Math.sin(a) * (24 + k * 3), 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Bouquets from Petal Drop line up along the sill, left of the lavender.
  bouquets.slice(0, 5).forEach((f, k) => drawBouquet(ctx, wx + ww * (0.68 - k * 0.11), wy + wh, Math.max(0.7, Math.min(1.1, ww / 260)), f, k));

  if (decor.sign) drawSign(ctx, wx, wy, ww, wh, decor.sign, !!mood.night);
  if (decor.curtains) drawCurtains(ctx, wx, wy, ww, wh, decor.curtains);
  if (decor.plant) drawPlant(ctx, wx + ww * 0.16, wy + wh, Math.min(W, H) / 375, decor.plant);

  // Light shafts from the window across the room, painted small and scaled up so
  // they come out soft on every browser (Safari has no canvas blur filter).
  {
    const f = 10;
    const sh = document.createElement('canvas');
    sh.width = Math.ceil(W / f);
    sh.height = Math.ceil(H / f);
    const c2 = sh.getContext('2d');
    c2.scale(1 / f, 1 / f);
    for (let i = 0; i < 3; i++) {
      const g = c2.createLinearGradient(wx + ww * 0.3, wy + wh * 0.4, W, H * 0.9);
      g.addColorStop(0, `rgba(255,222,175,${mood.shaft * 0.7})`);
      g.addColorStop(1, 'rgba(255,222,175,0)');
      c2.fillStyle = g;
      c2.beginPath();
      const o = i * ww * 0.2;
      c2.moveTo(wx + ww * 0.12 + o, wy + wh * 0.3);
      c2.lineTo(wx + ww * 0.26 + o, wy + wh * 0.3);
      c2.lineTo(W + o * 0.6, H * 0.95);
      c2.lineTo(W * 0.6 + o * 0.6, H * 0.95);
      c2.closePath();
      c2.fill();
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sh, 0, 0, W, H);
    ctx.restore();
  }

  // Back shelves on the right with blurred bottles (depth of field).
  const shelfX = W * 0.6;
  const shelfW = W * 0.38;
  ctx.save();
  for (let s = 0; s < 3; s++) {
    const sy = H * (0.12 + s * 0.13);
    // bottles (the top shelf is kept for the perfumes the player has made)
    let x = shelfX + 6;
    while (x < shelfX + shelfW - 10 && !(display && s === 1)) {
      const bw = 10 + rand() * 12;
      const bh = 18 + rand() * 26;
      // Back stock in the room's own glass: amber, smoked and clear. Random hues
      // here used the game's essence colors and competed with the real flacons.
      const glass = ['rgba(196,128,62,0.6)', 'rgba(150,96,70,0.55)', 'rgba(222,190,140,0.5)', 'rgba(120,88,96,0.5)', 'rgba(236,224,210,0.42)'];
      ctx.fillStyle = glass[Math.floor(rand() * glass.length)];
      ctx.beginPath();
      ctx.roundRect(x, sy - bh, bw, bh, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(217,178,106,0.9)';
      ctx.fillRect(x + bw * 0.3, sy - bh - 5, bw * 0.4, 5);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(x + 2, sy - bh + 3, 2, bh - 6);
      x += bw + 4 + rand() * 6;
    }
    ctx.fillStyle = '#7a4a36';
    ctx.fillRect(shelfX - 4, sy, shelfW + 8, 6);
    ctx.fillStyle = 'rgba(60,30,25,0.3)';
    ctx.fillRect(shelfX - 4, sy + 6, shelfW + 8, 6);
  }
  ctx.restore();

  // Bokeh: soft glints of glass in the out-of-focus room.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 22; i++) {
    const bx = rand() * W;
    const by = rand() * H * 0.55;
    const br = 4 + rand() * 14;
    const g = ctx.createRadialGradient(bx, by, 0, bx, by, br);
    g.addColorStop(0, 'rgba(255,230,190,0.22)');
    g.addColorStop(1, 'rgba(255,230,190,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Brass lamp hanging top right (or the lights the player chose).
  const lx = W * 0.82;
  if (decor.lamp) drawLights(ctx, W, H, decor.lamp);
  else {
  ctx.strokeStyle = '#5a4030';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(lx, 0);
  ctx.lineTo(lx, H * 0.06);
  ctx.stroke();
  const lampG = ctx.createLinearGradient(lx - 18, 0, lx + 18, 0);
  lampG.addColorStop(0, '#8c6427');
  lampG.addColorStop(0.5, '#f1d08a');
  lampG.addColorStop(1, '#8c6427');
  ctx.fillStyle = lampG;
  ctx.beginPath();
  ctx.moveTo(lx - 6, H * 0.06);
  ctx.lineTo(lx + 6, H * 0.06);
  ctx.lineTo(lx + 20, H * 0.06 + 16);
  ctx.lineTo(lx - 20, H * 0.06 + 16);
  ctx.closePath();
  ctx.fill();
  const glow = ctx.createRadialGradient(lx, H * 0.06 + 18, 0, lx, H * 0.06 + 18, 90);
  glow.addColorStop(0, 'rgba(255,214,150,0.55)');
  glow.addColorStop(1, 'rgba(255,214,150,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(lx - 90, H * 0.06 - 70, 180, 180);
  }

  if (!preview) softenRoom(ctx, canvas, W, H, dpr);
  if (display) drawDisplay(ctx, shelfX, shelfW, H * 0.25, display);
  if (frames.length) drawFrames(ctx, W, H, frames);
  // The player's own perfumes from the Atelier stand on a glass shelf across the window,
  // the one place the board never covers.
  // With the Boutique Window the shelf has five places: row holds { im, w, h } or null.
  if (row?.some(Boolean)) drawWindowRow(ctx, wx, ww, H * WINDOW_SHELF, row, H);
  else if (creations.length) drawWindowShelf(ctx, wx, ww, H * WINDOW_SHELF, creations, H);

  // The workbench: the lower part of the screen is the perfumer's walnut desk.
  const deskTop = H * 0.47;
  const desk = ctx.createLinearGradient(0, deskTop, 0, H);
  desk.addColorStop(0, '#6b3e2a');
  desk.addColorStop(0.08, '#4a2a1e');
  desk.addColorStop(1, '#2a1712');
  ctx.fillStyle = desk;
  ctx.fillRect(0, deskTop, W, H - deskTop);
  // Wood grain.
  ctx.strokeStyle = 'rgba(255,200,160,0.05)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 40; i++) {
    const y = deskTop + 10 + rand() * (H - deskTop);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(W * 0.3, y + rand() * 8 - 4, W * 0.7, y + rand() * 8 - 4, W, y + rand() * 6 - 3);
    ctx.stroke();
  }
  // Planks: three boards with dark seams and a slightly different tone each, so
  // the lower half reads as a real walnut desk, not a flat brown field.
  const planks = 3;
  for (let p = 0; p < planks; p++) {
    const y0 = deskTop + ((H - deskTop) * p) / planks;
    const y1 = deskTop + ((H - deskTop) * (p + 1)) / planks;
    ctx.fillStyle = p % 2 ? 'rgba(255,190,140,0.025)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(0, y0, W, y1 - y0);
    if (p > 0) {
      ctx.fillStyle = 'rgba(15,6,4,0.45)';
      ctx.fillRect(0, y0 - 1, W, 1.5);
      ctx.fillStyle = 'rgba(255,200,160,0.07)';
      ctx.fillRect(0, y0 + 0.5, W, 1);
    }
    // A knot or two per plank.
    for (let q = 0; q < 2; q++) {
      const kx = rand() * W;
      const ky = y0 + (y1 - y0) * (0.3 + rand() * 0.4);
      const kr = 6 + rand() * 10;
      ctx.strokeStyle = 'rgba(20,8,5,0.16)';
      ctx.lineWidth = 1;
      for (let ring = 0; ring < 4; ring++) {
        ctx.beginPath();
        ctx.ellipse(kx, ky, kr + ring * 5, (kr + ring * 5) * 0.32, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
  // Varnish: a soft sheen across the desk where the window light lands.
  const sheen = ctx.createLinearGradient(0, deskTop, W, H);
  sheen.addColorStop(0, 'rgba(255,225,190,0)');
  sheen.addColorStop(0.42, 'rgba(255,225,190,0.07)');
  sheen.addColorStop(0.5, 'rgba(255,225,190,0.02)');
  sheen.addColorStop(1, 'rgba(255,225,190,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, deskTop, W, H - deskTop);
  // Desk front edge: a lit bevel with a brass inlay under it.
  ctx.fillStyle = 'rgba(255,210,170,0.3)';
  ctx.fillRect(0, deskTop, W, 2);
  ctx.fillStyle = 'rgba(217,178,106,0.35)';
  ctx.fillRect(0, deskTop + 5, W, 1);
  // Window light pooled on the desk.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const pool = ctx.createRadialGradient(W * 0.55, deskTop + H * 0.1, 0, W * 0.55, deskTop + H * 0.1, W * 0.7);
  pool.addColorStop(0, 'rgba(255,190,130,0.18)');
  pool.addColorStop(1, 'rgba(255,190,130,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(0, deskTop, W, H - deskTop);
  ctx.restore();

  // Chapter light over the whole room, then the lamp, which matters most at night.
  if (mood.tint) {
    ctx.fillStyle = mood.tint;
    ctx.fillRect(0, 0, W, H);
  }
  if (mood.night || mood.rain) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const lamp = ctx.createRadialGradient(W * 0.82, H * 0.08, 0, W * 0.82, H * 0.08, W * 0.75);
    lamp.addColorStop(0, `rgba(255,190,110,${mood.night ? 0.42 : 0.22})`);
    lamp.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = lamp;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  // Vignette.
  const vig = ctx.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.3, W / 2, H * 0.5, Math.max(W, H) * 0.8);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(30,12,10,0.55)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
  return { deskTop };
}

// Depth of field for the room behind the bottles: a downscale and upscale pass,
// which blurs the same way on every browser.
function softenRoom(ctx, canvas, W, H, dpr) {
  const f = 3;
  const small = document.createElement('canvas');
  small.width = Math.ceil((W * dpr) / f);
  small.height = Math.ceil((H * dpr) / f);
  const s = small.getContext('2d');
  s.imageSmoothingQuality = 'high';
  s.drawImage(canvas, 0, 0, small.width, small.height);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(small, 0, 0, canvas.width, canvas.height);
  ctx.restore();
}

// The memory pictures of Rose Bay Stories hang below the perfume shelf.
function drawFrames(ctx, W, H, frames) {
  const w = Math.min(W * 0.098, H * 0.044);
  const h = (w * 140) / 120;
  ctx.save();
  frames.forEach((im, k) => {
    if (!im) return;
    const x = W * 0.655 + k * W * 0.122 - w / 2;
    const y = H * 0.266 + (k === 1 ? H * 0.006 : 0);
    ctx.fillStyle = 'rgba(60,25,15,0.3)';
    ctx.fillRect(x - 1, y + 2, w + 5, h + 4);
    ctx.fillStyle = '#b98a44';
    ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
    ctx.fillStyle = '#f7e3ae';
    ctx.fillRect(x - 3, y - 3, w + 6, 1.2);
    ctx.fillRect(x - 3, y - 3, 1.2, h + 6);
    ctx.fillStyle = '#fff8ea';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.drawImage(im, x, y, w, h);
  });
  ctx.restore();
}

export const WINDOW_SHELF = 0.277; // share of the screen height: above the tallest bottles of the board
function drawWindowRow(ctx, wx, ww, y, row, H) {
  const u = Math.min(ww / 5.2, (H * 0.088) / 1.6);
  windowGlass(ctx, wx, ww, y, () => row.forEach((o, i) => {
    if (o) ctx.drawImage(o.im, wx + ww / 2 + (i - 2) * u - (o.w * u) / 2, y - o.h * u * 0.985, o.w * u, o.h * u);
  }));
}
function drawWindowShelf(ctx, wx, ww, y, images, H) {
  const h = Math.min(H * 0.088, (ww / 3) * 1.3);
  const w = (h * 160) / 212;
  windowGlass(ctx, wx, ww, y, () => images.forEach((im, k) => {
    const cx = wx + ww * (images.length === 1 ? 0.5 : images.length === 2 ? 0.32 + k * 0.36 : 0.2 + k * 0.3);
    ctx.drawImage(im, cx - w / 2, y - h * 0.975, w, h);
  }));
}
function windowGlass(ctx, wx, ww, y, objects) {
  ctx.save();
  // brackets, then a pane of glass with a lit front edge
  ctx.fillStyle = '#b98a44';
  for (const x of [wx + ww * 0.07, wx + ww * 0.93]) ctx.fillRect(x - 1.5, y, 3, 9);
  const g = ctx.createLinearGradient(wx, 0, wx + ww, 0);
  g.addColorStop(0, 'rgba(255,255,255,0.75)');
  g.addColorStop(0.5, 'rgba(214,240,240,0.6)');
  g.addColorStop(1, 'rgba(255,255,255,0.8)');
  objects();
  ctx.fillStyle = g;
  ctx.fillRect(wx + 1, y, ww - 2, 3.5);
  ctx.fillStyle = 'rgba(70,40,30,0.28)';
  ctx.fillRect(wx + 1, y + 3.5, ww - 2, 2);
  ctx.restore();
}

// The perfumes the player has finished, in focus on the middle shelf: visible
// progress in the room itself. Unfinished ones are pale outlines waiting.
// A bouquet in a small vase on the window sill: a few stems, round blooms in two
// tones of the flower, and a soft highlight on the glass.
function drawBouquet(ctx, x, y, s, f, seed) {
  const r = rng(91 + seed * 7);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  // Stems.
  ctx.strokeStyle = '#5e8a4f';
  ctx.lineWidth = 1.4;
  const heads = [];
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i - 2.5) * 0.24 + (r() - 0.5) * 0.12;
    const len = 20 + r() * 9;
    const hx = Math.cos(a) * len;
    const hy = -14 + Math.sin(a) * len;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.quadraticCurveTo(hx * 0.4, -16 + hy * 0.3, hx, hy);
    ctx.stroke();
    heads.push([hx, hy, i]);
  }
  // Leaves.
  ctx.fillStyle = '#6f9a5c';
  for (const d of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(d * 6, -16, 6, 2.4, d * -0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Blooms, back to front.
  for (const [hx, hy, i] of heads) {
    const rad = 3.6 + (i % 3) * 0.7;
    ctx.fillStyle = i % 2 ? f.petal : f.deep;
    ctx.beginPath();
    ctx.arc(hx, hy, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(hx - rad * 0.3, hy - rad * 0.3, rad * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  // Vase.
  ctx.fillStyle = f.vase;
  ctx.beginPath();
  ctx.moveTo(-5, -14);
  ctx.lineTo(5, -14);
  ctx.quadraticCurveTo(8, -6, 6, 0);
  ctx.lineTo(-6, 0);
  ctx.quadraticCurveTo(-8, -6, -5, -14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(80,50,30,0.35)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(-3.5, -11, 1.4, 8);
  ctx.restore();
}

function drawDisplay(ctx, x0, w, sy, display) {
  const n = display.length;
  const slot = w / n;
  display.forEach((d, k) => {
    const cx = x0 + slot * (k + 0.5);
    const bw = Math.min(20, slot * 0.7);
    const bh = bw * 1.35;
    const top = sy - bh;
    ctx.save();
    if (d.done) {
      const glow = ctx.createRadialGradient(cx, top + bh * 0.55, 0, cx, top + bh * 0.55, bw * 1.6);
      glow.addColorStop(0, 'rgba(255,230,170,0.55)');
      glow.addColorStop(1, 'rgba(255,230,170,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - bw * 2, top - bw, bw * 4, bh + bw * 2);
    }
    // Body.
    ctx.beginPath();
    ctx.roundRect(cx - bw / 2, top + bh * 0.28, bw, bh * 0.72, [bw * 0.35, bw * 0.35, 4, 4]);
    if (d.done) {
      const g = ctx.createLinearGradient(cx - bw / 2, 0, cx + bw / 2, 0);
      g.addColorStop(0, d.color);
      g.addColorStop(0.5, '#ffffff');
      g.addColorStop(0.62, d.color);
      g.addColorStop(1, d.color);
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = g;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.setLineDash([2, 2]);
    }
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.setLineDash([]);
    // Gold collar and a gem stopper in the perfume's colour.
    ctx.fillStyle = d.done ? '#d9b26a' : 'rgba(217,178,106,0.35)';
    ctx.fillRect(cx - bw * 0.22, top + bh * 0.18, bw * 0.44, bh * 0.1);
    ctx.beginPath();
    ctx.moveTo(cx, top);
    ctx.lineTo(cx + bw * 0.28, top + bh * 0.09);
    ctx.lineTo(cx + bw * 0.2, top + bh * 0.18);
    ctx.lineTo(cx - bw * 0.2, top + bh * 0.18);
    ctx.lineTo(cx - bw * 0.28, top + bh * 0.09);
    ctx.closePath();
    ctx.fillStyle = d.done ? d.color : 'rgba(255,255,255,0.18)';
    ctx.fill();
    ctx.restore();
  });
}

// ---------- Shop styles (decor.js) ----------
function drawWallpaper(ctx, W, H, kind) {
  ctx.save();
  if (kind === 'stripes') {
    ctx.fillStyle = 'rgba(217,239,233,.86)';
    ctx.fillRect(0,0,W,H);
    for (let x=0; x<W; x+=36) {
      ctx.fillStyle = 'rgba(43,114,147,.62)';
      ctx.fillRect(x,0,16,H);
      ctx.fillStyle = '#6295a6';
      ctx.fillRect(x+20,0,1,H);
      ctx.fillRect(x+31,0,1,H);
    }
  } else {
    ctx.fillStyle = 'rgba(230,144,158,.64)';
    ctx.fillRect(0,0,W,H);
    for (let row=0,y=8; y<H+18; row++,y+=36) {
      for(let x=row%2 ? 24 : 0;x<W+24;x+=48) {
        ctx.save();
        ctx.translate(x,y);
        ctx.rotate(row%2 ? .28 : -.28);
        for (const side of [-1,1]) {
          ctx.fillStyle = '#93605f';
          ctx.beginPath();
          ctx.ellipse(side*10,7,6,2.5,-side*.65,0,Math.PI*2);
          ctx.fill();
        }
        for(let i=0;i<6;i++){
          ctx.rotate(Math.PI/3);
          ctx.fillStyle = '#b85370';
          ctx.beginPath();
          ctx.ellipse(0,-5,4,5,0,0,Math.PI*2);
          ctx.fill();
        }
        ctx.fillStyle='#ffddba';
        ctx.beginPath();ctx.arc(0,0,3,0,Math.PI*2);ctx.fill();
        ctx.restore();
      }
    }
  }
  ctx.restore();
}

function drawCurtains(ctx, wx, wy, ww, wh, kind) {
  const rose = kind === 'rose';
  const top = wy - 16;
  const bottom = wy + wh + 26;
  const tie = wy + wh * 0.62;
  ctx.save();
  // Brass rod with finials.
  const rod = ctx.createLinearGradient(0, top - 3, 0, top + 3);
  rod.addColorStop(0, '#f6dc98');
  rod.addColorStop(1, '#8c6427');
  ctx.fillStyle = rod;
  ctx.fillRect(wx - 30, top - 2, ww + 60, 5);
  [wx - 32, wx + ww + 32].forEach((x) => {
    ctx.beginPath();
    ctx.arc(x, top + 0.5, 5, 0, Math.PI * 2);
    ctx.fill();
  });
  const panel = (x0, x1, side) => {
    // side -1 = left panel (gathers to the left), 1 = right panel.
    const outer = side < 0 ? x0 : x1;
    const inner = side < 0 ? x1 : x0;
    const waist = outer + (inner - outer) * 0.35;
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    const c = rose ? ['#c75a72', '#8e2a44', '#b44860', '#7a2038'] : ['rgba(214,232,240,.92)', 'rgba(160,192,210,.85)', 'rgba(205,226,236,.9)', 'rgba(140,175,196,.85)'];
    c.forEach((col, i) => g.addColorStop(i / (c.length - 1), col));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(outer, top);
    ctx.lineTo(inner, top);
    ctx.bezierCurveTo(inner, top + (tie - top) * 0.5, waist, tie - 20, waist, tie);
    ctx.bezierCurveTo(waist, tie + 20, inner + side * 6, bottom - 30, inner + side * 10, bottom);
    ctx.lineTo(outer, bottom);
    ctx.closePath();
    ctx.fill();
    // Folds.
    ctx.strokeStyle = rose ? 'rgba(60,10,20,0.28)' : 'rgba(80,110,130,0.22)';
    ctx.lineWidth = 1.2;
    for (let k = 1; k <= 3; k++) {
      const t = k / 4;
      const xt = outer + (inner - outer) * t;
      const xw = outer + (waist - outer) * t;
      ctx.beginPath();
      ctx.moveTo(xt, top + 3);
      ctx.quadraticCurveTo(xw, tie - 10, xw, tie);
      ctx.quadraticCurveTo(xw, tie + 30, outer + (inner + side * 10 - outer) * t, bottom - 2);
      ctx.stroke();
    }
    // Gold tie-back.
    ctx.fillStyle = '#e2b866';
    ctx.beginPath();
    ctx.ellipse((outer + waist) / 2, tie, Math.abs(waist - outer) / 2 + 3, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(waist, tie + 7, 3, 0, Math.PI * 2);
    ctx.fill();
  };
  const pw = ww * 0.22;
  panel(wx - 26, wx - 26 + pw, -1);
  panel(wx + ww + 26 - pw, wx + ww + 26, 1);
  // Rose velvet gets a pelmet with a scalloped hem.
  if (rose) {
    ctx.fillStyle = '#8e2a44';
    ctx.beginPath();
    ctx.moveTo(wx - 30, top - 4);
    ctx.lineTo(wx + ww + 30, top - 4);
    ctx.lineTo(wx + ww + 30, top + 12);
    const n = 8;
    const sw = (ww + 60) / n;
    for (let k = n; k > 0; k--) ctx.quadraticCurveTo(wx - 30 + (k - 0.5) * sw, top + 24, wx - 30 + (k - 1) * sw, top + 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e2b866';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

function drawPlant(ctx, x, y, s, kind) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (kind === 'lemon') {
    // Terracotta pot, a slim trunk and a round crown with lemons.
    ctx.fillStyle = '#b8643f';
    ctx.beginPath();
    ctx.moveTo(-11, -16);
    ctx.lineTo(11, -16);
    ctx.lineTo(8, 0);
    ctx.lineTo(-8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d07a52';
    ctx.fillRect(-13, -19, 26, 4);
    ctx.strokeStyle = '#6b4a2e';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(0, -40);
    ctx.stroke();
    const leaves = [[0, -56, 17], [-12, -48, 11], [12, -49, 12], [-6, -64, 10], [8, -63, 10]];
    leaves.forEach(([lx, ly, r], i) => {
      ctx.fillStyle = i % 2 ? '#3f7a3a' : '#4f9145';
      ctx.beginPath();
      ctx.arc(lx, ly, r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = '#f4d23f';
    [[-9, -52], [7, -58], [11, -45], [-3, -44], [-12, -60]].forEach(([lx, ly]) => {
      ctx.beginPath();
      ctx.ellipse(lx, ly, 3.4, 2.8, 0.4, 0, Math.PI * 2);
      ctx.fill();
    });
  } else {
    // White ceramic pot, broad leaves and an arching stem of blooms.
    ctx.fillStyle = '#f4efe8';
    ctx.beginPath();
    ctx.roundRect(-10, -15, 20, 15, 3);
    ctx.fill();
    ctx.fillStyle = '#3e6e43';
    [[-1, 0.5], [1, -0.5]].forEach(([d, r]) => {
      ctx.beginPath();
      ctx.ellipse(d * 9, -18, 11, 4, r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.strokeStyle = '#5f7a3c';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.bezierCurveTo(-2, -60, 18, -66, 26, -50);
    ctx.stroke();
    [[2, -48], [8, -58], [16, -61], [23, -56], [27, -47]].forEach(([fx, fy], i) => {
      ctx.save();
      ctx.translate(fx, fy);
      ctx.fillStyle = '#fffaf6';
      for (let a = 0; a < 5; a++) {
        ctx.rotate((Math.PI * 2) / 5);
        ctx.beginPath();
        ctx.ellipse(0, -3.4, 2.6, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = i % 2 ? '#e07a9c' : '#d65a82';
      ctx.beginPath();
      ctx.arc(0, 0, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }
  ctx.restore();
}

function drawLights(ctx, W, H, kind) {
  ctx.save();
  if (kind === 'lanterns') {
    // A string of warm paper lanterns across the top right of the room.
    const x0 = W * 0.5;
    const x1 = W * 1.02;
    const y0 = H * 0.02;
    const sag = H * 0.05;
    ctx.strokeStyle = 'rgba(70,45,30,0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, y0 + sag * 2, x1, y0);
    ctx.stroke();
    const cols = ['#f6b26b', '#f3d27a', '#ef8f7a', '#f6c27a', '#f3a56b'];
    for (let k = 0; k < 5; k++) {
      const t = (k + 0.5) / 5;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + sag * 2 * 2 * t * (1 - t) + 8;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, 40);
      glow.addColorStop(0, 'rgba(255,200,130,0.45)');
      glow.addColorStop(1, 'rgba(255,200,130,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 40, y - 40, 80, 80);
      const g = ctx.createRadialGradient(x - 3, y - 3, 1, x, y, 10);
      g.addColorStop(0, '#fff3d6');
      g.addColorStop(1, cols[k]);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, y, 8.5, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(140,80,40,0.35)';
      ctx.beginPath();
      ctx.ellipse(x, y, 4, 10, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#6b4a2e';
      ctx.fillRect(x - 3, y - 12, 6, 2.5);
    }
  } else {
    // A small crystal chandelier: a gold ring, candle flames and hanging drops.
    const cx = W * 0.8;
    const cy = H * 0.085;
    ctx.translate(cx, cy);
    ctx.scale(1.45, 1.45);
    ctx.translate(-cx, -cy);
    ctx.strokeStyle = '#5a4030';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, cy - 10);
    ctx.stroke();
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, 110);
    glow.addColorStop(0, 'rgba(255,220,160,0.7)');
    glow.addColorStop(1, 'rgba(255,220,160,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 110, cy - 110, 220, 220);
    ctx.strokeStyle = '#e8c477';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 26, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy - 10);
    ctx.lineTo(cx, cy + 8);
    ctx.stroke();
    for (let k = -2; k <= 2; k++) {
      const x = cx + k * 12;
      const y = cy - 2 + Math.abs(k) * -1;
      ctx.fillStyle = '#fff6e4';
      ctx.fillRect(x - 1.5, y - 8, 3, 7);
      ctx.fillStyle = '#ffd27a';
      ctx.beginPath();
      ctx.ellipse(x, y - 11, 2, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let k = -3; k <= 3; k++) {
      const x = cx + k * 8;
      const y = cy + 8 + (3 - Math.abs(k)) * 3;
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x, cy + 4);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.fillStyle = 'rgba(235,245,255,0.95)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 2.4, y + 4);
      ctx.lineTo(x, y + 8);
      ctx.lineTo(x - 2.4, y + 4);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawSign(ctx, wx, wy, ww, wh, kind, night) {
  const cx = wx + ww / 2;
  const fs = Math.max(20, ww * 0.25);
  ctx.save();
  ctx.globalAlpha = 0.72;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const y1 = wy + wh * 0.4;
  const y2 = y1 + fs * 0.95;
  if (kind === 'gold') {
    ctx.save();
    ctx.globalAlpha = .92;
    ctx.fillStyle = '#263f49';
    ctx.strokeStyle = '#e4b765';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, (y1+y2)/2+fs*.13, ww*.47, fs*1.24, 0, 0, Math.PI*2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  ctx.font = `italic 600 ${fs * 0.5}px "Cormorant Garamond", Georgia, serif`;
  const fill = (y, text, size) => {
    ctx.font = `italic 700 ${size}px "Cormorant Garamond", Georgia, serif`;
    if (kind === 'gold') {
      const g = ctx.createLinearGradient(0, y - size / 2, 0, y + size / 2);
      g.addColorStop(0, '#fff3c4');
      g.addColorStop(0.5, '#e8b552');
      g.addColorStop(1, '#a86d22');
      ctx.lineWidth = size * 0.16;
      ctx.strokeStyle = 'rgba(60,28,8,0.85)';
      ctx.strokeText(text, cx, y);
      ctx.fillStyle = g;
    } else {
      ctx.lineWidth = size * 0.12;
      ctx.strokeStyle = 'rgba(40,60,80,0.55)';
      ctx.strokeText(text, cx, y);
      ctx.fillStyle = night ? 'rgba(255,248,236,0.92)' : 'rgba(255,252,246,0.95)';
    }
    ctx.fillText(text, cx, y);
    ctx.shadowBlur = 0;
  };
  fill(y1, 'Maison', fs * 0.55);
  fill(y2, 'Celeste', fs);
  // A small flourish under the name.
  ctx.strokeStyle = kind === 'gold' ? '#e8b552' : 'rgba(255,252,246,0.9)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - fs * 1.4, y2 + fs * 0.6);
  ctx.quadraticCurveTo(cx, y2 + fs * 0.9, cx + fs * 1.4, y2 + fs * 0.6);
  ctx.stroke();
  ctx.restore();
}
