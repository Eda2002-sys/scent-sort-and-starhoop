// Features still in development. Every one is off unless the page is opened with
//   ?flags=atelier:1            one feature on (0 turns it off again)
//   ?flags=all:1                everything on
// The choice is kept on this device, so a reload keeps it.
export const FEATURES = ['atelier', 'detective', 'window', 'stories', 'recipes'];
// A feature that gives things to another one needs it: asking for it turns both on.
const NEEDS = [['stories', 'detective'], ['detective', 'atelier'], ['recipes', 'atelier']];
const KEY = 'perfumery.flags';

export function parseFlags(text, before = {}) {
  const on = {};
  const asked = {};
  for (const f of FEATURES) on[f] = before[f] === true;
  for (const part of String(text || '').split(',')) {
    const [name, value] = part.split(':');
    const v = value !== '0';
    if (name === 'all') for (const f of FEATURES) on[f] = v;
    else if (FEATURES.includes(name)) on[name] = asked[name] = v;
  }
  for (const [f, need] of NEEDS) if (asked[f] && !on[need]) on[need] = asked[need] = true;
  for (const [f, need] of [...NEEDS].reverse()) if (!on[need]) on[f] = false;
  return on;
}

let flags = parseFlags('');
export function loadFlags(storage, search) {
  let before = {};
  try {
    before = JSON.parse(storage.getItem(KEY) || '{}') || {};
  } catch {
    /* damaged: everything off */
  }
  const asked = new URLSearchParams(search).get('flags');
  flags = parseFlags(asked, before);
  if (asked != null) {
    try {
      storage.setItem(KEY, JSON.stringify(flags));
    } catch {
      /* storage blocked: the flags last for this visit */
    }
  }
  return flags;
}
export const flagOn = (name) => flags[name] === true;
