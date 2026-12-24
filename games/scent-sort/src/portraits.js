// Character busts drawn as SVG cameos. One style for the whole cast: soft painted
// shading with window light from the left, almond eyes with colored irises, layered
// hair with highlight strands, and a costume detail that tells each person's job.
// Each face has six moods (neutral, smile, joy, sad, surprised, thinking).

const CAST = {
  elodie: {
    name: 'Elodie',
    skin: '#f6d2b8', shade: '#d4937a', iris: '#3f7a5a', brow: '#6a2a18', lip: '#c4545a',
    hair: '#7a2e1c', hairLight: '#c0603e', bg: '#f7dccb', glow: '#ffd7a8', lashes: true,
  },
  marin: {
    name: 'Marin',
    skin: '#d9a07a', shade: '#a8684a', iris: '#3a6a9a', brow: '#d8d2ca', lip: '#a85a4a',
    hair: '#e6e1da', hairLight: '#ffffff', bg: '#cfe3ee', glow: '#bfe6f2', old: true, wide: true,
  },
  fia: {
    name: 'Fia',
    skin: '#b97a52', shade: '#87502f', iris: '#4a2c18', brow: '#24150f', lip: '#9a3a4a',
    hair: '#24150f', hairLight: '#4a3026', bg: '#f4e1c4', glow: '#ffe2b0', lashes: true,
  },
  vito: {
    name: 'Vito',
    skin: '#f2c7a4', shade: '#cc9372', iris: '#6b4a2a', brow: '#4a2c1a', lip: '#b5655a',
    hair: '#4a2c1a', hairLight: '#7a4c2e', bg: '#e2e6cd', glow: '#e8dcff',
  },
  ambrose: {
    name: 'Ambrose',
    skin: '#e3ad88', shade: '#b07454', iris: '#4a5a6a', brow: '#a19c96', lip: '#a8604e',
    hair: '#a39e98', hairLight: '#d6d2cc', bg: '#eedbe0', glow: '#ffd08a', old: true, wide: true,
  },
};

export function castName(id) {
  return CAST[id]?.name ?? '';
}

let uid = 0;
const EYE_Y = 122;
const EYES = [98, 142];

const almond = (x, y, w, h) =>
  `M${x - w} ${y} C${x - w + 5} ${y - h} ${x + w - 5} ${y - h} ${x + w} ${y - 1} C${x + w - 6} ${y + h * 0.75} ${x - w + 6} ${y + h * 0.75} ${x - w} ${y} Z`;
const lidLine = (x, y, w, h) => `M${x - w} ${y} C${x - w + 5} ${y - h} ${x + w - 5} ${y - h} ${x + w} ${y - 1}`;

function eyes(c, mood, u) {
  if (mood === 'joy') {
    // Closed, happy crescents.
    return EYES.map(
      (x) => `<path d="M${x - 12} ${EYE_Y + 1} Q${x} ${EYE_Y - 10} ${x + 12} ${EYE_Y + 1}" stroke="#2e1a10" stroke-width="3.4" fill="none" stroke-linecap="round"/>
        ${c.lashes ? `<path d="M${x + (x < 120 ? -12 : 12)} ${EYE_Y + 1} l${x < 120 ? -4 : 4} -3" stroke="#2e1a10" stroke-width="2.4" stroke-linecap="round"/>` : ''}`,
    ).join('');
  }
  const w = mood === 'surprised' ? 13.5 : 13;
  const h = mood === 'surprised' ? 12 : c.old ? 8 : 9.5;
  const look = mood === 'thinking' ? [4, -2.5] : mood === 'sad' ? [0, 1.5] : [0, 0];
  return EYES.map((x, k) => {
    const outer = k === 0 ? -1 : 1;
    const shape = almond(x, EYE_Y, w, h);
    let lid = '';
    if (mood === 'sad') {
      lid = `<rect x="${x - 16}" y="${EYE_Y - 14}" width="32" height="10" fill="${c.skin}" transform="rotate(${outer * -10} ${x} ${EYE_Y})"/>`;
    } else if (mood === 'smile') {
      lid = `<ellipse cx="${x}" cy="${EYE_Y + 10}" rx="16" ry="7" fill="${c.skin}"/>`;
    } else if (c.old) {
      lid = `<rect x="${x - 16}" y="${EYE_Y - 13}" width="32" height="7" fill="${c.skin}"/>`;
    }
    const lidY = mood === 'sad' ? 3 : 0;
    return `<g class="p-eye" style="animation-delay:${(uid % 5) * 0.7}s">
      <clipPath id="${u}e${k}"><path d="${shape}"/></clipPath>
      <path d="${shape}" fill="#fffaf3"/>
      <g clip-path="url(#${u}e${k})">
        <circle cx="${x + 1 + look[0]}" cy="${EYE_Y - 0.5 + look[1]}" r="7" fill="url(#${u}iris)"/>
        <circle cx="${x + 1 + look[0]}" cy="${EYE_Y - 0.5 + look[1]}" r="${mood === 'surprised' ? 2.6 : 3.4}" fill="#140b06"/>
        <circle cx="${x + 3.5 + look[0]}" cy="${EYE_Y - 3.5 + look[1]}" r="2.1" fill="#fff"/>
        <circle cx="${x - 2 + look[0]}" cy="${EYE_Y + 2.5 + look[1]}" r="0.9" fill="#fff" opacity=".8"/>
        <path d="${lidLine(x, EYE_Y, w, h)} L${x + w} ${EYE_Y - 14} L${x - w} ${EYE_Y - 14} Z" fill="#000" opacity=".12" transform="translate(0 2.5)"/>
        ${lid}
      </g>
      <path d="${lidLine(x, EYE_Y + lidY, w, h - lidY)}" stroke="#2a170d" stroke-width="${c.lashes ? 3.4 : 2.6}" fill="none" stroke-linecap="round"/>
      ${c.lashes ? `<path d="M${x + outer * w} ${EYE_Y - 1 + (outer > 0 ? 0 : 1)} l${outer * 4.5} -3.5 M${x + outer * (w - 4)} ${EYE_Y - h + 2.5} l${outer * 3} -3.5" stroke="#2a170d" stroke-width="2" stroke-linecap="round"/>` : ''}
      <path d="M${x - w + 4} ${EYE_Y - h - 3.5} Q${x} ${EYE_Y - h - 8} ${x + w - 3} ${EYE_Y - h - 3}" stroke="${c.shade}" stroke-width="1.4" fill="none" opacity=".55"/>
      <path d="M${x - w + 5} ${EYE_Y + h * 0.72 + 1} Q${x} ${EYE_Y + h * 0.9 + 2} ${x + w - 5} ${EYE_Y + h * 0.72 + 1}" stroke="${c.shade}" stroke-width="1.2" fill="none" opacity=".4"/>
      ${c.old ? `<path d="M${x + outer * (w + 3)} ${EYE_Y - 2} l${outer * 6} -3 M${x + outer * (w + 3)} ${EYE_Y + 2} l${outer * 6} 2" stroke="${c.shade}" stroke-width="1.3" stroke-linecap="round" opacity=".7"/>` : ''}
    </g>`;
  }).join('');
}

function brows(c, mood) {
  const lifts = {
    neutral: [[0, 0], [0, 0]],
    smile: [[1.5, 1.5], [1.5, 1.5]],
    joy: [[3, 3], [3, 3]],
    sad: [[7, -2], [7, -2]],
    surprised: [[7, 6], [7, 6]],
    thinking: [[6, 5], [-1.5, 0]],
  }[mood] || [[0, 0], [0, 0]];
  const thick = c.old ? 6 : c.lashes ? 3.6 : 4.6;
  return EYES.map((x, k) => {
    const s = k === 0 ? 1 : -1; // toward the center
    const [inL, outL] = lifts[k];
    const ix = x + 12 * s;
    const iy = EYE_Y - 15 - inL;
    const ox = x - 16 * s;
    const oy = EYE_Y - 13 - outL;
    const px = x - 2 * s;
    const py = EYE_Y - 22 - (inL + outL) / 2;
    return `<path d="M${ix} ${iy} Q${px} ${py} ${ox} ${oy} Q${px} ${py + thick * 0.7} ${ix} ${iy + thick} Z" fill="${c.brow}"/>`;
  }).join('');
}

function mouth(c, mood) {
  const dark = '#5a1f1c';
  const line = c.lashes ? c.lip : '#8a3f32';
  switch (mood) {
    case 'joy':
      return `<path d="M103 155 Q120 157 137 155 Q134 175 120 176 Q106 175 103 155 Z" fill="${dark}"/>
        <path d="M106 156 Q120 158 134 156 L133 161 Q120 163 107 161 Z" fill="#fff"/>
        <ellipse cx="120" cy="170" rx="8" ry="4" fill="#d8656e"/>
        <path d="M103 155 Q120 152 137 155" stroke="${line}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
    case 'smile':
      return `${c.lashes ? `<path d="M106 157 Q120 169 134 157 Q120 163 106 157 Z" fill="${c.lip}" opacity=".9"/>` : ''}
        <path d="M104 155 Q120 168 136 155" stroke="${line}" stroke-width="3" fill="none" stroke-linecap="round"/>
        <path d="M102 153 q2 2 3 4 M138 153 q-2 2 -3 4" stroke="${c.shade}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
    case 'sad':
      return `<path d="M108 165 Q120 157 132 165" stroke="${line}" stroke-width="3" fill="none" stroke-linecap="round"/>
        ${c.lashes ? `<path d="M111 165 Q120 170 129 165" stroke="${c.lip}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".6"/>` : ''}`;
    case 'surprised':
      return `<ellipse cx="120" cy="163" rx="7" ry="9" fill="${dark}"/>
        <ellipse cx="120" cy="167" rx="4.5" ry="3" fill="#d8656e"/>
        <ellipse cx="120" cy="163" rx="7" ry="9" fill="none" stroke="${line}" stroke-width="2"/>`;
    case 'thinking':
      return `<path d="M109 162 Q121 160 132 155" stroke="${line}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    default:
      return c.lashes
        ? `<path d="M107 158 Q114 155 120 157 Q126 155 133 158 Q126 166 120 166 Q114 166 107 158 Z" fill="${c.lip}"/>
           <path d="M107 158 Q120 162 133 158" stroke="#7a2a2a" stroke-width="1.8" fill="none" stroke-linecap="round"/>
           <ellipse cx="122" cy="162" rx="4" ry="1.4" fill="#fff" opacity=".35"/>`
        : `<path d="M108 159 Q120 163 132 159" stroke="${line}" stroke-width="3" fill="none" stroke-linecap="round"/>
           <path d="M113 165 Q120 167 127 165" stroke="${c.shade}" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".6"/>`;
  }
}

// Hair that sits behind the body.
function back(id, c, u) {
  if (id === 'elodie') {
    return `<path d="M60 118 C50 68 82 38 122 38 C164 38 192 70 184 122 C188 170 194 214 180 250 L62 250 C48 214 54 168 60 118 Z" fill="url(#${u}hair)"/>`;
  }
  if (id === 'fia') {
    return `<g fill="${c.hair}"><circle cx="66" cy="126" r="12"/><circle cx="174" cy="126" r="12"/><circle cx="70" cy="146" r="10"/><circle cx="170" cy="146" r="10"/></g>`;
  }
  return '';
}

function body(id, c) {
  const torso = (fill, light) => `<path d="M24 262 C28 222 66 198 120 196 C174 198 212 222 216 262 Z" fill="${fill}"/>
    <path d="M44 226 C64 208 92 200 118 199" stroke="${light}" stroke-width="7" fill="none" stroke-linecap="round" opacity=".55"/>`;
  switch (id) {
    case 'elodie':
      return `${torso('#2f6f73', '#4f9a9c')}
        <path d="M96 198 L120 232 L144 198" fill="${c.skin}"/>
        <path d="M96 198 L120 232 L144 198" stroke="#245a5d" stroke-width="3" fill="none"/>
        <path d="M100 200 Q120 224 140 200" stroke="#e7c27a" stroke-width="1.4" fill="none"/>
        <g transform="translate(120 222)">
          <rect x="-3" y="-3" width="6" height="4" rx="1" fill="#d9b26a"/>
          <path d="M-5 1 h10 l2 4 v7 a3 3 0 0 1 -3 3 h-8 a3 3 0 0 1 -3 -3 v-7 z" fill="#f08aa0" stroke="#b8862f" stroke-width="1.2"/>
          <path d="M-3 4 v6" stroke="#fff" stroke-width="1.4" opacity=".8"/>
        </g>`;
    case 'marin':
      return `${torso('#26406a', '#3a5d92')}
        <path d="M92 198 C100 210 140 210 148 198 C142 188 98 188 92 198 Z" fill="#1e3458"/>
        <g stroke="#3a5d92" stroke-width="3" fill="none" opacity=".9">
          <path d="M70 216 c6 8 -6 14 0 22 c6 8 -6 14 0 22"/><path d="M170 216 c-6 8 6 14 0 22 c-6 8 6 14 0 22"/>
          <path d="M108 214 c6 8 -6 14 0 22 c6 8 -6 14 0 22"/><path d="M132 214 c-6 8 6 14 0 22 c-6 8 6 14 0 22"/>
        </g>`;
    case 'fia':
      return `${torso('#d0573f', '#ea7b62')}
        <path d="M78 206 L162 206 L172 262 L68 262 Z" fill="#fff6e6"/>
        <path d="M78 206 L162 206" stroke="#e8d3b2" stroke-width="3"/>
        <path d="M86 206 L78 196 M154 206 L162 196" stroke="#fff6e6" stroke-width="6" stroke-linecap="round"/>
        <circle cx="140" cy="236" r="4" fill="#e9d6b6"/><circle cx="104" cy="246" r="3" fill="#e9d6b6"/>`;
    case 'vito':
      return `${torso('#34553a', '#4f7a54')}
        <path d="M96 198 L120 222 L144 198" fill="#efe6d2"/>
        <path d="M96 198 L120 222 L144 198" stroke="#22381f" stroke-width="3" fill="none"/>
        <path d="M112 208 L120 226 L128 208 Z" fill="#8a2f2f"/>
        <circle cx="120" cy="238" r="3.4" fill="#e1b866"/><circle cx="120" cy="252" r="3.4" fill="#e1b866"/>
        <path d="M58 214 L178 262" stroke="#7a4a28" stroke-width="11"/><path d="M58 214 L178 262" stroke="#9a6236" stroke-width="3" transform="translate(0 -3)"/>`;
    case 'ambrose':
      return `${torso('#22304a', '#34466a')}
        <path d="M84 200 L110 240 L120 206 L130 240 L156 200 L150 192 L120 204 L90 192 Z" fill="#1a2538"/>
        <path d="M92 196 C104 210 136 210 148 196 L144 188 C132 196 108 196 96 188 Z" fill="#e39a32"/>
        <path d="M100 200 l6 22 l10 -4 l-4 -18 z" fill="#c97f22"/>
        <circle cx="92" cy="238" r="4" fill="#d9a54a"/><circle cx="148" cy="238" r="4" fill="#d9a54a"/>`;
    default:
      return torso('#555', '#777');
  }
}

// Hair, hats, glasses and beards that sit over the face.
function front(id, c, u) {
  switch (id) {
    case 'elodie':
      return `<path d="M64 106 C60 64 90 42 124 42 C158 42 182 64 178 112 C170 86 152 70 130 68 C112 84 88 90 64 106 Z" fill="url(#${u}hair)"/>
        <path d="M72 108 C62 146 68 186 58 228 C70 222 78 204 80 182 C82 152 78 128 80 110 Z" fill="${c.hair}"/>
        <path d="M168 100 C182 140 178 188 188 230 C176 228 164 214 160 190 C156 160 162 130 160 108 Z" fill="${c.hair}"/>
        <g stroke="${c.hairLight}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7">
          <path d="M82 62 C98 50 128 48 150 58"/><path d="M76 80 C90 66 110 60 126 62"/><path d="M168 120 C174 150 172 180 180 214"/>
        </g>
        <g transform="translate(152 66)">
          ${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-6" rx="4" ry="6.5" fill="#fffdf8" stroke="#efd9c4" stroke-width=".8" transform="rotate(${a})"/>`).join('')}
          <circle r="3" fill="#f2b33d"/>
        </g>
        <path d="M66 138 v6" stroke="#d9b26a" stroke-width="2"/><circle cx="66" cy="147" r="3" fill="#f08aa0" stroke="#b8862f"/>`;
    case 'marin':
      return `<path d="M70 108 C64 118 64 132 68 142 L74 140 C72 128 72 118 76 110 Z M170 108 C176 118 176 132 172 142 L166 140 C168 128 168 118 164 110 Z" fill="${c.hair}"/>
        <path d="M72 136 C72 172 92 198 120 200 C148 198 168 172 168 136 C160 152 148 158 140 160 C132 152 108 152 100 160 C92 158 80 152 72 136 Z" fill="url(#${u}hair)"/>
        <path d="M84 168 q6 10 14 14 M156 168 q-6 10 -14 14 M110 186 q10 4 20 0" stroke="#c9c3bb" stroke-width="2" fill="none" stroke-linecap="round"/>
        <path d="M98 156 C106 146 116 148 120 152 C124 148 134 146 142 156 C134 161 126 158 120 157 C114 158 106 161 98 156 Z" fill="#f4f1ec"/>
        <path d="M62 96 C60 64 88 46 122 46 C156 46 182 62 180 92 C150 84 94 84 62 96 Z" fill="#1f2a3a"/>
        <path d="M78 70 C94 56 120 52 146 56" stroke="#3a4a62" stroke-width="4" fill="none" stroke-linecap="round"/>
        <path d="M60 94 C96 84 150 84 182 92 L182 100 C150 92 96 92 60 102 Z" fill="#121a26"/>
        <path d="M62 94 C96 85 150 85 182 92" stroke="#d9b26a" stroke-width="1.4" fill="none"/>
        <path d="M64 100 C92 92 152 92 180 100 C176 108 150 106 122 104 C94 104 70 108 64 100 Z" fill="#0e141e"/>
        <path d="M74 100 C100 95 146 95 172 100" stroke="#4a5a72" stroke-width="1.5" fill="none"/>`;
    case 'fia':
      return `<g fill="${c.hair}"><circle cx="70" cy="106" r="7"/><circle cx="66" cy="116" r="6"/><circle cx="170" cy="106" r="7"/><circle cx="174" cy="116" r="6"/></g>
        <path d="M60 112 C54 62 86 40 122 40 C158 40 188 62 182 112 C174 88 152 72 122 72 C92 72 70 88 60 112 Z" fill="url(#${u}scarf)"/>
        <g fill="#7a3d6e">${[[84, 60], [108, 50], [134, 50], [158, 60], [96, 74], [146, 72], [72, 86], [170, 88]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.6"/><path d="M${x} ${y - 3} l2 -3" stroke="#4f8a5a" stroke-width="1.6"/>`).join('')}</g>
        <path d="M70 70 C90 54 120 48 150 54" stroke="#ff9f86" stroke-width="3" fill="none" opacity=".6" stroke-linecap="round"/>
        <ellipse cx="172" cy="56" rx="12" ry="8" fill="#d0573f" transform="rotate(-30 172 56)"/>
        <ellipse cx="182" cy="70" rx="10" ry="6" fill="#b8452f" transform="rotate(20 182 70)"/>
        <circle cx="66" cy="142" r="7" fill="none" stroke="#e1b866" stroke-width="2.4"/><circle cx="174" cy="142" r="7" fill="none" stroke="#e1b866" stroke-width="2.4"/>
        <ellipse cx="146" cy="140" rx="8" ry="4" fill="#fff6e6" opacity=".7" transform="rotate(-15 146 140)"/>`;
    case 'vito':
      return `<path d="M68 104 C64 118 66 130 70 138 L76 134 C74 124 74 114 78 106 Z M172 104 C176 118 174 130 170 138 L164 134 C166 124 166 114 162 106 Z" fill="${c.hair}"/>
        <g fill="#a0522d" opacity=".35">${[[86, 136], [94, 140], [80, 142], [146, 136], [154, 140], [160, 134], [116, 134], [124, 136]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4"/>`).join('')}</g>
        <g fill="none" stroke="#6a4a2a" stroke-width="2.4">
          <circle cx="98" cy="122" r="17"/><circle cx="142" cy="122" r="17"/><path d="M115 120 Q120 116 125 120"/><path d="M81 118 L70 114 M159 118 L170 114"/>
        </g>
        <path d="M88 112 l8 -6 M132 112 l8 -6" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".5"/>
        <path d="M70 98 C70 68 94 54 122 54 C150 54 174 68 174 98 Z" fill="#34553a"/>
        <path d="M84 70 C98 60 120 58 140 60" stroke="#4f7a54" stroke-width="4" fill="none" stroke-linecap="round"/>
        <rect x="68" y="88" width="108" height="10" rx="3" fill="#22381f"/>
        <path d="M64 100 C92 92 152 92 180 100 C178 110 156 112 122 110 C90 112 66 110 64 100 Z" fill="#141c12"/>
        <path d="M74 99 C100 94 146 94 170 99" stroke="#4a5a42" stroke-width="1.6" fill="none"/>
        <circle cx="122" cy="76" r="9" fill="#e1b866" stroke="#a77d34" stroke-width="1.5"/>
        <path d="M116 72 h12 v8 h-12 z M116 72 l6 5 l6 -5" stroke="#8a6224" stroke-width="1.4" fill="none"/>`;
    case 'ambrose':
      return `<path d="M68 104 C62 118 64 132 68 140 L74 138 C72 126 72 116 76 108 Z M172 104 C178 118 176 132 172 140 L166 138 C168 126 168 116 164 108 Z" fill="${c.hair}"/>
        <path d="M74 140 C78 170 96 186 120 188 C144 186 162 170 166 140 C158 154 146 160 140 162 C132 154 108 154 100 162 C94 160 82 154 74 140 Z" fill="url(#${u}hair)"/>
        <path d="M100 157 C108 149 116 150 120 153 C124 150 132 149 140 157 C134 161 126 159 120 158 C114 159 106 161 100 157 Z" fill="#bdb8b1"/>
        <path d="M62 104 C58 62 90 42 122 42 C154 42 186 62 182 104 Z" fill="#8f2f35"/>
        <g stroke="#a8434a" stroke-width="2.4">${Array.from({ length: 13 }, (_, k) => `<path d="M${70 + k * 8.5} ${k > 2 && k < 10 ? 50 : 62} L${70 + k * 8.5} 88"/>`).join('')}</g>
        <rect x="58" y="86" width="128" height="20" rx="9" fill="#7a252b"/>
        <g stroke="#933a40" stroke-width="2.4">${Array.from({ length: 15 }, (_, k) => `<path d="M${64 + k * 8.4} 88 v16"/>`).join('')}</g>
        <circle cx="122" cy="38" r="10" fill="#a8434a"/>`;
    default:
      return '';
  }
}

export function portrait(id, mood = 'neutral', size = 150) {
  const c = CAST[id];
  if (!c) return '';
  const u = `p${++uid}`;
  const face =
    'M68 112 C68 74 90 56 120 56 C150 56 172 74 172 112 C172 142 162 164 146 175 C136 181 128 183 120 183 C112 183 104 181 94 175 C78 164 68 142 68 112 Z';
  const faceT = c.wide ? 'transform="translate(120 0) scale(1.05 1) translate(-120 0)"' : '';
  return `<svg class="portrait" width="${size}" height="${Math.round((size * 250) / 240)}" viewBox="0 0 240 250" aria-hidden="true">
    <defs>
      <radialGradient id="${u}bg" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#fffaf2"/><stop offset=".55" stop-color="${c.bg}"/><stop offset="1" stop-color="${c.glow}"/></radialGradient>
      <radialGradient id="${u}skin" cx="36%" cy="34%" r="78%"><stop offset="0" stop-color="#fff4ea"/><stop offset=".22" stop-color="${c.skin}"/><stop offset=".85" stop-color="${c.skin}"/><stop offset="1" stop-color="${c.shade}"/></radialGradient>
      <radialGradient id="${u}iris" cx="50%" cy="30%" r="70%"><stop offset="0" stop-color="#fff" stop-opacity=".25"/><stop offset=".3" stop-color="${c.iris}"/><stop offset="1" stop-color="#111"/></radialGradient>
      <linearGradient id="${u}hair" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c.hairLight}"/><stop offset=".45" stop-color="${c.hair}"/><stop offset="1" stop-color="${c.hair}"/></linearGradient>
      <linearGradient id="${u}scarf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0846a"/><stop offset="1" stop-color="#c4553f"/></linearGradient>
      <linearGradient id="${u}ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbe7b5"/><stop offset=".5" stop-color="#c99a4a"/><stop offset="1" stop-color="#7d5522"/></linearGradient>
      <radialGradient id="${u}sh"><stop offset="0" stop-color="${c.shade}" stop-opacity=".55"/><stop offset=".6" stop-color="${c.shade}" stop-opacity=".25"/><stop offset="1" stop-color="${c.shade}" stop-opacity="0"/></radialGradient>
      <clipPath id="${u}cam"><circle cx="120" cy="125" r="114"/></clipPath>
      <clipPath id="${u}face"><path d="${face}" ${faceT}/></clipPath>
    </defs>
    <g clip-path="url(#${u}cam)">
      <rect width="240" height="250" fill="url(#${u}bg)"/>
      <g fill="#fff" opacity=".35"><circle cx="40" cy="60" r="14"/><circle cx="200" cy="48" r="9"/><circle cx="210" cy="150" r="18" opacity=".5"/><circle cx="30" cy="170" r="10"/></g>
      ${back(id, c, u)}
      ${body(id, c)}
      <path d="M102 158 L102 202 Q120 212 138 202 L138 158 Z" fill="${c.skin}"/>
      <path d="M102 172 Q120 192 138 172 L138 160 L102 160 Z" fill="${c.shade}" opacity=".55"/>
      <ellipse cx="${c.wide ? 63 : 66}" cy="124" rx="8" ry="13" fill="${c.skin}"/><ellipse cx="${c.wide ? 177 : 174}" cy="124" rx="8" ry="13" fill="${c.shade}"/>
      <path d="${face}" ${faceT} fill="url(#${u}skin)"/>
      <g clip-path="url(#${u}face)">
        <ellipse cx="188" cy="128" rx="62" ry="90" fill="url(#${u}sh)"/>
        <ellipse cx="120" cy="58" rx="80" ry="26" fill="url(#${u}sh)"/>
        <ellipse cx="120" cy="196" rx="56" ry="26" fill="url(#${u}sh)"/>
      </g>
      <ellipse cx="88" cy="146" rx="13" ry="8" fill="#ff8a78" opacity=".28"/><ellipse cx="152" cy="146" rx="13" ry="8" fill="#ff8a78" opacity=".24"/>
      <path d="M121 126 C119 138 115 144 117 148 C120 151 125 150 128 147" stroke="${c.shade}" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".8"/>
      <ellipse cx="116" cy="136" rx="2" ry="6" fill="#fff" opacity=".22"/>
      ${c.old ? `<path d="M106 146 Q100 154 103 164 M134 146 Q140 154 137 164" stroke="${c.shade}" stroke-width="1.6" fill="none" opacity=".6"/>` : ''}
      ${eyes(c, mood, u)}
      ${brows(c, mood)}
      ${mouth(c, mood)}
      ${front(id, c, u)}
    </g>
    <circle cx="120" cy="125" r="114" fill="none" stroke="url(#${u}ring)" stroke-width="6"/>
    <circle cx="120" cy="125" r="108.5" fill="none" stroke="#fff4d8" stroke-width="1" opacity=".7"/>
  </svg>`;
}
