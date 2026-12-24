/* Celestial Atlas: one board a day, the same for everyone on the same calendar date, from a
   fixed round of 28 (js/puzzles.js). The first solution keeps one fragment of a constellation.
   Nothing is lost by missing a day: every past board waits in the Atlas. No streak, no timer. */
(function (root) {
  'use strict';
  const SH = root.SH, MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  (SH.modes = SH.modes || []).push(function (host) {
    if (!SH.Flags.on('atlas')) return;
    const OPENS = 14, { Side, Trials, Art } = SH, LIST = SH.PUZZLES.ATLAS, S = () => host.save.side.atlas;
    let testDay = null, week = 0;
    const today = () => testDay == null ? Side.dayOf(new Date()) : testDay;
    const done = (slot) => S().done['a' + (slot + 1)];
    const fragment = (slot) => Art.ATLAS[Math.floor(slot / 7)].parts[slot % 7];
    // the date a board had, or has, in the round the player is in
    const dayFor = (slot, day) => day - Side.slotOf(day) + slot;
    const short = (day) => { const d = Side.dateOf(day); return d.d + ' ' + MONTH[d.m]; };

    function open(w) {
      const day = today(), slot = Side.slotOf(day), days = Side.openSlots(Side.visitAtlas(S(), day), day); host.persist(); host.act('celestial atlas', 'open');
      week = typeof w === 'number' ? w : Math.floor(slot / 7);
      const p = LIST[slot], d = Side.dateOf(day), A = Art.ATLAS[week], have = Side.fragmentsOf(S(), week), n = have.filter(Boolean).length;
      const dots = Art.ATLAS.map((a, i) => { const k = Side.fragmentsOf(S(), i).filter(Boolean).length; return '<button class="wk' + (i === week ? ' on' : '') + '" data-w="' + i + '" aria-label="' + a.name + ', ' + k + ' of 7 fragments"><canvas aria-hidden="true"></canvas><small>' + k + '/7</small></button>'; }).join('');
      const list = Array.from({ length: 7 }, (_, k) => { const s = week * 7 + k, q = LIST[s], isOpen = days.includes(s), r = done(s);
        return '<button class="day' + (r ? ' done' : '') + (s === slot ? ' today' : '') + '" data-s="' + s + '"' + (isOpen ? '' : ' disabled') + '><i>' + (r ? '✦' : '✧') + '</i><span><b>' + q.name + '</b><em>' + (r ? fragment(s).name + ' · ' + (r.best === 1 ? 'first flight' : 'best ' + r.best + ' flights') : isOpen ? 'Ready when you are' : 'Opens ' + short(dayFor(s, day))) + '</em></span><u>' + (s === slot ? 'Today' : short(dayFor(s, day))) + '</u></button>'; }).join('');
      host.openSheet('Celestial Atlas', '<section class="today-card"><p class="kicker">' + DAY[d.w] + ' ' + d.d + ' ' + MONTH[d.m] + '</p><h2>' + p.name + '</h2><p>' + (done(slot) ? 'Solved. Come back to it any time you like.' : 'Today’s sky, the same for everyone. Solve it to keep a fragment.') + '</p><button class="btn ' + (done(slot) ? '' : 'primary') + '" id="at-go">' + (done(slot) ? 'Fly it again' : 'Fly today’s sky') + '</button></section>' +
        '<div class="figure"><canvas id="at-art" role="img" aria-label="' + A.name + ', ' + n + ' of 7 fragments found"></canvas><b>' + (n === 7 ? A.name : 'A constellation in ' + (7 - n) + (n === 6 ? ' more piece' : ' more pieces')) + '</b></div>' +
        '<nav class="weeks">' + dots + '</nav><div class="days">' + list + '</div><p class="note">Past skies stay here. There is nothing to keep up with.</p>', host.goHome, (el) => {
        const c = Art.fit(el.querySelector('#at-art')); c.g.translate((c.w - c.h) / 2, 0); Art.atlas(c.g, week, c.h, have);
        el.querySelectorAll('.wk').forEach((b, i) => { const m = Art.fit(b.querySelector('canvas')); Art.atlas(m.g, i, m.h, Side.fragmentsOf(S(), i)); b.onclick = () => { const y = el.querySelector('.sh-body').scrollTop; host.Audio.tap(); open(i); document.querySelector('#sheet .sh-body').scrollTop = y; }; });
        el.querySelector('#at-go').onclick = () => { host.Audio.tap(); play(slot); };
        el.querySelectorAll('.day').forEach((b) => b.onclick = () => { host.Audio.tap(); play(+b.dataset.s); });
      });
    }
    function play(slot) {
      const p = LIST[slot], back = () => open(Math.floor(slot / 7)); host.act('celestial atlas', 'start');
      Trials.meetFirst(p, 'Celestial Atlas', back, () => host.startTrial({ level: p, seed: 41 + slot, title: 'Celestial Atlas', name: p.name, mark: '✧', tip: done(slot) ? '' : 'Fly as often as you like. One solution keeps the fragment.', sight: 1.45, leave: back, onWin: (w) => win(slot, w) }));
    }
    function win(slot, w) {
      const p = LIST[slot], wk = Math.floor(slot / 7), res = Side.record(S().done, p.id, { flights: w.flights, centre: w.perfects, angle: w.angle, power: w.power });
      const have = Side.fragmentsOf(S(), wk), n = have.filter(Boolean).length, whole = res.first && n === 7; host.persist(); host.act('celestial atlas', 'done');
      const now = Side.slotOf(today()), back = () => open(wk);
      Trials.solved({ kicker: whole ? 'Constellation complete' : res.first ? 'Fragment found' : 'Solved again', title: whole ? Art.ATLAS[wk].name : res.first ? fragment(slot).name : p.name, sub: whole ? 'Seven skies, one picture.' : n + ' of 7 fragments',
        art: '<div class="figure small"><canvas id="at-new" aria-hidden="true"></canvas></div>',
        rows: [['This visit', w.flights === 1 ? 'First flight' : w.flights + ' flights'], ['Your best', res.r.best === 1 ? 'First flight' : res.r.best + ' flights']].concat(p.hoops.length > 1 ? [['Centred hoops', w.perfects + ' of ' + p.hoops.length]] : []),
        shot: { id: p.id, angle: w.angle, power: w.power },
        onMount: (c) => { const cv = c.querySelector('#at-new'), t0 = performance.now(), len = host.R.reduced || !res.first ? 1 : 1100;
          const draw = (t) => { if (!cv.isConnected) return; const k = Math.max(0, Math.min(1, (t - t0 - (len > 1 ? 350 : 0)) / len)), e = 1 - Math.pow(1 - k, 3), m = Art.fit(cv); m.g.translate((m.w - m.h) / 2, 0); Art.atlas(m.g, wk, m.h, have, res.first ? { fresh: slot % 7, k: e } : null); if (k < 1) requestAnimationFrame(draw); }; requestAnimationFrame(draw); },
        buttons: [['at-list', 'Back to the Atlas', back, 'primary'], ['at-again', 'Fly it again', () => play(slot)]].concat(slot !== now && !done(now) ? [['at-today', 'Today’s sky', () => play(now)]] : []) });
      if (whole) host.Audio.unlock();
    }
    host.extras.push(() => { const isOpen = host.save.unlocked > OPENS, slot = Side.slotOf(today()), r = done(slot), n = Object.keys(S().done).length;
      return { id: 'atlas', name: 'Celestial Atlas', open: isOpen, near: host.save.unlocked >= OPENS - 1, ready: isOpen && !r, running: false, fresh: n === 0,
        sub: !isOpen ? 'After level ' + OPENS : r ? 'Today’s sky is solved' : 'Today · ' + LIST[slot].name, bar: n / 28, go: () => open() }; });
    SH.Atlas = { open, play, setDay: (d) => { testDay = d; }, OPENS };
  });
})(typeof self !== 'undefined' ? self : this);
