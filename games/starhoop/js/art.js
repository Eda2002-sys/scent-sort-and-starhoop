/* Original pictures for the optional modes, drawn from paths: the four Atlas constellations
   (seven fragments each) and the twelve Starforge artifacts. No image files. */
(function (root) {
  'use strict';
  const SH = root.SH = root.SH || {};
  // d: outline, f: two fill colours (top, bottom), s: stars on this fragment, w: draw as a thick line instead of a shape
  const ATLAS = [
    { name: 'The Paper Boat', hue: '#8fd8ff', parts: [
      { name: 'Left hull', d: 'M28 122 L100 122 L100 166 L62 166 Z', f: ['#d9f1ff', '#4f8fd6'], s: [[28, 122], [62, 166]] },
      { name: 'Right hull', d: 'M100 122 L172 122 L138 166 L100 166 Z', f: ['#b4dcff', '#3568b8'], s: [[172, 122], [138, 166]] },
      { name: 'Left sail', d: 'M98 42 L98 112 L50 112 Z', f: ['#ffffff', '#86c6f5'], s: [[98, 42], [50, 112]] },
      { name: 'Right sail', d: 'M102 42 L150 112 L102 112 Z', f: ['#e6f4ff', '#5d9fe4'], s: [[150, 112]] },
      { name: 'Folded deck', d: 'M34 118 L50 113 L150 113 L166 118 Z', f: ['#ffffff', '#9ccbf2'], s: [[100, 116]] },
      { name: 'Pennant', d: 'M100 40 L100 16 Q116 22 134 18 Q126 28 134 36 Q116 32 100 40 Z', f: ['#ffd9ec', '#ff6fb5'], s: [[134, 18]] },
      { name: 'Night tide', d: 'M14 178 Q36 164 58 176 Q80 188 102 176 Q124 164 146 176 Q168 188 188 174 L182 186 Q162 198 142 188 Q122 178 102 188 Q80 200 58 188 Q36 178 20 188 Z', f: ['#7ff6e4', '#2562a8'], s: [[14, 178], [188, 174]] } ] },
    { name: 'The Snail', hue: '#a8f0c6', parts: [
      { name: 'Long foot', d: 'M26 160 Q44 146 76 150 L150 150 Q176 150 188 164 Q150 174 92 172 L42 172 Q30 170 26 160 Z', f: ['#d6ffe6', '#3f9f86'], s: [[26, 160], [188, 164]] },
      { name: 'Raised head', d: 'M36 152 Q20 122 38 102 Q58 92 64 114 Q66 134 80 148 L58 154 Z', f: ['#efffe9', '#58bd92'], s: [[38, 102]] },
      { name: 'Two feelers', d: 'M42 104 Q38 84 24 74 M52 100 Q56 80 50 66', w: 5, f: ['#eaffef', '#8fe8bf'], s: [[24, 74], [50, 66]] },
      { name: 'Outer shell', d: 'M70 148 Q56 92 104 68 Q160 56 172 108 Q174 134 158 148 L142 148 Q156 128 150 108 Q138 80 106 90 Q80 104 90 148 Z', f: ['#fff2c9', '#e09a54'], s: [[104, 68], [172, 108]] },
      { name: 'Middle turn', d: 'M92 146 Q82 106 108 94 Q138 86 147 110 Q150 134 134 147 L124 147 Q136 130 131 114 Q122 100 110 108 Q98 118 106 146 Z', f: ['#ffe2b0', '#d07b56'], s: [[147, 110]] },
      { name: 'Quiet centre', d: 'M108 145 Q100 122 112 111 Q126 106 129 118 Q131 134 121 146 Z', f: ['#ffd9c9', '#b9577a'], s: [[116, 124]] },
      { name: 'Garden leaf', d: 'M140 58 Q146 32 180 28 Q184 60 156 68 Q148 66 140 58 Z', f: ['#d8ffb8', '#4aa66a'], s: [[180, 28], [140, 58]] } ] },
    { name: 'The Umbrella', hue: '#ffc0dc', parts: [
      { name: 'First panel', d: 'M98 40 Q38 48 22 114 Q42 98 61 111 Q68 66 98 40 Z', f: ['#ffe3f0', '#e0609d'], s: [[22, 114]] },
      { name: 'Second panel', d: 'M99 40 Q72 68 63 111 Q80 98 99 110 Z', f: ['#fff0f6', '#f286b7'], s: [[62, 111]] },
      { name: 'Third panel', d: 'M101 40 Q128 68 137 111 Q120 98 101 110 Z', f: ['#ffe9d2', '#f2a46a'], s: [[100, 40], [138, 111]] },
      { name: 'Fourth panel', d: 'M102 40 Q162 48 178 114 Q158 98 139 111 Q132 66 102 40 Z', f: ['#ffd9b8', '#dd6f57'], s: [[178, 114]] },
      { name: 'Silver shaft', d: 'M100 24 L100 38 M100 110 L100 162', w: 6, f: ['#ffffff', '#a9b6ea'], s: [[100, 24]] },
      { name: 'Curved handle', d: 'M100 162 Q100 184 84 184 Q69 184 69 168', w: 8, f: ['#ffe6b8', '#c98a4a'], s: [[69, 168]] },
      { name: 'Three drops', d: 'M40 132 Q52 150 40 157 Q28 150 40 132 Z M150 126 Q162 144 150 151 Q138 144 150 126 Z M168 158 Q178 173 168 179 Q158 173 168 158 Z', f: ['#d8f4ff', '#4c9fe0'], s: [[40, 132], [150, 126], [168, 158]] } ] },
    { name: 'The Sleeping Cat', hue: '#c9b8ff', parts: [
      { name: 'Curved back', d: 'M72 104 Q104 72 144 88 Q180 106 174 146 Q168 166 148 168 L92 168 Q104 132 72 104 Z', f: ['#e8dcff', '#6b58c4'], s: [[144, 88], [174, 146]] },
      { name: 'Resting paw', d: 'M112 166 Q104 126 136 118 Q164 122 160 148 Q156 166 140 168 Z', f: ['#f2eaff', '#8a74dc'], s: [[136, 118]] },
      { name: 'Dreaming head', d: 'M30 142 Q26 112 58 108 Q92 110 92 138 Q88 164 60 166 Q34 162 30 142 Z', f: ['#fbf4ff', '#9a84e8'], x: 'M42 136 Q48 142 54 136 M68 136 Q74 142 80 136 M58 146 Q61 150 64 146', s: [[30, 142], [60, 166]] },
      { name: 'Left ear', d: 'M33 120 L30 88 L56 107 Q42 110 33 120 Z', f: ['#ffe0f2', '#a279dd'], s: [[30, 88]] },
      { name: 'Right ear', d: 'M66 107 L90 88 L90 121 Q80 110 66 107 Z', f: ['#ffe0f2', '#a279dd'], s: [[90, 88]] },
      { name: 'Long tail', d: 'M170 158 Q158 186 112 184 Q66 184 48 172', w: 11, f: ['#e8dcff', '#7a66d2'], s: [[112, 184], [48, 172]] },
      { name: 'Watching moon', d: 'M150 22 Q122 34 132 58 Q146 80 172 66 Q148 62 146 44 Q144 32 150 22 Z', f: ['#fff8d8', '#ffc861'], s: [[150, 22], [172, 66]] } ] }
  ];

  const C = (x, y, r) => `M${x - r} ${y} A${r} ${r} 0 1 0 ${x + r} ${y} A${r} ${r} 0 1 0 ${x - r} ${y} Z`;
  // 100 x 100. Each part: [outline, top colour, bottom colour] or [outline, colour, null, line width]
  const RELICS = {
    f1: { name: 'Anchor stone', p: [[C(50, 52, 30), '#8df0e0', '#175a78'], [C(50, 52, 38), '#7ff6ff', null, 1.6], ['M50 14 L50 32 M50 72 L50 90 M12 52 L30 52 M70 52 L88 52', '#dffcff', null, 3], [C(41, 43, 7), '#f4ffff', '#9df0ea']] },
    f2: { name: 'Hand mirror', p: [['M50 12 Q78 14 78 42 Q78 66 50 68 Q22 66 22 42 Q22 14 50 12 Z', '#ffe9ae', '#c67c2e'], ['M50 19 Q70 21 70 42 Q70 60 50 61 Q30 60 30 42 Q30 21 50 19 Z', '#f0fbff', '#5f8fdb'], ['M45 68 L55 68 L58 92 L42 92 Z', '#ffd98a', '#a85c24'], ['M38 48 L52 28 M46 54 L62 32', '#ffffff', null, 2.4]] },
    f3: { name: 'Tide crystal', p: [['M50 8 L72 34 L62 88 L38 88 L28 34 Z', '#dff3ff', '#2d62c4'], ['M50 8 L50 88 L38 88 L28 34 Z', '#a8dcff', '#1d3f94'], ['M28 34 L50 42 L72 34 M50 42 L50 88', '#f2fbff', null, 1.6]] },
    f4: { name: 'Twin compass', p: [[C(36, 50, 25), '#ffc2dd', null, 4], [C(64, 50, 25), '#8df6ff', null, 4], ['M50 24 L56 50 L50 76 L44 50 Z', '#ffffff', '#9d7bff']] },
    f5: { name: 'Corner lamp', p: [['M30 30 L70 30 L78 76 L22 76 Z', '#fff3c0', '#f08a3c'], ['M38 18 L62 18 L70 30 L30 30 Z', '#9a86e8', '#40307e'], ['M18 76 L82 76 L82 86 L18 86 Z', '#8a76dc', '#38296e'], ['M50 40 Q62 54 50 68 Q38 54 50 40 Z', '#ffffff', '#ffcf4a']] },
    f6: { name: 'Slow orrery', p: [['M10 50 Q50 18 90 50 Q50 82 10 50 Z', '#b9a4ff', null, 2.4], ['M50 10 Q82 50 50 90 Q18 50 50 10 Z', '#7ff6ff', null, 2.4], [C(50, 50, 14), '#fff1bd', '#ff9a4a'], [C(82, 42, 6), '#ffd6ea', '#ff5fb0'], [C(38, 20, 5), '#d2fff2', '#2ec9a6']] },
    f7: { name: 'Door key', p: [[C(50, 28, 17), '#c9a2ff', null, 7], ['M46 45 L54 45 L54 90 L46 90 Z', '#e4d2ff', '#7a45dc'], ['M54 70 L68 70 L68 77 L54 77 Z M54 82 L64 82 L64 89 L54 89 Z', '#e4d2ff', '#7a45dc'], [C(50, 28, 6), '#ffffff', '#9d6bff']] },
    f8: { name: 'Echo bell', p: [['M50 14 Q72 18 72 46 Q72 64 84 74 L16 74 Q28 64 28 46 Q28 18 50 14 Z', '#ffedb0', '#c9782c'], [C(50, 81, 8), '#ffe3a0', '#a85a20'], ['M10 40 Q4 52 10 64 M90 40 Q96 52 90 64', '#ffe9b8', null, 3]] },
    f9: { name: 'Pressure glass', p: [['M26 12 L74 12 L74 20 Q74 38 56 50 Q74 62 74 80 L74 88 L26 88 L26 80 Q26 62 44 50 Q26 38 26 20 Z', '#d8f6ff', '#3f7fcf'], ['M33 80 Q36 66 50 62 Q64 66 67 80 Z', '#ffe1f0', '#ff6fb5'], ['M20 12 L80 12 M20 88 L80 88', '#f2e9ff', null, 6]] },
    f10: { name: 'Three string harp', p: [['M24 86 Q16 34 40 16 Q66 10 78 28', '#ffd98a', null, 7], ['M78 28 L70 86 L24 86', '#e79a4a', null, 6], ['M38 30 L36 82 M52 24 L48 82 M66 26 L60 82', '#eaffff', null, 2]] },
    f11: { name: 'Current lantern', p: [['M50 10 Q80 30 74 62 Q66 86 50 90 Q34 86 26 62 Q20 30 50 10 Z', '#c4fff0', '#1f8f94'], ['M50 26 Q66 44 60 62 Q56 74 50 78 Q44 74 40 62 Q34 44 50 26 Z', '#ffffff', '#6be8d0'], ['M50 2 L50 12 M34 94 L66 94', '#dffcff', null, 4]] },
    f12: { name: 'Maker\u2019s star', p: [['M50 4 L61 38 L96 50 L61 62 L50 96 L39 62 L4 50 L39 38 Z', '#ffffff', '#ff8ac4'], ['M50 4 L61 38 L50 50 L39 38 Z M50 96 L61 62 L50 50 L39 62 Z', '#ffe9b0', '#ff9f4a'], [C(50, 50, 9), '#ffffff', '#ffd56b']] }
  };

  const cache = new Map();
  const P2 = (d) => { if (!cache.has(d)) cache.set(d, new Path2D(d)); return cache.get(d); };
  function sparkle(g, x, y, r, a) {
    g.save(); g.globalAlpha *= a; const gl = g.createRadialGradient(x, y, 0, x, y, r * 2.6); gl.addColorStop(0, 'rgba(255,255,255,.8)'); gl.addColorStop(1, 'rgba(160,210,255,0)');
    g.fillStyle = gl; g.beginPath(); g.arc(x, y, r * 2.6, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath();
    g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill(); g.restore();
  }
  /* One constellation in a box of `size`, top left at the current origin. have: seven booleans.
     o.fresh: the fragment that is arriving, o.k: its progress 0 to 1, o.quiet: no outlines of what is missing. */
  function atlas(g, week, size, have, o) {
    const A = ATLAS[week], q = o || {}, all = have.every(Boolean); g.save(); g.scale(size / 200, size / 200);
    if (all) { const gl = g.createRadialGradient(100, 105, 10, 100, 105, 105); gl.addColorStop(0, SH.Renderer.hexA(A.hue).replace('A)', '.26)')); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(-10, -10, 220, 220); }
    g.lineJoin = g.lineCap = 'round';
    A.parts.forEach((p, i) => {
      const path = P2(p.d);
      if (!have[i]) { if (q.quiet) return; g.strokeStyle = 'rgba(190,200,255,.3)'; g.lineWidth = 1.3; g.setLineDash([2, 6]); g.stroke(path); g.setLineDash([]); return; }
      const k = q.fresh === i ? q.k : 1, gr = g.createLinearGradient(60, 20, 120, 180); gr.addColorStop(0, p.f[0]); gr.addColorStop(1, p.f[1]);
      g.save(); g.globalAlpha *= k; if (k < 1) { g.translate(0, -(1 - k) * 26); }
      if (p.w) { g.strokeStyle = gr; g.lineWidth = p.w; g.stroke(path); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1; g.stroke(path); }
      else { g.globalAlpha *= .86; g.fillStyle = gr; g.fill(path); g.globalAlpha = k * (q.alpha || 1); g.strokeStyle = 'rgba(245,250,255,.85)'; g.lineWidth = 1.3; g.stroke(path); }
      if (p.x) { g.strokeStyle = '#3b2c78'; g.lineWidth = 2.2; g.stroke(P2(p.x)); }
      p.s.forEach(([x, y]) => sparkle(g, x, y, 6.5, 1)); g.restore();
    });
    g.restore();
  }
  function relic(g, id, size, alpha) {
    g.save(); g.scale(size / 100, size / 100); g.globalAlpha *= alpha == null ? 1 : alpha; g.lineJoin = g.lineCap = 'round';
    const gl = g.createRadialGradient(50, 50, 6, 50, 50, 52); gl.addColorStop(0, 'rgba(170,200,255,.3)'); gl.addColorStop(1, 'rgba(120,120,255,0)'); g.fillStyle = gl; g.fillRect(-4, -4, 108, 108);
    for (const [d, a, b, w] of RELICS[id].p) {
      if (w) { g.strokeStyle = a; g.lineWidth = w; g.stroke(P2(d)); continue; }
      const gr = g.createLinearGradient(30, 8, 62, 92); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fill(P2(d)); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1; g.stroke(P2(d));
    }
    g.restore();
  }
  // a canvas sized for the screen, ready to draw in CSS pixels
  function fit(cv) { const k = Math.min(2.5, root.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; cv.width = Math.round(w * k); cv.height = Math.round(h * k); const g = cv.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); return { g, w, h }; }
  SH.Art = { ATLAS, RELICS, atlas, relic, sparkle, fit };
})(typeof self !== 'undefined' ? self : this);
