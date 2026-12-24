// The Boutique Window: twelve small arranging puzzles and a free display.
// Rules and content only (window-ui.js is the screen, window-art.js the drawings).
//
// An arrangement is a map from object to place: { sea: [x, y, turned] }.
// Window shelf and hanging shelf use x only; the gift box uses all three.
// test/window.test.js finds every solution of every puzzle.

// w, h: size in gift box cells. weight: brass weights shown under the object.
export const ITEMS = [
  { id: 'sea', name: 'Sea bottle', w: 1, h: 2, shape: 'tall', color: 'blue', fam: 'fresh', weight: 2, glass: true },
  { id: 'rose', name: 'Rose flacon', w: 1, h: 1, shape: 'round', color: 'pink', fam: 'floral', weight: 1, glass: true },
  { id: 'honey', name: 'Honey pot', w: 1, h: 1, shape: 'round', color: 'gold', fam: 'sweet', weight: 2 },
  { id: 'book', name: 'Old books', w: 2, h: 1, shape: 'flat', color: 'green', fam: 'woody', weight: 3 },
  { id: 'amber', name: 'Amber flask', w: 1, h: 2, shape: 'tall', color: 'gold', fam: 'warm', weight: 3, glass: true },
  { id: 'shell', name: 'Sea shell', w: 1, h: 1, shape: 'round', color: 'blue', fam: 'fresh', weight: 1 },
  { id: 'vase', name: 'Tea roses', w: 1, h: 2, shape: 'tall', color: 'pink', fam: 'floral', weight: 2, glass: true },
  { id: 'moss', name: 'Moss dome', w: 1, h: 1, shape: 'round', color: 'green', fam: 'woody', weight: 2, glass: true },
  { id: 'pastry', name: 'Pastry box', w: 2, h: 1, shape: 'flat', color: 'gold', fam: 'sweet', weight: 1 },
  { id: 'pear', name: 'Pear jar', w: 1, h: 2, shape: 'tall', color: 'green', fam: 'sweet', weight: 3, glass: true },
  { id: 'soap', name: 'Sea soap', w: 2, h: 1, shape: 'flat', color: 'blue', fam: 'fresh', weight: 2 },
  { id: 'tin', name: 'Violet tin', w: 1, h: 1, shape: 'round', color: 'pink', fam: 'sweet', weight: 1 },
  { id: 'lantern', name: 'Lantern', w: 1, h: 2, shape: 'tall', color: 'gold', fam: 'warm', weight: 3, glass: true },
  { id: 'candle', name: 'Rose candle', w: 1, h: 2, shape: 'tall', color: 'pink', fam: 'warm', weight: 1 },
  { id: 'hatbox', name: 'Hat box', w: 2, h: 2, shape: 'round', color: 'pink', fam: 'floral', weight: 4 },
  { id: 'boat', name: 'Cedar boat', w: 2, h: 2, shape: 'tall', color: 'blue', fam: 'woody', weight: 3 },
];
export const item = (id) => ITEMS.find((i) => i.id === id);
export const START = ['sea', 'rose', 'honey', 'book'];
export const SLOTS = 5; // places in the shop window
export const BEAM = [-3, -2, -1, 1, 2, 3]; // places on the hanging shelf, from its cord

export const KINDS = [
  { id: 'balance', name: 'Balance', tell: 'Set everything on the hanging shelf so that it hangs level.' },
  { id: 'brief', name: 'Boutique brief', tell: 'Arrange the window the way a customer asks.' },
  { id: 'gift', name: 'Presentation', tell: 'Fit a whole gift into one box.' },
];
// gift: the object this puzzle adds to the free display.
export const PUZZLES = [
  { id: 'b1', kind: 'balance', title: 'Two old friends', items: ['amber', 'shell'], fixed: {}, gift: 'shell', hint: 'A light object far from the cord can hold up a heavy one close to it.' },
  { id: 'b2', kind: 'balance', title: 'Three for tea', items: ['honey', 'rose', 'book'], fixed: {}, gift: 'pastry', hint: 'Give the heaviest object a side of its own.' },
  { id: 'b3', kind: 'balance', title: 'Stubborn lantern', items: ['vase', 'shell', 'moss'], fixed: { lantern: 5 }, gift: 'lantern', hint: 'The lantern is heavy and far out. It needs nearly everybody on the other side.' },
  { id: 'b4', kind: 'balance', title: 'A full shelf', items: ['pear', 'soap', 'tin', 'candle'], fixed: { hatbox: 1 }, gift: 'hatbox', hint: 'Start with the pear jar, across from the hat box.' },

  { id: 'w1', kind: 'brief', who: 'marin', after: 10, title: 'Seen from the boat', text: 'I look at your window from the water, so make it easy to read.', items: ['sea', 'amber', 'honey', 'shell', 'rose'], gift: 'soap',
    rules: [['ends', 'shape:tall', 'Something tall at both ends'], ['apart', 'color', 'No two neighbors of the same color']], hint: 'Only two objects are tall. Place those first.' },
  { id: 'w2', kind: 'brief', who: 'fia', after: 14, title: 'A sweet corner', text: 'People should feel hungry before they know why.', items: ['honey', 'pastry', 'vase', 'moss', 'soap', 'tin'], gift: 'tin',
    rules: [['together', 'fam:sweet', 'Three sweet things, side by side'], ['mid', 'color:gold', 'Something gold in the middle'], ['apart', 'shape', 'No two neighbors of the same shape']], hint: 'The sweet things are the honey, the pastries and the violets. All three are needed.' },
  { id: 'w3', kind: 'brief', who: 'vito', after: 21, title: 'Tidy as a mailbag', text: 'Left like right, right like left. That is how I sort the letters.', items: ['sea', 'candle', 'book', 'soap', 'moss', 'tin', 'amber'], gift: 'candle',
    rules: [['mirror', 'shape', 'The left side mirrors the right in shape'], ['all', 'color', 'All four colors in the window'], ['mid', 'shape:round', 'Something round in the middle'], ['ends', 'shape:flat', 'Something flat at both ends']], hint: 'The round object in the middle has no partner. The other four come in pairs.' },
  { id: 'w4', kind: 'brief', who: 'ambrose', after: 31, title: 'A light in the middle', text: 'A window is a small lighthouse. Treat it like one.', items: ['lantern', 'amber', 'vase', 'boat', 'shell', 'pear', 'rose', 'book'], gift: 'boat',
    rules: [['mid', 'fam:warm', 'A warm scent in the middle'], ['differ', 'fam', 'Five different scent families'], ['next', 'id:boat', 'color:blue', 'The boat beside something blue'], ['apart', 'shape', 'No two neighbors of the same shape']], hint: 'The boat brings the woody scent, so the old books can stay behind.' },

  { id: 'g1', kind: 'gift', title: 'A small thank you', cols: 3, rows: 2, items: ['sea', 'book', 'honey', 'rose'], gift: 'amber', hint: 'Turn the bottle or stand it at one side. The books like an edge.' },
  { id: 'g2', kind: 'gift', title: 'For the hat lady', cols: 4, rows: 3, items: ['hatbox', 'amber', 'pastry', 'sea', 'tin', 'shell'], gift: 'vase', hint: 'Put the hat box into a corner. Everything else fits around it.' },
  { id: 'g3', kind: 'gift', title: 'Handle with care', cols: 4, rows: 3, blocked: [[3, 0]], items: ['vase', 'pear', 'soap', 'book', 'moss', 'honey', 'tin'], gift: 'moss',
    rules: [['apart', 'glass', 'Glass may not touch glass']], hint: 'The roses, the pear jar and the moss dome are glass. Keep something soft between them.' },
  { id: 'g4', kind: 'gift', title: 'The harbor hamper', cols: 5, rows: 3, blocked: [[2, 1]], items: ['boat', 'lantern', 'sea', 'candle', 'pastry', 'rose', 'shell'], gift: 'pear',
    rules: [['apart', 'glass', 'Glass may not touch glass'], ['stand', 'lantern', 'The lantern stands upright']], hint: 'The card in the middle also keeps glass apart.' },
];
export const puzzle = (id) => PUZZLES.find((p) => p.id === id);

// ---------- rules ----------
const is = (id, tag) => {
  const [k, v] = tag.split(':');
  return item(id)[k] === v;
};
export const size = (id, turned) => (turned ? [item(id).h, item(id).w] : [item(id).w, item(id).h]);
export const allItems = (p) => [...p.items, ...Object.keys(p.fixed || {})];
const slotsOf = (p, at) => {
  const row = Array(SLOTS).fill(null);
  for (const id of p.items) if (at[id]) row[at[id][0]] = id;
  return row;
};
export function torque(p, at) {
  let t = 0;
  for (const id of p.items) if (at[id]) t += item(id).weight * BEAM[at[id][0]];
  for (const [id, x] of Object.entries(p.fixed)) t += item(id).weight * BEAM[x];
  return t;
}
const RULE = {
  ends: (row, t) => [0, SLOTS - 1].every((i) => row[i] && is(row[i], t)),
  mid: (row, t) => !!row[2] && is(row[2], t),
  apart: (row, k) => row.every(Boolean) && row.every((id, i) => !i || item(id)[k] !== item(row[i - 1])[k]),
  together: (row, t) => row.some((_, i) => i + 2 < SLOTS && [0, 1, 2].every((d) => row[i + d] && is(row[i + d], t))),
  mirror: (row, k) => [0, 1].every((i) => row[i] && row[SLOTS - 1 - i] && item(row[i])[k] === item(row[SLOTS - 1 - i])[k]),
  all: (row, k) => new Set(row.filter(Boolean).map((id) => item(id)[k])).size === new Set(ITEMS.map((i) => i[k])).size,
  differ: (row, k) => row.every(Boolean) && new Set(row.map((id) => item(id)[k])).size === SLOTS,
  next: (row, a, b) => row.some((id, i) => id && is(id, a) && [row[i - 1], row[i + 1]].some((n) => n && is(n, b))),
};
export function cells(id, [x, y, r]) {
  const [w, h] = size(id, r);
  const out = [];
  for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) out.push([x + i, y + j]);
  return out;
}
// Can this object lie here? Returns the objects in the way, or null when it is outside.
export function inWay(p, at, id, place) {
  const mine = cells(id, place);
  const blocked = p.blocked || [];
  if (mine.some(([x, y]) => x < 0 || y < 0 || x >= p.cols || y >= p.rows || blocked.some((b) => b[0] === x && b[1] === y))) return null;
  return p.items.filter((o) => o !== id && at[o] && cells(o, at[o]).some(([x, y]) => mine.some((m) => m[0] === x && m[1] === y)));
}
function touching(a, pa, b, pb) {
  return cells(a, pa).some(([x, y]) => cells(b, pb).some(([u, v]) => Math.abs(x - u) + Math.abs(y - v) === 1));
}
const GIFT_RULE = {
  apart: (p, at, k) => {
    const g = p.items.filter((id) => item(id)[k] && at[id]);
    return g.every((a, i) => g.slice(i + 1).every((b) => !touching(a, at[a], b, at[b])));
  },
  stand: (p, at, id) => !!at[id] && !at[id][2],
};
// rules: what is met so far, in the order shown. done: the arrangement is right.
export function check(p, at) {
  if (p.kind === 'balance') {
    const all = p.items.every((id) => at[id]);
    const t = torque(p, at);
    return { rules: [], t, done: all && t === 0 };
  }
  if (p.kind === 'brief') {
    const row = slotsOf(p, at);
    const rules = p.rules.map((r) => RULE[r[0]](row, ...r.slice(1, -1)));
    return { rules, done: row.every(Boolean) && rules.every(Boolean) };
  }
  const all = p.items.every((id) => at[id]);
  const rules = (p.rules || []).map((r) => GIFT_RULE[r[0]](p, at, ...r.slice(1, -1)));
  return { rules, done: all && rules.every(Boolean) };
}

// ---------- every solution ----------
const memo = {};
export function solutions(p) {
  if (memo[p.id]) return memo[p.id];
  const out = [];
  const at = {};
  if (p.kind === 'gift') {
    const go = (k) => {
      if (k === p.items.length) {
        if (check(p, at).done) out.push({ ...at });
        return;
      }
      const id = p.items[k];
      const turns = item(id).w === item(id).h ? [0] : [0, 1];
      for (const r of turns) for (let x = 0; x < p.cols; x++) for (let y = 0; y < p.rows; y++) {
        const w = inWay(p, at, id, [x, y, r]);
        if (!w || w.length) continue;
        at[id] = [x, y, r];
        go(k + 1);
        delete at[id];
      }
    };
    go(0);
  } else {
    // place by place, so objects can stay behind in a brief
    const places = p.kind === 'brief' ? [0, 1, 2, 3, 4] : [0, 1, 2, 3, 4, 5].filter((x) => !Object.values(p.fixed).includes(x));
    const go = (k) => {
      if (k === places.length) {
        if (check(p, at).done) out.push({ ...at });
        return;
      }
      for (const id of p.items) {
        if (at[id]) continue;
        at[id] = [places[k], 0, 0];
        go(k + 1);
        delete at[id];
      }
      if (p.kind === 'balance') go(k + 1);
    };
    go(0);
  }
  return (memo[p.id] = out);
}
// One helpful move: toward the solution that keeps the most of what is already there.
export function nextMove(p, at) {
  const same = (a, b) => a && b && a.every((v, i) => (v || 0) === (b[i] || 0));
  let best = null;
  let score = -1;
  for (const s of solutions(p)) {
    const n = p.items.filter((id) => same(at[id], s[id])).length;
    if (n > score) (score = n), (best = s);
  }
  const id = p.items.find((i) => best[i] && !same(at[i], best[i]));
  return id ? { id, place: best[id] } : null;
}

// ---------- the saved part ----------
const validAt = (p, at) => {
  const out = {};
  if (!at || typeof at !== 'object') return out;
  for (const id of p.items) {
    const v = at[id];
    if (!Array.isArray(v) || ![v[0], v[1]].every(Number.isInteger)) continue;
    const place = [v[0], v[1], v[2] ? 1 : 0];
    if (p.kind === 'gift') {
      const w = inWay(p, out, id, place);
      if (w && !w.length) out[id] = place;
    } else {
      const n = p.kind === 'brief' ? SLOTS : BEAM.length;
      const taken = [...Object.values(out).map((o) => o[0]), ...Object.values(p.fixed || {})];
      if (place[0] >= 0 && place[0] < n && !taken.includes(place[0])) out[id] = [place[0], 0, 0];
    }
  }
  return out;
};
export function initWindow(save) {
  const src = save.window && typeof save.window === 'object' && !Array.isArray(save.window) ? save.window : {};
  const solved = {};
  const old = src.solved && typeof src.solved === 'object' ? src.solved : {};
  for (const p of PUZZLES) {
    if (!old[p.id]) continue;
    const at = validAt(p, old[p.id]);
    // a solved puzzle stays solved even if its arrangement cannot be read
    solved[p.id] = check(p, at).done ? at : { ...solutions(p)[0] };
  }
  const draft = {};
  for (const p of PUZZLES) {
    const at = validAt(p, src.draft?.[p.id]);
    if (Object.keys(at).length) draft[p.id] = at;
  }
  save.window = { ...src, solved, draft, met: src.met === true };
  const free = Array.isArray(src.free) ? src.free : [];
  save.window.free = Array.from({ length: SLOTS }, (_, i) => {
    const id = free[i];
    return typeof id === 'string' && free.indexOf(id) === i && (id.startsWith('p:') || item(id)) ? id : null;
  });
  return save.window;
}
export const OPENS_AT = 10; // with the first finished perfume, like Shop style
export const isOpen = (save) => save.perfumes >= 1;
export const solvedCount = (save) => Object.keys(save.window.solved).length;
// Objects come from the solved puzzles, so none can be paid twice.
export const owned = (save, id) => START.includes(id) || PUZZLES.some((p) => p.gift === id && save.window.solved[p.id]);
export const ownedItems = (save) => ITEMS.filter((i) => owned(save, i.id));
const reached = (save, n) => !n || save.level >= n || save.stars[n - 1] != null;
// 'open', 'solved', 'later' (the one before it first) or the level it waits for
export function stateOf(save, p) {
  if (save.window.solved[p.id]) return 'solved';
  const list = PUZZLES.filter((q) => q.kind === p.kind);
  const before = list[list.indexOf(p) - 1];
  if (before && !save.window.solved[before.id]) return 'later';
  return reached(save, p.after) ? 'open' : p.after;
}
export const freeOpen = (save) => KINDS.every((k) => save.window.solved[PUZZLES.find((p) => p.kind === k.id).id]);
export function finish(save, p, at) {
  if (!check(p, at).done) return null;
  const first = !save.window.solved[p.id];
  const was = freeOpen(save);
  save.window.solved[p.id] = { ...at };
  delete save.window.draft[p.id];
  return { first, gift: first ? item(p.gift) : null, free: !was && freeOpen(save) };
}

// ---------- the shop window ----------
// shown: ids of the Atelier perfumes on display. The Atelier decides which perfumes
// stand in the window, this decides where. Returns SLOTS entries: object, 'p:id' or null.
export function windowRow(save, shown = []) {
  const row = save.window.free.map((id) => (id && (!id.startsWith('p:') || shown.includes(id.slice(2))) ? id : null));
  for (const s of shown) {
    if (row.includes(`p:${s}`)) continue;
    let i = [2, 1, 3, 0, 4].find((k) => !row[k]);
    if (i == null) i = row.findLastIndex((id) => !id.startsWith('p:'));
    if (i >= 0) row[i] = `p:${s}`;
  }
  return row;
}
