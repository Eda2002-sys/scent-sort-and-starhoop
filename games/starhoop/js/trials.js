/* What the optional modes share: small pictures of a board, a first meeting with an unknown
   mechanic, and the card after a solved board. Each mode adds itself to SH.modes; game.js starts
   them with its host. */
(function (root) {
  'use strict';
  const SH = root.SH, { Side, Sim, Meta } = SH;
  SH.modes = SH.modes || [];
  SH.modes.push(function (host) {
    // one renderer draws every small picture, so ten tiles cost one canvas
    let box = null, tiny = null;
    const W = 162, H = 288, TOP = 34, SHOW = 236;
    function picture(cv, level, o) {
      if (!box) { box = document.createElement('canvas'); box.style.cssText = 'position:fixed;left:-999px;top:0;width:' + W + 'px;height:' + H + 'px'; document.body.appendChild(box); tiny = new SH.Renderer(box); }
      tiny.resize(0, 0); tiny.trail = host.R.trail; tiny.setLevel(level, (o && o.seed) || 7); tiny.frame({ ghosts: [], ready: true }, 0);
      if (o && o.path) line(tiny.g, o.path, o.colors || Meta.TRAILS.comet.colors, 7);
      const k = tiny.dpr; cv.width = Math.round(W * k); cv.height = Math.round(SHOW * k);
      cv.getContext('2d').drawImage(box, 0, TOP * k, W * k, SHOW * k, 0, 0, cv.width, cv.height);
    }
    // a finished flight as one tapered line of light, broken where a wormhole breaks it
    function line(g, path, colors, width) {
      const prism = colors[1] === 'prism', a = SH.Renderer.hexA(colors[0]), b = SH.Renderer.hexA(prism ? '#9fb4ff' : colors[1]), cuts = [0].concat(path.breaks || [], path.length / 2);
      for (let i = 0; i + 1 < cuts.length; i++) { const part = path.slice(cuts[i] * 2, cuts[i + 1] * 2); if (part.length > 5) SH.Renderer.ribbon(g, part, width, a, b, .9, prism, 0); }
    }
    const pathOf = (level, r) => r ? Side.flightPath(Sim, r.parts ? Side.withParts(level, r.parts) : level, r.angle, r.power) : null;

    /* A mechanic the campaign has not shown yet gets one short board of its own, once. */
    function unknown(level) {
      const known = (id) => host.save.tips['mechanic:' + id] || host.save.side.met[id] || SH.LEVELS.slice(0, host.save.unlocked - 1).some((l) => host.boardRules(Sim.prepare(l)).some((r) => r.id === id));
      return host.boardRules(Sim.prepare(level)).filter((r) => !known(r.id));
    }
    function meetFirst(level, title, back, go) {
      const list = unknown(level); if (!list.length) return go();
      const r = list[0], intro = SH.PUZZLES.INTROS.find((i) => i.rule === r.id), met = () => { host.save.side.met[r.id] = 1; host.persist(); meetFirst(level, title, back, go); };
      host.openCard('<p class="kicker">New to you</p><h2>' + intro.name + '</h2><p>' + intro.say + '</p><div class="btns"><button class="btn primary" id="m-try">Try it once</button><button class="btn" id="m-skip">Skip to the challenge</button></div>');
      host.on('m-skip', met);
      host.on('m-try', () => host.startTrial({ level: intro, seed: 90, title: intro.name, name: intro.name, tip: intro.say, sight: 2.4, leave: back,
        onWin: () => { host.openCard('<p class="kicker">Got it</p><h2>' + intro.name + '</h2><p>That is all there is to it. The challenge uses the same idea.</p><div class="btns"><button class="btn primary" id="m-go">On to the challenge</button></div>'); host.on('m-go', met); } }));
    }

    /* After a solved board. o: { title, sub, picture, rows, extra, buttons: [[id, label, fn, class]], shot } */
    function solved(o) {
      const rows = o.rows.map((r, i) => '<div class="row" style="animation-delay:' + (.05 + i * .06).toFixed(2) + 's"><span>' + r[0] + '</span><b>' + r[1] + '</b></div>').join('');
      host.openCard('<p class="kicker">' + o.kicker + '</p><h2>' + o.title + '</h2>' + (o.sub ? '<p class="sub">' + o.sub + '</p>' : '') + (o.art || '') +
        '<div class="rows">' + rows + '</div>' + (o.extra || '') + '<div id="t-more"></div><div class="btns">' + o.buttons.map(([id, label, , cls]) => '<button class="btn ' + (cls || '') + '" id="' + id + '">' + label + '</button>').join('') + '</div>', o.onMount);
      o.buttons.forEach(([id, , fn]) => host.on(id, fn));
      host.Audio.star(1);
      if (o.shot) host.winExtras.forEach((f) => f(document.getElementById('t-more'), o.shot));
    }
    SH.Trials = { picture, line, pathOf, meetFirst, solved, unknown };
  });
})(typeof self !== 'undefined' ? self : this);
