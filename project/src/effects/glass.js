// When the time is nearly gone the hero sprints at the player, cracks the screen and hangs there, knocking.
import { LEAP, fx, onFx, reducedMotion, stage } from './fx';
import { burst } from './front';
import { drawBig, hatTop } from './bighero';
import { Crack, dropShards, line, shard } from './crack';
import { makeCanvas, rect } from '../utils/draw';
import { isMuted } from './sfx';
import { isSmall, screenSize } from '../utils/phone';

const GASP = 0.2; // seconds: they see the clock,
const BACK = 0.34; // take a few steps back,
const RUN = 0.8; // sprint,
const LAND = 1.08; // and jump, right onto the glass
const STOP = 0.09; // everything holds its breath on impact
const SLIP = 0.8;
const SMASH = 1.9;
const FINAL = 5; // the last seconds are counted out loud
const ROOM = 0.08; // without a free place on a phone the hero does not jump, see BUSY_SMALL

// What they shout: at first, when it gets worse, and what each game needs.
const CALLS = ['Hey! You!', 'Tick tock!', 'Hello?!', 'Look at the clock!', 'Can you hear me?', 'Let’s go!'];
const PLEAS = ['Hurry up!', 'Come on!', 'Time! Time!', 'Quick, quick!', 'Do something!', 'I can’t look!'];
const ORDERS = {
  grove: ['Any word!', 'Just type!'], kingdom: ['Make a move!', 'Checkmate them!'], museum: ['Drop the card!', 'Before or after?'],
  moon: ['Any country!', 'Guess again!'], era: ['Pick a year!', 'Press Go!'],
};
const RELIEF = ['Phew!', 'That was close!', 'My poor heart!'];
const CHIPS = ['#ffffff', '#cfeaff', '#8fc6ee'];

// What the player still needs to see and click, and how much. The hero looks for a place beside it.
const BUSY = [
  ['.ledge, .route, .world__spot, .trail--empty', 1],
  ['.game .panel, .globle__dials > *, .shelf, .timeline', 2],
  ['.hud .plate, .hud .btn, .gamebar__meters > *, .gamebar .btn, .slab, .brief__status, .ecard, .placard, .line__cards, .yplate, .trail:not(.trail--empty), .hunt', 4],
  ['.kb-key, .question, .dock__row, .countdown', 7],
  ['.chess-board-wrap, .hand, .gap, .stop', 14],
  ['.wordle-row:not(.is-used, .is-current)', 1], // still empty
];
// On a phone the hero hangs over the landscape and nothing else. The box of the planet has free corners.
const BUSY_SMALL = [
  ['.world__spot', 2],
  ['.hud, .gamebar, .globle__dials, .question, .dock, .slab, .kb, .sign:not(.sign--idle), .brief, .verdict, .result, .chess-board-wrap, .pile, .stop, .gap, .flatmap__box, .hunt, .trail', 10],
];

const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (k) => k * k * (3 - 2 * k);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

function buzz(pattern) {
  if (!isMuted() && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(pattern);
}

export class Glass {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.phase = 'idle'; // 'idle' | 'leap' | 'cling' | 'slip' | 'smash'
    this.pointer = null;
    this.frame = this.frame.bind(this);
    this.resize = this.resize.bind(this);
    this.point = this.point.bind(this);
    this.resize();
    window.addEventListener('resize', this.resize);
    window.addEventListener('pointermove', this.point, { passive: true });
    window.addEventListener('pointerdown', this.point, { passive: true });
    this.off = onFx((kind, detail) => this.react(kind, detail));
  }

  destroy() {
    this.off();
    this.rest();
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('pointermove', this.point);
    window.removeEventListener('pointerdown', this.point);
  }

  resize() {
    const { w: vw, low: vh } = screenSize();
    const size = `${vw} ${vh}`;
    if (size === this.size) return;
    this.size = size;
    this.px = Math.max(2, Math.round(Math.min(vh / 225, vw / 230))); // as big as the pixels of the scene behind
    this.w = Math.ceil(vw / this.px);
    this.h = Math.ceil(vh / this.px);
    this.canvas.width = this.w;
    this.canvas.height = this.h;
    this.canvas.style.width = `${this.w * this.px}px`;
    this.canvas.style.height = `${this.h * this.px}px`;
    [this.pane, this.pg] = makeCanvas(this.w, this.h); // the cracks
    [this.smear, this.sg] = makeCanvas(this.w, this.h); // and what greasy hands leave behind
    if (this.phase === 'leap' || this.phase === 'cling') this.settle();
    if (this.phase === 'cling') {
      const both = this.cracks.length > 1;
      this.cracks = [];
      this.crack(this.spot.side);
      if (both) this.crack(-this.spot.side);
    }
  }

  // Finds a place to hang, and makes a sheet to draw the hero on that is big enough for it.
  settle() {
    this.world ??= document.documentElement.dataset.world; // they keep the hat they jumped in
    this.spot = this.findSpot();
    const size = Math.ceil(this.spot.R * 1.4 * 7.4);
    [this.body, this.bg] = makeCanvas(size, size);
    this.mid = { x: Math.round(size / 2), y: Math.round(size * 0.53) };
  }

  point(e) {
    this.pointer = { x: e.clientX / this.px, y: e.clientY / this.px, touch: e.pointerType !== 'mouse', when: performance.now() };
  }

  react(kind, detail) {
    if (kind === 'leap') this.leap();
    else if (kind === 'home') this.rest();
    else if (kind === 'second') this.second(detail.left);
    else if (this.phase === 'idle') return;
    else if (kind === 'relief') this.slip();
    else if (kind === 'skip') this.skipped = true;
    else if (kind === 'timeout' || (kind === 'wrong' && detail.wreck === 'clock')) this.smash();
    else if (this.phase !== 'cling') return;
    else if (kind === 'wrong') this.feel('hurt', 0.55, true);
    else if (kind === 'step' || kind === 'correct' || kind === 'perfect') this.feel('glad', 1.1);
    else if (kind === 'near' || kind === 'land') this.feel(detail.heat > 0.45 ? 'glad' : 'hurt', 0.9, detail.heat <= 0.45);
    else if (['key', 'rune', 'grab', 'click', 'era', 'roll'].includes(kind)) this.gaze = { at: 'game', until: this.t + 0.9 };
  }

  /* ---------- What happens ---------- */
  leap() {
    if (this.phase !== 'idle' || reducedMotion() || document.hidden) return;
    this.start = { x: stage.hero.x / this.px, y: stage.hero.y / this.px + 23 };
    this.world = null;
    this.small = isSmall();
    this.settle();
    if (this.small && this.spot.cover > ROOM) {
      this.start = null;
      return;
    }
    Object.assign(this, { at: null, steps: 0, trail: [], heat: 0, skipped: false, cracks: [], shards: [], cues: [], raps: [], mood: null, gesture: null, both: false });
    this.begin('leap');
    stage.away = true;
    fx('gasp');
    this.cue(GASP, () => {
      fx('runup');
      // The whole landscape rushes along with them
      if (this.small) return;
      const origin = `${this.start.x * this.px}px ${this.start.y * this.px}px`;
      this.zoom = document.querySelector('.scene')?.animate({ scale: [1, 1.05, 1.22], transformOrigin: [origin, origin, origin] }, { duration: (LAND - GASP) * 1000, easing: 'steps(14)', fill: 'forwards' });
    });
    this.last = performance.now();
    this.clock = 0;
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.frame);
  }

  begin(phase) {
    this.phase = phase;
    this.t = 0;
    this.cues = [];
  }

  /** Runs something at a moment of this phase. */
  cue(at, run) {
    this.cues.push({ at, run });
  }

  splat() {
    this.begin('cling');
    const brief = stage.left !== null && stage.left <= FINAL + 2; // no time for acrobatics
    Object.assign(this, { cracks: [], knock: 0, other: null, groups: 0, gaze: { at: 'player', until: 1 }, blinkAt: 2, shoutUntil: 0, dropped: brief ? null : 0, nextAct: brief ? 0.45 : 1.6 });
    this.crack(this.spot.side);
    this.zoom?.cancel();
    if (!this.small) this.zoom = document.querySelector('.scene')?.animate({ scale: [1.1, 0.985, 1] }, { duration: 240, easing: 'steps(5)' });
    this.jolt(14, 340);
    this.chip(this.cracks[0], this.small ? 14 : 56, this.small ? 40 : 84);
    fx('splat');
    buzz(130);
    if (brief) return;
    this.cue(0.5, () => fx('squeak'));
    this.cue(1.06, () => fx('squeak', { up: true }));
    this.cue(1.31, () => fx('squeak', { up: true }));
  }

  crack(side) {
    const { x, y, R } = this.spot;
    const main = side === this.spot.side;
    const far = this.small ? R * 2.4 : Math.hypot(this.w, this.h);
    const crack = new Crack(clamp(x + side * R * 1.5, 4, this.w - 4), y - R * 0.3, far * (main ? 0.5 : 0.3), main ? 13 : 10);
    crack.reach = R * (main ? 1.9 : 0.9);
    this.cracks.push(crack);
  }

  /** Plans a few knocks. In turns with both fists, once they have lost their patience. */
  pound(count, gap) {
    if (this.both && this.cracks.length < 2) this.crack(-this.spot.side);
    this.raps = Array.from({ length: count }, (_, i) => ({ at: this.t + i * gap, gap, main: !this.both || i % 2 === 0, done: false }));
    this.gesture = null;
  }

  rap(r) {
    const crack = this.cracks[r.main ? 0 : 1];
    crack.reach += (crack.max - crack.reach) * 0.045;
    this.jolt(2 + this.heat * 3, 100);
    this.chip(crack, 6, 40);
    if (Math.random() < 0.35 + this.heat * 0.5) this.shards.push(shard(crack.x, crack.y, { out: 34, up: 20, size: 2 + this.heat * 3 }));
    fx('knock', { hurry: this.heat });
    buzz(18);
  }

  feel(name, seconds, knock) {
    this.mood = { name, until: this.t + seconds };
    this.gesture = null;
    if (knock) this.nextAct = this.t + seconds * 0.6; // that deserves another knock
  }

  // Called with every second on the clock.
  second(left) {
    if (this.phase === 'idle' && stage.danger >= LEAP && left > 2) this.leap(); // they came back to this tab
    if (this.phase !== 'cling' || left > FINAL || left < 1 || this.t < 0.3) return;
    this.both = true;
    this.pound(4, 0.11);
    this.nextAct = this.t + 9; // from here on the seconds set the pace
    this.shoutUntil = this.t + 0.5;
    fx('say', { say: `${left}!`, count: true });
  }

  slip() {
    if (this.phase === 'slip' || this.phase === 'smash') return;
    if (!this.at) { // the game was decided before they left the ground
      this.rest();
      return;
    }
    this.dive = this.phase === 'leap';
    this.zoom?.cancel();
    this.begin('slip');
    fx('slip');
  }

  smash() {
    if (this.phase === 'smash') return;
    if (this.phase !== 'cling') {
      this.slip();
      return;
    }
    this.from = { ...this.at };
    for (const crack of this.cracks) {
      for (let i = 0; i < (this.small ? 16 : 40); i++) {
        const a = Math.random() * Math.PI * 2;
        const d = Math.random() ** 0.7 * Math.max(40, crack.shown * 1.1);
        this.shards.push(shard(crack.x + Math.cos(a) * d, crack.y + Math.sin(a) * d, { out: 95, up: 30, size: 7 }));
      }
    }
    // Teeth of glass stay in the frame a little longer, and then let go one by one.
    for (let i = 0; i < (this.small ? 0 : 34); i++) {
      const side = i % 4;
      const k = Math.random();
      const [x, y] = [[k * this.w, 1], [k * this.w, this.h - 1], [1, k * this.h], [this.w - 1, k * this.h]][side];
      this.shards.push(shard(x, y, { out: 10, up: 0, size: 11, wait: 0.25 + Math.random() * 0.9 }));
    }
    this.begin('smash');
    this.jolt(13, 320);
    fx('shatter');
    buzz([70, 30, 40, 30, 150]);
  }

  rest() {
    cancelAnimationFrame(this.raf);
    this.zoom?.cancel();
    this.phase = 'idle';
    this.cracks = [];
    stage.away = false;
    for (const g of [this.g, this.pg, this.sg]) g.clearRect(0, 0, this.w, this.h);
  }

  jolt(by, ms) {
    if (this.small) return; // the player is about to tap something
    document.querySelector('.app')?.animate(
      { translate: ['0 0', `${-by}px ${by}px`, `${by * 0.8}px ${-by * 0.7}px`, `${-by * 0.5}px ${by * 0.4}px`, '0 0'] },
      { duration: ms, easing: 'steps(6)' },
    );
  }

  chip(crack, count, speed) {
    burst(crack.x * this.px, crack.y * this.px, { colors: CHIPS, count, speed, lift: 14, life: 0.6 });
  }

  /* ---------- Where to hang ---------- */
  /** The biggest hero that fits beside the game, or the one that covers the least of it. */
  findSpot() {
    const CELL = 4;
    const cols = Math.ceil(this.w / CELL);
    const rows = Math.ceil(this.h / CELL);
    const taken = new Uint8Array(cols * rows);
    for (const [selector, weight] of this.small ? BUSY_SMALL : BUSY) {
      for (const el of document.querySelectorAll(selector)) {
        const b = el.getBoundingClientRect();
        if (!b.width || b.bottom < 0 || b.top > window.innerHeight) continue;
        const [x0, x1] = [b.left, b.right].map((v) => v / this.px / CELL);
        const [y0, y1] = [b.top, b.bottom].map((v) => v / this.px / CELL);
        for (let y = Math.max(0, Math.floor(y0)); y < Math.min(rows, y1); y++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(cols, x1); x++) taken[y * cols + x] = weight; // the heavier ones come last
      }
    }
    const sum = new Uint32Array((cols + 1) * (rows + 1)); // summed area, so any box is four look-ups
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) sum[(y + 1) * (cols + 1) + x + 1] = taken[y * cols + x] + sum[y * (cols + 1) + x + 1] + sum[(y + 1) * (cols + 1) + x] - sum[y * (cols + 1) + x];
    const count = (x0, y0, x1, y1) => {
      const [a, c] = [x0, x1].map((v) => Math.max(0, Math.min(cols, Math.round(v / CELL))));
      const [b, d] = [y0, y1].map((v) => Math.max(0, Math.min(rows, Math.round(v / CELL))));
      return sum[d * (cols + 1) + c] - sum[b * (cols + 1) + c] - sum[d * (cols + 1) + a] + sum[b * (cols + 1) + a];
    };
    const small = Math.min(this.w, this.h);
    const phone = this.small; // no room beside the game: a little hero hangs wherever the landscape shows
    const biggest = phone ? 15 : Math.round(small * 0.16);
    const least = phone ? 8 : Math.round(small * 0.1);
    const edge = phone ? 1.6 : 1.3; // how close to the side of the screen they may hang
    const hat = hatTop(this.world);
    let best = null;
    for (let R = biggest; R >= least; R -= 2) {
      const cells = 4 * (R * 3.4 * R * 2.4 + R * 1.4 * R * 1.8 + R * 2 * R * (hat - 1.1)) / CELL ** 2;
      for (let y = Math.round(R * Math.min(2, hat)); y <= this.h - R * (phone ? 3 : 1.5); y += phone ? 2 : 4) {
        for (let x = Math.round(R * edge); x <= this.w - R * edge; x += phone ? 2 : 4) {
          const fist = x + (x < this.w / 2 ? 1 : -1) * R * 1.8; // with the cracks around it
          const cracks = phone ? count(fist - R * 1.2, y - R * 1.5, fist + R * 1.2, y + R * 0.9) : 0;
          const cover = (cracks + count(x - R * 1.7, y - R * 1.1, x + R * 1.7, y + R * 1.3) + count(x - R * 0.7, y + R * 1.3, x + R * 0.7, y + R * 3.1) + count(x - R, y - R * hat, x + R, y - R * 1.1)) / cells;
          // Covering the game costs the most, then being small, then hanging far from the middle of the height.
          const cost = Math.max(0, cover - 0.03) * (phone ? 40 : 6) + (1 - R / biggest) * 0.9 + Math.abs(y / this.h - 0.5) * 0.15;
          if (!best || cost < best.cost) best = { x, y, R, cost, cover };
        }
      }
    }
    return { ...best, side: best.x < this.w / 2 ? 1 : -1 }; // knock with the hand nearest to the game
  }

  /* ---------- Every frame ---------- */
  frame(now) {
    const dt = clamp((now - this.last) / 1000, 0, 0.05);
    this.last = now;
    this.t += dt;
    this.clock += dt;
    this.g.clearRect(0, 0, this.w, this.h);
    for (const c of this.cues.filter((q) => q.at <= this.t)) {
      this.cues.splice(this.cues.indexOf(c), 1);
      c.run();
    }
    this[this.phase === 'idle' ? 'rest' : `${this.phase}Frame`](dt);
    if (this.phase !== 'idle') this.raf = requestAnimationFrame(this.frame);
  }

  leapFrame() {
    const { start, spot, t } = this;
    const deep = { x: start.x, y: start.y - 9, R: 6 }; // a little further into the picture
    const near = { x: lerp(start.x, spot.x, 0.55), y: Math.min(this.h - spot.R * 1.7, Math.max(start.y, spot.y + spot.R * 0.7)), R: spot.R * 0.55 };
    if (t < GASP) {
      const up = Math.sin((t / GASP) * Math.PI) * 7;
      this.show('fly', start.x, start.y - up, 9, { shout: 1 });
      const y = start.y - up - 9 * hatTop(this.world) - 13; // "!"
      rect(this.g, '#14203c', start.x - 3, y - 1, 6, 12);
      rect(this.g, '#ff6259', start.x - 2, y, 4, 6);
      rect(this.g, '#ff6259', start.x - 2, y + 7, 4, 3);
    } else if (t < BACK) {
      const k = (t - GASP) / (BACK - GASP);
      this.show('run', lerp(start.x, deep.x, k), lerp(start.y, deep.y, k), lerp(9, deep.R, k));
    } else if (t < RUN) {
      const k = ((t - BACK) / (RUN - BACK)) ** 1.8;
      this.rush(k);
      this.show('run', lerp(deep.x, near.x, k), lerp(deep.y, near.y, k) - Math.abs(Math.sin(this.clock * 30)) * (1 + k * 4), lerp(deep.R, near.R, k), { trail: true });
      if (t > BACK + this.steps * 0.065) {
        this.steps += 1;
        burst(this.at.x * this.px, (this.at.y + this.at.R * 3.1) * this.px, { colors: ['#fdf3dc', '#d8c8b0'], count: 5 + Math.round(k * 5), speed: 14 + k * 30, lift: 8 + k * 8, life: 0.35 });
      }
    } else if (t < LAND) {
      const k = (t - RUN) / (LAND - RUN);
      this.rush(1);
      this.show('fly', lerp(near.x, spot.x, k), lerp(near.y, spot.y, k) - Math.sin(k * Math.PI) * spot.R * 0.8, lerp(near.R, spot.R * 1.35, k ** 1.5), { shout: 1, trail: true });
    } else {
      this.splat();
      this.clingFrame(0);
    }
  }

  // Lines of speed from the hero to the edges of the screen
  rush(k) {
    if (this.small) return;
    const { g, w, h, start, clock } = this;
    const far = Math.hypot(w, h) * 0.62;
    for (let i = 0; i < 52; i++) {
      const a = i * 2.39996;
      const phase = (clock * (2.6 + (i % 5) * 0.35) + i * 0.37) % 1;
      const d = far * (0.3 + phase * 0.7);
      const long = (10 + phase * 60) * k;
      g.fillStyle = `rgba(255, 249, 232, ${(0.2 + phase * 0.65) * k})`;
      const [cx, cy] = [lerp(start.x, w / 2, 0.5), lerp(start.y, h / 2, 0.5)];
      line(g, cx + Math.cos(a) * d, cy + Math.sin(a) * d, cx + Math.cos(a) * (d + long), cy + Math.sin(a) * (d + long), phase > 0.55 ? 2 : 1);
    }
  }

  clingFrame(dt) {
    const { spot, t, g } = this;
    this.heat += (clamp((stage.danger - LEAP) / (1 - LEAP)) - this.heat) * Math.min(1, dt * 2.5);
    this.act();
    this.swing();

    // Hold still on impact, wobble, then slide down the glass and climb back up.
    const ring = t < STOP ? 1 : Math.exp((STOP - t) * 7.5);
    const beat = Math.max(0, t - STOP);
    const low = this.dropped === null ? 0 : this.slide(t) * spot.R * 0.75;
    if (this.dropped !== null && t < 1.06 && low > this.dropped) this.grease(spot.y + this.dropped, spot.y + low);
    this.dropped = this.dropped === null || t > 1.5 ? null : low;

    const pounding = Math.max(this.knock, this.other ?? 0);
    const shake = Math.sin(t * 40) * pounding * 0.8 + (this.heat > 0.7 ? Math.sin(t * 57) * 0.5 : 0);
    const mood = t < 0.42 ? 'hurt' : this.mood && t < this.mood.until ? this.mood.name : 'worry';
    if (t > this.blinkAt + 0.13) this.blinkAt = t + 1 + Math.random() * 2.4;
    const gesture = this.gesture && t < this.gesture.to ? this.gesture : null;
    const wipe = gesture?.kind === 'wipe' ? (t - gesture.from) / (gesture.to - gesture.from) : null;
    this.show('cling', spot.x + shake, spot.y + low + (mood === 'glad' ? -Math.abs(Math.sin(t * 11)) * 3 : 0), Math.round(spot.R * (1 + 0.1 * this.heat)) * (1 + 0.32 * ring * Math.cos(beat * 21)), {
      knock: this.knock, other: this.other, flat: this.groups === 0, face: mood, blink: t > this.blinkAt, wipe, point: gesture?.kind === 'point',
      shout: t < 0.42 ? 0 : low > 0 ? 0.5 : mood === 'glad' || t < this.shoutUntil ? 1 : pounding, heat: this.heat, tears: stage.left !== null && stage.left <= FINAL,
      squash: 0.3 * ring * Math.cos(beat * 20), hat: Math.max(0, Math.sin(clamp(beat / 0.45) * Math.PI)),
    });
    if (wipe !== null) {
      const r = spot.R * 0.45;
      const [x, y] = this.hands[spot.side > 0 ? 1 : 0];
      this.sg.clearRect(this.at.x + x - r, this.at.y + y - r, r * 2, r * 2);
    }

    if (ring < 0.04) for (const c of this.cracks) c.bend(g, this.body, Math.round(this.at.x) - this.mid.x, Math.round(this.at.y) - this.mid.y);
    g.drawImage(this.smear, 0, 0);
    for (const c of this.cracks) c.grow(this.pg, dt || 0.016);
    g.drawImage(this.pane, 0, 0);
    this.shards = dropShards(g, this.shards, dt, this.h);
    this.shock(t / 0.36);
    if (t < 0.06) this.flash(0.8);
  }

  /** Decides what to do next: knock, call out, show the way, or wipe the breath off the glass. */
  act() {
    const { t } = this;
    if (t < this.nextAct) return;
    if (this.groups > 1 && this.heat > 0.4) this.both = true;
    this.pound(this.both ? 4 + Math.round(this.heat * 2) : 3, this.both ? 0.12 : 0.14);
    this.groups += 1;
    const gap = lerp(2.6, 0.95, this.heat);
    this.nextAct = t + gap + Math.random() * 0.3;
    if (this.groups % 2) {
      const list = this.heat < 0.35 ? CALLS : PLEAS;
      const order = ORDERS[stage.world];
      const said = this.said;
      do this.said = order && this.groups % 4 === 3 ? pick(order) : pick(list); while (this.said === said);
      fx('say', { say: this.said });
    } else if (gap > 1.5) {
      // A quiet moment between two rounds of knocking
      const kind = this.groups % 4 ? 'point' : 'wipe';
      this.cue(t + 0.85, () => {
        if (this.phase !== 'cling' || (this.mood && this.mood.until > this.t)) return;
        this.gesture = { kind, from: this.t, to: this.t + (kind === 'wipe' ? 0.75 : 0.95) };
        if (kind === 'wipe') fx('squeak', { up: true });
        else this.gaze = { at: 'game', until: this.gesture.to };
      });
    }
  }

  // Where both fists are: 0 pulled back, 1 on the glass.
  swing() {
    this.knock = 0;
    this.other = this.both ? 0 : null;
    for (const r of this.raps) {
      const k = (this.t - r.at) / r.gap;
      if (k < 0 || k > 1) continue;
      const hit = k < 0.35 ? k / 0.35 : 1 - (k - 0.35) / 0.65;
      if (r.main) this.knock = hit;
      else this.other = hit;
      if (k >= 0.35 && !r.done) {
        r.done = true;
        this.rap(r);
      }
    }
  }

  // How far down the glass they are after landing: a slow slide, and two heaves back up.
  slide(t) {
    if (t < 0.5) return 0;
    if (t < 1.06) return ((t - 0.5) / 0.56) ** 1.4;
    const k = (t - 1.06) / 0.44;
    return 1 - 0.5 * ease(clamp(k / 0.35)) - 0.5 * ease(clamp((k - 0.55) / 0.4));
  }

  // Fingers leave streaks when they slide.
  grease(from, to) {
    const u = this.at.R / 9;
    this.sg.fillStyle = 'rgba(253, 243, 220, 0.2)';
    for (const [x, y] of this.hands) {
      for (const f of [-2.9, -1, 0.9, 2.8]) this.sg.fillRect(Math.round(this.at.x + x + f * u), Math.round(from + y - 2.5 * u), Math.max(2, Math.round(u * 0.9)), Math.max(1, Math.round(to) - Math.round(from)));
    }
  }

  shock(k) {
    if (k >= 1 || this.small) return;
    const { x, y } = this.cracks[0];
    const r = lerp(8, Math.hypot(this.w, this.h) * 0.7, k ** 0.7);
    const n = Math.round(r * 2.2);
    this.g.fillStyle = `rgba(255, 255, 255, ${0.75 * (1 - k)})`;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.g.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 3, 3);
    }
  }

  flash(alpha) {
    if (this.small) return;
    this.g.globalAlpha = alpha;
    rect(this.g, '#ffffff', 0, 0, this.w, this.h);
    this.g.globalAlpha = 1;
  }

  // Answered in time: a happy face, the hands squeak down the glass, and the cracks close again.
  slipFrame(dt) {
    const { t, g } = this;
    const k = t / SLIP;
    if (k >= 1) {
      const { skipped } = this;
      this.rest();
      if (!skipped) fx('say', { say: pick(RELIEF), soft: true });
      return;
    }
    const held = !this.dive && t < 0.3;
    const before = this.at.y;
    const y = before + (held ? 26 : this.h * 3.4 * (t - (this.dive ? 0 : 0.26))) * dt;
    this.show(held ? 'cling' : 'fall', this.at.x, y, this.at.R, { flat: true, face: held ? 'glad' : 'worry', shout: held ? 0.9 : 0.6 });
    if (held) this.grease(before, y);
    const crack = this.cracks[0];
    if (!crack) return;
    // They heal from the far ends towards the middle.
    this.pg.globalCompositeOperation = 'destination-in';
    this.pg.fillStyle = '#000000';
    this.pg.beginPath();
    this.pg.arc(crack.x, crack.y, Math.max(0.1, crack.shown * 1.1 * (1 - ease(clamp(k * 1.25)))), 0, Math.PI * 2);
    this.pg.fill();
    this.pg.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1 - k;
    g.drawImage(this.smear, 0, 0);
    g.globalAlpha = 1;
    g.drawImage(this.pane, 0, 0);
    this.shards = dropShards(g, this.shards, dt, this.h);
  }

  // Too late: the glass gives way, and with nothing left to hold on to they tumble out of the screen.
  smashFrame(dt) {
    const { g, t, from } = this;
    if (t >= SMASH) {
      this.rest();
      return;
    }
    if (t < 0.8) {
      const k = t / 0.8;
      this.show('fall', lerp(from.x, this.w / 2, k * 0.35), from.y - Math.sin(Math.min(1, k * 2.4) * Math.PI) * from.R * 0.5 + this.h * 1.9 * k ** 2.6, from.R, { shout: 1, tears: true, heat: 0.6, grow: 1 + k * 1.1, turn: this.spot.side * k * 0.75 });
    } else stage.away = false;
    if (t < 0.12) g.drawImage(this.pane, 0, 0);
    this.shards = dropShards(g, this.shards, dt, this.h);
    if (t < 0.06) this.flash(0.85);
  }

  /* ---------- Drawing ---------- */
  look(x, y) {
    const p = this.pointer;
    const now = performance.now();
    if (p && !p.touch && now - p.when < 1500) return [clamp((p.x - x) / 60, -1, 1), clamp((p.y - y) / 60, -1, 1)];
    if (this.phase !== 'cling') return [0, 0.1];
    if (this.t > this.gaze.until) this.gaze = { at: pick(['player', 'player', 'game', 'clock']), until: this.t + 0.7 + Math.random() * 1.1 };
    return { player: [0, 0.15], game: [this.spot.side * 0.9, 0.1], clock: [this.spot.side * 0.7, -0.9] }[this.gaze.at];
  }

  show(pose, x, y, R, { squash = 0, trail = false, grow = 1, turn = 0, ...more } = {}) {
    const { g, mid, body } = this;
    this.at = { x, y, R };
    this.bg.clearRect(0, 0, body.width, body.height);
    this.hands = drawBig(this.bg, mid.x, mid.y, R, this.clock, pose, {
      side: this.spot.side, look: this.look(x, y), used: stage.danger || 1, world: this.world, ...more,
    });
    g.imageSmoothingEnabled = false;
    if (trail) {
      this.trail.forEach((q, i) => {
        const k = q.R / R;
        g.globalAlpha = 0.1 + i * 0.09;
        g.drawImage(body, q.x - mid.x * k, q.y - mid.y * k, body.width * k, body.height * k);
      });
      g.globalAlpha = 1;
      this.trail = [...this.trail, { x, y, R }].slice(-4);
    }
    const [sx, sy] = [(1 + squash) * grow, (1 - squash) * grow];
    if (turn) {
      g.save();
      g.translate(x, y);
      g.rotate(turn);
      g.drawImage(body, -mid.x * sx, -mid.y * sy, body.width * sx, body.height * sy);
      g.restore();
    } else g.drawImage(body, Math.round(x - mid.x * sx), Math.round(y - mid.y * sy), Math.round(body.width * sx), Math.round(body.height * sy));
    stage.hero.x = x * this.px;
    stage.hero.y = (y - R * 1.7) * this.px;
    stage.chest = { x: x * this.px, y: (y + R * 1.25) * this.px, quiet: pose === 'fall' };
  }
}
