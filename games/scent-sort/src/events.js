// Side events. Each one adapts a live-ops template from Eda's play notes to the
// perfume shop, with the fixes her notes asked for:
//   Celeste's Touch  <- Magic Pots / Chief's Tool / Butler's Gift (first-try streak)
//   Market Day       <- Mine Dash / Sky Race (short race against four rivals)
//   Night Crossing   <- Dungeon Escape / Treasure Cave / Lava Quest (no-fail run,
//                       field of 100 shrinks), softened with three lanterns like
//                       Spooky Rise, and never started on a Hard level
//   Petal Drop       <- Space Trip / Cube Blast (calm side game fed by wins);
//                       petals never expire and "Drop all" spends leftovers
//   Scent Album      <- Emote Album / card collections, built from the level notes
// Rules for all: rewards are paid, never locked; no paid step; at most one extra
// screen after a win; events open one at a time, each with one sentence.
import * as sfx from './audio.js';
import { portrait } from './portraits.js';
import { promote } from './pacing.js';

// Level index the player must reach before an event opens.
// Five levels apart at least, one new system at a time (docs/research/meta-research.md,
// rule 7); the daily puzzle opens at Level 18 in between (daily.js).
export const OPENS = { touch: 7, drop: 12, race: 22, night: 32 };

const RIVALS = [
  { name: 'Rosa', house: 'Ferrante', color: '#c2415b', skill: 0.56 },
  { name: 'Otto', house: 'Vetiver & Fils', color: '#4f7a4a', skill: 0.45 },
  { name: 'Lune', house: 'Lune & Musc', color: '#6a5bb8', skill: 0.5 },
  { name: 'Iris', house: 'Maison Ortie', color: '#2f8aa0', skill: 0.4 },
];
const RACE_GOAL = 5;
const NIGHT_STEPS = 7;
const NIGHT_PRIZE = 150;

// Bloom track for Petal Drop: two small rewards, then a finished bouquet that
// stands in the shop window behind every level. It used to pay five rounds of
// hints and a flacon: in the meta simulation 41 stocked hints were earned and 3
// to 4 used, so the side game paid in something nobody needed. A bouquet is seen
// at once, and the five flowers make a set to finish (research rules 4 and 5).
export const BLOOM = [{ pts: 40, hint: 1 }, { pts: 120, final: true }];
export const FLOWERS = [
  { name: 'Lavender', petal: '#9a7fd1', deep: '#6d55a8', vase: '#5d7fa6' },
  { name: 'Tea rose', petal: '#f2a7b8', deep: '#d8435f', vase: '#e8dcc0' },
  { name: 'Mimosa', petal: '#f6d34f', deep: '#d9a21b', vase: '#7aa07a' },
  { name: 'Peony', petal: '#f7c9d4', deep: '#e07a95', vase: '#c9a46a' },
  { name: 'Blue iris', petal: '#6f8fe0', deep: '#3f5fb8', vase: '#f4ead4' },
];
export const flowerOf = (k) => FLOWERS[k % FLOWERS.length];
// A small bouquet in a vase, in the flower's colours.
export function bouquetIcon(f) {
  return `<svg viewBox="0 0 24 24"><path d="M12 13 7 6M12 13l0-9M12 13l5-7" stroke="#5e8a4f" stroke-width="1.4"/><circle cx="7" cy="6" r="3" fill="${f.petal}"/><circle cx="12" cy="4" r="3.2" fill="${f.deep}"/><circle cx="17" cy="6" r="3" fill="${f.petal}"/><circle cx="9.5" cy="9" r="2.4" fill="${f.deep}" opacity=".85"/><circle cx="14.5" cy="9" r="2.4" fill="${f.petal}"/><path d="M8.5 13h7l-1 8.5h-5z" fill="${f.vase}" stroke="rgba(80,50,30,.45)" stroke-width="1"/></svg>`;
}
const JARS = [6, 3, 1, 2, 1, 3, 6];

export function initEvents(save) {
  save.ev = Object.assign(
    { petals: 0, bonusHints: 0, touch: 0, race: null, raceRest: 0, night: null, nightRest: 0, bloom: 0, bouquets: 0, intro: {}, pages: {}, seed: 1337 },
    save.ev || {},
  );
  return save.ev;
}

function rand(ev) {
  // mulberry32, stored in the save so a reload does not reroll the rivals.
  let t = (ev.seed = (ev.seed + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// A player who has met an event keeps it, even if a later version opens it later.
export const isOpen = (save, k) => save.level >= OPENS[k] || !!save.ev?.intro?.[k];

// ---------- Icons ----------
export const ICON = {
  daily: `<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="3" fill="#fff8ec" stroke="#c2415b" stroke-width="1.6"/><path d="M3.5 9.5h17" stroke="#c2415b" stroke-width="1.6"/><path d="M8 3v4M16 3v4" stroke="#6b4226" stroke-width="1.8" stroke-linecap="round"/><path d="M10 13h4v6h-4z" fill="#7b55d4"/><path d="M10.6 13v-1.6h2.8V13" fill="#d9b26a"/></svg>`,
  touch: `<svg viewBox="0 0 24 24"><path d="M12 2.5c3.5 4.6 6 8 6 11.2a6 6 0 0 1-12 0C6 10.5 8.5 7.1 12 2.5z" fill="#e9a23b"/><path d="M9 14.5a3 3 0 0 0 3 3" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".8"/></svg>`,
  race: `<svg viewBox="0 0 24 24"><path d="M3 9h18l-1.5-4h-15z" fill="#c2415b"/><path d="M5 9c0 1.5 1 2.5 2.3 2.5S9.6 10.5 9.6 9c0 1.5 1 2.5 2.4 2.5s2.4-1 2.4-2.5c0 1.5 1 2.5 2.3 2.5S19 10.5 19 9" fill="#f6d6a8"/><path d="M5 11.5V20h14v-8.5" fill="none" stroke="#6b4226" stroke-width="1.8"/><rect x="9.5" y="14" width="5" height="6" fill="#6b4226"/></svg>`,
  night: `<svg viewBox="0 0 24 24"><path d="M2.5 16.5h19l-3 4h-13z" fill="#2f4d6b"/><path d="M12 4v12" stroke="#6b4226" stroke-width="1.6"/><path d="M12 5l6 9h-6z" fill="#f4ead4"/><circle cx="7.5" cy="11" r="2.6" fill="#ffd36b"/><circle cx="7.5" cy="11" r="4.5" fill="#ffd36b" opacity=".25"/></svg>`,
  drop: `<svg viewBox="0 0 24 24"><path d="M12 3c2 3 2 5 0 7-2-2-2-4 0-7zM12 21c-2-3-2-5 0-7 2 2 2 4 0 7zM3 12c3-2 5-2 7 0-2 2-4 2-7 0zM21 12c-3 2-5 2-7 0 2-2 4-2 7 0z" fill="#f7c9d4"/><circle cx="12" cy="12" r="2.3" fill="#e9a23b"/></svg>`,
  // A leather-bound album with gold tooling and a pressed flower, in the shop's
  // own materials (the first icon was a generic purple document).
  album: `<svg viewBox="0 0 24 24"><path d="M5 3.5h12.5a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H5z" fill="#8a4f2c"/><path d="M5 3.5h2.2v17H5a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 5 3.5z" fill="#6b3a1f"/><rect x="9" y="6" width="8" height="12" rx="1" fill="none" stroke="#e2bd73" stroke-width="1"/><path d="M13 8.4c1 1 1 2.2 0 3.2-1-1-1-2.2 0-3.2zM13 15.2c-1-1-1-2.2 0-3.2 1 1 1 2.2 0 3.2zM10.6 11.8c1-1 2.2-1 3.2 0-1 1-2.2 1-3.2 0zM12.2 11.8c1-1 2.2-1 3.2 0-1 1-2.2 1-3.2 0z" fill="#f2c7d0"/><circle cx="13" cy="11.8" r="0.9" fill="#e2bd73"/><path d="M7.2 3.5v17" stroke="#e2bd73" stroke-width="0.6" opacity=".7"/></svg>`,
  post: `<svg viewBox="0 0 24 24"><rect x="2.5" y="5.5" width="19" height="13" rx="2" fill="#f4ead4" stroke="#a07a40" stroke-width="1.4"/><path d="M3 6.5l9 6.5 9-6.5" fill="none" stroke="#a07a40" stroke-width="1.4"/><circle cx="12" cy="13" r="2.6" fill="#c2415b"/></svg>`,
  petal: `<svg viewBox="0 0 24 24"><path d="M12 3c4 3 6 7 4 11-1 2-3 3-4 3s-3-1-4-3C6 10 8 6 12 3z" fill="#f7c9d4" stroke="#d8435f" stroke-width="1.2"/></svg>`,
  bay: `<svg viewBox="0 0 24 24"><path d="M2 17.5c2.5-1.6 4.5-1.6 7 0s4.5 1.6 7 0 4.5-1.6 6 0V21H2z" fill="#4f86b0"/><path d="M5 15V9l3-2.5L11 9v6z" fill="#f4ead4" stroke="#a07a40" stroke-width="1.2"/><path d="M12 15V7.5l3.5-3 3.5 3V15z" fill="#f7c9d4" stroke="#c2415b" stroke-width="1.2"/><rect x="14.5" y="10" width="2" height="3" fill="#c2415b"/></svg>`,
  order: `<svg viewBox="0 0 24 24"><path d="M5 4h14v16l-3-2-2 2-2-2-2 2-2-2-3 2z" fill="#f4ead4" stroke="#a07a40" stroke-width="1.4" stroke-linejoin="round"/><path d="M8 8.5h8M8 12h8M8 15.5h5" stroke="#a07a40" stroke-width="1.4" stroke-linecap="round"/></svg>`,
};
const MINI = {
  hint: `<svg viewBox="0 0 24 24"><path d="M6 3.5h9l3.5 3.5v13.5H6z" fill="currentColor" opacity=".9"/><path d="M9 10h6M9 13.5h6M9 17h4" stroke="#fffaf0" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  flacon: `<svg viewBox="0 0 24 24"><rect x="9.5" y="2.5" width="5" height="3.5" rx="1" fill="currentColor"/><path d="M9 6.5h6l1 2.5c1.7.6 2.6 1.7 2.6 3.4V19a2.5 2.5 0 0 1-2.5 2.5H7.9A2.5 2.5 0 0 1 5.4 19v-6.6c0-1.7.9-2.8 2.6-3.4z" fill="currentColor" opacity=".9"/></svg>`,
};
const lanterns = (n) => [0, 1, 2].map((k) => `<i class="lan ${k < n ? 'on' : ''}"></i>`).join('');
const drops = (n) => [0, 1, 2].map((k) => `<i class="tdrop ${k < n ? 'on' : ''}"></i>`).join('');
const rivalBadge = (r) => `<span class="rival" style="--c:${r.color}">${r.name[0]}</span>`;

// ---------- Level start: bonuses the streak earned ----------
export function levelBonuses(save) {
  const ev = save.ev;
  const back = (ev.welcome || 0) > 0;
  const touch = isOpen(save, 'touch') ? ev.touch : 0;
  return { hints: Math.min(touch, 2) + (back ? 2 : 0), flacon: touch >= 3 || back, welcome: back };
}

// ---------- Welcome back ----------
// Notes: Royal Kingdom met a lapsed player with a large pack and the return level
// was an easy win; Teddy's Toy Shop sized the help in wins, not hours. Here, after
// two days away, the next three levels won each start with a spare flacon already
// on the shelf and two extra hints. No clock runs down.
const AWAY_MS = 48 * 3600 * 1000;
export function checkWelcome(save, now = Date.now()) {
  const ev = save.ev;
  const last = ev.lastSeen || 0;
  ev.lastSeen = now;
  if (last && now - last > AWAY_MS && save.level >= 4) {
    ev.welcome = 3;
    return true;
  }
  return false;
}
export function welcomeCard(save) {
  return {
    kicker: 'Welcome back',
    icon: ICON.post,
    title: 'The shop missed you',
    body: `<div class="ev-reward">Next 3 levels: a bonus spare bottle and +2 hints</div>${say('elodie', 'joy', 'You are back! I kept the lamp on and the flacons warm.')}<p class="ev-small">Counted in levels won, so nothing runs out while you are away.</p>`,
    cta: 'Into the shop',
  };
}

// Start the runs that are due on the level about to be played.
export function beforeLevel(save, levelIndex, lv) {
  const ev = save.ev;
  if (isOpen(save, 'race') && !ev.race && ev.raceRest <= 0) ev.race = { me: 0, rivals: RIVALS.map(() => 0), start: levelIndex };
  // Never start the no-fail run on a Hard level (Match Factory, 4 Dec note).
  if (isOpen(save, 'night') && !ev.night && ev.nightRest <= 0 && !lv.tag) {
    const curve = [100];
    const base = [67, 40, 27, 16, 11, 8, 5];
    for (const b of base) curve.push(Math.max(3, Math.min(curve[curve.length - 1] - 1, b + Math.round((rand(ev) - 0.5) * 6))));
    ev.night = { step: 0, lanterns: 3, curve };
  }
}

// What is at stake if the player starts over now, as short phrases.
export function stakes(save) {
  const ev = save.ev;
  const out = [];
  if (isOpen(save, 'touch') && ev.touch > 0) out.push(`lose a golden drop (${ev.touch} of 3)`);
  if (ev.night) out.push(ev.night.lanterns > 1 ? `blow out a lantern (${ev.night.lanterns - 1} left)` : 'blow out your last lantern');
  return out;
}

// A level was lost (the player started over after pouring).
export function onFail(save) {
  const ev = save.ev;
  // One fail costs one golden drop, never the whole streak (research rule 6).
  ev.touch = Math.max(0, ev.touch - 1);
  let card = null;
  if (ev.night) {
    ev.night.lanterns--;
    if (ev.night.lanterns <= 0) {
      card = nightOutCard(ev.night);
      ev.night = null;
      ev.nightRest = 2;
    }
  }
  if (ev.race) {
    const r = ev.race;
    for (let k = 0; k < RIVALS.length; k++) if (rand(ev) < RIVALS[k].skill * 0.45) r.rivals[k] = Math.min(RACE_GOAL, r.rivals[k] + 1);
    if (r.rivals.some(v => v >= RACE_GOAL)) {
      const result = raceResult(save, r);
      if (card) card.body += '<p>Market Day also ended. Your shop earned ' + r.me * 2 + ' petals.</p>';
      else card = result;
      ev.race = null;
      ev.raceRest = 1;
    }
  }
  return card;
}

// A level was won. Returns the chips for the win card and at most one extra card.
export function onWin(save, { firstTry, stars, tag = null }) {
  const ev = save.ev;
  const chips = [];
  let card = null;
  ev.lastSeen = Date.now();
  if (ev.welcome > 0) {
    ev.welcome--;
    chips.push(`<span class="chip">${ICON.post}Welcome back <small>${ev.welcome} left</small></span>`);
  }
  // Petals, once Petal Drop is open.
  if (isOpen(save, 'drop')) {
    // Hard pays three times and Super Hard five times the usual petals, so the
    // label reads as a prize to chase, not only a warning (Magic Sort pays x3 and
    // x5 coins, Royal Kingdom x2 and x5, Car Match x3: Eda's notes).
    const mult = tag === 'super' ? 5 : tag === 'hard' ? 3 : 1;
    const p = (1 + (stars === 3 ? 1 : 0)) * mult;
    ev.petals += p;
    chips.push(`<span class="chip">${ICON.petal}+${p}${mult > 1 ? ` <small>x${mult}</small>` : ''}</span>`);
  }
  // Celeste's Touch.
  if (isOpen(save, 'touch')) {
    // A win after a restart keeps the drops left: the restart already cost its one drop.
    ev.touch = firstTry ? Math.min(3, ev.touch + 1) : ev.touch;
    chips.push(`<span class="chip">${ICON.touch}<span class="tdrops">${drops(ev.touch)}</span></span>`);
  }
  // Market Day.
  if (ev.race) {
    const r = ev.race;
    // The player's win lands first: reaching the goal on this win wins the race.
    // Older saves may contain a rival who already finished on a restart.
    if (!r.rivals.some(v => v >= RACE_GOAL)) r.me++;
    if (r.me < RACE_GOAL && !r.rivals.some(v => v >= RACE_GOAL))
      for (let k = 0; k < RIVALS.length; k++) {
        const roll = rand(ev);
        const step = roll < RIVALS[k].skill * 0.18 ? 2 : roll < RIVALS[k].skill ? 1 : 0;
        r.rivals[k] = Math.min(RACE_GOAL, r.rivals[k] + step);
      }
    const ahead = r.rivals.filter((v) => v > r.me).length;
    const rivalDone = r.me < RACE_GOAL && r.rivals.some((v) => v >= RACE_GOAL);
    chips.push(`<span class="chip">${ICON.race}${Math.min(r.me, RACE_GOAL)}/${RACE_GOAL} <small>${rivalDone ? 'sold out' : ordinal(ahead + 1)}</small></span>`);
    if (r.me >= RACE_GOAL || rivalDone) {
      card = raceResult(save, r);
      ev.race = null;
      ev.raceRest = 1;
    }
  } else if (ev.raceRest > 0) ev.raceRest--;
  // Night Crossing.
  if (ev.night) {
    const n = ev.night;
    n.step++;
    const boats = n.curve[n.step];
    chips.push(`<span class="chip">${ICON.night}${n.step}/${NIGHT_STEPS} <small>${boats} boats</small></span>`);
    if (n.step >= NIGHT_STEPS) {
      const share = Math.round(NIGHT_PRIZE / boats);
      ev.petals += share;
      save.bottle += 1;
      if (!card) card = nightWinCard(boats, share);
      else chips.push(`<span class="chip">${ICON.night}Lighthouse! <small>+${share} petals, +1 flacon</small></span>`);
      ev.night = null;
      ev.nightRest = 3;
    }
  } else if (ev.nightRest > 0) ev.nightRest--;
  // A newly opened event introduces itself, if nothing else needs the screen.
  if (!card) {
    for (const k of ['touch', 'drop', 'race', 'order', 'night']) {
      if (isOpen(save, k) && !ev.intro[k]) {
        ev.introPending = k;
        card = pendingIntro(save);
        break;
      }
    }
  }
  return { chips: chips.length ? `<div class="ev-chips">${chips.join('')}</div>` : '', card };
}

// A story scene or a finished chapter already follows this win: the event's news becomes a line
// on the win card (what it paid is in the save already), and a new event waits for the next win.
export function foldNews(save, out) {
  if (!out.card) return out;
  if (save.ev.introPending) {
    delete save.ev.introPending;
    return { ...out, card: null };
  }
  const paid = (out.card.body.match(/<div class="ev-reward">([\s\S]*?)<\/div>/) || [])[1]?.trim();
  const chip = `<span class="chip">${ICON[out.card.kicker === 'Market Day' ? 'race' : 'night']}${out.card.title}${paid ? ` <small>${paid}</small>` : ''}</span>`;
  return { chips: (out.chips || '<div class="ev-chips"></div>').replace(/<\/div>$/, chip + '</div>'), card: null };
}

const ordinal = (n) => ['1st', '2nd', '3rd', '4th', '5th'][n - 1];

function raceResult(save, r) {
  const ev = save.ev;
  const won = r.me >= RACE_GOAL;
  const winner = won ? null : RIVALS[r.rivals.findIndex((v) => v >= RACE_GOAL)];
  const petals = won ? 12 : r.me * 2;
  if (isOpen(save, 'drop')) ev.petals += petals;
  if (won) save.bottle += 1;
  const rows = [{ name: 'You', house: 'Maison Celeste', v: Math.min(r.me, RACE_GOAL), me: true, color: '#e9a23b' }, ...RIVALS.map((x, k) => ({ ...x, v: r.rivals[k] }))]
    .sort((a, b) => b.v - a.v || (a.me ? -1 : 1))
    .map((x) => `<div class="race-row ${x.me ? 'me' : ''}">${x.me ? `<span class="rival me">E</span>` : rivalBadge(x)}<b>${x.name}</b><span>${x.house}</span><em style="--w:${(x.v / RACE_GOAL) * 100}%"></em><i>${x.v}/${RACE_GOAL}</i></div>`)
    .join('');
  return {
    kicker: 'Market Day',
    title: won ? 'First at the market!' : `${winner.name} sold out first`,
    body: `<div class="race-board">${rows}</div>
      <div class="ev-reward">${won ? '+1 spare bottle, ' : ''}${isOpen(save, 'drop') ? `+${petals} petals` : ''}</div>
      ${won ? say('elodie', 'joy', 'The whole square smelled of our perfume today.') : say('elodie', 'thinking', 'Next market day, the first sale is ours.')}`,
  };
}

function nightWinCard(boats, share) {
  return {
    kicker: 'The Night Crossing',
    title: 'You reached the lighthouse',
    body: `<div class="night-art">${nightScene(7, boats)}</div>
      <p>${boats} boats made it across, yours and the game's own. The ${NIGHT_PRIZE} petal prize is shared.</p>
      <div class="ev-reward">+${share} petals, +1 spare bottle</div>
      ${say('ambrose', 'smile', 'One, two, three. I kept the light on for you.')}`,
  };
}
function nightOutCard(n) {
  return {
    kicker: 'The Night Crossing',
    title: 'Your lantern went out',
    body: `<div class="night-art">${nightScene(n.step, n.curve[n.step])}</div>
      <p>You crossed ${n.step} of ${NIGHT_STEPS}. A new crossing starts in a few levels.</p>
      ${say('ambrose', 'thinking', 'The bay is calm tomorrow. Try again.')}`,
  };
}

export function pendingIntro(save) {
  const k = save.ev.introPending;
  if (!k || save.ev.intro[k]) return null;
  const card = k === 'order' ? orderIntro() : introFor(k);
  return { ...card, onOk: () => { save.ev.intro[k] = true; delete save.ev.introPending; } };
}
function introFor(k) {
  const it = {
    touch: ['Celeste\'s Touch', 'Win on the first try for a golden drop: a free hint next level. Three drops add a spare bottle. A restart costs one drop.', ['elodie', 'joy', 'Her hands knew every bottle. Mine are learning.']],
    drop: ['Petal Drop', 'Win levels to earn petals. Open Petal Drop from Home: 40 bloom earns a hint; 120 bloom earns a bouquet for your shop. Three stars and Hard levels earn more petals.', ['fia', 'joy', 'From my garden. Catch the big jars!']],
    race: ['Market Day', 'Race four perfumers to 5 wins. The game plays all four; nobody online is racing you. Sell out first for a spare bottle and petals.', ['vito', 'smile', 'Market day! Everyone is watching the square.']],
    night: ['The Night Crossing', 'Win 7 levels before losing three lanterns. Each restart after a pour costs one lantern. Finish for a share of 150 petals and one spare bottle. The other boats are sailed by the game.', ['ambrose', 'smile', 'I will keep the lamp lit. Do not let yours go out.']],
  }[k];
  return {
    kicker: 'New in Rose Bay',
    icon: ICON[k],
    title: it[0],
    body: `<p>${it[1]}</p>${say(...it[2])}`,
  };
}

const say = (who, mood, text) => `<div class="chatter">${portrait(who, mood, 54)}<p><b class="who">${who[0].toUpperCase() + who.slice(1)}</b>${text}</p></div>`;

function nightScene(step, boats) {
  const shown = Math.min(boats, 14);
  const pos = (step / NIGHT_STEPS) * 220;
  const fleet = Array.from({ length: shown }, (_, k) => {
    const x = 20 + pos - (k % 5) * 14 - Math.floor(k / 5) * 6;
    const y = 62 + (k % 3) * 9 + Math.floor(k / 5) * 3;
    return `<g transform="translate(${x},${y})"><path d="M-6 0h12l-2.5 3h-7z" fill="#0f2438"/><path d="M0 -9v9M0 -8l5 7h-5z" stroke="#0f2438" stroke-width="1" fill="#e8dcc0"/><circle cx="-3" cy="-2" r="1.4" fill="#ffd36b"/></g>`;
  }).join('');
  return `<svg viewBox="0 0 280 100">
    <defs><linearGradient id="nsk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1630"/><stop offset="1" stop-color="#2b3a66"/></linearGradient></defs>
    <rect width="280" height="100" rx="10" fill="url(#nsk)"/>
    <circle cx="40" cy="20" r="8" fill="#f4ead4" opacity=".9"/>
    <path d="M252 30 h8 l3 40 h-14z" fill="#e8dcc0"/><rect x="249" y="24" width="14" height="7" fill="#c2415b"/>
    <path d="M256 27 L180 14 L180 40z" fill="#ffd36b" opacity=".25"/>
    <rect y="70" width="280" height="30" fill="#18304e"/>
    <path d="M0 74 q10-3 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0" stroke="#3d5f8a" fill="none"/>
    ${fleet}
  </svg>`;
}

// ---------- In-level pill: what is running, for two seconds at level start ----------
export function pillText(save) {
  const ev = save.ev;
  const parts = [];
  if (isOpen(save, 'touch') && ev.touch > 0) parts.push(`<span>${ICON.touch}<span class="tdrops">${drops(ev.touch)}</span></span>`);
  if (ev.race) parts.push(`<span>${ICON.race}<small>Market</small> ${ev.race.me}/${RACE_GOAL}</span>`);
  if (ev.night) parts.push(`<span>${ICON.night}<small>Crossing</small> ${ev.night.step}/${NIGHT_STEPS}<span class="lans">${lanterns(ev.night.lanterns)}</span></span>`);
  return parts.join('');
}

// Home shows the actual state of each unlocked activity.
export function bayRunning(save) {
  const ev = save.ev;
  return [isOpen(save, 'touch'), !!ev.race, !!ev.night].filter(Boolean).length;
}
export function eventTiles(save, notesDone, daily, order, { more = [], letters = null, shelf = false } = {}) {
  const ev = save.ev;
  const tiles = [];
  const waiting = shelf ? ['shelf'] : [];
  function add(k,name,status,progress=null,ready=false) {
    const bar = progress == null ? '' : `<span class="home-meter"><i style="width:${Math.max(0,Math.min(100,progress*100))}%"></i></span>`;
    if (ready) waiting.push(k);
    tiles.push(`<button class="activity" type="button" data-ev="${k}">
      <span class="activity-top"><span class="ev-ico">${ICON[k]}</span><b>${name}</b></span>
      <span class="activity-status">${status}</span>${bar}</button>`);
  }
  if (ev.night) add('night','Night Crossing',`${ev.night.step}/${NIGHT_STEPS} · ${ev.night.lanterns} lantern${ev.night.lanterns === 1 ? '' : 's'}`,ev.night.step/NIGHT_STEPS);
  if (ev.race) add('race','Market Day',`${ev.race.me}/${RACE_GOAL} sold · ${ordinal(1+ev.race.rivals.filter(v=>v>ev.race.me).length)}`,ev.race.me/RACE_GOAL);
  if (isOpen(save,'order') && order) add('order','Customer order',order.done===null ? `${order.colorName} first · +6 petals` : order.done ? 'Ready · finish level' : 'Missed this time',null,order.done===true);
  if (isOpen(save,'touch')) add('touch',"Celeste’s Touch",`${ev.touch}/3 golden drops`,ev.touch/3);
  if (isOpen(save,'drop')) {
    const goal = BLOOM.find(b=>ev.bloom<b.pts) || BLOOM[BLOOM.length-1];
    add('drop','Petal Drop',`${ev.bloom}/${goal.pts} · ${goal.final?'bouquet':'hint'}`,ev.bloom/goal.pts,ev.petals>0);
  }
  if (daily) add('daily','Daily Commission',daily.status,null,daily.ready);
  if (save.level>=2) {
    const due=postDue(save);
    add('post','Morning Post',due ? 'Claim your letter' : 'Next letter tomorrow',null,due);
  }
  add('album','Scent Album',`${notesDone}/50 gold notes`,notesDone/50);
  if (isOpen(save,'race') && !ev.race) add('race','Market Day',ev.raceRest ? 'Rest · 1 new win' : 'Next level');
  if (isOpen(save,'night') && !ev.night) add('night','Night Crossing',ev.nightRest ? `In ${ev.nightRest} new win${ev.nightRest===1?'':'s'}` : 'Next regular level');
  // One tile for everything a neighbour asks for: the order in this level, and the letters.
  if (!order && (letters || isOpen(save,'order'))) add('order','Customer orders',letters ? (letters.waiting ? `${letters.waiting} letter${letters.waiting===1?'':'s'} waiting` : `${letters.solved} letters answered`) : `${ev.ordersDone || 0} delivered`,null,!!letters?.unseen);
  const upcoming = [['Morning Post',2],["Celeste’s Touch",OPENS.touch],['Petal Drop',OPENS.drop],['Daily Commission',17],['Market Day',OPENS.race],['Customer orders',letters===null ? OPENS.order : -1],['Night Crossing',OPENS.night],...more].sort((a,b)=>a[1]-b[1]).filter(([,i])=>save.level<i);
  const unlock=upcoming.length ? `<div class="home-unlock">Coming up${upcoming.slice(0,tiles.length<4 ? 3 : 1).map(([name,i])=>`<div><b>${name}</b><span>Level ${i+1}</span></div>`).join('')}</div>` : '';
  // Two things glow at most (pacing.js); the others still say what waits in their own line.
  const glow = promote(waiting);
  const html = tiles.map((t) => (glow.some((k) => t.includes(`data-ev="${k}"`)) ? t.replace('class="activity"', 'class="activity available"') : t)).join('');
  return `<div class="ev-row" data-shelf="${glow.includes('shelf') ? 1 : ''}">${html}${unlock}</div>`;
}

// Detail card for an event tile (Petal Drop opens its own game instead).
export function eventDetail(save, k) {
  const ev = save.ev;
  if (k === 'touch')
    return {
      kicker: 'Event',
      icon: ICON.touch,
      title: "Celeste's Touch",
      body: `<div class="event-lesson"><span><b>Win</b>First try</span><i>→</i><span><b>3 drops</b>Fill the track</span><i>→</i><span><b>Boost</b>Next puzzle</span></div><div class="touch-big">${drops(ev.touch)}</div>
        <ul class="ev-list"><li><b>1 drop:</b> a free hint</li><li><b>2 drops:</b> two free hints</li><li><b>3 drops:</b> two hints and a bonus spare bottle, ready in Spare</li></ul>
        <p class="ev-small">Win on the first try to fill a drop. Starting over after a pour costs one drop.</p>`,
    };
  if (k === 'race') {
    const r = ev.race;
    if (!r) return { kicker: 'Event', icon: ICON.race, title: 'Market Day', body: `<div class="event-lesson"><span><b>Win ${RACE_GOAL}</b>levels</span><i>→</i><span><b>1st place</b>finish ahead</span><i>→</i><span><b>12 petals</b>+ spare</span></div><p>The next market opens with your next level. Rivals are simulated.</p>` };
    const rows = [{ name: 'You', house: 'Maison Celeste', v: r.me, me: true }, ...RIVALS.map((x, k2) => ({ ...x, v: r.rivals[k2] }))]
      .sort((a, b) => b.v - a.v || (a.me ? -1 : 1))
      .map((x) => `<div class="race-row ${x.me ? 'me' : ''}">${x.me ? `<span class="rival me">E</span>` : rivalBadge(x)}<b>${x.name}</b><span>${x.house}</span><em style="--w:${(x.v / RACE_GOAL) * 100}%"></em><i>${x.v}/${RACE_GOAL}</i></div>`)
      .join('');
    return { kicker: 'Event', icon: ICON.race, title: 'Market Day', body: `<div class="race-board">${rows}</div><p class="ev-small"><b>First to ${RACE_GOAL} wins</b> earns a spare bottle + 12 petals.<br>If a simulated rival wins, earn 2 petals per race win. Level rewards are separate.</p>` };
  }
  if (k === 'night') {
    const n = ev.night;
    if (!n) return { kicker: 'Event', icon: ICON.night, title: 'The Night Crossing', body: `<div class="night-art">${nightScene(0, 100)}</div><p>${ev.nightRest > 0 ? `The boats are back in harbour. Next crossing in ${ev.nightRest} ${ev.nightRest === 1 ? 'level' : 'levels'}.` : 'The next crossing starts with your next level.'}</p>` };
    return {
      kicker: 'Event',
      icon: ICON.night,
      title: 'The Night Crossing',
      body: `<div class="night-art">${nightScene(n.step, n.curve[n.step])}</div>
        <div class="night-stats"><span><b>${n.step}/${NIGHT_STEPS}</b> crossed</span><span><b>${n.curve[n.step]}</b> boats</span><span class="lans">${lanterns(n.lanterns)}</span></div>
        <p class="ev-small">Each restart blows out a lantern. The other boats are sailed by the game; all that reach the lighthouse share ${NIGHT_PRIZE} petals. Reaching the lighthouse also earns a spare bottle.</p>`,
    };
  }
  return null;
}

// ---------- Scent Album: the 50 level notes as cards ----------
export function albumCard(save, perfumes, notes, own = '') {
  const pages = perfumes
    .map((p, ch) => {
      const cards = notes[ch]
        .map((n, j) => {
          const i = ch * 10 + j;
          const st = save.stars[i] || 0;
          const cls = st === 3 ? 'gold' : st > 0 ? 'got' : 'none';
          return `<div class="al-card ${cls}" style="--c:${p.color}"><i>${j + 1}</i><span>${st > 0 ? n : '?'}</span></div>`;
        })
        .join('');
      const gold = notes[ch].every((_, j) => save.stars[ch * 10 + j] === 3);
      const count = notes[ch].filter((_, j) => save.stars[ch * 10 + j] === 3).length;
      return `<details class="al-page" name="perfume" ${!own.includes('open>') && ch === Math.min(4, Math.floor(save.level / 10)) ? 'open' : ''}><summary class="al-head" style="--c:${p.color}"><b>${p.title}</b><span>${gold ? 'Gold label' : count + ' / 10 gold'}</span></summary><div class="al-grid">${cards}</div></details>`;
    })
    .join('');
  return { kicker: 'Scent Album', icon: ICON.album, title: 'Fifty notes', body: `<p class="ev-small">Every level adds its note. Three stars turn it gold; a full gold page pays 15 petals.</p><div class="album">${own}${pages}</div>` };
}

// Pay any gold page that has not been paid yet. Returns the chapters just paid.
export function payAlbumPages(save) {
  const paid = [];
  for (let ch = 0; ch < 5; ch++) {
    if (save.ev.pages[ch]) continue;
    let all = true;
    for (let j = 0; j < 10; j++) if (save.stars[ch * 10 + j] !== 3) all = false;
    if (all) {
      save.ev.pages[ch] = true;
      save.ev.petals += 15;
      paid.push(ch);
    }
  }
  return paid;
}

// ---------- Petal Drop: a calm side game fed by wins ----------
export function openPetalDrop(root, save, { persist, onClose }) {
  const ev = save.ev;
  root.innerHTML = `<div class="card pd-card">
    <div class="kicker">Celeste's garden</div>
    <h2>Petal Drop</h2>
    <p class="pd-instruction">Tap above a jar to drop a petal. Each landing adds bloom points; milestones unlock hints and a bouquet for your shop.</p>
    <div id="pd-progress" style="font-size:12px;font-weight:700;color:#694c3f;text-align:center;margin:3px 0" aria-live="polite"></div><div class="pd-track" id="pd-track"></div>
    <div class="pd-set" id="pd-set"></div>
    <canvas id="pd-canvas" width="300" height="340"></canvas>
    <div class="pd-bar"><span class="pd-petals" id="pd-petals"></span><button class="btn small" id="pd-one">Drop</button><button class="btn small ghost" id="pd-all">Drop all</button></div>
    <button class="pd-close" id="pd-close" type="button" aria-label="Back">&times;</button>
  </div>`;
  root.hidden = false;
  const cv = root.querySelector('#pd-canvas');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = 300;
  const H = 340;
  cv.width = W * dpr;
  cv.height = H * dpr;
  const g = cv.getContext('2d');
  g.scale(dpr, dpr);
  const pegs = [];
  for (let r = 0; r < 8; r++) {
    const n = r % 2 ? 7 : 8;
    const off = r % 2 ? 21 + 18 : 21;
    for (let c = 0; c < n; c++) pegs.push({ x: off + c * 37, y: 46 + r * 30, hit: 0, row: r });
  }
  const jarW = W / JARS.length;
  const jarY = H - 46;
  const balls = [];
  const pops = [];
  let queued = 0;
  // A petal is only spent when it lands, so leaving or reloading never loses one.
  const left = () => ev.petals - balls.filter((b) => !b.done).length;
  let last = performance.now();
  let alive = true;
  let flash = JARS.map(() => 0);

  const track = () => {
    const tier = BLOOM.findIndex((b) => ev.bloom < b.pts);
    const max = BLOOM[BLOOM.length - 1].pts;
    root.querySelector('#pd-track').innerHTML = `<div class="pd-line"><em style="width:${Math.min(100, (ev.bloom / max) * 100)}%"></em></div>${BLOOM.map(
      (b, k) => `<span class="pd-node ${ev.bloom >= b.pts ? 'done' : ''} ${k === tier ? 'next' : ''} ${b.final ? 'final' : ''}" style="left:${(b.pts / max) * 100}%"><b>${b.final ? bouquetIcon(flowerOf(ev.bouquets)) : ''}${b.hint ? MINI.hint : ''}${b.flacon ? MINI.flacon : ''}</b><i>${b.pts}</i></span>`,
    ).join('')}`;
    const goal = BLOOM[tier < 0 ? BLOOM.length - 1 : tier];
    const reward = goal.final ? 'bouquet for your shop' : [goal.hint ? `${goal.hint} hint${goal.hint > 1 ? 's' : ''}` : '', goal.flacon ? 'spare bottle' : ''].filter(Boolean).join(' + ');
    root.querySelector('#pd-progress').textContent = `${ev.bloom} / ${goal.pts} bloom · Next: ${reward}`;
    root.querySelector('#pd-petals').innerHTML = `${ICON.petal}<b>${left()}</b>`;
    root.querySelector('#pd-one').disabled = left() <= 0;
    root.querySelector('#pd-all').disabled = left() <= 0;
  };
  // The five bouquets of the set, filled as they reach the shop window.
  const renderSet = () => {
    const have = Math.min(ev.bouquets, FLOWERS.length);
    root.querySelector('#pd-set').innerHTML = `${FLOWERS.map((f, k) => `<span class="pd-flower ${k < have ? 'on' : ''} ${k === have ? 'next' : ''}" title="${f.name}">${bouquetIcon(f)}</span>`).join('')}<small>${
      have < FLOWERS.length ? `${have} of ${FLOWERS.length} bouquets. Next: ${flowerOf(ev.bouquets).name}` : 'The window is full of flowers'
    }</small>`;
  };
  renderSet();
  const award = (pts) => {
    ev.petals--;
    const before = ev.bloom;
    ev.bloom += pts;
    const got = [];
    for (const b of BLOOM) {
      if (before < b.pts && ev.bloom >= b.pts) {
        if (b.hint) ev.bonusHints += b.hint;
        if (b.flacon) save.bottle += b.flacon;
        if (b.hint || b.flacon) got.push(`${b.hint ? `+${b.hint} hint${b.hint > 1 ? 's' : ''}` : ''}${b.hint && b.flacon ? ', ' : ''}${b.flacon ? '+1 spare bottle' : ''}`);
        if (b.final) {
          ev.bloom -= b.pts;
          const f = flowerOf(ev.bouquets);
          ev.bouquets++;
          got.push(`${f.name} bouquet for the window!`);
          renderSet();
        }
      }
    }
    if (got.length) {
      sfx.sfxWin();
      toast(got.join(' · '));
    }
    persist();
    track();
  };
  const toast = (t) => {
    const el = document.createElement('div');
    el.className = 'pd-toast';
    el.textContent = t;
    root.querySelector('.pd-card').appendChild(el);
    setTimeout(() => el.remove(), 1800);
  };
  let dropped = false;
  const drop = (x) => {
    if (left() <= 0) return false;
    dropped = true;
    balls.push({ x: Math.max(14, Math.min(W - 14, x + (Math.random() - 0.5) * 4)), y: 14, vx: (Math.random() - 0.5) * 30, vy: 0, rot: Math.random() * 6 });
    sfx.sfxSelect();
    track();
    return true;
  };
  cv.addEventListener('pointerdown', (e) => {
    const r = cv.getBoundingClientRect();
    drop(((e.clientX - r.left) / r.width) * W);
  });
  root.querySelector('#pd-one').onclick = () => drop(W / 2 + (Math.random() - 0.5) * 60);
  root.querySelector('#pd-all').onclick = () => {
    queued = left();
  };
  root.querySelector('#pd-close').onclick = () => {
    alive = false;
    // Petals still in the air land at once, so nothing is lost by leaving.
    for (const b of balls) if (!b.done) award(JARS[Math.max(0, Math.min(JARS.length - 1, Math.floor(b.x / jarW)))]);
    sfx.sfxTap();
    persist();
    onClose();
  };
  let qTimer = 0;
  const frame = (now) => {
    // Also stop when another card replaced this one without Back: the garden
    // must never keep animating unseen.
    if (!alive || !cv.isConnected) return;
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    stepSim(dt);
    draw();
    requestAnimationFrame(frame);
  };
  const stepSim = (dt) => {
    qTimer -= dt;
    if (queued > 0 && qTimer <= 0) {
      if (drop(30 + Math.random() * (W - 60))) queued--;
      else queued = 0;
      qTimer = 0.16;
    }
    for (const b of balls) {
      b.vy += 520 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.age = (b.age || 0) + dt;
      b.rot += b.vx * dt * 0.05;
      if (b.x < 10) (b.x = 10), (b.vx = Math.abs(b.vx) * 0.6);
      if (b.x > W - 10) (b.x = W - 10), (b.vx = -Math.abs(b.vx) * 0.6);
      for (const p of pegs) {
        const dx = b.x - p.x;
        const dy = b.y - p.y;
        const d = Math.hypot(dx, dy);
        const min = 4 + 7;
        if (d < min && d > 0) {
          const nx = dx / d;
          const ny = dy / d;
          b.x = p.x + nx * min;
          b.y = p.y + ny * min;
          const dot = b.vx * nx + b.vy * ny;
          if (dot < 0) {
            b.vx -= 1.5 * dot * nx;
            b.vy -= 1.5 * dot * ny;
            b.vx += (Math.random() - 0.5) * 40;
            b.vx *= 0.85;
            b.vy *= 0.6;
          }
          if (p.hit < 0.5) sfx.sfxPeg(p.row);
          p.hit = 1;
        }
      }
      // A petal resting on a peg must never hold a reward indefinitely.
      if (b.age >= 7) { b.y = jarY + 11; }
      if (b.y > jarY + 10) {
        const j = Math.max(0, Math.min(JARS.length - 1, Math.floor(b.x / jarW)));
        b.done = true;
        flash[j] = 1;
        pops.push({ x: (j + 0.5) * jarW, y: jarY - 6, t: 0, text: `+${JARS[j]}` });
        sfx.sfxJar(JARS[j]);
        award(JARS[j]);
      }
    }
    for (let k = balls.length - 1; k >= 0; k--) if (balls[k].done) balls.splice(k, 1);
    for (const p of pegs) p.hit = Math.max(0, p.hit - dt * 4);
    flash = flash.map((f) => Math.max(0, f - dt * 2.5));
    for (const p of pops) p.t += dt;
    while (pops.length && pops[0].t > 1) pops.shift();
  };
  const draw = () => {
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#fbf3e4');
    bg.addColorStop(1, '#efe0c4');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    // Lattice of lavender sprigs.
    // Soft garden light behind the lattice.
    const glow = g.createRadialGradient(W / 2, 40, 10, W / 2, 40, 220);
    glow.addColorStop(0, 'rgba(255,236,190,.7)');
    glow.addColorStop(1, 'rgba(255,236,190,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, W, H);
    for (const p of pegs) {
      // A lavender sprig: a short stem with three buds that brighten when hit.
      const k = 1 + p.hit * 0.35;
      g.strokeStyle = 'rgba(79,122,74,.75)';
      g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(p.x, p.y + 2);
      g.lineTo(p.x, p.y + 9);
      g.stroke();
      g.fillStyle = `rgba(${123 + p.hit * 60},${85 + p.hit * 40},212,${0.75 + p.hit * 0.25})`;
      for (const [dx, dy, r] of [[0, -3, 2.6], [-2.4, 0.5, 2.3], [2.4, 0.5, 2.3]]) {
        g.beginPath();
        g.ellipse(p.x + dx * k, p.y + dy * k, r * k, r * 1.25 * k, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
    // Jars.
    JARS.forEach((m, j) => {
      const x = j * jarW + 4;
      const w = jarW - 8;
      const hi = m >= 6 ? '#e9a23b' : m >= 3 ? '#d8435f' : '#7fa7b8';
      g.fillStyle = `rgba(255,255,255,${0.55 + flash[j] * 0.45})`;
      g.strokeStyle = hi;
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(x, jarY, w, 40, [4, 4, 10, 10]);
      g.fill();
      g.stroke();
      g.fillStyle = hi;
      g.globalAlpha = 0.35 + flash[j] * 0.5;
      g.fillRect(x + 2, jarY + 22, w - 4, 16);
      g.globalAlpha = 1;
      g.fillStyle = '#4a2a1a';
      g.font = '800 13px Nunito, sans-serif';
      g.textAlign = 'center';
      g.fillText(`x${m}`, x + w / 2, jarY + 18);
    });
    // Petals.
    for (const b of balls) {
      g.save();
      g.translate(b.x, b.y);
      g.rotate(b.rot);
      g.fillStyle = '#f7c9d4';
      g.strokeStyle = '#d8435f';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(0, -7);
      g.quadraticCurveTo(7, -1, 0, 7);
      g.quadraticCurveTo(-7, -1, 0, -7);
      g.fill();
      g.stroke();
      g.restore();
    }
    for (const p of pops) {
      g.globalAlpha = 1 - p.t;
      g.fillStyle = '#6b4226';
      g.font = '800 16px Nunito, sans-serif';
      g.fillText(p.text, p.x, p.y - p.t * 30);
      g.globalAlpha = 1;
    }
    // The how-to sits in the garden itself until the first petal falls, so the
    // card needs no extra line under it.
    if (!dropped) {
      g.save();
      g.textAlign = 'center';
      g.font = '800 14px Nunito, sans-serif';
      const msg = 'Tap the garden to drop a petal';
      const w = g.measureText(msg).width + 28;
      g.fillStyle = 'rgba(255,250,240,0.92)';
      g.beginPath();
      g.roundRect(W / 2 - w / 2, 10, w, 28, 14);
      g.fill();
      g.fillStyle = '#6b4226';
      g.fillText(msg, W / 2, 29);
      g.restore();
    }
  };
  track();
  // Test hook: step the garden without waiting for animation frames.
  cv.__step = (n) => {
    for (let k = 0; k < n; k++) stepSim(1 / 60);
    draw();
  };
  requestAnimationFrame(frame);
}

// ---------- The Morning Post: a daily letter from Celeste ----------
// Notes: Words of Wonders drew no prize on its streak dots, so every day here shows
// its gift from day one. Critical Strike charged to repair a broken streak, so a
// missed day here simply waits. Royal Match's Daily Refill returns a lost bonus on
// the next login, so the first letter of the day refills one drop of Celeste's Touch.
export const POST = [
  { petals: 5, text: 'The island has one bakery and no perfume. I already miss the shop. C.' },
  { hints: 1, text: 'Marin brought me oranges today. He says you work late. Good. C.' },
  { flacon: 1, text: 'A spare bottle from my old stock, hidden under the counter. C.' },
  { petals: 10, text: 'The light turns three times every night. I count it before I sleep. C.' },
  { hints: 2, text: 'Never pour in a hurry. The blend tells you when it is ready. C.' },
  { petals: 15, text: 'Fia wrote. She says the shop smells of neroli again. Thank you. C.' },
  { flacon: 1, petals: 20, text: 'One week. Come and visit when the perfumes are done. The boat is blue. C.' },
];
export const today = () => new Date().toDateString();
export function postDue(save) {
  const ev = save.ev;
  ev.post = ev.post || { last: '', day: 0 };
  return save.level >= 2 && ev.post.last !== today();
}
const prizeText = (p) =>
  [p.petals ? `+${p.petals} petals` : '', p.hints ? `+${p.hints} hint${p.hints > 1 ? 's' : ''}` : '', p.flacon ? '+1 spare bottle' : ''].filter(Boolean).join(', ');
// What petals are for, said where they are first given (second phone playtest,
// 14 Dec: "+5 petals" on Level 8, with nothing yet to spend them on).
export const petalNote = (save, add = 0) =>
  isOpen(save, 'drop')
    ? `Petals feed the Petal Drop on the home screen. You will have ${save.ev.petals + add}.`
    : `Petals are kept for the Petal Drop, a flower game that opens at Level ${OPENS.drop + 1}.`;
const prizeIcon = (p) => (p.flacon ? MINI.flacon : p.hints ? MINI.hint : ICON.petal);
export function postCard(save, { claim }) {
  const ev = save.ev;
  ev.post = ev.post || { last: '', day: 0 };
  const day = ev.post.day % 7;
  const due = postDue(save);
  const dots = POST.map(
    (p, k) => `<div class="post-day ${k < day ? 'done' : ''} ${k === day ? 'today' : ''} ${k === 6 ? 'big' : ''}"><span class="post-ico">${prizeIcon(p)}</span><i>Day ${k + 1}</i></div>`,
  ).join('');
  const p = POST[day];
  return {
    kicker: 'The Morning Post',
    icon: `<svg viewBox="0 0 24 24"><rect x="2.5" y="5.5" width="19" height="13" rx="2" fill="#f4ead4" stroke="#a07a40" stroke-width="1.4"/><path d="M3 6.5l9 6.5 9-6.5" fill="none" stroke="#a07a40" stroke-width="1.4"/><circle cx="12" cy="13" r="2.6" fill="#c2415b"/></svg>`,
    title: due ? 'A letter from the island' : 'Tomorrow’s letter is on its way',
    body: `<div class="post-row">${dots}</div>
      ${due ? `<div class="post-letter">${p.text}</div><div class="ev-reward">${prizeText(p)}</div>${p.petals ? `<p class="ev-small">${petalNote(save, p.petals)}</p>` : ''}` : `<p class="ev-small">Missing a day never resets the letters. They wait for you.</p>`}`,
    cta: due ? 'Keep the gift' : 'Back', // the letter is already open on the card; the button takes its gift
    onOk: due ? claim : null,
  };
}
export function claimPost(save) {
  if (!postDue(save)) return false;
  const ev = save.ev;
  const p = POST[ev.post.day % 7];
  if (p.petals) ev.petals += p.petals;
  if (p.hints) ev.bonusHints += p.hints;
  if (p.flacon) save.bottle += p.flacon;
  ev.post.day++;
  ev.post.last = today();
  let refill = false;
  if (isOpen(save, 'touch') && ev.touch === 0) {
    ev.touch = 1;
    refill = true;
  }
  return refill;
}

// ---------- Customer orders: an original event for a perfume shop ----------
// A villager asks for one scent to be finished first. It changes the plan of an
// ordinary level instead of adding another screen. The scent asked for is one the
// solver can finish first, so an order is never impossible.
OPENS.order = 27;
const CUSTOMERS = [
  ['fia', 'Fia', 'Something for the bakery window. Could you finish the {c} first?', 'Perfect. The whole street will smell it.'],
  ['vito', 'Vito', 'A scent for the post office. The {c} first, please.', 'The letters will smell lovely tomorrow.'],
  ['marin', 'Marin', 'For the boat. Could you bottle the {c} before anything else?', 'Thank you. The sea will not mind it.'],
  ['ambrose', 'Ambrose', 'The lamp room is cold. The {c} first, if you can.', 'One, two, three. Warm already.'],
];
export function orderDue(save, levelIndex, lv) {
  // replays from the Recipe book pay no petals, orders included
  return isOpen(save, 'order') && !lv.finale && levelIndex % 3 === 1 && save.stars[levelIndex] == null;
}
export function makeOrder(save, colorName, color) {
  const ev = save.ev;
  ev.orders = (ev.orders || 0) + 1;
  const c = CUSTOMERS[ev.orders % CUSTOMERS.length];
  return { who: c[0], name: c[1], ask: c[2].replace('{c}', colorName), thanks: c[3], color, colorName, done: null };
}
export function orderResult(save, order) {
  if (!order) return '';
  if (order.done === true) {
    save.ev.petals += 6;
    save.ev.ordersDone = (save.ev.ordersDone || 0) + 1;
    return `<span class="chip">${portraitMini(order.who)}Order ready <small>+6 petals</small></span>`;
  }
  return `<span class="chip">${portraitMini(order.who)}<small>wanted ${order.colorName} first</small></span>`;
}
const portraitMini = (who) => `<span class="mini-face">${portrait(who, 'smile', 22)}</span>`;
export function orderIntro() {
  return {
    kicker: 'New in Rose Bay',
    icon: `<svg viewBox="0 0 24 24"><path d="M5 4h14v16l-3-2-2 2-2-2-2 2-2-2-3 2z" fill="#f4ead4" stroke="#a07a40" stroke-width="1.4" stroke-linejoin="round"/><path d="M8 8.5h8M8 12h8M8 15.5h5" stroke="#a07a40" stroke-width="1.4" stroke-linecap="round"/></svg>`,
    title: 'Customer orders',
    body: `<p>Now and then a neighbour asks for one scent before the others. Finish that bottle first for 6 petals. The level counts either way.</p>${say('fia', 'joy', 'You are the perfumer now. We all want something!')}`,
  };
}
