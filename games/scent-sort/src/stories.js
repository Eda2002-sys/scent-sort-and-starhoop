// Rose Bay Stories: three short episodes beside the campaign. Content and rules only
// (stories-ui.js is the screen, stories-art.js the pictures).
//
// An episode is a list of steps. 'choice' splits it: the answer changes the letter, the
// perfume, what people say, the page in the album and the picture on the shop wall. Later
// episodes remember it. An unfinished episode is kept step by step.
import { DISPLAY_MAX, validDesign } from './atelier.js';
import { judge } from './detective.js';

const E = (mood, text) => ({ who: 'elodie', mood, text });
const F = (mood, text) => ({ who: 'fia', mood, text });
const V = (mood, text) => ({ who: 'vito', mood, text });
const M = (mood, text) => ({ who: 'ambrose', mood, text });

export const EPISODES = [
  {
    id: 'baker', title: 'Nobody’s Baker', who: 'fia', after: 22, teaser: 'Fia wants a perfume without bread.',
    steps: ['open', 'choice', 'reply', 'blend', 'bottle', 'after', 'page'],
    open: () => [
      F('neutral', 'Elodie, close the door. I need a perfume, and it must not smell of bread.'),
      E('surprised', 'You? The woman with cinnamon in her hair?'),
      F('thinking', 'That is the trouble. On Saturday I have a ticket for the theater over the hill. One ticket.'),
      F('smile', 'For one evening I do not want to be the baker.'),
    ],
    ask: 'Who should Fia be on Saturday?',
    options: {
      garden: {
        title: 'The girl from the orange garden', sub: 'Where she grew up, before the bakery',
        reply: [F('sad', 'My mother’s garden. I have not said that out loud in years.'), E('smile', 'Then let us say it in perfume.')],
        brief: { letter: '{Above all, petals}, the white ones that fall on your shoes. {A hint of sunlight} on the garden wall. And {no baking}. Promise me.',
          clues: [['lead', 'floral'], ['touch', 'warm'], ['none', 'sweet']],
          tray: [['sunpeel', 'tidemint', 'rainfern'], ['moonrose', 'lanternlily', 'emberpetal'], ['driftcedar', 'nightmoss', 'velvetbean']] },
        name: 'Orange Blossom Row', looks: [['moon', 'crystal', 'wreath', 'sprig'], ['drop', 'brass', 'arch', 'ribbon'], ['shell', 'bulb', 'wreath', 'none']],
        after: [F('joy', 'I sat in row six and smelled of orange blossom.'), F('smile', 'In the break, a stranger asked me where that garden was. I said: with me.'), F('joy', 'On Monday I planted a little tree behind the bakery.')],
        page: 'Fia went to the theater as the girl from the orange garden. There is a small tree behind the bakery now.',
      },
      train: {
        title: 'A stranger from the night train', sub: 'Nobody knows her, and she likes it',
        reply: [F('joy', 'With a long coat, and a secret!'), E('smile', 'The coat is yours. The secret I can bottle.')],
        brief: { letter: '{Plenty of lamp} from the platform, {plenty of timber} from the old carriage, {a touch of breeze} when the door opens. And {no baking}. Promise me.',
          clues: [['clear', 'warm'], ['clear', 'woody'], ['touch', 'fresh'], ['none', 'sweet']],
          tray: [['sunpeel', 'rainfern', 'tidemint'], ['emberpetal', 'moonrose', 'lanternlily'], ['goldresin', 'driftcedar', 'velvetbean']] },
        name: 'The Night Train', looks: [['column', 'brass', 'ink', 'tassel'], ['lantern', 'brass', 'stamp', 'none'], ['moon', 'crystal', 'ink', 'ribbon']],
        after: [F('joy', 'The usher asked which city I came from. I said: several.'), F('surprised', 'Then I cried at the funny part. In front of everybody!'), F('smile', 'On the way home I was the baker again. I had missed her.')],
        page: 'Fia went to the theater as a stranger from the night train. She kept the ticket, and the long coat.',
      },
    },
  },
  {
    id: 'snow', title: 'The Page That Stuck', who: 'elodie', after: 32, teaser: 'Two pages of the notebook are glued together.',
    steps: ['open', 'blend', 'choice', 'swap', 'after', 'page'],
    open: () => [
      E('thinking', 'Two pages of Celeste’s notebook are stuck together. Candle wax.'),
      { note: 'Quiet Snow. Not promised to anyone. It snowed in Rose Bay, and for one hour nobody had anything to do. C.' },
      E('surprised', 'A sixth perfume. She never said a word about it.'),
      V('joy', 'That winter! I could not deliver a single letter. The best day of my career.'),
      E('thinking', 'The names of the notes are smudged. But she wrote down how it felt.'),
    ],
    brief: { letter: 'What I want to keep: {plenty of breeze}, cold and clean. {A hint of petals} from a window somebody forgot to close. {A touch of cream}, the milk left on the steps. {A touch of moss} under all that white.',
      clues: [['clear', 'fresh'], ['touch', 'floral'], ['touch', 'sweet'], ['touch', 'woody']],
      tray: [['fogpearl', 'dewpear', 'rainfern'], ['lanternlily', 'honeybloom', 'moonrose'], ['driftcedar', 'velvetbean', 'beaconamber']] },
    ask: 'The page has room for one more line.',
    options: {
      hers: {
        title: 'Leave it as she wrote it', sub: 'Quiet Snow, by Celeste',
        name: 'Quiet Snow', looks: [['drop', 'crystal', 'arch', 'none']],
        after: [E('smile', 'Every drop as she left it. Some things only need to be found.'), V('surprised', 'It is that hour again. Listen. Nothing!'), V('smile', 'I believe I will sit down for a moment.')],
        page: 'Quiet Snow, finished exactly as Celeste wrote it. When Vito smells it, the mail waits for an hour.',
      },
      mine: {
        title: 'Add a line of my own', sub: 'The same snow, seen by Elodie', swap: ['moonrose', 'inkflower', 'emberpetal'],
        name: 'First Footprints', looks: [['drop', 'wood', 'seal', 'ribbon']],
        after: [E('joy', 'Her snow, and my morning after it. The page has two kinds of ink now.'), V('thinking', 'That is not the snow I remember.'), V('smile', 'It is the moment when the doors open and everybody comes outside.')],
        page: 'Under Celeste’s last line there is one in Elodie’s hand. Since that day she writes in the notebook too.',
      },
    },
  },
  {
    id: 'lanterns', title: 'The Night of the Lanterns', who: 'ambrose', after: 43, teaser: 'Ambrose has something to remember.',
    steps: ['open', 'choice', 'reply', 'blend', 'bottle', 'after', 'page'],
    open: (told) => [
      M('neutral', 'My daughter Nora turns thirty on Sunday. I would like to give her a night.'),
      M('thinking', 'The night she was born, the great lamp failed. And the doctor was still out on the water.'),
      E('surprised', 'What did you do?'),
      M('smile', 'I? Nothing. The town did. They stood on the pier with every lantern they had.'),
      told.baker === 'garden' ? F('joy', 'My mother held two of them, and a branch from the orange garden, for luck.')
        : told.baker === 'train' ? F('joy', 'My mother held two of them, in the long coat I wore to the theater!')
          : F('joy', 'My mother held two of them. And a basket of rolls.'),
    ],
    ask: 'What should Nora be able to smell?',
    options: {
      pier: {
        title: 'The pier full of lanterns', sub: 'Everybody who came',
        reply: [M('joy', 'Eighty-three lanterns. I counted them from the stairs.'), E('smile', 'Then it has to be bright.')],
        brief: { letter: '{Above all, lamp}, all of them at once. {A touch of sea air}, it was November. {A hint of timber} from the pier. And {a hint of sugar}: Fia’s mother had brought rolls.',
          clues: [['lead', 'warm'], ['touch', 'fresh'], ['touch', 'woody'], ['touch', 'sweet']],
          tray: [['sunpeel', 'fogpearl', 'dewpear'], ['emberpetal', 'honeybloom', 'lanternlily'], ['goldresin', 'driftcedar', 'beaconamber']] },
        name: 'Eighty-Three Lanterns', looks: [['lantern', 'brass', 'beacon', 'tassel'], ['column', 'brass', 'seal', 'ribbon'], ['harbor', 'wood', 'chart', 'none']],
        after: [M('joy', 'She opened it on the pier. And then people came out with their lanterns, one after another.'), M('neutral', 'I had told nobody.'), M('smile', 'Well. I had told Vito.')],
        page: 'Nora’s birthday ended on the pier, with more lanterns than the first time.',
      },
      dawn: {
        title: 'The quiet morning after', sub: 'Three people and the sea',
        reply: [M('smile', 'She slept. The sea slept. I did not dare to move.'), E('smile', 'Then it has to be very still.')],
        brief: { letter: '{Plenty of sea air}, very still. {Plenty of cedar}, from the cradle. I had built it far too big. {A hint of flowers} on the sill. And {no fire}: I had let the stove go out.',
          clues: [['clear', 'fresh'], ['clear', 'woody'], ['touch', 'floral'], ['none', 'warm']],
          tray: [['tidemint', 'rainfern', 'sunpeel'], ['lanternlily', 'moonrose', 'inkflower'], ['driftcedar', 'goldresin', 'nightmoss']] },
        name: 'Nora, Asleep', looks: [['moon', 'wood', 'wave', 'none'], ['shell', 'crystal', 'arch', 'ribbon'], ['drop', 'wood', 'wave', 'charm']],
        after: [M('smile', 'She said nothing for a while. Then she asked where the cradle was.'), M('neutral', 'In the lamp room, I said. Full of my socks.'), M('joy', 'We carried it down together. All one hundred and twelve stairs.')],
        page: 'The cradle has moved from the lamp room to Nora’s house. Nobody has asked why yet.',
      },
    },
  },
];
export const episode = (id) => EPISODES.find((e) => e.id === id);
export const optionOf = (e, run) => e.options[run.choice] || null;
export const briefOf = (e, run) => {
  const b = e.brief || optionOf(e, run)?.brief;
  return b && { id: e.id, tier: e.brief ? 2 : 1, who: e.who, ...b };
};
// The steps of this run: 'swap' exists only for the option that has it.
export const stepsOf = (e, run) => e.steps.filter((s) => s !== 'swap' || !run.choice || optionOf(e, run).swap);
const HEARTS = (e, run) => optionOf(e, run)?.swap || [];
export const designOf = (e, run) => {
  const o = optionOf(e, run);
  const [bottle, cap, label, accent] = o.looks[run.look] || o.looks[0];
  return { ...run.blend, ...(run.swap ? { heart: run.swap } : {}), bottle, cap, label, accent, name: o.name };
};

// Is everything this step needs already decided?
const ready = (e, run, step) => {
  const i = e.steps.indexOf(step);
  const past = (s) => e.steps.indexOf(s) >= 0 && e.steps.indexOf(s) < i;
  if (past('choice') && !optionOf(e, run)) return false;
  if (past('blend') && !(validDesign(run.blend) && judge(briefOf(e, run), run.blend).solved)) return false;
  if (past('swap') && optionOf(e, run)?.swap && !HEARTS(e, run).includes(run.swap)) return false;
  return true;
};
const cleanRun = (e, r) => {
  if (!r || typeof r !== 'object') return null;
  const run = { step: e.steps.includes(r.step) ? r.step : 'open' };
  if (typeof r.choice === 'string' && Object.hasOwn(e.options, r.choice)) run.choice = r.choice;
  if (r.blend && typeof r.blend === 'object') run.blend = { top: r.blend.top, heart: r.blend.heart, base: r.blend.base };
  if (HEARTS(e, run).includes(r.swap)) run.swap = r.swap;
  run.look = [0, 1, 2].includes(r.look) ? r.look : 0;
  while (!ready(e, run, run.step)) run.step = e.steps[e.steps.indexOf(run.step) - 1];
  return run;
};
export function initStories(save) {
  const src = save.stories && typeof save.stories === 'object' && !Array.isArray(save.stories) ? save.stories : {};
  const told = {};
  const runs = {};
  for (const e of EPISODES) {
    const t = src.told?.[e.id];
    if (t) {
      const c = cleanRun(e, { ...t, step: 'page' });
      // told stays told: what cannot be read is filled with the first right answer
      if (c.step !== 'page') {
        c.choice = c.choice || Object.keys(e.options)[0];
        if (optionOf(e, c).swap && !c.swap) c.swap = HEARTS(e, c)[0];
        if (!ready(e, c, 'page')) c.blend = firstAnswer(briefOf(e, c));
      }
      told[e.id] = { choice: c.choice, blend: c.blend, swap: c.swap, look: c.look };
    }
    const r = cleanRun(e, src.runs?.[e.id]);
    if (r) runs[e.id] = r;
  }
  save.stories = { ...src, told, runs, met: Array.isArray(src.met) ? src.met.filter((id) => episode(id)) : [] };
  return save.stories;
}
export function firstAnswer(b) {
  for (const top of b.tray[0]) for (const heart of b.tray[1]) for (const base of b.tray[2]) if (judge(b, { top, heart, base }).solved) return { top, heart, base };
  return null;
}
const reached = (save, n) => save.level >= n || save.stars[n - 1] != null;
export const isOpen = (save) => reached(save, EPISODES[0].after);
export const OPENS_AT = EPISODES[0].after;
// 'told', 'started', 'open' or the level it waits for
export function stateOf(save, e) {
  if (save.stories.told[e.id]) return 'told';
  if (!reached(save, e.after)) return e.after;
  return save.stories.runs[e.id] ? 'started' : 'open';
}
export const fresh = (save) => EPISODES.filter((e) => stateOf(save, e) === 'open' && !save.stories.met.includes(e.id));
export const choices = (save) => Object.fromEntries(Object.entries(save.stories.told).map(([k, t]) => [k, t.choice]));

export function start(save, e) {
  if (!save.stories.runs[e.id]) save.stories.runs[e.id] = { step: 'open', look: 0 };
  return save.stories.runs[e.id];
}
export function advance(e, run) {
  const steps = stepsOf(e, run);
  run.step = steps[Math.min(steps.length - 1, steps.indexOf(run.step) + 1)];
}
export function choose(e, run, id) {
  if (run.choice !== id) {
    run.choice = id;
    delete run.swap;
    if (!e.brief) delete run.blend;
    run.look = 0;
  }
}
// Keeps the run as the told story. One story has one page, one picture and one perfume:
// telling it again replaces them and never adds a second one.
export function keep(save, e) {
  const run = save.stories.runs[e.id];
  if (!run || run.step !== 'page') return null;
  const first = !save.stories.told[e.id];
  const before = save.stories.told[e.id];
  const d = designOf(e, run);
  const a = save.atelier;
  const id = `story-${e.id}`;
  const old = a.creations.find((c) => c.id === id);
  if (old) {
    // a name the player gave stays
    const own = before && old.name !== optionOf(e, before).name;
    Object.assign(old, d, own ? { name: old.name } : {});
  } else {
    a.creations.push({ id, ...d });
    if (a.display.length < DISPLAY_MAX) a.display.push(id);
  }
  save.stories.told[e.id] = { choice: run.choice, blend: run.blend, swap: run.swap, look: run.look };
  delete save.stories.runs[e.id];
  return { first };
}
export const drop = (save, e) => void delete save.stories.runs[e.id];
