// Tiny bus between the games and everything that reacts to them:
// the canvas scene, the front particles, the banner overlay, the hero and the sound chip.
const listeners = new Set();

const emit = (kind, detail) => {
  for (const cb of [...listeners]) cb(kind, detail);
};

const GOOD = new Set(['perfect', 'correct']);
const BAD = new Set(['wrong', 'timeout', 'skip']);
let flashTimer;

// Tints the whole interface for a moment. CSS does the rest through html[data-flash].
function flash(tone) {
  const root = document.documentElement;
  clearTimeout(flashTimer);
  root.dataset.flash = tone;
  flashTimer = setTimeout(() => delete root.dataset.flash, 900);
}

function setCombo(count) {
  if (stage.combo === count) return;
  const before = stage.combo;
  stage.combo = count;
  emit('combo', { count, before });
}

/**
 * kind: 'perfect' | 'correct' | 'step' | 'near' | 'wrong' | 'skip' | 'timeout' |
 *       'stage' | 'start' | 'finish' | 'tick' | 'key' | 'click' | 'say' | 'coin' |
 *       'era' | 'grab' | 'unveil' | 'home' | 'jump' | 'roll' | 'land' | 'rankdown' | 'danger' | 'combo' |
 *       'leap' | 'relief' when the last stretch of the clock starts and stops, and from the glass:
 *       'gasp' | 'runup' | 'splat' | 'squeak' | 'knock' | 'slip' | 'shatter'
 *       'doom' with { sound, shake } comes from a world that falls apart, 'mend' puts it together again
 *       'second' comes with every second of the clock: { left }
 * detail: { title, sub, points, heat, say, wreck }. A banner only shows when there is a title.
 * wreck: 'clock' | 'heart' breaks one of them on the banner, for the misses that end something.
 */
export function fx(kind, detail = {}) {
  emit(kind, detail);
  if (GOOD.has(kind)) {
    flash('good');
    setCombo(stage.combo + 1);
  } else if (BAD.has(kind)) {
    flash('bad');
    setCombo(0);
  } else if (kind === 'start' || kind === 'home') setCombo(0);
}

export function onFx(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

// What the scene should be showing. The engine reads this every frame.
export const stage = {
  world: 'home',
  year: null,
  preview: null, // on the title screen: a world to show instead of the passing eras
  running: true,
  mood: null, // 'low' after a poor run, 'dazed' while the time’s up screen shows
  // Optional spot on screen, in CSS pixels, for the hero to stand on. `talk` keeps the bubble clear of the
  // game: 'left' makes it grow to the left, 'up' keeps it over the head, 'none' leaves it out.
  perch: null,
  globe: null, // takes a picture of the globe while there is one: () => { c, x, y, r }, in CSS pixels
  push: 0, // extra running speed, e.g. from the globe rolling under the hero's feet
  danger: 0, // share of the time that is gone, 0 to 1
  left: null, // seconds on that clock, or null while it stands still
  away: false, // the hero has left the scene and hangs on the inside of the screen
  chest: { x: 0, y: 0, quiet: false }, // where the hanging hero talks, and whether they are too busy falling
  combo: 0, // right answers in a row
  hero: { x: 0, y: 0 }, // written by the engine: top of the hero's head, in CSS pixels
};

export function setStage(patch) {
  Object.assign(stage, patch);
}

export const LEAP = 0.83; // from here on the hero jumps at the screen
export const dangerLevel = (used) => (used >= 0.88 ? 3 : used >= 0.7 ? 2 : used >= 0.45 ? 1 : 0);

// How much of the clock is used up. Drives the flood, the heartbeat and the panel colours.
export function setDanger(used, left = null) {
  const was = stage.danger;
  const before = dangerLevel(was);
  stage.danger = Math.max(0, Math.min(1, used));
  const level = dangerLevel(stage.danger);
  document.documentElement.dataset.danger = level;
  if (level > before) emit('danger', { level });
  if (was < LEAP && stage.danger >= LEAP) emit('leap', {});
  else if (was >= LEAP && stage.danger < LEAP) emit('relief', {});
  const ticked = left !== null && left !== stage.left;
  stage.left = left;
  if (ticked) emit('second', { left });
}

export const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
