/* Features still in development. Each one is off unless the page is opened with
     ?flags=observatory:1    one feature on (0 turns it off again)
     ?flags=all:1            everything on
   The choice is kept on this device, so a reload keeps it. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.SH = root.SH || {}; root.SH.Flags = api; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const FEATURES = ['observatory', 'atlas', 'forge', 'sky', 'creator', 'motion'];
  const KEY = 'starhoop.flags';
  function parse(text, before) {
    const on = {};
    for (const f of FEATURES) on[f] = !!before && before[f] === true;
    for (const part of String(text || '').split(',')) {
      const [name, value] = part.split(':');
      if (name === 'all') for (const f of FEATURES) on[f] = value !== '0';
      else if (FEATURES.includes(name)) on[name] = value !== '0';
    }
    return on;
  }
  let flags = parse('');
  function load(storage, search) {
    let before = {};
    try { before = JSON.parse(storage.getItem(KEY) || '{}') || {}; } catch (e) { /* damaged: everything off */ }
    const asked = new URLSearchParams(search).get('flags');
    flags = parse(asked, before);
    if (asked != null) try { storage.setItem(KEY, JSON.stringify(flags)); } catch (e) { /* storage blocked: for this visit only */ }
    return flags;
  }
  return { FEATURES, parse, load, on: (name) => flags[name] === true, list: () => FEATURES.filter((f) => flags[f]) };
});
