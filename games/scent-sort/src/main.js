import { Board } from './board.js';
import { LEVELS } from './levels.js';
import { THEME } from './theme.js';
import { paintScene } from './scene.js';
import { isSolvedTube, isSealed, pourAmount, pour, cloneTubes, legalMoves, isWon } from './engine.js';
import { solve, searchSteps } from './solver.js';
import { stepsToSafe } from './rewind.js';
import { UNDO_PER_LEVEL, HINTS_PER_LEVEL, starsFor, counterView, classify, failOffers, hintOutcome, spareHelps, startTips } from './session.js';
import * as sfx from './audio.js';
import { sceneBefore, sceneAfter, playScene, showShelf, bottleCeremony, showEpilogue, PERFUMES, CHATTER, NOTES, collectionFlacon, noteEssence, noteLayers } from './story.js';
import { portrait } from './portraits.js';
import { showTitle } from './title.js';
import * as EV from './events.js';
import { SHELVES } from './shelves.js';
import { DECOR, initDecor, openSlots } from './decor.js';
import * as DAILY from './daily.js';
import { schedule } from './pacing.js';
import { loadSave, storeSave } from './save.js';
import { loadFlags, flagOn, FEATURES } from './flags.js';
import * as AT from './atelier.js';
import { flaconSvg, noteGlyph, roomImage, escapeText } from './atelier-art.js';
import { openAtelier } from './atelier-ui.js';
import * as SD from './detective.js';
import * as BW from './window.js';
import { itemImage } from './window-art.js';
import { openWindow } from './window-ui.js';
import { openLetters } from './detective-ui.js';
import * as RS from './stories.js';
import { memoryImage } from './stories-art.js';
import { openStories } from './stories-ui.js';
import { markUrl } from './marks.js';
import * as RC from './recipes.js';
import { recipesPage, openFinish, themeFor, doorLine } from './recipes-ui.js';
import { createJourney, watchPage, openReport } from './journey.js';

const $ = (id) => document.getElementById(id);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const CHAPTERS = PERFUMES;

function levelRules(lv) {
  return ['basics', ...(lv.hidden ? ['frost'] : []), ...(lv.seals?.some(c => c != null) ? ['seal'] : []), ...((lv.capacity || 4) > 4 ? ['grand'] : []), ...(lv.recipe ? ['recipe'] : [])];
}
const INTROS = {
  basics: { kicker: 'How to play', title: 'Blend a perfume', text: 'Tap a bottle, then an empty bottle or one with the same exposed color. Fill each bottle with a single scent to finish the blend.', line: ['smile', 'Think before you pour. Hint suggests one move; Undo takes a pour back; Spare adds an empty bottle. Restart is free.'] },
  frost: {
    kicker: 'New in the shop',
    title: 'Frosted glass',
    text: 'Some layers sit behind frosted glass. Each keeps a faint tint of its color: pour off what sits above to see it clearly.',
    line: ['thinking', 'Celeste kept her secrets well. What is under there?'],
  },
  seal: {
    kicker: 'New in the shop',
    title: 'Wax seals',
    text: 'A sealed bottle stays shut until you finish a bottle of its wax color.',
    line: ['surprised', 'Her wax seals! Each one waits for its own color.'],
  },
  grand: {
    kicker: 'New in the shop',
    title: 'Grand flacons',
    text: 'Bigger bottles hold five layers. More room, more to plan.',
    line: ['joy', 'The grand flacons from the top shelf. Finally!'],
  },
  recipe: {
    kicker: 'New in the shop',
    title: 'The note pyramid',
    text: 'Fill the crystal flacon in the order its ghost layers show: base, heart, then top. One note per pour. The glowing layer is the one it takes next, and Undo can take a note back. Harbor Dawn starts with Sea Salt.',
    line: ['joy', "This is how Celeste wrote her perfumes. Base first, always."],
  },
};

// A light tap of vibration on Android phones (iPhone browsers ignore it). Every vibration
// of the game goes through buzz(), so an app shell only has to replace this one place.
const canBuzz = () => typeof navigator.vibrate === 'function';
const buzz = (p) => {
  try {
    if (save.settings.haptic && canBuzz() && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate(p);
  } catch {
    /* not supported */
  }
};

// One free hint a level; more come from a stock that events fill. With three
// free hints every level, the 50 hints the events paid over a playthrough went
// unused in the meta simulation (tools/meta-sim.mjs), so the rewards meant nothing.
let hintsLeft = HINTS_PER_LEVEL;
// Progress lives in this browser only; if storage is blocked the game still runs (save.js).
function localStore() {
  try {
    return window.localStorage;
  } catch {
    return { getItem: () => null, setItem: () => {} };
  }
}
loadFlags(localStore(), location.search);
Object.assign(EV.OPENS, schedule(EV.OPENS, flagOn));
const save = loadSave(localStore());
save.settings = Object.assign({ sound: true, symbols: true, contrast: false, fast: false, haptic: save.settings?.sound !== false }, save.settings);
// Marks are part of the bottles since the accessibility pass. Older saves carry the old
// default (off) whether the player chose it or not, so they are switched on once.
if (!save.settings.marksOn) Object.assign(save.settings, { symbols: true, marksOn: true });
// An essence shown in the page: its color and its mark.
const dot = (c, theme = THEME) => `--c:${theme.colors[c]};--m:${markUrl(theme.marks[c], theme.colors[c])}`;
const persist = () => storeSave(localStore(), save);

// Play notes for playtests: kept in this browser, never sent (PLAYTEST.md).
const J = createJourney({ key: 'perfumery.journey', storage: localStore() || { getItem: () => null, setItem() {} } });
const purse = () => ({ petals: save.ev.petals, spare: save.bottle, hint: save.ev.bonusHints });
function noteRewards(from, before) {
  const after = purse();
  for (const k of Object.keys(after)) if (after[k] > before[k]) J.track('reward', { kind: k, n: after[k] - before[k], from });
}
// One visit to an optional activity: opened, then finished if its count went up, or left.
async function visit(id, run, count = () => 0) {
  J.track('activity', { id, step: 'open' });
  const [n, had] = [count(), purse()];
  const out = await run();
  J.track('activity', { id, step: count() > n ? 'done' : 'leave' });
  noteRewards(id, had);
  return out;
}
let levelFrom = 0;

EV.initEvents(save);
// A starting stock, so the hint is there on the first hard board before any event pays.
if (!save.ev.hintStock) {
  save.ev.hintStock = true;
  save.ev.bonusHints += 3;
}
initDecor(save);
if (flagOn('atelier')) AT.initAtelier(save);
if (flagOn('detective')) SD.initDetective(save);
if (flagOn('window')) BW.initWindow(save);
if (flagOn('stories')) RS.initStories(save);
if (flagOn('recipes')) RC.initRecipes(save);
// A board saved mid-level is resumed, so a reload is not a restart. Only an attempt
// with nothing to resume (an older save) still counts as starting over.
const canResume = (i) => save.resume && save.resume.level === i;
if (save.attempt != null && !canResume(save.attempt)) {
  EV.onFail(save);
  save.attempt = null;
  persist();
}
const welcomeBack = EV.checkWelcome(save);
let current = LEVELS[save.resume?.level] ? save.resume.level : save.level;
let attemptFailed = false;
let order = null;
let undoLeft = UNDO_PER_LEVEL;
let fails = 0;
// The board outside the story being played (the Daily Commission, or a Signature Recipe
// when it has `signature`), or null during the story levels.
let daily = null;
// Starts over after a pour, counted per level: from the third try on, the level
// starts with a spare flacon on the shelf (Match Factory "Try Again" boosters).
let retry = { level: -1, n: 0 };
let pours = 0;
let levelDone = false;
let pausedFailure = null;
let homeQueued = false;
// spare flacons used on this attempt (a count: restart and undo give each back)
let usedBottle = 0;
// A bonus spare (Celeste's Touch, Welcome back) waits in the Spare button for this
// level only; it is never placed on the board for the player (14 Dec: assistance
// stays the player's choice). Free spares are spent before the player's own.
let freeSpare = 0;
let nextTipTimer = 0;
const SPARE_LESSON = LEVELS.findIndex((l) => /spare/i.test(l.tip || ''));
let usedFree = 0;
const sparesLeft = () => save.bottle + freeSpare;
function spendSpare() {
  if (sparesLeft() <= 0 || !board.addBottle()) return false;
  if (freeSpare > 0) freeSpare--, usedFree++;
  else save.bottle--, usedBottle++;
  J.track('hint', { kind: 'spare bottle' });
  sfx.sfxSpare();
  buzz([12,35,18]);
  showTip('Spare bottle added. Any exposed colour can go into it.', 2200);
  persist();
  return true;
}

let invalidFeedback = { message: '', at: -Infinity };
const board = new Board($('board'), {
  theme: THEME,
  reducedMotion,
  // After the board's own celebration, the essences flow into the perfume; the win
  // card waits for the flow to finish (or for a tap that skips it).
  onWin: () => {
    homeQueued = false;
    const f = daily ? (daily.signature ? signatureFlow() : null) : essenceFlow();
    if (f) f.then(win);
    else win();
  },
  onStuck: () => {
    stuck();
    if (homeQueued) { pausedFailure='stuck'; openHome(); }
  },
  onSettled: () => {
    if (!homeQueued) return checkDeadEnd();
    openHome();
    return true;
  },
  // Explain the actual rule whenever a player needs it; rapid repeat taps do not
  // restart the same message animation. The board's rules never change.
  onInvalid: ({ from, to } = {}) => {
    const src = board.tubes[from], r = board.rules && board.rules.recipe;
    let message;
    if (to == null) {
      message = !src || !src.length ? 'Choose a bottle with liquid first.' :
        board.isRecipe(from) ? 'Add notes to the recipe bottle in order.' :
        'This bottle is complete. Choose an unfinished bottle.';
    } else if (r && to === r.at && src && src.length) {
      const next = r.notes[board.tubes[to].length];
      message = next == null ? 'The recipe is already complete.' : `Next recipe note: ${board.theme.names[next]}.`;
    } else {
      const dest = board.tubes[to];
      message = isSealed(board.tubes, to, board.rules) ? 'This bottle is sealed. Finish its matching color first.' :
        dest && dest.length >= board.capacity ? 'This bottle is full. Choose another.' :
        board.done(from) ? 'This bottle is complete. Choose an unfinished bottle.' :
        'Pour onto the same visible color, or into an empty bottle.';
    }
    const now = performance.now();
    if (invalidFeedback.message !== message || now - invalidFeedback.at > 1500) {
      invalidFeedback = { message, at: now };
      showTip(message, 2600);
    }
  },
  onCombo: (n) => buzz(n >= 3 ? [20, 30, 20, 30, 40] : [20, 30, 30]),
  onMove: (m) => {
    pours++;
    // An attempt in progress is remembered, so closing the app mid-level counts
    // as a restart (a tester reloaded and kept Celeste's Touch 3 of 3).
    // Replays move no events, so they are never an attempt that a reload can fail.
    if (pours === 1 && !daily && save.attempt !== current && save.stars[current] == null) {
      save.attempt = current;
      persist();
    }
    if (order && order.done === null && m.solved && !m.recipe) {
      order.decidedAt = pours;
      order.done = m.color === order.color;
      showTip(order.done ? `${order.name}: ${order.thanks}` : `${order.name} wanted the ${order.colorName} first. Next time!`, 3200);
      renderOrder();
    }
    updateGuide();
    if (m.solved) buzz(18);
    afterMove(m);
  },
  onSealOpen: (e) => {
    if (e.blocked) showTip(`Sealed until a ${board.theme.names[e.color]} bottle is finished.`, 2600);
    if (e.opened) showTip(`The ${board.theme.names[e.color]} seal breaks open!`, 2000);
  },
});

// The player's perfumes that stand in the shop. The drawings load after the first
// paint, so the room is painted once more when they are ready.
function shopCreations() {
  if (!flagOn('atelier')) return [];
  return AT.displayed(save).map((c) => roomImage(c, () => repaint())).filter(Boolean);
}
// The five places of the shop window: objects of the Boutique Window and the perfumes on display.
const shownPerfumes = () => (flagOn('atelier') ? AT.displayed(save).map((c) => c.id) : []);
function shopWindow() {
  if (!flagOn('window')) return null;
  return BW.windowRow(save, shownPerfumes()).map((id) => {
    if (!id) return null;
    if (id.startsWith('p:')) {
      const im = roomImage(AT.displayed(save).find((c) => `p:${c.id}` === id), () => repaint());
      return im && { im, w: 0.84, h: 0.84 * (212 / 160) };
    }
    const im = itemImage(id, () => repaint());
    const o = BW.item(id);
    const w = o.w === 1 ? 0.8 : 1.02;
    return im && { im, w, h: (w * o.h) / o.w };
  });
}
// The pictures of the told stories, each at its own nail.
const shopFrames = () => (flagOn('stories') ? RS.EPISODES.map((e) => save.stories.told[e.id] && memoryImage(`${e.id}-${save.stories.told[e.id].choice}`, () => repaint())) : []);
const storiesOpen = () => flagOn('stories') && RS.isOpen(save);
const windowOpen = () => flagOn('window') && BW.isOpen(save);
const goWindow = () => visit('window', () => openWindow($('overlay'), save, {
  persist, repaint, max: AT.DISPLAY_MAX,
  perfumes: () => (flagOn('atelier') ? save.atelier.creations : []),
  shown: shownPerfumes,
  show: (id, on) => { if (shownPerfumes().includes(id) !== on) AT.toggleDisplay(save, id); },
}), () => BW.solvedCount(save));
const lettersOpen = () => flagOn('detective') && SD.isOpen(save);
const atelierOpen = () => flagOn('atelier') && AT.isOpen(save);
const recipesOpen = () => flagOn('recipes') && RC.isOpen(save);
// table: the caller can start a Signature Recipe when the Atelier closes with one.
const goAtelier = (start, table = false) => visit('atelier', () => openAtelier($('overlay'), save, {
  persist, repaint, reduced: reducedMotion,
  recipes: table && recipesOpen() ? { line: () => doorLine(save), open: (el, page) => recipesPage(el, save, { ...page, persist }) } : null,
}, start), () => save.atelier.creations.length);
async function atelierFromHome(start) {
  const r = await goAtelier(start, true);
  if (r?.play) leaveDaily(() => playSignature(r.play));
  else openHome('Shelf');
}
// Shown once, after the win that opens it. It can be left for later.
function atelierInvite() {
  save.atelier.met = true;
  persist();
  return new Promise((resolve) => {
    const el = overlay(`<div class="kicker">New in the shop</div>
      <h2>The Perfume Atelier</h2>
      <div class="at-invite">${['tidemint', 'moonrose', 'driftcedar'].map((id) => noteGlyph(id, 46)).join('')}</div>
      <p>Celeste’s workbench is yours. Choose three notes, a bottle and a name, and make a perfume nobody has made before.</p>
      ${say('elodie', 'joy', 'Five recipes were hers. This one can be mine.')}
      <button class="btn" id="at-open">Open the Atelier</button><button class="btn ghost" id="at-later">Later</button>
      <p class="ev-small">You find it at Home, under Shelf.</p>`);
    el.querySelector('#at-open').onclick = async () => { sfx.sfxTap(); await goAtelier('new'); resolve(); };
    el.querySelector('#at-later').onclick = () => { sfx.sfxTap(); resolve(); };
  });
}

let paintedChapter = -1;
function repaint() {
  paintedChapter = chapterOf(current);
  paintScene($('scene'), { chapter: paintedChapter, display: CHAPTERS.map((p, k) => ({ color: p.color, done: k < save.perfumes })), decor: save.decor, bouquets: Array.from({ length: Math.min(5, save.ev.bouquets) }, (_, k) => EV.flowerOf(k)), creations: shopCreations(), row: shopWindow(), frames: shopFrames() });
  board.resize();
  paintBackdrop();
}

// On tablets and laptops the game keeps its phone column; the space beside it shows
// the same room, soft and dim, instead of flat dark bars (a tester on iPad).
function paintBackdrop() {
  const bd = $('backdrop');
  if (innerWidth <= 520) {
    bd.width = bd.height = 0;
    return;
  }
  const src = $('scene');
  const w = Math.ceil(innerWidth / 8);
  const h = Math.ceil(innerHeight / 8);
  bd.width = w;
  bd.height = h;
  const k = Math.max(w / src.width, h / src.height);
  const ctx = bd.getContext('2d');
  ctx.drawImage(src, (w - src.width * k) / 2, (h - src.height * k) / 2, src.width * k, src.height * k);
}

const chapterOf = (i) => Math.floor(i / 10);

function setHud() {
  const ch = CHAPTERS[chapterOf(current)];
  $('recipe-chapter').textContent = `Chapter ${chapterOf(current) + 1} · for ${CHAPTERS[chapterOf(current)].for}`;
  $('recipe-title').textContent = ch.title;
  $('level-label').innerHTML = `Level ${current + 1} · <i class="note-dot" style="${dot(noteEssence(current))}"></i>${NOTES[chapterOf(current)][current % 10]}`;
  // The tag is set with the rest of the header, so it is right behind any
  // intro card too (it used to show the previous level's tag until play began).
  const lv = LEVELS[current];
  const tag = $('level-tag');
  tag.hidden = !lv.tag;
  tag.textContent = (lv.tag === 'super' ? 'Super Hard' : 'Hard') + (EV.isOpen(save, 'drop') ? (lv.tag === 'super' ? ' · x5 petals' : ' · x3 petals') : '');
  tag.classList.toggle('super', lv.tag === 'super');
  $('recipe').classList.toggle('challenge-hard', lv.tag === 'hard');
  $('recipe').classList.toggle('challenge-super', lv.tag === 'super');
  $('app').dataset.challenge = lv.tag || '';
  if (chapterOf(current) !== paintedChapter) repaint();
}

// A faceted gold star: each point has a lit and a shaded side, like a cut
// brass charm, plus a light that sweeps across once it lands.
const STAR_PTS = [[12, 2.5], [14.9, 8.5], [21.5, 9.3], [16.6, 13.8], [17.9, 20.3], [12, 17], [6.1, 20.3], [7.4, 13.8], [2.5, 9.3], [9.1, 8.5]];
const STAR_ART = (() => {
  const c = [12, 12.2];
  const outline = `M${STAR_PTS.map((p) => p.join(' ')).join('L')}Z`;
  let facets = '';
  for (let k = 0; k < 10; k += 2) {
    const prev = STAR_PTS[(k + 9) % 10];
    const tip = STAR_PTS[k];
    const next = STAR_PTS[k + 1];
    facets += `<path class="f-lit" d="M${c.join(' ')}L${prev.join(' ')}L${tip.join(' ')}Z"/><path class="f-dark" d="M${c.join(' ')}L${tip.join(' ')}L${next.join(' ')}Z"/>`;
  }
  return `<path class="s-base" d="${outline}"/><g class="s-facets">${facets}</g><path class="s-edge" d="${outline}"/>`;
})();

// The cleared level whose follow-up never ran: the one before i, or the last
// level itself (the epilogue). Null when nothing is owed.
const storyComplete = () => LEVELS.every((_, i) => !!save.stars[i]);
function owedAfter(i) {
  const last = LEVELS.length - 1;
  const cands = [i - 1];
  if (i === last && storyComplete()) cands.push(last);
  for (const w of cands) {
    if (w < 0 || save.stars[w] == null) continue;
    const after = sceneAfter(w);
    const sceneOwed = after && !save.scenes[after];
    if (LEVELS[w].finale ? sceneOwed || save.perfumes < chapterOf(w) + 1 : sceneOwed) return w;
  }
  return null;
}

function startLevel(i, { skipIntro = false } = {}) {
  pausedFailure = null; homeQueued = false;
  daily = null;
  // Leaving an attempt for another level counts as starting over; coming back to
  // the same level after closing the app picks the board up where it was.
  const resume = canResume(i) ? save.resume : null;
  if (save.attempt != null && !(resume && save.attempt === i)) {
    EV.onFail(save);
    save.attempt = null;
  }
  if (!resume) save.resume = null;
  const nextIndex = Math.max(0, Math.min(i, LEVELS.length - 1));
  if (nextIndex !== current) attemptFailed = false;
  current = nextIndex;
  const lv = LEVELS[current];
  setHud();
  // A reload between a win and what follows it (the scene after it, or the end
  // of a chapter) used to lose that beat for good, clues included (QA, 14 Dec).
  const owed = owedAfter(current);
  if (owed != null) {
    board.load({ tubes: [] });
    if (LEVELS[owed].finale) return chapterEnd(owed);
    const after = sceneAfter(owed);
    return playScene($('overlay'), after).then(() => {
      save.scenes[after] = true;
      persist();
      startLevel(current, { skipIntro });
    });
  }
  // Story first (before the chapter's first level), then any new-rule card.
  const scene = sceneBefore(current);
  if (scene && !save.scenes[scene]) {
    board.load({ tubes: [] });
    // Marked as seen only once it has played, so closing the app mid-scene
    // shows it again next time (a play tester lost the Level 5 scene this way).
    return playScene($('overlay'), scene).then(() => {
      save.scenes[scene] = true;
      persist();
      startLevel(current, { skipIntro });
    });
  }
  // The recipe book and interrupted introductions must teach actual board rules too.
  const rule = levelRules(lv).find(k => !save.seen[k]);
  if (rule) return introCard(rule, () => {
    save.seen[rule] = true; persist(); startLevel(current, { skipIntro: true });
  });
  const pending = save.ev.introPending;
  if (pending && !save.ev.intro[pending]) return eventCard(EV.pendingIntro(save)).then(() => startLevel(current, { skipIntro: true }));
  undoLeft = UNDO_PER_LEVEL;
  pours = 0;
  usedBottle = 0;
  levelDone = false;
  EV.beforeLevel(save, current, lv);
  persist();
  const bonus = EV.levelBonuses(save);
  hintsLeft = HINTS_PER_LEVEL + bonus.hints;
  board.hint = null;
  $('btn-undo').classList.remove('pulse');
  board.load({ ...lv, theme: THEME, shelves: SHELVES[current], recipeName: CHAPTERS[chapterOf(current)].title, note: { color: noteEssence(current), name: NOTES[chapterOf(current)][current % 10] } });
  // Earned bonus bottles wait in the Spare button. The third try brings an extra
  // hint, not a bottle placed on the shelf: it used to change the puzzle uninvited,
  // even for a player replaying for three stars.
  const gift = retry.level === current && retry.n >= 2;
  freeSpare = bonus.flacon ? 1 : 0;
  usedFree = 0;
  if (gift) hintsLeft++;
  if (resume) {
    board.restore(resume);
    pours = resume.pours;
    undoLeft = resume.undoLeft;
    hintsLeft = resume.hintsLeft;
    usedBottle = Number(resume.usedBottle) || 0;
    freeSpare = Number(resume.freeSpare) || 0;
    usedFree = Number(resume.usedFree) || 0;
    order = resume.order || null;
    attemptFailed = !!resume.attemptFailed;
  }
  // Customer order: the scent asked for is the first one the solver finishes,
  // so it can always be done first.
  if (resume) {
    /* no order on a resumed board: it may already be past the first finished scent */
  } else if (order && order.level === current) order.done = null;
  else order = null;
  if (!resume && !order && EV.orderDue(save, current, lv)) {
    const res = solve(board.tubes, { rules: board.rules, limit: 60000 });
    let t = cloneTubes(board.tubes);
    let simRules = { ...board.rules, hidden: board.hidden.slice() };
    let first = null;
    for (const [a, b] of res.moves || []) {
      const next = pour(t, a, b, simRules);
      if (!next) break;
      t = next.tubes;
      simRules = { ...simRules, hidden: next.hidden };
      if (!board.isRecipe(b) && isSolvedTube(t[b], board.capacity, next.hidden[b])) {
        first = t[b][0];
        break;
      }
    }
    if (first !== null) {
      order = EV.makeOrder(save, THEME.names[first], first);
      order.level = current;
      persist();
    }
  }
  // The pour counter sits on the plaque, so fill it before anything is placed
  // under the plaque.
  updateTools();
  renderOrder();
  renderEssences();
  fitBoard(lv);
  const tips = startTips({
    tip: current === 3 && !save.stars[3] ? 'One empty bottle. Free a color you can match next.' : lv.tip,
    resume: !!resume,
    gift,
    spares: sparesLeft(),
    hints: hintsLeft + save.ev.bonusHints,
    freeSpare,
    spareTold: !!save.seen.bonusSpare,
    // Spare is the Level 9 lesson: before it, nothing points at Spare (a fresh
    // player owns 2, and the tip appeared on Level 2 on 15 Dec).
    spareTaught: !!save.seen.spareTaught || current < SPARE_LESSON,
  });
  clearTimeout(nextTipTimer);
  // Level 9's Spare lesson counts as taught only if it was shown with a spare to use.
  if (tips.first === lv.tip && /spare/i.test(lv.tip || '')) save.seen.spareTaught = true;
  if (!tips.first) showTip('');
  const shown = tips.first ? showTip(tips.first, 6000, { optional: tips.first !== lv.tip && !resume && !gift }) !== false : false;
  if (tips.then) {
    const at = current;
    nextTipTimer = setTimeout(() => current === at && !levelDone && board.history.length === 0 && showTip(tips.then, 5200, { optional: true }) !== false && ((save.seen.bonusSpare = save.seen.bonusSpare || /bonus/.test(tips.then)), (save.seen.spareTaught = save.seen.spareTaught || /Spare adds/.test(tips.then)), persist()), shown ? 6300 : 0);
  }

  // After the tips: a tip resets the top band, which brought the essence row back
  // under the pill (two players saw the pill over the dots from Level 10).
  showPill();
  updateGuide();
  $('overlay').hidden = true;
  $('btn-bottle').classList.remove('pulse');
  updateTools();
  levelFrom = Date.now();
  if (resume) checkDeadEnd();
  else {
    saveResume();
    J.track('level_start', { level: current + 1, again: retry.level === current || save.stars[current] != null });
    if (current === 0 && save.stars[0] == null) J.track('tutorial', { step: 'start' });
  }
}

function updateGuide() {
  // A first-pour suggestion for the first single-empty challenge. Never restrict input.
  const limit = daily ? 0 : current === 0 ? 2 : current === 1 || (current === 3 && !save.stars[3]) ? 1 : 0;
  if (pours >= limit || !board.tubes.length) {
    board.guide = null;
    return;
  }
  const res = solve(board.tubes, { rules: board.rules, limit: 20000 });
  board.guide = res.solvable && res.moves.length ? { from: res.moves[0][0], to: res.moves[0][1] } : null;
}

// What events are running, shown for a moment as the level opens.
let pillTimer = null;
// Breath between the header plate and the event pill, and the pill's height.
const PILL_GAP = 8;
const PILL_H = 30;
// The lowest edge of what the header shows (the plaque can hang below its box).
// Layout positions, not on-screen boxes: the plaque pops (scales) as a level
// starts, and a box measured mid-pop is too short.
const layoutBottom = (e) => {
  let y = e.offsetHeight;
  for (let n = e; n && n !== $('app'); n = n.offsetParent) y += n.offsetTop;
  return y;
};
const hudBottom = () =>
  Math.max(...[...document.querySelector('.hud').children, $('recipe')].filter((e) => e && e.offsetParent).map(layoutBottom));

function showPill() {
  const html = EV.pillText(save);
  const el = $('ev-pill');
  el.innerHTML = html;
  el.hidden = !html;
  el.classList.remove('out');
  clearTimeout(pillTimer);
  // The pill shows in the essence row for a moment, never over a flacon: the
  // row fades out while it is there.
  const ess = $('essences');
  if (html) {
    // 8 px under the header plate, whether or not the level has an essence row.
    el.style.top = `${Math.round(hudBottom() + PILL_GAP)}px`;
    ess.style.opacity = '0';
    pillTimer = setTimeout(() => {
      el.classList.add('out');
      ess.style.opacity = '';
    }, 2600);
  } else ess.style.opacity = '';
}

function homeExit(card, onClose) {
  const close=document.createElement('button');
  close.type='button';
  close.className='home-exit';
  close.setAttribute('aria-label','Back to Home');
  close.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>';
  close.onclick=()=>{sfx.sfxTap();onClose();};
  card.prepend(close);
}
function eventCard(c, label = 'Lovely') {
  return new Promise((resolve) => {
    const el = overlay(`
      <div class="kicker">${c.kicker}</div>
      ${c.icon ? `<div class="ev-big-ico">${c.icon}</div>` : ''}
      <h2>${c.title}</h2>
      ${ORNAMENT}
      ${c.body}
      <button class="btn" id="ev-ok">${c.cta || label}</button>`);
    if (label === 'Back') {
      const detail=el.querySelector('.card');
      detail.classList.add('event-detail');
      homeExit(detail, resolve);
    }
    el.querySelector('#ev-ok').onclick = (e) => {
      if (e.currentTarget.disabled) return;
      e.currentTarget.disabled = true;
      sfx.sfxTap();
      if (c.onOk) c.onOk();
      persist();
      resolve();
    };
  });
}

// Starting over after a pour is the sort game's "fail": events react to it.
async function failAndRestart() {
  // A paid spare used in this attempt comes back, including Daily Commission.
  save.bottle += usedBottle;
  usedBottle = 0;
  if (daily) { persist(); return daily.signature ? playSignature(daily.from) : playDaily(); }
  save.attempt = null;
  save.resume = null;
  if (pours > 0) J.track('level_end', { level: current + 1, result: 'fail', ms: Date.now() - levelFrom });
  // A replay from the Recipe book moves no events, so it costs none either.
  if (pours > 0 && save.stars[current] == null) {
    attemptFailed = true;
    retry = retry.level === current ? { level: current, n: retry.n + 1 } : { level: current, n: 1 };
    const card = EV.onFail(save);
    persist();
    if (card) await eventCard(card, 'Back to the blend');
  }
  startLevel(current, { skipIntro: true });
}

function renderOrder() {
  const el = $('order-badge');
  if (!order) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  el.className = `order-badge ${order.done === true ? 'ok' : order.done === false ? 'miss' : ''}`;
  el.innerHTML = `${portrait(order.who, order.done === false ? 'thinking' : 'smile', 30)}<span><b>${order.name}</b><i style="${dot(order.color)}"></i>${order.done === true ? 'ready' : order.done === false ? 'missed' : 'first'}</span>`;
}

function renderEssences() {
  const colors = [...new Set((daily || LEVELS[current]).tubes.flat())].sort((a, b) => a - b);
  const done = new Set(board.tubes.filter((t, i) => !board.isRecipe(i) && board.done(i)).map((t) => t[0]));
  // A one-colour level has nothing to track; a lone dot there reads as a stray mark.
  $('essences').hidden = colors.length < 2;
  $('essences').innerHTML = colors
    .map((c) => `<div class="essence ${done.has(c) ? 'done' : ''} ${!daily && c === noteEssence(current) ? 'note' : ''}" role="img" aria-label="${board.theme.names[c]}${done.has(c) ? ', finished' : ''}" style="${dot(c, board.theme)}" title="${board.theme.names[c]}"></div>`)
    .join('');
}

// Keep input responsive during the larger searches. Only a proof about the
// current settled position may interrupt play, never a timeout or stale result.
let checkVersion = 0;
function checkDeadEnd() {
  const version = ++checkVersion;
  const position = board.tubes;
  const active = () => version === checkVersion && position === board.tubes &&
    !levelDone && !board.anim && !board.locked && $('overlay').hidden;
  if (!active() || !position.length || isWon(position,board.rules)) return false;
  if (!legalMoves(position,board.rules).length) {
    stuck('stuck');
    return true;
  }
  const search = searchSteps(position, { rules:board.rules, limit:40000 });
  function step() {
    if (!active()) return false;
    const until = performance.now() + 5;
    do {
      const result = search.next();
      if (result.done) {
        if (result.value.exhausted && active()) {
          stuck('dead');
          return true;
        }
        return false;
      }
    } while (performance.now() < until);
    requestAnimationFrame(step);
    return false;
  }
  return step();
}

// The board is saved after every pour, undo and spare flacon, so closing the app
// mid-level loses nothing (a commuter persona lost 140 pours of a Hard level).
function saveResume() {
  // A finished board is not saved: a reload during the win animation would bring it
  // back with no win card and nothing to pour. The board before the last pour stays.
  if (daily || levelDone || !board.tubes.length || isWon(board.tubes, board.rules)) return;
  save.resume = { level: current, tubes: board.tubes, hidden: board.hidden, history: board.history.slice(-UNDO_PER_LEVEL), pours, undoLeft, hintsLeft, usedBottle, freeSpare, usedFree, order, attemptFailed };
  persist();
}

function afterMove() {
  saveResume();
  renderEssences();
  updateTools();
  checkDeadEnd();
  // No tool is pointed at while the blend can still be finished. Pulsing Spare
  // when one pour was left sent a real player to it on Levels 2 and 7, both
  // times on a board that was still solvable (14 Dec phone playtest).
}


let tipTimer = null;
// Keeps the board clear of what sits over it: the order badge at the top for the
// whole level, and on a lesson level a band at the bottom for its tip.
function fitBoard(lv) {
  const cr = board.canvas.getBoundingClientRect();
  const badge = $('order-badge');
  if (!badge.hidden) {
    // Sit under whatever the header holds today (a tag line makes it taller),
    // with the same 8 px breath the other rows keep.
    const app = $('app').getBoundingClientRect().top;
    const hud = hudBottom();
    const above = [$('essences')]
      .filter((e) => e && e.offsetParent && e.getBoundingClientRect().height)
      .map((e) => e.getBoundingClientRect().bottom - app);
    // Also clear the event pill, which shows under the header at level start.
    badge.style.top = `${Math.round(Math.max(hud + PILL_GAP + PILL_H, ...above) + 8)}px`;
  }
  // Flacons start under the event pill's band (it shows at every level start)
  // and under the customer's badge when there is one.
  const appTop = $('app').getBoundingClientRect().top;
  const pillBottom = hudBottom() + PILL_GAP + PILL_H + appTop;
  const badgeBottom = !badge.hidden ? badge.getBoundingClientRect().bottom : 0;
  board.padTop = Math.max(0, Math.max(pillBottom, badgeBottom) - cr.top + 14);
  let band = 0;
  if (lv && lv.tip && !daily) {
    const t = $('tip');
    const was = [t.textContent, t.hidden, t.className, t.style.cssText];
    t.textContent = lv.tip;
    t.hidden = false;
    t.className = 'tip';
    t.style.cssText = '';
    band = t.getBoundingClientRect().height + 22;
    [t.textContent, t.hidden, t.className, t.style.cssText] = was;
  }
  // Only the part of the band the free space under the shelves does not already
  // cover is taken from the board, so flacons stay as big as they can.
  board.padBottom = 0;
  board.resize();
  // The shelf layout can change (two rows to one) as the space shrinks.
  const freeBelow = () => board.h - (Math.max(...board.slots.map((sl) => sl.y)) + board.bw * 0.3);
  // Try every reservation and keep the one that leaves the biggest flacons.
  if (band && board.slots.length && freeBelow() < band) {
    let best = null;
    for (let pad = 6; pad <= 240; pad += 6) {
      board.padBottom = pad;
      board.resize();
      if (freeBelow() >= band && (!best || board.bw > best.bw + 0.5)) best = { pad, bw: board.bw };
    }
    board.padBottom = best ? best.pad : 0;
    board.resize();
  }
}

// optional: a tip that is not the level's own lesson. When no gap on the board
// can hold it, it is not shown at all (an order or a bonus once covered the
// top row of Levels 19, 29 and 40; the order badge and the Spare counter say it).
function showTip(text, ms = 4000, { optional = false } = {}) {
  const el = $('tip');
  clearTimeout(tipTimer);
  if (!text) {
    el.hidden = true;
    ['essences', 'ev-pill', 'order-badge'].forEach((id) => $(id) && ($(id).style.opacity = ''));
    return;
  }
  el.textContent = text;
  el.hidden = false;
  // The tip goes where it covers nothing: under the last row of flacons if that
  // gap is tall enough, else above the first row (the essence row fades out
  // while it shows), and it shrinks a step if neither gap is quite enough.
  el.classList.remove('top', 'small');
  el.style.top = el.style.bottom = '';
  const band = ['essences', 'ev-pill', 'order-badge'].map($).filter(Boolean);
  band.forEach((x) => (x.style.opacity = ''));
  // no board yet on Home (the Morning Post can open a tip before any level): keep the default spot
  if (board.slots && board.slots.length) {
    const app = $('app').getBoundingClientRect();
    const cr = board.canvas.getBoundingClientRect();
    const foot = document.querySelector('footer').getBoundingClientRect().top;
    // Measured from the lowest piece of the top band that is showing: the
    // header, the event pill or the order badge (the tip once landed on both).
    // A tip above the board takes the band of the event pill and the order
    // badge too: they fade out while it shows, like the essence row (the tip
    // once landed on both on a landscape phone).
    const head = document.querySelector('header').getBoundingClientRect().bottom;
    const low = Math.max(...board.slots.map((sl) => sl.y)) + cr.top + board.bw * 0.3;
    const high = Math.min(...board.slots.map((sl) => sl.y)) + cr.top - board.bh - board.bw * 0.45;
    const below = foot - low - 8;
    const above = high - head - 8;
    let h = el.getBoundingClientRect().height;
    if (h > below && h > above) {
      el.classList.add('small');
      h = el.getBoundingClientRect().height;
    }
    // An optional tip only goes under the board: above it, a lifted flacon rises
    // into the tip (the layout audit caught 4 to 23 px on Levels 10, 29 and 50).
    if (optional && h > below - 8) {
      el.hidden = true;
      return false;
    }
    if (h <= below || below >= above) {
      el.style.bottom = `${app.bottom - foot + Math.max(4, (below - h) / 2 + 4)}px`;
    } else {
      el.classList.add('top');
      el.style.top = `${head - app.top + Math.max(4, (above - h) / 2 + 4)}px`;
      band.forEach((x) => (x.style.opacity = '0'));
    }
  }
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  tipTimer = setTimeout(() => {
    el.hidden = true;
    band.forEach((x) => (x.style.opacity = ''));
  }, ms);
}

function updateTools() {
  // Pours so far against the three-star mark, so the star rule is visible while
  // playing, not only on the win card (two testers could not tell how stars work).
  const par = (daily || LEVELS[current]).stats?.moves;
  const pc = $('pour-count');
  pc.hidden = !par;
  if (par) {
    // The pours so far, and the next star mark still in reach: a target, not a limit.
    const v = counterView(pours, par);
    pc.innerHTML = `${pours}${v.mark ? ` <span class="pc-goal">${'★'.repeat(v.stars)} ${v.mark}</span>` : ''}`;
    pc.title = v.mark ? `${pours} pours. ${v.stars} stars within ${v.mark}.` : `${pours} pours. One star.`;
    pc.classList.toggle('over', v.stars < 3);
  }
  $('undo-count').textContent = undoLeft;
  $('bottle-count').textContent = sparesLeft();
  $('btn-undo').disabled = board.history.length === 0 || undoLeft <= 0;
  $('btn-bottle').disabled = sparesLeft() <= 0;
  $('hint-count').textContent = hintsLeft + save.ev.bonusHints;
  $('btn-hint').disabled = hintsLeft + save.ev.bonusHints <= 0 || levelDone;
}

const ORNAMENT = `<svg class="ornament" viewBox="0 0 120 12"><path d="M2 6h44M74 6h44" stroke="currentColor" stroke-width="1.2"/><path d="M60 1l5 5-5 5-5-5z" fill="currentColor"/><circle cx="50" cy="6" r="1.8" fill="currentColor"/><circle cx="70" cy="6" r="1.8" fill="currentColor"/></svg>`;

function overlay(html, { sound = true } = {}) {
  const el = $('overlay');
  el.innerHTML = `<div class="card">${html}</div>`;
  el.hidden = false;
  if (sound) sfx.sfxCardIn();
  // Only a card that really scrolls gets the cover above its pinned button; on a
  // card that fits, the cover faded the speaker's last line (360x640, 14 Dec).
  const card = el.firstElementChild;
  const mark = () => card.classList.toggle('scrolls', card.scrollHeight > card.clientHeight + 1);
  [0, 400, 1200].forEach((ms) => setTimeout(mark, ms));
  return el;
}

function flaconArt(kind) {
  // A small drawing of the new rule: a flacon with layers, frosted, sealed or grand.
  const grand = kind === 'grand';
  const H = grand ? 104 : 92;
  const body = grand
    ? 'M27 10h16v8l9 4c4 2 6 5 6 10v58a8 8 0 0 1-8 8H20a8 8 0 0 1-8-8V32c0-5 2-8 6-10l9-4z'
    : 'M27 10h16v8l8 4c4 2 6 5 6 10v46a8 8 0 0 1-8 8H21a8 8 0 0 1-8-8V32c0-5 2-8 6-10l8-4z';
  const bottom = grand ? 92 : 80;
  const recipe = kind === 'recipe';
  const layers = grand
    ? ['#e9a23b', '#d8435f', '#e9a23b', '#3fa98f', '#e9a23b']
    : recipe
      ? ['#e9a23b', '#d8435f', '#7b55d4', '#4cc6df']
      : ['#7b55d4', '#e9a23b', '#d8435f', '#3fa98f'];
  const lh = 9;
  const rects = layers
    .map((c, k) => {
      const frosted = kind === 'frost' && k < 2;
      if (recipe && k >= 2)
        return `<rect x="19" y="${bottom - (k + 1) * lh + 1}" width="32" height="${lh - 2}" fill="${c}" fill-opacity=".25" stroke="${c}" stroke-width="1.4" stroke-dasharray="3 2"/>`;
      return `<rect x="17" y="${bottom - (k + 1) * lh}" width="36" height="${lh}" fill="${frosted ? '#ddd2da' : c}"/>${
        frosted ? `<text x="35" y="${bottom - k * lh - 2}" font-size="9" text-anchor="middle" fill="#392a36" font-weight="900">?</text>` : ''
      }`;
    })
    .join('');
  const seal =
    kind === 'seal'
      ? '<circle cx="35" cy="8" r="11" fill="#3d74d6" stroke="#244b93" stroke-width="2"/><circle cx="35" cy="8" r="6" fill="none" stroke="#244b93" stroke-width="1.5"/><circle cx="35" cy="8" r="1.8" fill="#9cc0ff"/>'
      : '<path d="M28 4h14v6H28z" fill="#d9b26a"/>';
  const tiers = recipe
    ? [['Top', bottom - 3.5 * lh], ['Heart', bottom - 2 * lh], ['Base', bottom - 0.5 * lh]]
        .map(([t, y]) => `<text x="64" y="${y + 3}" font-size="9" font-weight="800" fill="#8c6427" font-family="Nunito, sans-serif">${t}</text>`)
        .join('') + `<path d="M58 ${bottom - 4 * lh}v${4 * lh}" stroke="#d9b26a" stroke-width="1.2"/>`
    : '';
  const vw = recipe ? 100 : 70;
  return `<svg class="art" width="${(76 * vw) / 70}" height="${H * 0.95}" viewBox="0 0 ${vw} ${H + 6}">${tiers}
    <path d="${body}" fill="rgba(255,255,255,.5)"/>
    <clipPath id="cp-${kind}"><path d="${body}"/></clipPath>
    <g clip-path="url(#cp-${kind})">${rects}</g>
    <path d="${body}" fill="none" stroke="${recipe ? '#d9a441' : '#8c6427'}" stroke-width="${recipe ? 2.6 : 2}"/>
    <path d="M20 32v40" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".75"/>
    <rect x="24" y="16" width="22" height="4" rx="2" fill="#d9b26a"/>${seal}</svg>`;
}

// A level with a recipe shows the pyramid the player composed, top tier first.
function pyramidHtml(lv) {
  return lv.recipe
    ? (() => {
        const n = lv.recipe.notes;
        const tiers = n.length === 5 ? [['Base', n.slice(0, 2)], ['Heart', n.slice(2, 4)], ['Top', n.slice(4)]] : [['Base', n.slice(0, 1)], ['Heart', n.slice(1, 3)], ['Top', n.slice(3)]];
        return `<div class="pyramid">${tiers
          .reverse()
          .map(
            ([t, cs], k) =>
              `<div class="py-row" style="--k:${k}"><span class="py-tier">${t}</span>${cs
                .map((c) => `<span class="py-note" style="${dot(c)}"><i></i>${THEME.names[c]}</span>`)
                .join('')}</div>`,
          )
          .join('')}</div>`;
      })()
    : '';
}

// The signature moment of a win: each sorted essence rises from its flacon in a
// stream of its own color into the chapter's perfume, which fills by one note while
// the note's name is written under it. About 1.2 s; a tap skips it.
function essenceFlow() {
  if (reducedMotion) return null;
  const ch = chapterOf(current);
  const inCh = current % 10;
  const app = $('app').getBoundingClientRect();
  const cr = board.canvas.getBoundingClientRect();
  const hdr = document.querySelector('header')?.getBoundingClientRect();
  const fx = app.width / 2;
  const fy = (hdr ? hdr.bottom - app.top : 90) + 46;
  const streams = board.tubes
    .map((t, i) => ({ t, i }))
    .filter(({ t }) => t.length)
    .map(({ t, i }, k) => {
      const s = board.slots[i];
      const sx = cr.left - app.left + s.x;
      const sy = cr.top - app.top + s.y - board.bh;
      const cy = Math.min(sy, fy) - 50;
      const note = t[0] === noteEssence(current);
      return { note, d: `<path class="${note ? 'note' : ''}" d="M${sx.toFixed(1)} ${sy.toFixed(1)} Q${((sx + fx) / 2).toFixed(1)} ${cy.toFixed(1)} ${fx.toFixed(1)} ${(fy - 36).toFixed(1)}" pathLength="1" stroke="${THEME.colors[t[0]]}" style="--k:${k}"/>` };
    })
    // the note's own stream is drawn last, on top
    .sort((a, b) => a.note - b.note)
    .map((s) => s.d)
    .join('');
  const layer = document.createElement('div');
  layer.className = 'flow';
  layer.innerHTML = `<svg class="flow-streams" width="${app.width}" height="${app.height}">${streams}</svg>
    <div class="flow-fl" style="left:${fx}px;top:${fy}px">${collectionFlacon(PERFUMES[ch], 'now', { fill: (inCh + 1) / 10, size: 80, layers: noteLayers(ch, inCh + 1) })}</div>
    <div class="flow-note" style="left:${fx}px;top:${fy + 64}px;${dot(noteEssence(current))}"><i class="note-dot"></i>+ ${NOTES[ch][inCh]}</div>`;
  $('app').appendChild(layer);
  setTimeout(() => sfx.sfxNote(inCh), 560);
  return new Promise((resolve) => {
    let done = false;
    const end = () => {
      if (done) return;
      done = true;
      layer.classList.add('out');
      setTimeout(() => layer.remove(), 260);
      resolve();
    };
    layer.addEventListener('pointerdown', end);
    setTimeout(end, 1300);
  });
}

function win() {
  if (daily) return daily.signature ? signatureDone() : dailyDone();
  sfx.sfxWin();
  buzz([25, 40, 25]);
  fails = 0;
  retry = { level: -1, n: 0 };
  const lv = LEVELS[current];
  const last = current === LEVELS.length - 1;
  levelDone = true;
  const firstClear = save.stars[current] == null;
  const had = purse();
  J.track('level_end', { level: current + 1, result: 'win', ms: Date.now() - levelFrom });
  if (current === 0 && firstClear) J.track('tutorial', { step: 'done' });
  const complete = firstClear && LEVELS.every((_,i) => i === current || save.stars[i]);
  const chapterReady = lv.finale && firstClear && (!last || complete);
  if (complete) save.endingPending = true;
  if (chapterReady || (complete && !last)) save.bottle += 1;
  save.level = Math.max(save.level, last ? current : current + 1);
  const par = lv.stats?.moves;
  const stars = starsFor(pours, par);
  const best = Math.max(stars, save.stars[current] || 0);
  save.stars[current] = best;
  save.attempt = null;
  save.resume = null;
  // Replays from the Recipe book give stars only: events, petals and streaks move
  // on first clears, so replaying Level 1 cannot farm them (a tester did, 41 petals).
  let evr = firstClear ? EV.onWin(save, { firstTry: !attemptFailed, stars, tag: lv.tag || null }) : { chips: '', card: null };
  if (chapterReady || (sceneAfter(current) && !save.scenes[sceneAfter(current)])) evr = EV.foldNews(save, evr);
  const orderChip = firstClear ? EV.orderResult(save, order) : '';
  if (orderChip) evr.chips = evr.chips ? evr.chips.replace('</div>', orderChip + '</div>') : `<div class="ev-chips">${orderChip}</div>`;
  const orderDone = order && order.done === true;
  const orderWho = order;
  order = null;
  renderOrder();
  attemptFailed = false;
  const pages = EV.payAlbumPages(save);
  const newNotes = firstClear && atelierOpen() && current >= AT.OPENS_AT ? AT.newAt(current) : [];
  if (evr.card && pages.length) evr.chips = evr.chips.replace('</div>', `<span class="chip">${EV.ICON.album}Gold label · +${15 * pages.length} petals</span></div>`);
  if (evr.card && pages.length) {
    /* chip added above */
  } else if (pages.length && lv.finale) evr.chips = (evr.chips || '<div class="ev-chips"></div>').replace('</div>', `<span class="chip">${EV.ICON.album}Gold label · +${15 * pages.length} petals</span></div>`);
  else if (pages.length)
    evr.card = {
      kicker: 'Scent Album',
      icon: EV.ICON.album,
      title: `${CHAPTERS[pages[0]].title} in gold`,
      body: `<p>All ten notes have three stars. The label turns gold.</p><div class="ev-reward">+15 petals</div>`,
    };
  noteRewards('level', had);
  persist();
  const starRow = [0, 1, 2]
    .map((k) => `<span class="star-slot">${k === 1 && stars === 3 ? '<i class="star-rays"></i>' : ''}<svg class="star ${k < stars ? 'on' : ''}" style="--d:${0.25 + k * 0.22}s" viewBox="0 0 24 24">${STAR_ART}</svg></span>`)
    .join('');
  // The star rule is spelled out the first time, then only when a star was
  // missed: a three-star player already knows it (each fact once, short cards).
  const showRule = par && (stars < 3 || !save.seen.starRule);
  if (par) save.seen.starRule = true;
  const parLine = par
    ? `<div class="par">${pours} pours.${showRule ? ` Three stars within ${Math.ceil(par * 1.25)}, two within ${Math.ceil(par * 1.7)}.` : ''}</div>`
    : '';
  const ch = chapterOf(current);
  const inChapter = current % 10;
  const pips = Array.from({ length: 10 }, (_, k) => `<span class="pip ${k <= inChapter ? 'on' : ''} ${k === inChapter ? 'now' : ''}"></span>`).join('');
  const nextLine = chapterReady
    ? `<p>${CHAPTERS[ch].title} is complete. A gift for ${CHAPTERS[ch].for.replace(/\.$/, '')}.<br/>+1 spare bottle</p>`
    : complete ? '<p>All 50 blends complete. +1 spare bottle</p>' : last && !storyComplete() ? '<p>Finish the remaining blends to open the last letter.</p>' : '';
  if (newNotes.length) {
    const chip = newNotes.map((n) => `<span class="chip">${noteGlyph(n.id, 20)}New note: ${n.name}</span>`).join('');
    evr.chips = evr.chips ? evr.chips.replace('</div>', chip + '</div>') : `<div class="ev-chips">${chip}</div>`;
  }
  // The headline matches the stars: praise words only for a three-star blend.
  const titles = stars === 3 ? ['Exquisite!', 'Divine!', 'Perfect blend!', 'Beautiful!'] : stars === 2 ? ['Lovely!', 'Well blended!', 'Nicely done!'] : ['Blended!', 'Done!', 'It holds together!'];
  const pyramid = pyramidHtml(lv);
  const el = overlay(`
    <div class="kicker">Level ${current + 1} complete</div>
    <h2>${chapterReady ? 'Perfume finished!' : titles[current % titles.length]}</h2>
    <div class="stars">${starRow}</div>
    ${parLine}
    <div class="win-recipe">
      ${recipeFlacon(noteLayers(ch, inChapter + 1), CHAPTERS[ch].color)}
      <div class="win-txt">
        <b>${CHAPTERS[ch].title}</b>
        <span><i class="note-dot" style="${dot(noteEssence(current))}"></i>${NOTES[ch][inChapter]} added, ${inChapter + 1} of 10 notes</span>
        <div class="pips">${pips}</div>
      </div>
    </div>
    ${pyramid}
    ${evr.chips}
    ${lv.finale ? '' : orderDone ? say(orderWho.who, 'joy', orderWho.thanks) : chatterLine(ch, inChapter)}
    ${nextLine}
    <button class="btn" id="next">Continue</button>`);
  if (!lv.finale && !complete) homeExit(el.querySelector('.card'), () => openHome());
  el.querySelector('#next').onclick = async () => {
    sfx.sfxTap();
    // On a finale the bottling ceremony comes first; event news waits for the shelf.
    if (evr.card && (!chapterReady || last || complete)) await eventCard(evr.card);
    if (complete) {
      if (!last && lv.finale) await chapterEnd(current, null, () => chapterEnd(LEVELS.length - 1));
      else await chapterEnd(LEVELS.length - 1);
      return;
    }
    if (last) return openHome('Levels');
    if (lv.finale && !firstClear) return openHome('Levels');
    const won = current;
    const after = sceneAfter(won);
    const scened = after && !save.scenes[after];
    const playAfter = async () => {
      if (after && !save.scenes[after]) {
        await playScene($('overlay'), after);
        save.scenes[after] = true;
        persist();
      }
    };
    if (lv.finale) return chapterEnd(won, evr.card);
    await playAfter();
    // One stop after a win: the invitation waits while a scene or event news had its turn.
    if (firstClear && atelierOpen() && !save.atelier.met && !evr.card && !scened) await atelierInvite();
    if (save.stars[won + 1] && save.stars[LEVELS.length - 1] && !storyComplete()) return openHome('Levels');
    startLevel(won + 1);
  };
}

// The end of a chapter: bottle the perfume, play the scene after it, then the
// shelf with the style pick. Also run on launch when a reload cut it short
// (the win was saved, but the ceremony, the end scene or the pick never ran).
async function chapterEnd(won, evCard = null, follow = null) {
  const last = won === LEVELS.length - 1;
  const after = sceneAfter(won);
  const playAfter = async () => {
    if (after && !save.scenes[after]) {
      await playScene($('overlay'), after);
      save.scenes[after] = true;
      persist();
    }
  };
  const evr = { card: evCard };
  // Reward first: bottle the perfume, then the person it was for reacts.
  const k = chapterOf(won);
  save.perfumes = Math.max(save.perfumes, k + 1);
  persist();
  repaint();
  buzz([20, 60, 20, 60, 40]);
  await bottleCeremony($('overlay'), k);
  await playAfter();
  const slot = DECOR[k];
  const pick = slot && !save.decor[slot.key];
  let gone = false;
  const go = async () => {
    if (gone) return;
    gone = true;
    // The last perfume goes straight to the ending: event news there broke the beat.
    if (evr.card && !last) await eventCard(evr.card);
    if (follow) return follow();
    if (last) return epilogue();
    if (save.stars[won + 1] && save.stars[LEVELS.length - 1]) return openHome('Levels');
    startLevel(won + 1);
  };
  showShelf($('overlay'), {
    cleared: LEVELS.map((_, i) => save.stars[i] != null),
    done: save.perfumes,
    fresh: k,
    continueLabel: last ? 'Read the epilogue' : `Next: ${PERFUMES[k + 1].title}`,
    onContinue: go,
  });
  // The shop style is picked on the shelf card itself: tapping a look applies
  // it and goes on, so the chapter end is one card shorter (testers counted
  // about ten taps between the last pour of a chapter and the next one).
  if (pick) {
    const card = $('overlay').querySelector('.shelf-card');
    card.classList.add('chapter-pick');
    const box = document.createElement('div');
    box.className = 'shelf-style';
    box.innerHTML = `<p class="gift-title">A gift from ${slot.who} · ${slot.title}</p>
      <div class="style-pick">${slot.options.map((o) => `<button class="style-opt" data-id="${o.id}" type="button"><canvas></canvas><span>${o.name}</span></button>`).join('')}</div>
      <p class="ev-small">Tap to install. Change it later in Shop style.</p>`;
    // the notes were just shown by the bottling ceremony
    card.querySelector('.shelf-notes')?.remove();
    const clues = card.querySelector('.clues');
    const newest = clues.querySelector('.clue.fresh');
    if (newest) {
      const line = document.createElement('p');
      line.className = 'clue-line';
      line.innerHTML = `<b>Clue ${k + 1} of 5</b>${newest.lastChild.textContent}`;
      clues.replaceWith(line);
    }
    const next = card.querySelector('#shelf-go');
    card.insertBefore(box, next);
    next.textContent = last ? 'Choose later · Epilogue' : 'Choose later · ' + PERFUMES[k + 1].title;
    next.classList.add('ghost');
    const body = document.createElement('div');
    body.className = 'chapter-body';
    while (card.firstElementChild !== next) body.append(card.firstElementChild);
    card.prepend(body);
    box.querySelectorAll('.style-opt').forEach((btn) => {
      stylePreview(btn.querySelector('canvas'), { ...save.decor, [slot.key]: btn.dataset.id }, slot.key);
      btn.onclick = () => {
        sfx.sfxCork(3);
        buzz(20);
        save.decor[slot.key] = btn.dataset.id;
        persist();
        repaint();
        box.querySelectorAll('.style-opt').forEach((x) => x.classList.toggle('on', x === btn));
        confirmStyle(slot, btn.dataset.id, go);
      };
    });
  }
}

// The chapter's perfume on the win card: it fills by one tenth with every win.
// The bands are the essences of the notes collected so far; the newest pours in.
function recipeFlacon(layers, color) {
  const n = layers.length;
  const band = 6.2;
  const body = 'M24 22h16v6l9 4c4 2 6 5 6 10v42a8 8 0 0 1-8 8H17a8 8 0 0 1-8-8V42c0-5 2-8 6-10l9-4z';
  const rects = layers
    .map((c, k) => {
      const y = 92 - (k + 1) * band;
      const fresh = k === n - 1;
      return `<rect ${fresh ? `class="win-liquid" style="--to:${-band - 3}px"` : ''} x="0" width="64" height="${fresh ? band + 3 + 8 : band + 0.6}" y="${fresh ? y + band + 3 : y}" fill="${c}"/>`;
    })
    // the newest band is drawn first, so the bands below hide its tail as it rises
    .reverse()
    .join('');
  const top = 92 - n * band;
  return `<svg class="win-fl" viewBox="0 0 64 100" aria-hidden="true">
    <clipPath id="rfc"><path d="${body}"/></clipPath>
    <path d="${body}" fill="rgba(255,255,255,.6)"/>
    <g clip-path="url(#rfc)">${rects}<rect x="0" y="${top}" width="64" height="${92 - top}" fill="#fff" opacity=".12"/>
    <rect x="0" width="64" height="2.5" y="${top}" fill="#fff" opacity=".45"/></g>
    <path d="${body}" fill="none" stroke="#8c6427" stroke-width="2"/>
    <path d="M15 44v36" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>
    <rect x="22" y="14" width="20" height="8" rx="2" fill="#d9b26a"/>
    <path d="M26 2h12l3 6-9 6-9-6z" fill="${n >= 10 ? color : '#e9dccb'}" stroke="#fff" stroke-width="1.2"/>
  </svg>`;
}
// The speaker's name sits on the bubble, so every townsperson is introduced the
// first time they talk (testers met Marin on Level 1 without knowing who he was).
const say = (who, mood, text) => `<div class="chatter">${portrait(who, mood, 54)}<p><b class="who">${who[0].toUpperCase() + who.slice(1)}</b>${text}</p></div>`;
function chatterLine(ch, k) {
  const list = CHATTER[ch];
  const [who, mood, text] = list[k % list.length];
  return say(who, mood, text);
}

// No pour left: the blend is interrupted. Trying again is the main action and costs
// nothing; Undo and a spare bottle are offered as the player's choice, never pushed.
function stuck(kind = 'stuck', returning = false) {
  if (board.locked || levelDone || !board.tubes.length) return;
  board.locked = true;
  board.queue = [];
  board.selected = -1;
  board.guide = null;
  $('btn-undo').classList.remove('pulse');
  clearTimeout(nextTipTimer);
  if (!returning) fails++;
  // The card says how far to undo; an older dead-end note behind it would disagree.
  showTip('');
  const canUndo = undoLeft > 0 && board.history.length > 0;
  // how many pours back the blend can still be finished; one button takes the player there
  const back = canUndo ? stepsToSafe(board.history, board.tubes, board.rules, solve) : null;
  const rewind = back && back <= undoLeft ? back : 0;
  const bottleHelps = sparesLeft() > 0 && spareHelps(board.tubes, board.rules, solve);
  const offers = failOffers({ undoLeft, rewind, spares: sparesLeft(), bottleHelps }).map((o) => o.id);
  const stakes = save.stars[current] == null ? EV.stakes(save) : [];
  if (!returning) { sfx.sfxFail(); buzz([30,60,35]); }
  const el = overlay(`
    <div class="kicker">${daily ? sideName() : `Level ${current + 1}`}</div>
    <div class="fail-emblem" aria-hidden="true">✧</div>
    <h2>${daily ? (daily.signature ? 'Recipe interrupted' : 'Commission interrupted') : 'Level failed'}</h2>
    ${ORNAMENT}
    <p><b>${kind === 'dead' ? 'No solution remains.' : 'No legal pours remain.'}</b> ${kind === 'dead' ? 'You can still pour, but no sequence will finish this blend.' : 'Every unfinished bottle is blocked by its color, capacity or seal.'}</p>
    <button class="btn" id="o-restart">Try again<small class="btn-sub">${!daily && stakes.length ? 'You’ll ' + stakes.join(' and ') + '.' : 'Restart this puzzle for free'}</small></button>
    ${offers.length > 1 ? '<p class="recover-label">Or keep your progress</p>' : ''}
    ${offers.includes('rewind') ? `<button class="btn ghost" id="o-rewind">Undo ${rewind === 1 ? '1 pour' : rewind + ' pours'}<small class="btn-sub">Use ${rewind} Undo ${rewind === 1 ? 'charge' : 'charges'} to recover</small></button>` : ''}
    ${offers.includes('bottle') ? `<button class="btn ghost" id="o-bottle">Add a bottle (${sparesLeft()} left)<small class="btn-sub">Use 1 Spare to recover</small></button>` : ''}

    ${fails > 1 && hintsLeft + save.ev.bonusHints > 0 ? '<p class="ev-small">A hint shows a good first pour.</p>' : ''}
`, { sound: false });
  const failCard=el.querySelector('.card');
  failCard.classList.add('fail-card');
  homeExit(failCard, () => {
    pausedFailure = kind;
    openHome();
  });
  if (offers.includes('rewind'))
    el.querySelector('#o-rewind').onclick = () => {
      for (let i = 0; i < rewind; i++) undoStep();
      board.locked = false;
      el.hidden = true;
      afterMove();
    };
  if (offers.includes('bottle'))
    el.querySelector('#o-bottle').onclick = () => {
      if (!spendSpare()) return;
      board.locked = false;
      el.hidden = true;
      afterMove();
    };
  el.querySelector('#o-restart').onclick = () => {
    sfx.sfxTap();
    failAndRestart();
  };
}

function introCard(kind, done) {
  const it = INTROS[kind];
  const art = kind === 'basics' ? '' : flaconArt(kind);
  const el = overlay(`
    <div class="kicker">${it.kicker}</div>
    ${art}
    <h2>${it.title}</h2>
    ${ORNAMENT}
    <p>${it.text}</p>
    ${it.line ? say('elodie', it.line[0], it.line[1]) : ''}
    <button class="btn" id="go">Got it</button>`);
  el.querySelector('#go').onclick = () => {
    sfx.sfxTap();
    done();
  };
}

// The toolbar does nothing once the blend is finished: the win card sits over a
// solved board (a persona spent an undo under the card on a finished level).
const toolsLocked = () => levelDone || board.locked || !board.tubes.length;
$('btn-undo').onclick = () => {
  if (toolsLocked()) return;
  if (undoLeft > 0) undoStep();
  afterMove();
};
// One undo. Taking back a spare flacon returns it to the player for free.
function undoStep() {
  const r = board.undo();
  if (r === 'bottle') {
    // the last bottle added comes back to the pool it came from
    if (usedBottle > 0) save.bottle++, usedBottle--;
    else if (usedFree > 0) freeSpare++, usedFree--;
    persist();
  } else if (r) {
    undoLeft--;
    // An undone pour no longer counts toward stars: Undo used to cost two pours
    // (the mistake and the redo) while a free Restart cost none.
    pours = Math.max(0, pours - 1);
    if (order && order.done !== null && (order.decidedAt != null ? pours < order.decidedAt :
        !board.tubes.some((_, i) => !board.isRecipe(i) && board.done(i)))) {
      order.done = null;
      delete order.decidedAt;
      renderOrder();
      showTip('Order reopened. Finish ' + order.colorName + ' first.', 2500);
    }
    updateGuide();
  }
  return r;
}
let lastSpareAt = 0;
$('btn-bottle').onclick = () => {
  if (toolsLocked()) return;
  // A quick double tap spent two spares: one per 600 ms.
  if (performance.now() - lastSpareAt < 600) return;
  if (spendSpare()) {
    lastSpareAt = performance.now();
  }
  afterMove();
};
// Hint: the solver looks for the best next pour from the board as it is now.
// If no solution exists any more, it says so early instead of letting the
// player wander into a dead end.
$('btn-hint').onclick = () => {
  if ((hintsLeft <= 0 && save.ev.bonusHints <= 0) || board.anim || toolsLocked()) return;
  // A hint already showing is shown again for free: a quick double tap charged two.
  if (board.hint && board.time < board.hint.until) {
    board.hint.until = board.time + 4;
    return;
  }
  sfx.sfxTap();
  const res = solve(board.tubes, { rules: board.rules, limit: 120000 });
  const said = hintOutcome(res);
  if (said === 'move') {
    J.track('hint', { kind: 'hint' });
    if (hintsLeft > 0) hintsLeft--;
    else save.ev.bonusHints--;
    saveResume();
    persist();
    const [from, to] = res.moves[0];
    board.selected = -1;
    board.hint = { from, to, until: board.time + 4 };
    showTip(`Celeste's note: pour the ${board.theme.names[board.tubes[from][board.tubes[from].length - 1]]} into the bottle she marks.`, 3500);
    sfx.sfxSelect();
  } else if (said === 'nearly') {
    showTip('Every bottle is nearly done. Finish the blend!', 3000);
  } else if (said === 'unsure') {
    // The search ran out of budget: that proves nothing, so the hint claims nothing.
    showTip("Celeste can't see a sure pour from here. Undo a few pours, or keep going.", 3600);
  } else {
    stuck(legalMoves(board.tubes, board.rules).length ? 'dead' : 'stuck');
  }
  updateTools();
};
$('btn-restart').onclick = () => {
  if (toolsLocked()) return;
  sfx.sfxTap();
  if (daily) return failAndRestart();
  const at = !daily && save.stars[current] == null ? EV.stakes(save) : [];
  if (pours === 0 || levelDone || !at.length) return failAndRestart();
  // Fail states should be legible: say what a restart costs before it happens.
  const el = overlay(`
    <div class="kicker">Start over?</div>
    <h2>Keep your streak?</h2>
    ${ORNAMENT}
    <p>Starting over will ${at.join(' and ')}.</p>
    <button class="btn" id="r-keep">Keep blending</button>
    <button class="btn ghost" id="r-go">Start over</button>`);
  homeExit(el.querySelector('.card'), () => openHome());
  el.querySelector('#r-keep').onclick = () => {
    sfx.sfxTap();
    el.hidden = true;
  };
  el.querySelector('#r-go').onclick = () => {
    sfx.sfxTap();
    failAndRestart();
  };
};
// Settings answer the genre's most common asks: sound, color-safe symbols, faster pours.
function applySettings() {
  const st = save.settings;
  sfx.setMuted(!st.sound);
  board.symbols = st.symbols;
  board.contrast = st.contrast;
  document.body.classList.toggle('no-marks', !st.symbols);
  document.body.classList.toggle('contrast', st.contrast);
  board.fastPour = st.fast;
  board.draw();
}
function settingsCard() {
  const st = save.settings;
  const row = (key, title, desc) => `<label class="set-row">
      <span><b>${title}</b><small>${desc}</small></span>
      <input type="checkbox" data-k="${key}" ${st[key] ? 'checked' : ''}/><i class="switch"></i>
    </label>`;
  const el = overlay(`
    <div class="kicker">Maison Celeste</div>
    <h2>Settings</h2>
    ${ORNAMENT}
    <div class="settings">
      ${row('sound', 'Sound and music', 'Crystal chimes and the music box')}
      ${row('symbols', 'Essence marks', 'A small picture on every color')}
      ${row('contrast', 'High contrast', 'Dark glass, bold outlines and marks')}
      ${canBuzz() ? row('haptic', 'Vibration', 'A light tap when a bottle is finished') : ''}
      ${row('fast', 'Fast pouring', 'Shorter pour animation')}
      ${row('openAll', 'Open every level', 'Pick any of the 50 levels from the recipe book on Home')}
    </div>
    <button class="btn ghost" id="set-rules">How to play / rules</button><button class="btn" id="set-done">Done</button>`);
  homeExit(el.querySelector('.card'), () => openHome());
  el.querySelectorAll('input[data-k]').forEach((inp) => {
    inp.onchange = () => {
      st[inp.dataset.k] = inp.checked;
      persist();
      applySettings();
      sfx.sfxTap();
    };
  });
  el.querySelector('#set-rules').onclick = () => {
    const rules = levelRules(daily || LEVELS[current]);
    const card = overlay(`<div class="kicker">Recipe guide</div><h2>How this level works</h2>${rules.map(k => `<p><b>${INTROS[k].title}</b><br>${INTROS[k].text}</p>`).join('')}<p class="ev-small">Hint suggests a pour. Undo reverses a pour. Spare adds an empty bottle. Restart is free; active events may lose progress.</p><button class="btn" id="rules-back">Back to settings</button>`);
    card.querySelector('#rules-back').onclick = settingsCard;
  };
  el.querySelector('#set-done').onclick = () => {
    sfx.sfxTap();
    el.hidden = true;
    checkDeadEnd();
  };
}
$('btn-sound').onclick = () => {
  if (board.anim) return;
  sfx.sfxTap();
  settingsCard();
};
// Home: the perfume shelf, and a recipe book to replay any level for more stars.
function levelBook(card, chapter) {
  const tabs = CHAPTERS.map(
    (p, k) => `<button class="book-tab ${k === chapter ? 'on' : ''}" data-ch="${k}" style="--c:${p.color}" ${k * 10 > save.level && !save.settings.openAll ? 'disabled' : ''}>${k + 1}</button>`,
  ).join('');
  const cells = Array.from({ length: 10 }, (_, j) => {
    const i = chapter * 10 + j;
    const open = i <= save.level || save.settings.openAll;
    const st = save.stars[i] || 0;
    const tag = LEVELS[i].tag;
    return `<button class="book-lv ${open ? '' : 'locked'} ${i === current ? 'now' : ''} ${tag ? 'tag-' + tag : ''}" data-lv="${i}" ${open ? '' : 'disabled'}>
      <b>${i + 1}</b>${tag ? `<small class="book-tag">${tag === 'super' ? 'SUPER' : 'HARD'}</small>` : ''}<span>${open ? [0, 1, 2].map((k) => `<i class="${k < st ? 'on' : ''}"></i>`).join('') : ''}</span></button>`;
  }).join('');
  const total = Object.values(save.stars).reduce((a, b) => a + b, 0);
  let box = card.querySelector('.book');
  if (!box) {
    box = document.createElement('div');
    box.className = 'book';
    card.querySelector('#shelf-go').before(box);
  }
  box.innerHTML = `<div class="book-head"><span>Recipe book</span><span class="book-total">${total} / 150 stars</span></div>
    <div class="book-tabs">${tabs}</div><div class="book-grid">${cells}</div>`;
  box.querySelectorAll('.book-tab').forEach((b) => (b.onclick = () => (sfx.sfxTap(), levelBook(card, Number(b.dataset.ch)))));
  box.querySelectorAll('.book-lv:not(.locked)').forEach(
    (b) =>
      (b.onclick = () => {
        sfx.sfxTap();
        const index=Number(b.dataset.lv);
        if (!daily && !levelDone && index===current) return card.querySelector('#shelf-go').click();
        const launch = () => leaveDaily(() => startLevel(index, { skipIntro: true }));
        if (save.attempt == null || save.attempt===index) return launch();
        const costs=EV.stakes(save);
        const el=overlay(`<div class="kicker">Recipe book</div><h2>Switch levels?</h2>
          <p>Your current blend will reset.${costs.length ? ' You’ll '+costs.join(' and ')+'.' : ''}</p>
          <button class="btn" id="swap-cancel">Back to Home</button>
          <button class="btn ghost" id="swap-go">Start Level ${index+1}</button>`);
        homeExit(el.querySelector('.card'),()=>openHome());
        el.querySelector('#swap-cancel').onclick=()=>openHome();
        el.querySelector('#swap-go').onclick=launch;
      }),
  );
}
// The Morning Post: one letter a day, shown before play and on the home screen.
async function openPost() {
  const had = purse();
  J.track('activity', { id: 'post', step: 'open' });
  let refill = false;
  let claimed = false;
  await eventCard(
    EV.postCard(save, {
      claim: () => {
        refill = EV.claimPost(save);
        claimed = true;
        persist();
        sfx.sfxWin();
      },
    }),
    'Back',
  );
  J.track('activity', { id: 'post', step: claimed ? 'done' : 'leave' });
  noteRewards('post', had);
  if (refill) showTip("Celeste's Touch is refilled: one golden drop for today.", 3400);
  return claimed;
}

function epilogue() {
  const stars = Object.values(save.stars).reduce((a, b) => a + b, 0);
  levelDone = true;
  showEpilogue($('overlay'), { stars, maxStars: LEVELS.length * 3, onDone: () => {
    save.endingPending = false;
    persist();
    openHome('Levels');
  } });
}

// "Choose a style": two painted previews of the shop, one per option. The pick is
// painted into the room at once. From Home the player can change it any time.
function chooseStyle(slot, { first = false } = {}) {
  return new Promise((resolve) => {
    const helper = slot.who === 'Elodie' ? 'elodie' : slot.who.toLowerCase();
    const el = overlay(`
      <div class="kicker">${first ? 'Restore Maison Celeste' : 'Shop style'}</div>
      <h2>${slot.title}</h2>
      ${ORNAMENT}
      ${first ? say(helper, 'joy', `A thank you from ${slot.who}: pick a look for the shop.`) : ''}
      <div class="style-pick">
        ${slot.options
          .map(
            (o) => `<button aria-pressed="${save.decor[slot.key] === o.id}" class="style-opt ${save.decor[slot.key] === o.id ? 'on' : ''}" data-id="${o.id}" type="button">
              <canvas></canvas><span>${o.name}</span></button>`,
          )
          .join('')}
      </div>
      <p class="ev-small">${first ? 'You can change it later on Home.' : 'Tap a look to use it.'}</p>
      ${first ? '' : '<button class="btn ghost" id="style-back">Back</button>'}`);
    el.querySelector('.card').classList.add('style-card');
    el.querySelectorAll('.style-opt').forEach((b) => {
      stylePreview(b.querySelector('canvas'), { ...save.decor, [slot.key]: b.dataset.id }, slot.key);
      b.onclick = () => {
        sfx.sfxCork(3);
        buzz(20);
        save.decor[slot.key] = b.dataset.id;
        persist();
        repaint();
        el.querySelectorAll('.style-opt').forEach((x) => x.classList.toggle('on', x === b));
        confirmStyle(slot, b.dataset.id, resolve);
      };
    });
    const back = el.querySelector('#style-back');
    if (back) back.onclick = () => (sfx.sfxTap(), resolve());
  });
}

// Show the actual selected decoration painted with the same renderer as gameplay.
function confirmStyle(slot, id, next) {
  const chosen = slot.options.find((o) => o.id === id);
  const el = overlay(`<div class="kicker">Maison Celeste · Shop restored</div>
    <h2>${chosen.name}</h2><p class="installed">✓ Installed in your shop</p>
    <canvas class="style-confirm-preview" aria-label="Your new shop decoration"></canvas>
    <p>Saved. You can switch looks in Shop style.</p>
    <button class="btn" id="style-continue">Continue</button>`, {sound:false});
  el.querySelector('.card').classList.add('style-confirm');
  stylePreview(el.querySelector('canvas'), save.decor, slot.key);
  el.querySelector('#style-continue').onclick = () => { sfx.sfxTap(); next(); };
}

// The room is painted at full screen size off screen, then its upper part (the
// wall, window and shelves, where the styles live) is copied into the preview.
// Where each style lives in the room, as fractions of the screen (x, y, w, h).
const STYLE_FOCUS = {
  curtains: [0, 0.01, 0.6, 0.47],
  plant: [0.01, 0.245, 0.29, 0.18],
  wall: [0.625, 0.107, 0.36, 0.195],
  lamp: [0.48, 0.0, 0.52, 0.185],
  sign: [0.07, 0.135, 0.44, 0.19],
};
function stylePreview(thumb, decor, key) {
  const big = document.createElement('canvas');
  const sc = $('scene').getBoundingClientRect();
  big.style.cssText = `position:fixed;left:-9999px;top:0;width:${sc.width}px;height:${sc.height}px;`;
  document.body.appendChild(big);
  const { deskTop } = paintScene(big, {
    preview: true,
    chapter: chapterOf(current),
    display: CHAPTERS.map((p, k) => ({ color: p.color, done: k < save.perfumes })),
    decor,
  });
  const r = { width: thumb.clientWidth, height: thumb.clientHeight };
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  thumb.width = Math.round(r.width * dpr);
  thumb.height = Math.round(r.height * dpr);
  const k = big.width / sc.width;
  // Fit the focus box to the preview's shape, growing it around its centre.
  const [fx, fy, fw, fh] = STYLE_FOCUS[key] || [0, 0, 1, deskTop / sc.height];
  let w = fw * sc.width;
  let h = fh * sc.height;
  const want = r.width / r.height;
  if (w / h > want) h = w / want;
  else w = h * want;
  // Keep the source crop inside the real painted canvas at every preview ratio.
  const shrink = Math.min(1, sc.width / w, sc.height / h);
  w *= shrink; h *= shrink;
  const cx = (fx + fw / 2) * sc.width;
  const cy = (fy + fh / 2) * sc.height;
  const x = Math.max(0, Math.min(sc.width - w, cx - w / 2));
  const y = Math.max(0, Math.min(sc.height - h, cy - h / 2));
  thumb.getContext('2d').drawImage(big, x * k, y * k, w * k, h * k, 0, 0, thumb.width, thumb.height);
  big.remove();
}

async function openStyles() {
  const slots = openSlots(save);
  const el = overlay(`
    <div class="kicker">Maison Celeste</div>
    <h2>Shop style</h2>
    ${ORNAMENT}
    <div class="style-list">
      ${DECOR.map((d, i) => {
        const open = i < slots.length;
        const pick = d.options.find((o) => o.id === save.decor[d.key]);
        return `<button class="style-row" data-i="${i}" type="button" ${open ? '' : 'disabled'}>
          <b>${d.title}</b><span>${open ? (pick ? pick.name : 'Choose') : `Finish ${CHAPTERS[i].title}`}</span></button>`;
      }).join('')}
      ${windowOpen() ? `<button class="style-row window-row" type="button"><b>Boutique window</b><span>${save.window.met ? `${BW.solvedCount(save)} of ${BW.PUZZLES.length} arranged` : 'New: arrange it yourself'}</span></button>` : ''}
    </div>
    <button class="btn ghost" id="styles-back">Back</button>`);
  return new Promise((resolve) => {
    el.querySelectorAll('.style-row[data-i]:not([disabled])').forEach(
      (b) =>
        (b.onclick = async () => {
          sfx.sfxTap();
          await chooseStyle(DECOR[Number(b.dataset.i)]);
          resolve(openStyles());
        }),
    );
    if (el.querySelector('.window-row')) el.querySelector('.window-row').onclick = async () => {
      sfx.sfxTap();
      await goWindow();
      resolve(openStyles());
    };
    el.querySelector('#styles-back').onclick = () => (sfx.sfxTap(), resolve());
  });
}

// Your own perfumes with a Signature Recipe, as a page of the Scent Album.
function albumRecipes() {
  if (!recipesOpen()) return '';
  const own = RC.signed(save);
  return `<details class="al-page al-own" name="perfume" ${own.length ? 'open' : ''}><summary class="al-head" style="--c:#b0502d"><b>Your perfumes</b><span>${RC.madeIds(save).length} / ${RC.RECIPES.length} recipes</span></summary>
    ${own.length ? `<ul>${own.map((c) => `<li>${flaconSvg(c, { size: 52 })}<b>${escapeText(c.name)}</b><small>${RC.marksOf(c).length} ${RC.marksOf(c).length === 1 ? 'recipe' : 'recipes'}</small></li>`).join('')}</ul>` : '<p class="ev-small">Make one of your Atelier perfumes at the sorting table and it is pressed here.</p>'}</details>`;
}

// ---------- Daily Commission ----------
function streakRow(n) {
  const k = ((n - 1) % 7) + 1;
  return `<div class="streak">${Array.from({ length: 7 }, (_, i) => `<span class="${i < k ? 'on' : ''}">${i === 6 ? EV.ICON.daily : ''}</span>`).join('')}</div><p class="ev-small">${n} day streak. Seven days in a row pay a spare bottle.</p>`;
}

const sideName = () => (daily?.signature ? 'Signature Recipe' : 'Daily Commission');
function leaveDaily(next) {
  if (!daily || (!pours && !usedBottle)) return next();
  const sig=!!daily.signature;
  const el=overlay(`<div class="kicker">${sideName()}</div><h2>Leave the ${sig?'recipe':'commission'}?</h2>
    <p>This ${sig?'':'daily '}blend will reset. Your story progress stays saved.</p>
    <button class="btn" id="stay-daily">Back to Home</button><button class="btn ghost" id="quit-daily">Leave ${sig?'recipe':'commission'}</button>`);
  const stay=()=>openHome();
  homeExit(el.querySelector('.card'),stay);
  el.querySelector('#stay-daily').onclick=stay;
  el.querySelector('#quit-daily').onclick=()=>{save.bottle+=usedBottle;usedBottle=0;J.track('activity',{id:sig?'recipes':'daily',step:'leave'});daily=null;persist();next();};
}
function dailyIntro() {
  const e = overlay(`<div class="kicker">Daily Commission</div><h2>A new recipe each day</h2>${ORNAMENT}<p>Fill the crystal flacon in note order and finish the other bottles. Today's first delivery earns petals for Petal Drop; seven consecutive days earn a spare bottle.</p><button class="btn" id="d-start">Accept commission</button><button class="btn ghost" id="d-later">Back to shop</button>`);
  homeExit(e.querySelector('.card'), () => openHome());
  e.querySelector('#d-start').onclick = playDaily;
  e.querySelector('#d-later').onclick = () => openHome('Events');
}
function playDaily() {
  pausedFailure = null;
  const el = overlay(`<div class="kicker">Daily Commission</div><h2>Celeste is writing today's recipe</h2>${ORNAMENT}<p class="ev-small">A new puzzle every day, the same for everyone.</p>`);
  // Let the card paint before the level is dealt and solved on the phone.
  setTimeout(() => {
    const lv = DAILY.dailyLevel(save);
    persist();
    const rule = levelRules(lv).find(k => !save.seen[k]);
    if (rule) return introCard(rule, () => { save.seen[rule] = true; persist(); playDaily(); });
    if (daily !== lv) J.track('activity', { id: 'daily', step: 'open' });
    daily = lv;
    undoLeft = UNDO_PER_LEVEL;
    hintsLeft = HINTS_PER_LEVEL;
    pours = 0;
    usedBottle = 0;
    freeSpare = 0;
    usedFree = 0;
    levelDone = false;
    order = null;
    renderOrder();
    $('ev-pill').hidden = true;
    $('recipe-chapter').textContent = 'Daily Commission';
    $('recipe-title').textContent = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    $('level-label').textContent = lv.twist;
    $('level-tag').hidden = true;
    $('recipe').classList.remove('challenge-hard','challenge-super');
    $('app').dataset.challenge = '';
    board.load({ ...lv, theme: THEME, shelves: null, recipeName: 'Commission' });
    renderEssences();
    updateTools();
    updateGuide();
    el.hidden = true;
    showTip("Today's commission: fill the crystal flacon, base note first.", 5200);
    checkDeadEnd();
  }, 60);
}

function dailyDone() {
  sfx.sfxWin();
  buzz([25, 40, 25]);
  levelDone = true;
  const had = purse();
  const r = DAILY.dailyWin(save);
  J.track('activity', { id: 'daily', step: 'done' });
  noteRewards('daily', had);
  persist();
  const el = overlay(`
    <div class="kicker">Daily Commission</div>
    <div class="ev-big-ico">${EV.ICON.daily}</div>
    <h2>${r.repeat ? 'Delivered again!' : 'Commission delivered!'}</h2>
    ${ORNAMENT}
    ${pyramidHtml(daily)}
    ${streakRow(r.streak)}
    ${r.repeat ? '<p>Today’s reward was already collected.</p>' : `<div class="ev-chips"><span class="chip">${EV.ICON.drop}+${r.petals} petals</span>${r.flacon ? '<span class="chip">+1 spare bottle</span>' : ''}</div><p class="ev-small">Saved: ${save.ev.petals} petals for Petal Drop · ${save.bottle} spare bottles.</p>`}
    <button class="btn" id="d-home">Back to the shop</button>`);
  el.querySelector('#d-home').onclick = () => {
    sfx.sfxTap();
    daily = null;
    openHome();
  };
}

// ---------- Signature Recipes ----------
// from: { creation, recipe, level } as the recipe page chose it. The level is already
// proven there; starting over deals the same board again.
function playSignature(from) {
  const c = save.atelier.creations.find((x) => x.id === from.creation);
  const lv = { ...from.level, from };
  const rule = levelRules(lv).find((k) => !save.seen[k]);
  if (rule) return introCard(rule, () => { save.seen[rule] = true; persist(); playSignature(from); });
  if (daily?.from !== from) J.track('activity', { id: 'recipes', step: 'open' });
  pausedFailure = null;
  homeQueued = false;
  clearTimeout(nextTipTimer);
  daily = lv;
  undoLeft = UNDO_PER_LEVEL;
  hintsLeft = HINTS_PER_LEVEL;
  pours = usedBottle = freeSpare = usedFree = 0;
  levelDone = false;
  order = null;
  renderOrder();
  $('ev-pill').hidden = true;
  $('recipe-chapter').textContent = 'Signature Recipe';
  $('recipe-title').textContent = c.name;
  $('level-label').textContent = RC.recipe(from.recipe).name;
  $('level-tag').hidden = true;
  $('recipe').classList.remove('challenge-hard', 'challenge-super');
  $('app').dataset.challenge = '';
  board.load({ ...lv, theme: themeFor(THEME, lv.ids), shelves: null, recipeName: c.name });
  updateTools();
  renderEssences();
  fitBoard(null);
  updateGuide();
  $('overlay').hidden = true;
  showTip(`Fill the crystal flacon from the base up. First: ${board.theme.names[0]}.`, 5200, { optional: true });
  checkDeadEnd();
}
// The sorted ingredients rise from their bottles to where the perfume will stand.
function signatureFlow() {
  if (reducedMotion) return null;
  const app = $('app').getBoundingClientRect();
  const cr = board.canvas.getBoundingClientRect();
  const fx = app.width / 2;
  const fy = app.height * 0.3;
  const layer = document.createElement('div');
  layer.className = 'flow sig-flow';
  layer.innerHTML = `<svg class="flow-streams" width="${app.width}" height="${app.height}">${board.tubes.map((t, i) => (t.length ? `<path class="${board.isRecipe(i) ? 'note' : ''}" d="M${(cr.left - app.left + board.slots[i].x).toFixed(1)} ${(cr.top - app.top + board.slots[i].y - board.bh).toFixed(1)} Q${((cr.left - app.left + board.slots[i].x + fx) / 2).toFixed(1)} ${(fy - 40).toFixed(1)} ${fx.toFixed(1)} ${fy.toFixed(1)}" pathLength="1" stroke="${board.theme.colors[t[0]]}" style="--k:${i}"/>` : '')).join('')}</svg>`;
  $('app').appendChild(layer);
  return new Promise((resolve) => {
    const end = () => { layer.remove(); resolve(); };
    const t = setTimeout(end, 850);
    layer.addEventListener('pointerdown', () => (clearTimeout(t), end()), { once: true });
  });
}
async function signatureDone() {
  const from = daily.from;
  const par = daily.stats.moves;
  const stars = starsFor(pours, par);
  levelDone = true;
  const out = RC.finish(save, from.creation, from.recipe, stars);
  // Room in the window: the bottle goes there by itself. A full window is the player's.
  if (!shownPerfumes().includes(from.creation) && shownPerfumes().length < AT.DISPLAY_MAX) AT.toggleDisplay(save, from.creation);
  persist(); // kept before the animation
  J.track('activity', { id: 'recipes', step: 'done' });
  buzz([25, 40, 25]);
  repaint();
  const next = await openFinish($('overlay'), out, {
    reduced: reducedMotion, stars, pours,
    shown: () => shownPerfumes().includes(from.creation),
    show: () => { AT.toggleDisplay(save, from.creation); persist(); repaint(); },
  });
  daily = null;
  pours = 0;
  if (next === 'more') return atelierFromHome(`recipes:${from.creation}`);
  openHome('Shelf');
}

function openHome(section = 'Events') {
  const finished = storyComplete() && levelDone;
  const gap = LEVELS.findIndex((_,i) => !save.stars[i]);
  homeQueued = false;
  clearTimeout(nextTipTimer);
  const resumeIndex = save.resume?.level ?? (levelDone && gap >= 0 && save.stars[save.level] ? gap : save.level);
  const target = levelDone || daily ? resumeIndex : current;
  const resumeBoard = () => {
    if (pausedFailure) {
      const kind = pausedFailure;
      pausedFailure = null;
      board.locked = false;
      return stuck(kind, true);
    }
    $('overlay').hidden = true;
    updateTools();
    checkDeadEnd();
  };
  showShelf($('overlay'), {
        cleared: LEVELS.map((_, i) => save.stars[i] != null),
    done: save.perfumes,
    continueLabel: daily?.signature && !levelDone ? (pausedFailure ? 'Recipe · Recovery options' : 'Back to the recipe') : finished ? 'Read the epilogue' : pausedFailure && !daily ? `Level ${target+1} · Recovery options` : `Continue Level ${target + 1}`,
    onContinue: () => {
      if (daily?.signature && !levelDone) resumeBoard();
      else if (finished) epilogue();
      else if (daily) leaveDaily(() => startLevel(resumeIndex));
      else if (levelDone) startLevel(resumeIndex);
      else resumeBoard();
    },
  });
  const card = $('overlay').querySelector('.shelf-card');
  levelBook(card, chapterOf(target));
  const notesGold = Object.values(save.stars).filter((v) => v === 3).length;
  const row = document.createElement('div');
  const dailyTile = save.level >= DAILY.DAILY_OPENS ? { status: DAILY.dailyStatus(save), ready: !DAILY.doneToday(save) } : null;
  if (daily && !daily.signature && dailyTile) dailyTile.status = pausedFailure ? 'Recovery options' : 'Resume commission';
  row.innerHTML = EV.eventTiles(save, notesGold, dailyTile, daily ? save.resume?.order : order, {
    more: [...(flagOn('atelier') ? [['Perfume Atelier', AT.OPENS_AT]] : []), ...(flagOn('detective') && !lettersOpen() ? [['Scent Detective', SD.OPENS_AT]] : []), ...(flagOn('recipes') ? [['Signature Recipes', RC.OPENS_AT]] : []), ...(flagOn('window') ? [['Boutique Window', BW.OPENS_AT]] : []), ...(flagOn('stories') ? [['Rose Bay Stories', RS.OPENS_AT]] : [])],
    shelf: (atelierOpen() && !save.atelier.met) || (windowOpen() && !save.window.met) || (storiesOpen() && RS.fresh(save).length > 0) || (recipesOpen() && !save.recipes.met),
    letters: lettersOpen() ? { waiting: SD.waiting(save).length, solved: SD.journal(save).length, unseen: !save.detective.met } : null,
  });
  card.querySelector('h2').after(row.firstElementChild);
  if (openSlots(save).length) {
    const sb = document.createElement('button');
    sb.className = 'btn ghost style-entry';
    sb.type = 'button';
    sb.textContent = 'Shop style';
    sb.onclick = async () => {
      sfx.sfxTap();
      await openStyles();
      openHome('Shelf');
    };
    card.querySelector('.shelf').after(sb);
  }
  if (atelierOpen()) {
    const made = save.atelier.creations;
    const ab = document.createElement('button');
    ab.className = 'at-entry';
    ab.type = 'button';
    ab.innerHTML = `<span class="at-entry-art">${flaconSvg(made[made.length - 1] || { top: 'tidemint', heart: 'moonrose', base: 'driftcedar', bottle: 'shell' }, { size: 44, name: '' })}</span>
      <span><b>Perfume Atelier</b><small>${recipesOpen() && !save.recipes.met ? 'New: make your perfume at the sorting table' : made.length ? `${made.length} of your own ${made.length === 1 ? 'perfume' : 'perfumes'}` : 'Create a perfume of your own'}</small></span>`;
    ab.onclick = async () => {
      sfx.sfxTap();
      await atelierFromHome();
    };
    card.querySelector('.shelf').after(ab);
  }
  if (storiesOpen()) {
    const told = RS.EPISODES.filter((e) => save.stories.told[e.id]).length;
    const going = RS.EPISODES.find((e) => RS.stateOf(save, e) === 'started') || RS.EPISODES.find((e) => RS.stateOf(save, e) === 'open');
    const stb = document.createElement('button');
    stb.className = 'at-entry stories-entry';
    stb.type = 'button';
    stb.innerHTML = `<span class="at-entry-art">${portrait(going?.who || 'elodie', 'smile', 48)}</span>
      <span><b>Rose Bay Stories</b><small>${going ? going.title : `${told} of ${RS.EPISODES.length} told`}</small></span>`;
    stb.onclick = async () => {
      sfx.sfxTap();
      await visit('stories', () => openStories($('overlay'), save, { persist, repaint }), () => Object.keys(save.stories.told).length);
      openHome('Shelf');
    };
    card.querySelector('.shelf').after(stb);
  }
  card.classList.add('shop-home');
  const hero = document.createElement('div');
  hero.className = 'home-hero';
  const chapter = chapterOf(target);
  const notes = LEVELS.slice(chapter*10,chapter*10+10).filter((_,j)=>save.stars[chapter*10+j]).length;
  hero.innerHTML = `<canvas aria-hidden="true"></canvas><div class="home-copy"><small>ROSE BAY · HOME</small><h2>Maison Celeste</h2>
    <strong>${storyComplete() ? 'All five perfumes complete' : CHAPTERS[chapter].title+' · '+notes+'/10 notes'}</strong></div>
    <div class="home-bottle">${collectionFlacon(CHAPTERS[chapter], 'done',{size:54})}</div>`;
  card.querySelector('.kicker').remove();
  card.querySelector('h2').replaceWith(hero);
  const cv=hero.querySelector('canvas'), src=$('scene');
  cv.width=src.width;cv.height=Math.max(1,Math.round(src.height*.29));
  cv.getContext('2d').drawImage(src,0,-src.height*.075);
  const stats = document.createElement('div');
  stats.className='shop-stats';
  stats.innerHTML=`<span>★ ${Object.values(save.stars).reduce((a,b)=>a+b,0)}/150</span><span>${EV.ICON.petal}${save.ev.petals} petals</span><span>${save.perfumes}/5 perfumes</span>`;
  hero.after(stats);
  const nav = document.createElement('div');
  nav.className = 'shop-nav';
  nav.setAttribute('role', 'group');
  nav.setAttribute('aria-label', 'Shop sections');
  const panel = document.createElement('div');
  panel.className = 'shop-panel';
  card.querySelector('#shelf-go').before(nav, panel);
  const sections = { Events: '.ev-row', Levels: '.book', Shelf: '.shelf, .at-entry, .style-entry, .clues' };
  for (const [name, selector] of Object.entries(sections)) {
    const part = document.createElement('div');
    part.dataset.section = name;
    part.append(...card.querySelectorAll(selector));
    panel.append(part);
    const button = document.createElement('button');
    button.textContent = name === 'Events' ? 'Home' : name;
    button.dataset.tab=name;
    if (name === 'Shelf' && panel.querySelector('.ev-row')?.dataset.shelf) button.classList.add('has-new');
    button.onclick = () => { sfx.sfxTap(); select(name); };
    nav.append(button);
  }
  function select(name) {
    for (const b of nav.children) b.setAttribute('aria-pressed', String(b.dataset.tab === name));
    for (const p of panel.children) p.hidden = p.dataset.section !== name;
    panel.scrollTop = 0;
    const names = { drop: 'petal drop', order: lettersOpen() ? 'letters' : 'order' };
    panel.querySelectorAll(`[data-section="${name}"] .activity[data-ev]`).forEach((b) => J.seen(names[b.dataset.ev] || b.dataset.ev));
    if (name === 'Shelf') for (const [id, open] of [['atelier', atelierOpen()], ['stories', storiesOpen()], ['window', windowOpen()]]) if (open) J.seen(id);
  }
  select(section);
  card.querySelectorAll('.activity[data-ev]').forEach(
    (b) =>
      (b.onclick = async () => {
        sfx.sfxTap();
        const k = b.dataset.ev;
        if (k === 'drop') {
          await visit('petal drop', () => new Promise((onClose) => EV.openPetalDrop($('overlay'), save, { persist, onClose })), () => -save.ev.petals);
          repaint();
          return openHome();
        }
        if (k === 'daily') {
          if (daily && !daily.signature) return resumeBoard();
          if (DAILY.doneToday(save)) {
            await eventCard(
              {
                kicker: 'Daily Commission',
                icon: EV.ICON.daily,
                title: 'Delivered today',
                body: `${streakRow(save.daily.streak)}<p>A new commission arrives tomorrow. Best streak: ${save.daily.best} days.</p>`,
              },
              'Back',
            );
            return openHome();
          }
          return leaveDaily(dailyIntro);
        }
        if (k === 'post') {
          await openPost();
          return openHome();
        }
        if (k === 'order') {
          const req = daily ? save.resume?.order : order;
          if (lettersOpen()) {
            await visit('letters', () => openLetters($('overlay'), save, { persist, reduced: reducedMotion, order: req, delivered: save.ev.ordersDone || 0, toAtelier: () => goAtelier('new') }), () => SD.journal(save).length);
            return openHome();
          }
          const info=EV.orderIntro();
          if (req) {
            info.kicker='Customer order';
            info.title=req.name;
            info.body=`<p>${req.ask}</p><div class="ev-reward">${req.done===false ? 'Order missed' : req.done ? 'Ready · +6 petals on completion' : 'Finish '+req.colorName+' first · +6 petals'}</div><p>You can still finish the level either way.</p>`;
          }
          await eventCard(info,'Back');return openHome();
        }
        J.track('activity', { id: k, step: 'open' });
        const c = k === 'album' ? EV.albumCard(save, CHAPTERS, NOTES, albumRecipes()) : EV.eventDetail(save, k);
        await eventCard(c, 'Back');
        openHome();
      }),
  );
}
// The board without a pointer: arrows choose a bottle, Enter or Space takes and pours,
// Escape puts it back. What a bottle holds is read out.
{
  const cv = $('board');
  const say = $('board-say');
  const list = (t, i) => {
    const hid = board.hidden[i] || 0;
    const runs = [];
    t.slice().reverse().forEach((c, k) => {
      const name = t.length - 1 - k < hid ? 'frosted' : board.theme.names[c];
      const last = runs[runs.length - 1];
      last && last[0] === name ? last[1]++ : runs.push([name, 1]);
    });
    return runs.map(([n, k]) => `${k} ${n}`).join(', then ');
  };
  const describe = (i) => {
    const t = board.tubes[i];
    const r = board.rules.recipe;
    const at = `Bottle ${i + 1} of ${board.tubes.length}`;
    if (board.isRecipe(i)) return `${at}, the recipe flacon. ${board.done(i) ? 'Complete' : `Next note: ${board.theme.names[r.notes[t.length]]}`}.`;
    if (isSealed(board.tubes, i, board.rules)) return `${at}, sealed until ${board.theme.names[board.rules.seals[i]]} is finished. From the top: ${list(t, i)}.`;
    return `${at}${i === board.selected ? ', in your hand' : ''}. ${!t.length ? 'Empty' : board.done(i) ? `Finished ${board.theme.names[t[0]]}` : `From the top: ${list(t, i)}`}.`;
  };
  cv.addEventListener('keydown', (e) => {
    if (!board.tubes.length || board.locked) return;
    const n = board.tubes.length;
    let i = Math.min(board.cursor, n - 1);
    const here = board.slots[Math.max(0, i)];
    if (e.key === 'Escape') {
      if (board.selected >= 0) board.tap(board.selected);
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (i < 0) i = 0;
      else if (board.anim) board.queue.length < 16 && board.queue.push(i);
      else board.tap(i);
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') i = i < 0 ? 0 : (i + (e.key === 'ArrowRight' ? 1 : n - 1)) % n;
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const d = e.key === 'ArrowDown' ? 1 : -1;
      const rows = board.slots.map((s, k) => ({ k, dy: (s.y - here.y) * d, dx: Math.abs(s.x - here.x) })).filter((s) => s.dy > 1).sort((a, b) => a.dy - b.dy || a.dx - b.dx);
      i = i < 0 ? 0 : (rows[0]?.k ?? i);
    } else return;
    e.preventDefault();
    board.cursor = i;
    say.textContent = describe(i);
  });
  cv.addEventListener('focus', () => cv.matches(':focus-visible') && ((board.cursor = Math.max(0, board.cursor)), board.tubes.length && (say.textContent = describe(Math.min(board.cursor, board.tubes.length - 1)))));
  for (const ev of ['blur', 'pointerdown']) cv.addEventListener(ev, () => (board.cursor = -1));
}
$('btn-home').onclick = () => {
  sfx.sfxTap();
  if (board.anim) {
    homeQueued = true;
    board.queue = [];
    return;
  }
  if (!board.locked) openHome();
};

document.addEventListener('click', () => sfx.unlockAudio(), { capture: true, passive: true });
window.addEventListener('resize', repaint);
document.fonts?.ready.then(() => board.draw());
repaint();
applySettings();
updateTools(); // the toolbar shows the real stock from the first frame (it showed defaults)
const q = new URLSearchParams(location.search).get('level');
// The boot sky (index.html) is only for the load. It is dropped once the overlay is
// out of sight (here for a level link, in title.js when the title has left): dropping
// it while the title shows restarts the fade-ins, and the title blinked out for about
// half a second one second after load (live build, 15 Dec).
watchPage(window, J, { input: matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse', w: innerWidth, h: innerHeight, flags: FEATURES.filter(flagOn).join(',') });
if (q) { startLevel(Number(q) - 1); $('overlay').classList.remove('boot'); }
else
  showTitle($('overlay'), {
    level: !save.resume && save.stars[current] && !storyComplete() ? LEVELS.findIndex((_,i) => !save.stars[i]) : current,
    complete: storyComplete() && !save.resume,
    perfumes: save.perfumes,
    onPlay: async () => {
      setHud();
      if (storyComplete() && !save.resume) {
        levelDone = true;
        if (!save.scenes['c5-end'] || save.perfumes < 5) return chapterEnd(LEVELS.length - 1);
        if (save.endingPending !== false) return epilogue();
        return openHome('Levels');
      }
      if (welcomeBack) await eventCard(EV.welcomeCard(save));
      // The letter opens by itself once a day; if it is closed unclaimed, it waits
      // on its Home tile instead of opening again on every launch (a tester saw
      // the title and then the same letter each time the app reopened).
      if (EV.postDue(save) && save.ev.post.shown !== EV.today()) {
        save.ev.post.shown = EV.today();
        persist();
        await openPost();
      }
      startLevel(!save.resume && save.stars[current] && !storyComplete() ? LEVELS.findIndex((_,i) => !save.stars[i]) : current);
    },
  });
// Console hook for testing and tools/qa (the rules travel with it, so the QA
// scenarios run on the single-file public build too). Nothing on screen uses it.
window.__game = { board, startLevel, LEVELS, save, openHome, qa: { solve, legalMoves, pour, isWon } };
if (new URLSearchParams(location.search).has('report')) openReport(document, J, { game: 'Scent Sort', goal: 3 });
