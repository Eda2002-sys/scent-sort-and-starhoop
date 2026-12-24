/* Observatory Challenges: ten studies after the campaign, for the pleasure of one exact flight.
   They pay nothing: a study keeps its picture, a gold ring for a clean solve and your own record.
   Every flight is free. Boards: tools/side-drafts.js. */
(function (root) {
  'use strict';
  const SH = root.SH;
  (SH.modes = SH.modes || []).push(function (host) {
    if (!SH.Flags.on('observatory')) return;
    const { Side, Trials } = SH, LIST = SH.PUZZLES.OBSERVATORY, S = () => host.save.side;
    // gold: solved with the first flight of a visit, or, on a board with two routes, both routes found
    const goldText = (p) => p.routes ? 'Gold: find both routes' : 'Gold: solve it with one flight';
    const count = () => LIST.filter((p) => S().obs[p.id]).length;

    function open() {
      host.act('observatory', 'open');
      const tiles = LIST.map((p) => { const r = S().obs[p.id];
        return '<button class="study' + (r ? ' done' : '') + (r && r.gold ? ' gold' : '') + '" id="st-' + p.id + '"><canvas aria-hidden="true"></canvas><b>' + p.name + '</b><em>' + (r ? (r.best === 1 ? 'First flight' : 'Best: ' + r.best + ' flights') : p.kind) + '</em></button>'; }).join('');
      host.openSheet('Observatory', '<p class="lead">Ten studies of one exact flight. No comets to lose, no rewards to chase.</p>' +
        '<div class="sh-count"><b>' + count() + '</b> of 10 solved</div><div class="studies">' + tiles + '</div>' +
        '<label class="toggle">Show my last flight <input type="checkbox" id="o-ghost"' + (S().ghost ? ' checked' : '') + '></label>', host.goHome, (el) => {
        LIST.forEach((p, i) => { const b = el.querySelector('#st-' + p.id), r = S().obs[p.id]; Trials.picture(b.querySelector('canvas'), p, { seed: 21 + i, path: r && Trials.pathOf(p, r), colors: r && r.gold ? ['#fff3c4', '#ffb52e'] : null }); b.onclick = () => { host.Audio.tap(); play(p); }; });
        el.querySelector('#o-ghost').onchange = (e) => { S().ghost = e.target.checked; host.persist(); };
      });
    }
    function play(p) {
      const i = LIST.indexOf(p); host.act('observatory', 'start');
      host.startTrial({ level: p, seed: 21 + i, title: 'Observatory', name: p.name, mark: i + 1, tip: p.brief, sight: 1.1, leave: open, onWin: (w) => win(p, w) });
    }
    function win(p, w) {
      const way = p.routes ? Side.routeOf(p, w.path) : '', first = !S().obs[p.id], hadGold = !first && S().obs[p.id].gold;
      const res = Side.record(S().obs, p.id, { flights: w.flights, centre: w.perfects, angle: w.angle, power: w.power, way });
      if (p.routes ? res.r.ways.length === 2 : w.flights === 1) res.r.gold = true;
      host.persist(); host.act('observatory', 'done');
      const next = LIST[LIST.indexOf(p) + 1], other = p.routes && res.r.ways.length < 2 ? (way === 'left' ? 'right' : 'left') : '';
      const rows = [['This visit', w.flights === 1 ? 'First flight' : w.flights + ' flights'], ['Your best', res.r.best === 1 ? 'First flight' : res.r.best + ' flights']];
      if (p.hoops.length > 1) rows.push(['Centred hoops', w.perfects + ' of ' + p.hoops.length]);
      Trials.solved({ kicker: p.kind, title: res.r.gold && !hadGold ? 'Gold study' : first ? 'Study solved' : res.better ? 'New personal best' : 'Solved again', sub: p.name,
        art: '<div class="plate' + (res.r.gold ? ' gold' : '') + '"><canvas id="o-plate" aria-hidden="true"></canvas></div>', rows,
        extra: '<p class="note">' + (other ? 'There is another way: pass on the ' + other + '.' : res.r.gold ? 'Nothing left to prove here.' : goldText(p) + '.') + '</p>', shot: { id: p.id, angle: w.angle, power: w.power },
        onMount: (c) => Trials.picture(c.querySelector('#o-plate'), p, { seed: 21 + LIST.indexOf(p), path: w.path, colors: res.r.gold ? ['#fff3c4', '#ffb52e'] : host.R.trail }),
        buttons: [other ? ['o-again', 'Find the other route', () => play(p), 'primary'] : next ? ['o-next', 'Next: ' + next.name, () => play(next), 'primary'] : ['o-list', 'Back to the Observatory', open, 'primary'],
          other ? null : ['o-again', 'Fly it again', () => play(p)], next || other ? ['o-list', 'Observatory', open] : null].filter(Boolean) });
      if (res.r.gold && !hadGold) host.Audio.unlock();
    }
    host.extras.push(() => { const n = count(), isOpen = host.save.unlocked > SH.LEVELS.length;
      return { id: 'observatory', name: 'Observatory', open: isOpen, near: host.save.unlocked >= 45, ready: false, running: n > 0 && n < 10, fresh: n === 0,
        sub: isOpen ? n + ' of 10 studies' : 'After the last level', bar: n / 10, go: open }; });
    SH.Observatory = { open, play: (id) => play(LIST.find((p) => p.id === id)) };
  });
})(typeof self !== 'undefined' ? self : this);
