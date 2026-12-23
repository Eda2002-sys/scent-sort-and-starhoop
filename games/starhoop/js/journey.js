// Copy of games/shared/journey.js, written by tools/sync-shared.mjs. Do not edit here.
(function (root) {
'use strict';
// Play notes: what happened in this browser, kept in this browser. Nothing is ever sent.
// Source of games/starhoop/js/journey.js and games/scent-sort/src/journey.js: edit this file,
// then run node tools/sync-shared.mjs. PLAYTEST.md says what every number means.
//
// Events: session {returning, days, input, w, h, flags} · active {ms} · tutorial {step}
//   level_start {level, again} · level_end {level, result: win|fail, ms, again}
//   activity {id, step: seen|open|done|leave} · hint {kind} · reward {kind, n, from}
const CAP = 3000;
const GAP = 30 * 60000; // a visit after half an hour away is a new session

function createJourney({ key, storage, now = () => Date.now(), later = (f, ms) => setTimeout(f, ms) }) {
  let log = null;
  let timer = null;
  let off = false;
  let from = 0;
  const seen = new Set();
  const read = () => {
    try {
      const v = JSON.parse(storage.getItem(key) || '{}') || {};
      off = v.off === true;
      return Array.isArray(v.log) ? v.log.filter((e) => e && typeof e.e === 'string' && Number.isFinite(e.t)) : [];
    } catch {
      return [];
    }
  };
  const all = () => (log ??= read());
  const J = {
    // Held in memory and written at most every 1.5 s, so a busy moment never waits for storage.
    track(e, props = {}) {
      const a = all();
      if (off) return;
      a.push({ t: now(), e, ...props });
      if (a.length > CAP) a.splice(0, a.length - CAP);
      timer ??= later(J.flush, 1500);
    },
    flush() {
      timer = null;
      if (!log) return;
      try {
        storage.setItem(key, JSON.stringify(off ? { off } : { log }));
      } catch {
        /* storage full or blocked: play goes on without notes */
      }
    },
    session(props = {}) {
      const a = all();
      const last = a.at(-1);
      from = now();
      if (last && now() - last.t < GAP) return; // a reload is the same visit
      const first = a.find((e) => e.e === 'session');
      J.track('session', { returning: !!last, days: first ? Math.floor((now() - first.t) / 864e5) : 0, ...props });
    },
    // Time counts only while the game is on screen.
    pause() {
      if (from) J.track('active', { ms: Math.max(0, now() - from) });
      from = 0;
      J.flush();
    },
    resume() {
      if (!from) J.session();
    },
    // An offer on screen counts once for each page opened.
    seen(id) {
      if (seen.has(id)) return;
      seen.add(id);
      J.track('activity', { id, step: 'seen' });
    },
    events: () => all().slice(),
    isOff: () => (all(), off),
    setOff(v) {
      all();
      off = v;
      log = [];
      J.flush();
    },
    clear() {
      log = [];
      J.flush();
    },
  };
  return J;
}

const median = (xs) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) / 2)] : null);

// The same summary for every game, so four games can be read side by side.
// goal: levels won that count as a completed first session.
function summarize(events, { game = '', goal = 3 } = {}) {
  const sessions = [];
  for (const e of [...events].sort((a, b) => a.t - b.t)) {
    const cur = sessions.at(-1);
    if (!cur || e.e === 'session' || e.t - cur.end > GAP) sessions.push({ start: e.t, end: e.t, list: [], ms: 0 });
    const s = sessions.at(-1);
    s.list.push(e);
    s.end = e.t;
    if (e.e === 'active') s.ms += e.ms || 0;
  }
  const of = (name) => events.filter((e) => e.e === name);
  const levels = {};
  for (const e of [...of('level_start'), ...of('level_end')]) {
    const l = (levels[e.level] ??= { level: e.level, starts: 0, again: 0, wins: 0, fails: 0, quits: 0, secs: [] });
    if (e.e === 'level_start') {
      l.starts++;
      if (e.again) l.again++;
    } else {
      l[e.result === 'win' ? 'wins' : 'fails']++;
      if (e.result === 'win' && e.ms) l.secs.push(Math.round(e.ms / 1000));
    }
  }
  const activities = {};
  for (const e of of('activity')) {
    const a = (activities[e.id] ??= { seen: 0, open: 0, done: 0, leave: 0 });
    if (e.step in a) a[e.step]++;
  }
  const count = (name, k) => of(name).reduce((o, e) => ((o[e[k]] = (o[e[k]] || 0) + (e.n || 1)), o), {});
  const first = sessions[0];
  const firstWin = first?.list.find((e) => e.e === 'level_end' && e.result === 'win');
  const tut = of('tutorial').map((e) => e.step);
  // The last thing before each session ended: where people stop.
  const stops = sessions.map((s) => {
    const e = s.list.filter((x) => x.e !== 'active').at(-1);
    return !e ? 'opened only' : e.e === 'level_end' ? `after a ${e.result} on level ${e.level}` : e.e === 'level_start' ? `during level ${e.level}` : e.e === 'activity' ? `${e.id}: ${e.step}` : e.e;
  });
  return {
    schema: 1,
    game,
    sessions: sessions.length,
    returnSessions: Math.max(0, sessions.length - 1),
    playDays: new Set(sessions.map((s) => new Date(s.start).toDateString())).size,
    minutes: sessions.map((s) => +(s.ms / 60000).toFixed(1)),
    firstSession: first ? { won: first.list.filter((e) => e.e === 'level_end' && e.result === 'win').length, goal, completed: first.list.filter((e) => e.e === 'level_end' && e.result === 'win').length >= goal, secondsToFirstWin: firstWin ? Math.round((firstWin.t - first.start) / 1000) : null } : null,
    tutorial: tut.includes('done') ? 'finished' : tut.includes('skip') ? 'skipped' : tut.includes('start') ? 'left' : 'not started',
    levels: Object.values(levels).map(({ secs, ...l }) => ({ ...l, quits: Math.max(0, l.starts - l.wins - l.fails), medianWinSeconds: median(secs) })),
    activities,
    hints: count('hint', 'kind'),
    rewards: count('reward', 'kind'),
    stops,
  };
}

const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const table = (head, rows) => `<div class="jr-wrap"><table><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${c == null ? '' : esc(c)}</td>`).join('')}</tr>`).join('')}</table></div>`;

// The report page: open the game with ?report. For the person running a playtest.
function openReport(doc, J, info) {
  const el = doc.createElement('div');
  el.style.cssText = 'position:fixed;inset:0;z-index:9999;overflow:auto;background:#fff;color:#1d1a2b;font:15px/1.45 system-ui,sans-serif;padding:20px 16px 40px;user-select:text;-webkit-user-select:text';
  const draw = () => {
    const s = summarize(J.events(), info);
    const f = s.firstSession;
    const keep = !J.isOff();
    el.innerHTML = `<style>.jr{max-width:760px;margin:auto}.jr h1{font-size:24px;margin:0 0 4px}.jr h2{font-size:17px;margin:22px 0 6px}.jr p{margin:4px 0}.jr button,.jr a{font:600 15px system-ui;padding:11px 14px;border:1px solid #bbb;border-radius:8px;background:#fff;color:#1d1a2b;margin:8px 6px 0 0;display:inline-block;text-decoration:none}.jr-wrap{overflow-x:auto}.jr table{border-collapse:collapse;width:100%}.jr td,.jr th{text-align:left;padding:6px 8px;border-bottom:1px solid #ddd;font-weight:400}.jr th{font-weight:600}</style>
    <div class="jr"><h1>${esc(info.game)}: play notes</h1><p>From this browser only. Nothing has been sent anywhere.</p>
    <button data-do="save">Save summary</button><button data-do="off">${keep ? 'Stop keeping notes' : 'Keep notes again'}</button><button data-do="clear">Delete notes</button><a href="${esc(info.back || '?')}">Back to the game</a>
    ${!f ? '<p>No notes yet.</p>' : `<h2>Visits</h2>${table(['Visits', 'Days', 'Minutes on screen', 'First win after', 'Wins in the first visit', 'Tutorial'], [[s.sessions, s.playDays, s.minutes.join(', '), f.secondsToFirstWin == null ? 'no win yet' : `${f.secondsToFirstWin} s`, `${f.won} (goal ${f.goal})`, s.tutorial]])}
    <h2>Levels</h2>${table(['Level', 'Starts', 'Again', 'Won', 'Failed', 'Left', 'Seconds to win'], s.levels.map((l) => [l.level, l.starts, l.again, l.wins, l.fails, l.quits, l.medianWinSeconds]))}
    <h2>Optional activities</h2>${table(['Activity', 'Seen', 'Opened', 'Finished', 'Left early'], Object.entries(s.activities).map(([k, a]) => [k, a.seen, a.open, a.done, a.leave]))}
    <h2>Help and rewards</h2>${table(['What', 'Count'], [...Object.entries(s.hints), ...Object.entries(s.rewards)])}
    <h2>Last thing in each visit</h2>${table(['Visit', 'Ended'], s.stops.map((x, i) => [i + 1, x]))}`}</div>`;
    el.querySelectorAll('[data-do]').forEach((b) => (b.onclick = () => {
      if (b.dataset.do === 'save') {
        const a = doc.createElement('a');
        a.href = URL.createObjectURL(new Blob([JSON.stringify(s, null, 1)], { type: 'application/json' }));
        a.download = `${info.game.toLowerCase().replace(/[^a-z]+/g, '-')}-summary.json`;
        a.click();
        return;
      }
      if (b.dataset.do === 'off') J.setOff(keep);
      else if (b.dataset.sure) J.clear();
      else {
        b.dataset.sure = 1;
        b.textContent = 'Tap again to delete';
        return;
      }
      draw();
    }));
  };
  draw();
  doc.body.append(el);
}

// Hooks the notes to the page: time on screen, and the last write before it closes.
function watchPage(win, J, props) {
  J.session(props);
  win.document.addEventListener('visibilitychange', () => (win.document.hidden ? J.pause() : J.resume()));
  win.addEventListener('pagehide', () => J.pause());
}

const api = { createJourney, summarize, openReport, watchPage };
if (typeof module === 'object' && module.exports) module.exports = api;
else { root.SH = root.SH || {}; root.SH.Journey = api; }
})(typeof self !== 'undefined' ? self : this);
