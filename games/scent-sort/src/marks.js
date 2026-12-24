// The mark of each ingredient: a small picture that stays readable at 10 px, so nobody
// has to tell two colors apart. The same mark is on the liquid, the wax seal, the recipe
// flacon, the tag of a finished bottle and everywhere the interface shows a color.
// 0 to 11 belong to the essences in theme.js, the others only to Signature Recipes.
export const MARK_NAMES = ['rose', 'drop', 'leaf', 'heart leaf', 'blossom', 'iris', 'citrus slice', 'round bud', 'crescent', 'waves', 'crossed pods', 'wood block', 'diamond', 'honeycomb', 'fern', 'beam'];
const TAU = Math.PI * 2;

// The outline of a mark around 0,0 with radius r. Filled even-odd.
export function markPath(ctx, m, r) {
  const poly = (n, rot, rr) => {
    for (let k = 0; k < n; k++) ctx[k ? 'lineTo' : 'moveTo'](Math.cos(rot + (k / n) * TAU) * rr, Math.sin(rot + (k / n) * TAU) * rr);
    ctx.closePath();
  };
  ctx.beginPath();
  switch (m % 16) {
    case 0: { // rose: five round petals and an open middle
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + (k / 5) * TAU;
        const q = TAU / 10;
        if (!k) ctx.moveTo(Math.cos(a - q) * r * 0.62, Math.sin(a - q) * r * 0.62);
        ctx.bezierCurveTo(Math.cos(a - q * 0.9) * r * 1.35, Math.sin(a - q * 0.9) * r * 1.35, Math.cos(a + q * 0.9) * r * 1.35, Math.sin(a + q * 0.9) * r * 1.35, Math.cos(a + q) * r * 0.62, Math.sin(a + q) * r * 0.62);
      }
      ctx.closePath();
      ctx.moveTo(r * 0.27, 0);
      ctx.arc(0, 0, r * 0.27, 0, TAU);
      break;
    }
    case 1: ctx.moveTo(0, -r * 1.05); ctx.bezierCurveTo(r * 0.3, -r * 0.35, r * 0.8, 0, r * 0.75, r * 0.4); ctx.bezierCurveTo(r * 0.68, r * 1.15, -r * 0.68, r * 1.15, -r * 0.75, r * 0.4); ctx.bezierCurveTo(-r * 0.8, 0, -r * 0.3, -r * 0.35, 0, -r * 1.05); break; // drop
    case 2: ctx.moveTo(-r * 0.85, r * 0.85); ctx.bezierCurveTo(-r * 1.05, -r * 0.55, r * 0.1, -r * 1.05, r, -r * 0.95); ctx.bezierCurveTo(r * 1.05, -r * 0.1, r * 0.5, r * 1.05, -r * 0.85, r * 0.85); ctx.moveTo(-r * 0.45, r * 0.5); ctx.lineTo(r * 0.5, -r * 0.42); ctx.lineTo(-r * 0.28, r * 0.6); ctx.closePath(); break; // leaf
    case 3: ctx.moveTo(0, r); ctx.bezierCurveTo(-r * 1.45, -r * 0.1, -r * 0.6, -r * 1.25, 0, -r * 0.42); ctx.bezierCurveTo(r * 0.6, -r * 1.25, r * 1.45, -r * 0.1, 0, r); break; // heart
    case 4: for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k / 10) * TAU; const q = k % 2 ? r * 0.46 : r * 1.08; ctx[k ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath(); break; // star
    case 5: ctx.moveTo(-r * 0.95, -r * 0.75); ctx.lineTo(-r * 0.42, -r * 0.12); ctx.lineTo(0, -r * 1.05); ctx.lineTo(r * 0.42, -r * 0.12); ctx.lineTo(r * 0.95, -r * 0.75); ctx.lineTo(r * 0.6, r * 0.85); ctx.lineTo(-r * 0.6, r * 0.85); ctx.closePath(); break; // iris: three petals up
    case 6: { // citrus slice: half a wheel with its segments cut out
      ctx.moveTo(-r * 1.05, -r * 0.45);
      ctx.lineTo(r * 1.05, -r * 0.45);
      ctx.arc(0, -r * 0.45, r * 1.05, 0, Math.PI);
      for (const [p, q] of [[0.12, 0.42], [0.58, 0.88]]) {
        ctx.moveTo(Math.cos((p + q) * Math.PI / 2) * r * 0.25, -r * 0.45 + Math.sin((p + q) * Math.PI / 2) * r * 0.25);
        ctx.arc(0, -r * 0.45, r * 0.74, p * Math.PI, q * Math.PI);
        ctx.closePath();
      }
      break;
    }
    case 7: ctx.arc(0, 0, r * 0.86, 0, TAU); break; // round bud
    case 8: ctx.arc(-r * 0.05, 0, r * 0.98, Math.PI * 0.32, Math.PI * 1.68); ctx.quadraticCurveTo(-r * 0.55, 0, r * 0.48, r * 0.83); break; // crescent
    case 9: // two waves
      for (const y of [-r * 0.42, r * 0.42]) {
        const t = r * 0.27;
        ctx.moveTo(-r * 1.1, y);
        ctx.bezierCurveTo(-r * 0.55, y - r * 0.75, -r * 0.35, y + r * 0.2, 0, y);
        ctx.bezierCurveTo(r * 0.35, y - r * 0.75, r * 0.6, y + r * 0.1, r * 1.1, y - r * 0.12);
        ctx.lineTo(r * 1.1, y + t);
        ctx.bezierCurveTo(r * 0.6, y + r * 0.1 + t * 1.4, r * 0.35, y - r * 0.75 + t * 1.8, 0, y + t * 1.3);
        ctx.bezierCurveTo(-r * 0.35, y + r * 0.2 + t * 1.3, -r * 0.55, y - r * 0.75 + t * 1.8, -r * 1.1, y + t);
        ctx.closePath();
      }
      break;
    case 10: { const t = r * 0.3; const e = r * 0.92; ctx.moveTo(-e, -e + t); ctx.lineTo(-e + t, -e); ctx.lineTo(0, -t); ctx.lineTo(e - t, -e); ctx.lineTo(e, -e + t); ctx.lineTo(t, 0); ctx.lineTo(e, e - t); ctx.lineTo(e - t, e); ctx.lineTo(0, t); ctx.lineTo(-e + t, e); ctx.lineTo(-e, e - t); ctx.lineTo(-t, 0); ctx.closePath(); break; } // crossed pods
    case 11: ctx.rect(-r * 0.82, -r * 0.82, r * 1.64, r * 1.64); ctx.rect(-r * 0.45, -r * 0.14, r * 0.9, r * 0.28); break; // wood block
    case 12: poly(4, -Math.PI / 2, r * 1.08); break; // diamond
    case 13: poly(6, 0, r); break; // honeycomb
    case 14: for (const y of [-r * 0.68, r * 0.18]) { ctx.moveTo(-r, y + r * 0.35); ctx.lineTo(0, y - r * 0.4); ctx.lineTo(r, y + r * 0.35); ctx.lineTo(r, y + r * 0.78); ctx.lineTo(0, y + r * 0.05); ctx.lineTo(-r, y + r * 0.78); ctx.closePath(); } break; // fern
    default: poly(3, -Math.PI / 2, r * 1.08); // beam
  }
}

const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const dark = new Map();
// Light liquids carry a dark mark, dark liquids a light one.
export const inkOn = (hex) => { if (!dark.has(hex)) dark.set(hex, lum(hex) > 0.32); return dark.get(hex) ? ['#3a1d12', 'rgba(255,255,255,0.6)'] : ['#fffaf2', 'rgba(35,12,14,0.6)']; };

export function drawGlyph(ctx, m, x, y, r, hex = '#000000', strong = false) {
  const [fill, edge] = inkOn(hex);
  ctx.save();
  ctx.translate(x, y);
  markPath(ctx, m, r);
  ctx.lineJoin = 'round';
  ctx.lineWidth = strong ? Math.max(2.4, r * 0.4) : Math.max(1.2, r * 0.22);
  ctx.strokeStyle = strong ? edge.replace('0.6', '0.95') : edge;
  ctx.stroke();
  ctx.fillStyle = fill;
  ctx.fill('evenodd');
  ctx.restore();
}

const urls = new Map();
// The mark as a picture for the page: url(...) for a CSS variable.
export function markUrl(m, hex) {
  const key = m + hex;
  if (!urls.has(key)) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    drawGlyph(c.getContext('2d'), m, 32, 32, 24, hex);
    urls.set(key, `url(${c.toDataURL()})`);
  }
  return urls.get(key);
}
