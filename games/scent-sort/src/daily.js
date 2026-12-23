// Daily Commission: one recipe puzzle a day, the same for every player on that
// date. It is dealt from a seed made of the date and checked by the solver on the
// phone, then kept in the save so it is built only once a day. The weekday picks a
// twist (frosted glass on Wednesday, a wax seal on Friday, grand flacons on Sunday).
// Notes: Magic Sort's Daily Challenge (Eda's session of 17 Oct) is one puzzle per
// calendar day with attendance rewards, but it adds a timer; ours keeps no timer.
import { pickLevel } from './generator.js';

// Level 18: five levels after Petal Drop and before Market Day (events.js keeps
// the same number as DAILY_AT for its "opens at" tile).
export const DAILY_OPENS = 17;
const TWISTS = [
  { name: 'Grand flacons', r: { colors: 5, empties: 2, capacity: 5 }, t: 30 }, // Sunday
  { name: 'Classic', r: { colors: 6, empties: 2 }, t: 28 },
  { name: 'Classic', r: { colors: 6, empties: 2 }, t: 30 },
  { name: 'Frosted glass', r: { colors: 6, empties: 2, hidden: 1 }, t: 32 },
  { name: 'Classic', r: { colors: 7, empties: 2 }, t: 34 },
  { name: 'Wax seal', r: { colors: 6, empties: 2, seals: 1 }, t: 32 },
  { name: 'Classic', r: { colors: 7, empties: 2 }, t: 36 },
];

export function dayKey(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function seedOf(key) {
  let h = 2166136261;
  for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0) % 1000000;
}

export function twistOf(d = new Date()) {
  return TWISTS[d.getDay()];
}

// The day's level, built once and kept in the save.
export function dailyLevel(save, d = new Date()) {
  const key = dayKey(d);
  const st = (save.daily = save.daily || { streak: 0, best: 0, last: null, level: null });
  if (st.level && st.level.key === key) return st.level;
  const tw = twistOf(d);
  const best = pickLevel({ ...tw.r, recipe: true }, tw.t, { tries: 8, startSeed: seedOf(key) });
  const lv = { key, twist: tw.name, tubes: best.tubes, recipe: best.recipe };
  if (tw.r.capacity) lv.capacity = tw.r.capacity;
  if (best.seals && best.seals.some((x) => x != null)) lv.seals = best.seals;
  if (tw.r.hidden) lv.hidden = tw.r.hidden;
  lv.stats = { moves: best.solutionMoves };
  st.level = lv;
  return lv;
}

export const doneToday = (save, d = new Date()) => save.daily?.last === dayKey(d);

// A win keeps the streak if yesterday was also done. Rewards grow with the
// streak and a full week pays a spare flacon.
export function dailyWin(save, d = new Date()) {
  const st = save.daily;
  const today = dayKey(d);
  if (st.last === today) return { streak: st.streak, repeat: true };
  const y = new Date(d);
  y.setDate(y.getDate() - 1);
  st.streak = st.last === dayKey(y) ? st.streak + 1 : 1;
  st.best = Math.max(st.best, st.streak);
  st.last = today;
  const petals = 4 + Math.min(st.streak, 7);
  const flacon = st.streak % 7 === 0;
  save.ev.petals = (save.ev.petals || 0) + petals;
  if (flacon) save.bottle += 1;
  return { streak: st.streak, petals, flacon };
}

export function dailyStatus(save, d = new Date()) {
  const st = save.daily || { streak: 0 };
  if (doneToday(save, d)) return `Done · ${st.streak} day streak`;
  const y = new Date(d);
  y.setDate(y.getDate() - 1);
  const alive = st.last === dayKey(y) && st.streak > 0;
  return alive ? `Keep your ${st.streak} day streak` : `Today: ${twistOf(d).name}`;
}
