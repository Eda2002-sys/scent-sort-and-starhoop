// The save: one JSON object in this browser. Rules that keep players' progress safe:
//   - Same key since the first public build, and fields are only added, never renamed or
//     removed, so an older build can still open a newer save.
//   - Anything missing or damaged is repaired field by field; the rest is kept. One bad
//     field used to stop the game from opening at all.
//   - Text that cannot be read, and the last save before a version step, is kept under
//     a second key instead of being overwritten.
export const KEY = 'perfumery.save';
export const BACKUP = 'perfumery.save.backup';
export const VERSION = 2;
const LEVELS = 50;

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const obj = (v) => (isObj(v) ? v : {});
const count = (v, d = 0, max = 1e6) => (Number.isFinite(Number(v)) && v !== null && v !== '' && typeof v !== 'boolean' ? Math.max(0, Math.min(max, Math.floor(Number(v)))) : d);

// A saved board is only resumed if it is whole: the level restarts otherwise.
function boardOk(r) {
  if (!isObj(r) || !Number.isInteger(r.level) || r.level < 0 || r.level >= LEVELS) return false;
  const tubes = (t) => Array.isArray(t) && t.length > 1 && t.every((x) => Array.isArray(x) && x.every((c) => Number.isInteger(c) && c >= 0));
  return tubes(r.tubes) && Array.isArray(r.hidden) && r.hidden.length === r.tubes.length && Array.isArray(r.history) && r.history.every((h) => isObj(h) && tubes(h.tubes));
}

export function repair(raw) {
  const s = Object.assign({ level: 0, bottle: 2, seen: {}, scenes: {}, perfumes: 0, stars: {} }, obj(raw));
  for (const k of ['seen', 'scenes', 'settings', 'decor', 'ev']) s[k] = obj(s[k]);
  const stars = {};
  for (const [k, v] of Object.entries(obj(s.stars))) if (Number.isInteger(+k) && +k >= 0 && +k < LEVELS && count(v) >= 1) stars[k] = Math.min(3, count(v));
  s.stars = stars;
  s.level = Math.min(LEVELS - 1, count(s.level));
  s.bottle = count(s.bottle, 2);
  s.perfumes = Math.min(5, count(s.perfumes));
  if (s.resume != null && !boardOk(s.resume)) s.resume = null;
  if (s.attempt != null && !(Number.isInteger(s.attempt) && s.attempt >= 0 && s.attempt < LEVELS)) s.attempt = null;
  const ev = s.ev;
  for (const k of ['petals', 'bonusHints', 'touch', 'raceRest', 'nightRest', 'bloom', 'bouquets']) if (k in ev) ev[k] = count(ev[k]);
  if ('touch' in ev) ev.touch = Math.min(3, ev.touch);
  for (const k of ['intro', 'pages']) if (k in ev) ev[k] = obj(ev[k]);
  if (ev.race && !(Array.isArray(ev.race.rivals) && ev.race.rivals.length === 4 && Number.isFinite(ev.race.me))) ev.race = null;
  if (ev.night && !(Array.isArray(ev.night.curve) && ev.night.curve.length === 8 && Number.isFinite(ev.night.step) && Number.isFinite(ev.night.lanterns))) ev.night = null;
  if (ev.post != null && !isObj(ev.post)) delete ev.post;
  else if (ev.post) ev.post.day = count(ev.post.day);
  if (s.daily != null && !isObj(s.daily)) delete s.daily;
  return s;
}

// Steps from one version to the next. Version 1 is every save without a number.
const STEPS = {
  2: (s) => s, // the number itself; the new shop activities add their own fields when first used
};

export function loadSave(storage) {
  let text = null;
  try {
    text = storage.getItem(KEY);
  } catch {
    return repair({}); // storage is blocked: the game still runs for this visit
  }
  let raw = null;
  let readable = true;
  try {
    raw = text == null ? {} : JSON.parse(text);
  } catch {
    readable = false;
  }
  const from = isObj(raw) ? count(raw.v, 1) || 1 : 1;
  if (text && (!readable || !isObj(raw) || from < VERSION)) {
    try {
      storage.setItem(BACKUP, text);
    } catch {
      /* no room for a copy: go on with the save itself */
    }
  }
  let s = repair(raw);
  for (let v = from + 1; v <= VERSION; v++) s = STEPS[v](s);
  s.v = Math.max(from, VERSION);
  return s;
}

export function storeSave(storage, save) {
  try {
    storage.setItem(KEY, JSON.stringify(save));
    return true;
  } catch {
    return false; // storage unavailable: progress lasts for this visit
  }
}
