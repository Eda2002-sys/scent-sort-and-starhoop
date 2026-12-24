// The story: Elodie, a young perfumer from the city, takes over Maison Celeste, an
// empty perfumery in the seaside town of Rose Bay. Its owner, Madame Celeste,
// moved to the island across the bay and left a notebook of five perfumes half
// made, each promised to someone in town. Each recipient adds a clue about the
// fifth, "the unsent one", for "M.": Marin the fisherman, from chapter 1.
// Every name echoes its perfume (Marin: the sea, Fia: fig, Vito: violet ink,
// Ambrose: amber light), so players remember who goes with which bottle.
import { portrait, castName } from './portraits.js';
import * as sfx from './audio.js';
import { THEME } from './theme.js';
import { markUrl } from './marks.js';

export const PERFUMES = [
  { title: 'Harbor Dawn', for: 'Marin', who: 'the fisherman', color: '#4cc6df', notes: 'Sea salt, lemon, morning wind' },
  { title: 'Sunday Fig', for: 'Fia', who: 'the baker', color: '#3fa98f', notes: 'Fig leaf, warm bread, salt' },
  { title: 'Violet Ink', for: 'Vito', who: 'the postman', color: '#4e3dce', notes: 'Violet, ink, rain on paper' },
  { title: 'Amber Lantern', for: 'Ambrose', who: 'the lighthouse keeper', color: '#e9a23b', notes: 'Amber, cedar, lamp oil' },
  { title: 'The Unsent Rose', for: 'M.', who: 'someone Celeste never named', color: '#d8435f', notes: 'Rose, neroli, sea salt' },
];

// Between levels, the person the perfume is for says one short line on the win
// card, so the story keeps moving without costing play time.
export const CHATTER = [
  // One line per level, each about the note that level adds (testers heard the
  // same four lines repeat inside a chapter). The finale has no line: the
  // perfume's own scene speaks there.
  [
    ['marin', 'smile', "Harbor Dawn! Celeste made it for me every spring. Salt first, always."],
    ['marin', 'joy', 'Lemon peel! Smells like lemons already.'],
    ['marin', 'neutral', 'The tide is turning. Keep going.'],
    ['marin', 'thinking', 'Driftwood. My boat smells just like that.'],
    ['marin', 'joy', 'Ha! Celeste poured just like that.'],
    ['marin', 'smile', 'Wet rope. Now it smells like work.'],
    ['marin', 'thinking', 'Sun on warm stone. More salt, or less?'],
    ['marin', 'smile', 'Bergamot. Celeste always said: a little light.'],
    ['marin', 'neutral', 'Nearly there. The nets are drying.'],
  ],
  [
    ['fia', 'smile', 'Fig leaf, from the tree behind my bakery.'],
    ['fia', 'joy', 'The pastries are almost out of the oven!'],
    ['fia', 'smile', 'Fig and salt. Who knew?'],
    ['fia', 'joy', 'Honey, one spoon. Never two.'],
    ['fia', 'thinking', 'Two plates every Sunday. I still wonder.'],
    ['fia', 'smile', 'Butter. The whole street knows that smell.'],
    ['fia', 'smile', 'Cinnamon! You have flour on your nose, dear.'],
    ['fia', 'neutral', 'Warm milk. The shop bell rings at six.'],
    ['fia', 'joy', 'Fig skin, the sweetest part. Almost Sunday!'],
  ],
  [
    ['vito', 'smile', 'Rain is coming. Perfect for violets.'],
    ['vito', 'joy', 'Ink and violets, my two favorite things.'],
    ['vito', 'neutral', 'Rain on paper. Every letter smells of it.'],
    ['vito', 'thinking', 'One more envelope came back today.'],
    ['vito', 'smile', 'Envelope glue. Do not tell anyone I like it.'],
    ['vito', 'neutral', 'The blue boat is still in the harbor.'],
    ['vito', 'thinking', 'Every morning, the same wet cobbles.'],
    ['vito', 'smile', 'A cedar pencil behind the ear. Always.'],
    ['vito', 'joy', 'Sealing wax! Now it is a real letter.'],
  ],
  [
    ['ambrose', 'smile', 'The lamp is warm. So is the amber.'],
    ['ambrose', 'neutral', 'Cedar stairs, one hundred and twelve of them.'],
    ['ambrose', 'smile', 'Lamp oil. That is my whole life.'],
    ['ambrose', 'thinking', 'Three turns, once a year. Never missed.'],
    ['ambrose', 'neutral', 'Fog tonight. Good night for perfume.'],
    ['ambrose', 'joy', 'Tobacco leaf! Careful, that one is strong.'],
    ['ambrose', 'thinking', 'Sea fog. The ships need the light most now.'],
    ['ambrose', 'smile', 'Deep and warm, like the lamp room at midnight.'],
    ['ambrose', 'joy', 'Smoked tea. Almost done, then.'],
  ],
  [
    ['marin', 'sad', 'Forty years. What will I even say?'],
    ['fia', 'joy', 'The whole town is waiting, Elodie!'],
    ['vito', 'smile', 'Sea spray on the wind today. A good sign.'],
    ['ambrose', 'smile', 'Vanilla, and the lamp oil is ready.'],
    ['vito', 'thinking', 'I kept every letter that came back.'],
    ['fia', 'smile', 'Peonies on every table, just in case.'],
    ['marin', 'thinking', 'Do you think she still wears roses?'],
    ['ambrose', 'neutral', 'I will light the lamp early tonight.'],
    ['marin', 'smile', 'Sandalwood. Steady hands now, like Celeste.'],
  ],
];

// Every level adds one named note to the chapter's perfume, so each level has
// its own small identity on the header and the win card.
export const NOTES = [
  ['Sea salt', 'Lemon peel', 'Morning wind', 'Driftwood', 'Seagrass', 'Wet rope', 'Sun on stone', 'Bergamot', 'Fishing net', 'White musk'],
  ['Fig leaf', 'Warm crust', 'Salt flakes', 'Honey', 'Orange zest', 'Butter', 'Cinnamon bark', 'Warm milk', 'Fig skin', 'Sunday sugar'],
  ['Violet petal', 'Iron ink', 'Rain on paper', 'Old satchel', 'Envelope glue', 'Iris root', 'Wet cobbles', 'Cedar pencil', 'Sealing wax', 'Lilac'],
  ['Amber resin', 'Cedar', 'Lamp oil', 'Brass polish', 'Wool coat', 'Tobacco leaf', 'Sea fog', 'Labdanum', 'Smoked tea', 'Vanilla bean'],
  ['Rose', 'Neroli', 'Sea spray', 'Vanilla', 'Old letter', 'Peony', 'Pink pepper', 'Orris', 'Sandalwood', 'Courage'],
];

// Each level's note is carried by one essence on that level's board (the essence
// index into THEME.colors): Sea salt by Sea Salt, Lemon peel by Amber, Sealing wax
// by Rose. Sorting that essence is what adds the note, and the chapter's perfume
// fills with these colors layer by layer, so a finished perfume shows the ten
// essences the player sorted for it. test/notes.test.js checks every one is on its board.
export const NOTE_ESSENCE = [
  [9, 1, 5, 1, 2, 6, 1, 6, 5, 9],
  [2, 8, 10, 1, 4, 10, 8, 10, 3, 1],
  [3, 5, 9, 1, 6, 5, 9, 1, 0, 7],
  [1, 8, 4, 1, 3, 8, 5, 1, 2, 10],
  [0, 4, 9, 10, 1, 7, 0, 5, 8, 0],
];
export const noteEssence = (level) => NOTE_ESSENCE[Math.floor(level / 10)][level % 10];
// The layer colors of perfume k, bottom first, for the notes collected so far
// (an array of ten booleans, or a count of the first notes).
export function noteLayers(k, notes) {
  const has = typeof notes === 'number' ? (i) => i < notes : (i) => !!notes[i];
  return NOTE_ESSENCE[k].filter((_, i) => has(i)).map((c) => THEME.colors[c]);
}

// The mystery notebook: one clue per finished perfume.
export const CLUES = [
  'Celeste waited at the pier every sunset.',
  'She bought two fig pastries every Sunday.',
  "Her letters went to 'the blue boat'.",
  'Once a year the lighthouse turned three times.',
  'M. is Marin. The blue boat finally crossed the bay.',
];

// 'open' plays before the chapter's first level (chapter 1: after Level 4, so the
// first minutes are play, not story), 'mid' after its Level 5 (chapter 1: Level 8),
// 'end' after its Level 10, right after the bottling ceremony.
export const SCENES = {
  'c1-open': [
    { who: 'elodie', mood: 'smile', text: 'My new shop, Maison Celeste. Dusty, quiet, and still smelling of neroli.' },
    { note: 'To the next perfumer of this house: five perfumes are unfinished. Each was promised to someone in Rose Bay. Please finish them. C.' },
    { who: 'elodie', mood: 'thinking', text: 'Harbor Dawn, for Marin. The fisherman?' },
    { who: 'marin', mood: 'surprised', text: "Celeste's shop, open again! So you are the one finishing my Harbor Dawn." },
    { who: 'marin', mood: 'sad', text: 'This one she never finished. Then she left for the island.' },
    { who: 'elodie', mood: 'smile', text: 'Then let me finish it for you. Every blend will uncover another note.' },
  ],
  'c1-mid': [
    { who: 'marin', mood: 'thinking', text: 'Every evening Celeste walked to the pier at sunset.' },
    { who: 'marin', mood: 'neutral', text: 'She watched the boats come in, as if she waited for one in particular.' },
    { who: 'elodie', mood: 'surprised', text: 'Waiting for whom?' },
    { who: 'marin', mood: 'sad', text: 'That was her secret. Some boats never dare come in.' },
  ],
  'c1-end': [
    { who: 'marin', mood: 'joy', text: 'Salt, lemon, morning wind... This is the harbor when I was young!' },
    { who: 'marin', mood: 'smile', text: 'She tucked a page into my net once. Maybe it was meant for you.' },
    { note: 'Sunday Fig, for Fia. And ask her about Sundays.' },
    { who: 'elodie', mood: 'thinking', text: 'Sundays?' },
  ],
  'c2-open': [
    { who: 'fia', mood: 'joy', text: "Welcome, neighbor! I still bake Celeste's favorite. Fig pastries, still warm." },
    { who: 'fia', mood: 'smile', text: 'She bought two every Sunday. Always two.' },
    { who: 'elodie', mood: 'thinking', text: "Two? Didn't she live alone?" },
  ],
  'c2-mid': [
    { who: 'fia', mood: 'thinking', text: 'She sat by her window with the second pastry on a plate. She never touched it.' },
    { who: 'fia', mood: 'sad', text: 'As if she kept a seat for someone.' },
  ],
  'c2-end': [
    { who: 'fia', mood: 'joy', text: 'It smells like my oven on a Sunday morning. Oh, Elodie!' },
    { who: 'fia', mood: 'smile', text: 'Take this. It came back to my shop by mistake.' },
    { note: "An envelope in Celeste's hand, never opened. On the front, only one letter: M." },
    { who: 'elodie', mood: 'surprised', text: 'M...?' },
  ],
  'c3-open': [
    { who: 'vito', mood: 'smile', text: 'A perfume for the postman? Celeste wrote more letters than anyone in town.' },
    { who: 'vito', mood: 'thinking', text: 'But one letter she wrote every year, and never posted.' },
    { who: 'elodie', mood: 'sad', text: 'Who were they for, Vito?' },
    { who: 'vito', mood: 'neutral', text: 'A postman reads the streets, never the names.' },
  ],
  'c3-mid': [
    { who: 'vito', mood: 'thinking', text: "Though I saw the address once. No street. Just 'the blue boat'." },
    { who: 'elodie', mood: 'surprised', text: 'A boat?' },
  ],
  'c3-end': [
    { who: 'vito', mood: 'joy', text: 'Violets and ink, a mailbag on a rainy day. Perfect.' },
    { who: 'vito', mood: 'smile', text: 'Here. She asked me to give this to the next perfumer, whoever came.' },
    { note: 'Ambrose keeps the light. Ask him what I asked him to keep.' },
  ],
  'c4-open': [
    { who: 'ambrose', mood: 'neutral', text: 'The lighthouse keeper gets a perfume? Celeste had a sense of humor.' },
    { who: 'ambrose', mood: 'smile', text: 'Once a year she asked me to turn the lamp three times. A signal.' },
  ],
  'c4-mid': [
    { who: 'ambrose', mood: 'thinking', text: "Three turns. 'If he is brave enough, he will see it,' she said." },
    { who: 'elodie', mood: 'thinking', text: 'Someone from this town. Someone with a boat.' },
  ],
  'c4-end': [
    { who: 'ambrose', mood: 'joy', text: 'Amber and cedar, the lamp room at midnight. She knew me well.' },
    { who: 'ambrose', mood: 'smile', text: 'She left the last recipe with me. And a name.' },
    { note: 'The Unsent Rose. For M., the fisherman of the blue boat, who never sailed across to me.' },
    { who: 'elodie', mood: 'surprised', text: 'The blue boat... Marin!' },
  ],
  'c5-open': [
    { who: 'elodie', mood: 'thinking', text: 'Two pastries every Sunday. A light every year. Letters to a blue boat.' },
    { who: 'marin', mood: 'sad', text: 'Forty years, and I never dared cross the bay.' },
    { note: 'Rose, neroli, sea salt. The way the harbor smelled the day we met.' },
    { who: 'elodie', mood: 'smile', text: 'Then this perfume will be your courage, Marin.' },
  ],
  'c5-mid': [
    { who: 'fia', mood: 'joy', text: 'The whole town knows! I am baking two pastries for the trip.' },
    { who: 'ambrose', mood: 'smile', text: 'And I will turn the lamp three times tonight.' },
  ],
  'c5-end': [
    { who: 'marin', mood: 'joy', text: 'It smells like the day we met. I am going, Elodie. Tonight.' },
    { who: 'ambrose', mood: 'smile', text: 'One, two, three. The light is on for you, old friend.' },
    { note: 'Two weeks later, a postcard arrives from the island. Two names are signed at the bottom.' },
    { who: 'elodie', mood: 'joy', text: 'Celeste and Marin. At last.' },
  ],
};

// Which scene plays before a level starts (index) or after a level is won.
export function sceneBefore(levelIndex) {
  const ch = Math.floor(levelIndex / 10);
  const k = levelIndex % 10;
  if (ch === 0 && k === 4) return 'c1-open';
  if (ch > 0 && k === 0) return `c${ch + 1}-open`;
  return null;
}
export function sceneAfter(levelIndex) {
  const ch = Math.floor(levelIndex / 10);
  const k = levelIndex % 10;
  // Chapter 1 opens late (after Level 4), so its middle beat waits until Level 8.
  if (k === (ch === 0 ? 7 : 4)) return `c${ch + 1}-mid`;
  if (k === 9) return `c${ch + 1}-end`;
  return null;
}

// Plays a scene as a visual novel: portrait, name plate, text that types in.
// Tap to advance (a tap while typing shows the whole line), Skip ends it.
export const playScene = (root, id) => (SCENES[id] ? playLines(root, SCENES[id]) : Promise.resolve());
// later: adds a second button that leaves for now; the promise then gives 'later'.
export function playLines(root, lines, { later = false } = {}) {
  return new Promise((resolve) => {
    root.innerHTML = `
      <div class="story">
        ${later ? '<button class="story-skip story-later" type="button">Later</button>' : ''}
        <button class="story-skip" type="button">Skip</button>
        <div class="story-stage"></div>
        <div class="story-box">
          <div class="story-name"></div>
          <div class="story-text"></div>
          <div class="story-next" aria-hidden="true"></div>
        </div>
      </div>`;
    root.hidden = false;
    const stage = root.querySelector('.story-stage');
    const box = root.querySelector('.story-box');
    const nameEl = root.querySelector('.story-name');
    const textEl = root.querySelector('.story-text');
    let i = -1;
    let typing = null;
    let full = '';
    let lastWho = null;

    const finish = (how) => {
      clearInterval(typing);
      root.hidden = true;
      root.innerHTML = '';
      resolve(how);
    };
    const typeIn = (text) => {
      full = text;
      clearInterval(typing);
      let n = 0;
      textEl.textContent = '';
      typing = setInterval(() => {
        n += 2;
        textEl.textContent = full.slice(0, n);
        if (n >= full.length) {
          clearInterval(typing);
          typing = null;
        }
      }, 22);
    };
    const next = () => {
      if (typing) {
        clearInterval(typing);
        typing = null;
        textEl.textContent = full;
        return;
      }
      i++;
      if (i >= lines.length) return finish();
      const line = lines[i];
      if (line.note) {
        sfx.sfxPage();
        box.hidden = true;
        stage.innerHTML = `<div class="note-card"><div class="note-seal"></div><p>${line.note}</p><div class="note-hint">Tap to continue</div></div>`;
        lastWho = null;
        full = '';
        return;
      }
      box.hidden = false;
      if (line.who !== lastWho) {
        sfx.sfxVoice(line.who);
        stage.innerHTML = `<div class="story-portrait ${line.who === 'elodie' ? 'left' : 'right'}">${portrait(line.who, line.mood, 210)}</div>`;
      } else {
        stage.querySelector('.story-portrait').innerHTML = portrait(line.who, line.mood, 210);
      }
      lastWho = line.who;
      nameEl.textContent = castName(line.who);
      nameEl.className = `story-name ${line.who === 'elodie' ? 'left' : 'right'}`;
      typeIn(line.text);
    };
    root.querySelector('.story').addEventListener('click', (e) => {
      if (e.target.closest('.story-later')) return finish('later');
      if (e.target.closest('.story-skip')) return finish();
      next();
    });
    next();
  });
}

// One perfume in the collection, in one of three states:
//   done    full, in its own color, crystal stopper on
//   now     the perfume being made: glass with its color filled to the share of
//           notes collected so far
//   future  a dim silhouette: the player sees there is more to find
// 'tone' picks the silhouette for a light card or a dark scene.
let flaconId = 0;
// A layered fill: one soft band per note, bottom first, blended at the seams.
// A finished perfume is blended: one stop per note, so the bands melt into one
// another the way a perfume's notes marry once it is bottled.
export function layerStops(layers, blended = false) {
  const n = layers.length;
  return layers
    .slice()
    .reverse()
    .map((c, j) =>
      blended
        ? `<stop offset="${((j + 0.5) / n).toFixed(3)}" stop-color="${c}"/>`
        : `<stop offset="${((j + 0.35) / n).toFixed(3)}" stop-color="${c}"/><stop offset="${((j + 0.65) / n).toFixed(3)}" stop-color="${c}"/>`)
    .join('');
}

export function collectionFlacon(p, state, { fill = 0, size = 64, tone = 'light', layers = null } = {}) {
  // A finished perfume is one color: its notes have married (the bottling ceremony
  // shows the bands blending). Bands show only while the perfume is being made.
  if (state === 'done') layers = null;
  const id = `cf${++flaconId}`;
  const body = 'M25 20h14v6l9 4c4 2 6 5 6 10v40a8 8 0 0 1-8 8H18a8 8 0 0 1-8-8V40c0-5 2-8 6-10l9-4z';
  const h = Math.round(size * 1.4375);
  if (state === 'future') {
    const shade = tone === 'dark' ? 'rgba(255,232,205,0.1)' : 'rgba(80,50,40,0.16)';
    const edge = tone === 'dark' ? 'rgba(255,232,205,0.55)' : 'rgba(80,50,40,0.32)';
    return `<svg class="cf future" width="${size}" height="${h}" viewBox="0 0 64 92" aria-hidden="true">
      <rect x="22" y="13" width="20" height="7" rx="2" fill="${shade}" stroke="${edge}" stroke-width="1.2"/>
      <path d="${body}" fill="${shade}" stroke="${edge}" stroke-width="1.6" stroke-dasharray="3 3"/>
    </svg>`;
  }
  const f = state === 'done' ? 1 : Math.max(0, Math.min(1, fill));
  const top = 88 - f * 60;
  return `<svg class="cf ${state}" style="--c:${p.color}" width="${size}" height="${h}" viewBox="0 0 64 92" aria-hidden="true">
    <defs>
      <clipPath id="${id}b"><path d="${body}"/></clipPath>
      ${layers && layers.length
        ? `<linearGradient id="${id}l" gradientUnits="userSpaceOnUse" x1="0" y1="${top}" x2="0" y2="88">${layerStops(layers)}</linearGradient>`
        : `<linearGradient id="${id}l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.color}" stop-opacity=".75"/><stop offset="1" stop-color="${p.color}"/></linearGradient>`}
    </defs>
    ${state === 'done' ? `<path d="M24 1 L40 1 L45 9 L32 15 L19 9 Z" fill="${p.color}" stroke="#fff" stroke-width="1.5" opacity=".95"/><path d="M24 1 L32 15 L40 1" stroke="#fff" stroke-width=".8" fill="none" opacity=".6"/>` : ''}
    <rect x="22" y="13" width="20" height="7" rx="2" fill="#d9b26a" stroke="#8c6427" stroke-width=".8"/>
    <path d="${body}" fill="rgba(255,255,255,0.22)"/>
    <g clip-path="url(#${id}b)">
      <rect class="cf-liquid" x="0" y="${top}" width="64" height="${92 - top}" fill="url(#${id}l)"/>
      ${layers && layers.length ? `<rect x="0" y="${top}" width="64" height="${92 - top}" fill="${p.color}" opacity=".22"/><rect x="0" y="${top}" width="64" height="${92 - top}" fill="#fff" opacity=".1"/>` : ''}
      ${f > 0 && f < 1 ? `<path d="M8 ${top} Q20 ${top - 2.5} 32 ${top} T56 ${top}" stroke="#fff" stroke-width="1.4" fill="none" opacity=".55"/>` : ''}
    </g>
    <path d="${body}" fill="none" stroke="${state === 'done' ? '#8c6427' : 'rgba(140,100,39,0.85)'}" stroke-width="2"/>
    <path d="M17 42v34" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>
  </svg>`;
}

// The state of perfume k when 'done' perfumes are finished and 'notes' notes of
// the current one are collected.
export function perfumeState(k, done, notes) {
  if (k < done) return { state: 'done', fill: 1 };
  if (k === done) return { state: 'now', fill: notes / 10 };
  return { state: 'future', fill: 0 };
}

// The shelf: the perfume collection. Finished perfumes stand full and named, the
// one being made fills note by note, the rest are silhouettes. Tapping a started
// perfume opens its page in Madame Celeste's notebook.
export function showShelf(root, { done, fresh = -1, cleared = [], continueLabel, onContinue }) {
  sfx.sfxCardIn();
  const notesOf = (k) => Array.from({ length: 10 }, (_, i) => !!cleared[k * 10 + i]);
  const slots = PERFUMES.map((p, k) => {
    const got = notesOf(k).filter(Boolean).length;
    const { state, fill } = perfumeState(k, done, got);
    const open = state !== 'future' || got > 0;
    return `<${open ? 'button type="button"' : 'div'} class="shelf-slot ${state} ${k === fresh ? 'fresh' : ''}" data-k="${k}" ${open ? `aria-label="${p.title}: open the notebook page"` : ''}>
      ${collectionFlacon(p, state, { fill, layers: noteLayers(k, state === 'done' ? 10 : notesOf(k)) }).replace('<svg ', '<svg preserveAspectRatio="xMidYMax meet" ')}
      <div class="shelf-label">${state === 'done' ? `<b>${p.title}</b><span>for ${p.for}</span>` : state === 'now' ? `<b>${p.title}</b><span>${got} of 10 notes</span>` : ''}</div>
    </${open ? 'button' : 'div'}>`;
  }).join('');
  root.innerHTML = `<div class="card shelf-card">
      <div class="kicker">Maison Celeste shelf</div>
      <h2>${done >= 5 ? 'The shop is open' : `${done} of 5 perfumes`}</h2>
      <div class="shelf">${slots}</div>
      ${fresh >= 0 ? `<p class="shelf-notes">${PERFUMES[fresh].notes}</p>` : ''}
      <div class="clues">
        <div class="clues-head">The mystery of the unsent perfume</div>
        ${CLUES.slice(0, done).map((c, k) => `<div class="clue on ${k === fresh ? 'fresh' : ''}"><span>${k + 1}</span>${c}</div>`).join('')}
        ${done < 5 ? `<div class="clue"><span>${done + 1}</span>Clue ${done + 1} of 5 is in ${PERFUMES[done].title}.</div>` : ''}
      </div>
      <button class="btn" id="shelf-go">${continueLabel}</button>
    </div>`;
  root.hidden = false;
  if (fresh >= 0) setTimeout(() => sfx.sfxWin(), 250);
  root.querySelector('#shelf-go').onclick = () => {
    sfx.sfxTap();
    onContinue();
  };
  root.querySelectorAll('button.shelf-slot').forEach((el) => {
    el.onclick = () => {
      sfx.sfxTap();
      notebookPage(root, +el.dataset.k, { done, notes: notesOf(+el.dataset.k) });
    };
  });
}

// Madame Celeste's notebook: one page per perfume, its ten notes written in as
// the player collects them, so a cleared level reads as a line of the recipe.
// It opens over the shelf and closes back to it.
export function notebookPage(root, k, { done, notes }) {
  const p = PERFUMES[k];
  const finished = k < done;
  const lines = NOTES[k]
    .map((n, i) => (notes[i]
      ? `<li class="nb-line on" style="--i:${i}"><i style="--c:${THEME.colors[NOTE_ESSENCE[k][i]]};--m:${markUrl(NOTE_ESSENCE[k][i], THEME.colors[NOTE_ESSENCE[k][i]])}"></i><span>${n}</span><em>${THEME.names[NOTE_ESSENCE[k][i]]}</em></li>`
      : `<li class="nb-line"><i></i><span class="nb-blank">Level ${k * 10 + i + 1}</span></li>`))
    .join('');
  const got = notes.filter(Boolean).length;
  const layer = document.createElement('div');
  layer.className = 'nb-layer';
  layer.innerHTML = `<div class="card nb-card" role="dialog" aria-label="Notebook page: ${p.title}">
      <div class="kicker">Madame Celeste's notebook</div>
      <h2 class="nb-title">${p.title}</h2>
      <div class="nb-for">for ${p.for}, ${p.who}</div>
      <div class="nb-page">
        <ol class="nb-notes">${lines}</ol>
        <div class="nb-flacon">${collectionFlacon(p, finished ? 'done' : got ? 'now' : 'future', { fill: got / 10, size: 70, layers: noteLayers(k, finished ? 10 : notes) })}</div>
      </div>
      <p class="nb-foot">${finished ? `${p.notes}. <b>Clue:</b> ${CLUES[k]}` : got ? `${10 - got} notes still to find. Each level you finish writes one in.` : 'Not started yet. Each level of this chapter writes one note in.'}</p>
      <button class="btn" type="button">Back to the shelf</button>
    </div>`;
  root.appendChild(layer);
  layer.querySelector('.btn').onclick = () => {
    sfx.sfxTap();
    layer.remove();
  };
}

// The bottling ceremony after a chapter's tenth level: the perfume fills its
// flacon, the crystal stopper drops in and the label writes itself. Tap skips.
export function bottleCeremony(root, k) {
  const p = PERFUMES[k];
  return new Promise((resolve) => {
    root.innerHTML = `<div class="ceremony" style="--c:${p.color}">
      <div class="cer-rays"></div>
      <svg class="cer-flacon" viewBox="0 0 160 230" aria-hidden="true">
        <defs>
          <clipPath id="cerb"><path d="M58 92 C30 100 22 124 22 150 L22 196 C22 212 32 220 48 220 L112 220 C128 220 138 212 138 196 L138 150 C138 124 130 100 102 92 Z"/></clipPath>
          <linearGradient id="cerg" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".3" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#fff" stop-opacity=".3"/></linearGradient>
        </defs>
        <path d="M58 92 C30 100 22 124 22 150 L22 196 C22 212 32 220 48 220 L112 220 C128 220 138 212 138 196 L138 150 C138 124 130 100 102 92 Z" fill="rgba(255,255,255,.2)" stroke="rgba(255,255,255,.85)" stroke-width="2.5"/>
        <linearGradient id="cerl" x1="0" y1="0" x2="0" y2="0.82">${layerStops(noteLayers(k, 10))}</linearGradient>
        <g clip-path="url(#cerb)"><rect class="cer-liquid" x="0" y="230" width="160" height="140" fill="url(#cerl)"/><rect class="cer-liquid cer-marry" x="0" y="230" width="160" height="140" fill="${p.color}"/></g>
        <path d="M58 92 C30 100 22 124 22 150 L22 196 C22 212 32 220 48 220 L112 220 C128 220 138 212 138 196 L138 150 C138 124 130 100 102 92 Z" fill="url(#cerg)"/>
        <path d="M34 128 C30 146 30 176 34 198" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".75"/>
        <rect x="58" y="76" width="44" height="18" rx="4" fill="#d9b26a"/>
        <rect x="64" y="64" width="32" height="14" rx="3" fill="rgba(255,255,255,.35)" stroke="rgba(255,255,255,.8)" stroke-width="1.5"/>
        <path class="cer-stopper" d="M80 6 L104 26 L98 58 L62 58 L56 26 Z" fill="${p.color}" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>
      </svg>
      <div class="cer-label"><b>${p.title}</b><span>for ${p.for}, ${p.who}</span><i>${p.notes}</i></div>
      <div class="cer-burst">${Array.from({ length: 14 }, (_, n) => `<em style="--a:${n * 25.7}deg;--d:${(n % 4) * 0.06}s"></em>`).join('')}</div>
    </div>`;
    root.hidden = false;
    sfx.sfxPour(3, 4, 4, 1.3);
    setTimeout(() => sfx.sfxCork(4), 1500);
    setTimeout(() => sfx.sfxWin(), 1900);
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve();
    };
    root.querySelector('.ceremony').addEventListener('click', finish);
    setTimeout(finish, 4200);
  });
}

// The epilogue after Level 50: all five perfumes on one shelf, the people they
// were made for, and the player's star total. Tap the button to go back.
export function showEpilogue(root, { stars, maxStars, onDone }) {
  const row = PERFUMES.map((p, k) => `<div class="epi-fl" style="--d:${0.3 + k * 0.18}s">${collectionFlacon(p, 'done', { size: 58, layers: noteLayers(k, 10) })}</div>`).join('');
  const cast = ['marin', 'fia', 'vito', 'ambrose', 'elodie']
    .map((id, k) => `<div class="epi-who" style="--d:${1.4 + k * 0.15}s">${portrait(id, 'joy', 52)}<span>${castName(id)}</span></div>`)
    .join('');
  root.innerHTML = `<div class="epilogue">
      <div class="epi-kicker">Rose Bay, the end of summer</div>
      <h2>Maison Celeste <br/>is open again</h2>
      <div class="epi-shelf">${row}</div>
      <article class="postcard"><b>From the island · Two weeks later</b>
      <p>Dear Elodie,</p>
      <p>The M. on the envelope was Marin. I used to wait at the pier for his blue boat. After forty years, three flashes from the lighthouse finally brought him across the bay. I knew your Unsent Rose before I saw his face.</p>
      <p>This Sunday we ate both pastries. The shop is yours now.</p>
      <i>With love, Celeste &amp; Marin</i></article>
      <div class="epi-cast">${cast}</div>
      <div class="epi-stars"><b>${stars}</b> of ${maxStars} stars</div>
      <p class="epi-small">${stars < maxStars ? 'Visit the Recipe book to find your missing stars.' : 'Three stars on all 50 blends. Your collection is complete.'}</p>
      <button class="btn" id="epi-go">Back to the shop</button>
    </div>`;
  root.hidden = false;
  sfx.sfxWin();
  root.querySelector('#epi-go').onclick = () => {
    sfx.sfxTap();
    onDone();
  };
}
