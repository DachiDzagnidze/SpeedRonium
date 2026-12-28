// The toolkit for wrecking a world. Every movement here is a plain function of time: nothing is remembered from
// one frame to the next, so a collapse can run faster, stand still or run backwards.
import { bayer, disc, dither, makeCanvas, rect } from '../utils/draw';
import { INK, TAU, mod } from './props';

export const EDGE = 60; // how far the pieces reach past both sides of the screen
const PULL = 300; // gravity, in pixels per second squared
export const FIRE = ['#fff6c8', '#ffcf3f', '#ff8a3c', '#d3364a'];
export const SOOT = ['#4a3a48', '#382a3c', '#281e30'];

export const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (k) => k * k * (3 - 2 * k);
export const hash = (n) => mod(Math.sin(n * 12.9898 + 4.1) * 43758.5453, 1);

/* ---------- Taking the scenery apart ---------- */

// The height of the land under everything that stands on it: narrow bumps are cut off, wide ones stay.
function landUnder(tall, reach) {
  const slide = (list, pick) => list.map((_, x) => pick(...list.slice(Math.max(0, x - reach), x + reach + 1)));
  return slide(slide(tall, Math.min), Math.max);
}

function copy(c) {
  const [d, g] = makeCanvas(c.width, c.height);
  g.drawImage(c, 0, 0);
  return [d, g];
}

export class Layer {
  /**
   * Splits a painted layer into the land (`rest`) and the pieces that stand on it.
   * base: height of the land, when it cannot be told from the picture
   * max: wider pieces are cut where their outline jumps
   * things: [{ x, w, tag, base }] pieces that are known beforehand
   */
  constructor(c, { base, reach = 26, max = 70, things = [] } = {}) {
    const { width: w, height: h } = c;
    const px = c.getContext('2d').getImageData(0, 0, w, h).data;
    this.solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && px[(y * w + x) * 4 + 3] > 40;
    const tall = Array.from({ length: w }, (_, x) => {
      for (let y = 0; y < h; y++) if (this.solid(x, y)) return h - y;
      return 0;
    });
    const known = new Array(w).fill(null);
    for (const thing of things) for (let x = Math.max(0, thing.x); x < Math.min(w, thing.x + thing.w); x++) known[x] = thing;
    const flat = tall.map((v, x) => known[x]?.base ?? v);
    const low = base === undefined ? landUnder(flat, reach).map((v, x) => known[x]?.base ?? v) : tall.map((v, x) => Math.min(v, known[x]?.base ?? base));

    const [rest, land] = copy(c);
    const [loose, bits] = copy(c);
    for (let x = 0; x < w; x++) {
      land.clearRect(x, 0, 1, h - low[x]);
      bits.clearRect(x, h - low[x], 1, low[x]);
    }
    Object.assign(this, { rest, loose, tall, low, h, pieces: [], shown: true });

    const add = (from, to, tag) => {
      let top = 0;
      let under = h;
      for (let x = from; x < to; x++) {
        if (tall[x] > low[x] + 1) top = Math.max(top, tall[x]);
        under = Math.min(under, low[x]);
      }
      if (top <= under + 2 || to - from <= 2) return;
      // What hangs on a wall ends above the ground.
      const empty = (y) => {
        for (let x = from; x < to; x++) if (y < h - low[x] && this.solid(x, y)) return false;
        return true;
      };
      let end = h - under;
      while (end > h - top + 3 && empty(end - 1)) end -= 1;
      this.pieces.push(Object.assign(new Piece(this, tag, from, h - top, to - from, end - h + top), { beat: tag ? from : run }));
    };
    let run = 0; // pieces cut from one block shiver together, or gaps would show between them
    for (const thing of things) {
      const from = Math.max(0, thing.x);
      const to = Math.min(w, thing.x + thing.w);
      if (to > from) add(from, to, thing.tag);
    }
    let start = null;
    for (let x = 0; x <= w; x++) {
      const stands = x < w && !known[x] && tall[x] > low[x] + 2;
      if (stands && start === null) start = x;
      if (stands || start === null) continue;
      let from = start;
      run = start;
      if (x - start > max) {
        for (let i = start + 8; i < x - 7; i++) {
          const jump = Math.abs(tall[i] - tall[i - 1]) > 3;
          const valley = tall[i] < tall[i - 4] - 2 && tall[i] < tall[i + 4] - 2;
          if (i - from >= 8 && (jump || valley)) {
            add(from, i);
            from = i;
          }
        }
      }
      add(from, x);
      start = null;
    }
  }

  // The same pieces, charred.
  get burnt() {
    if (!this.char) this.char = tinted(this.loose, '#1c1220', 0.82);
    return this.char;
  }

  get ash() {
    if (!this.grey) this.grey = tinted(this.rest, '#241826', 0.68);
    return this.grey;
  }
}

export function tinted(c, color, amount) {
  const [d, g] = copy(c);
  g.globalCompositeOperation = 'source-atop';
  g.globalAlpha = amount;
  rect(g, color, 0, 0, d.width, d.height);
  return d;
}

// A picture that is all pieces and no land
export class Sheet {
  constructor(c, px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data) {
    const { width: w, height: h } = c;
    Object.assign(this, { loose: c, h, solid: (x, y) => x >= 0 && y >= 0 && x < w && y < h && px[(y * w + x) * 4 + 3] > 40 });
  }

  get burnt() {
    this.char ??= tinted(this.loose, '#1c1220', 0.82);
    return this.char;
  }
}

/** Everything that floats free in a picture becomes a piece of its own. `slice` cuts long rows into parts. */
export function pickUp(c, { slice = 0, least = 12 } = {}) {
  const { width: w, height: h } = c;
  const px = c.getContext('2d').getImageData(0, 0, w, h).data;
  const cols = Math.ceil(w / 2);
  const rows = Math.ceil(h / 2);
  const full = new Uint8Array(cols * rows);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 40) full[(y >> 1) * cols + (x >> 1)] = 1;
  const layer = new Sheet(c, px);
  const pieces = [];
  for (let i = 0; i < full.length; i++) {
    if (full[i] !== 1) continue;
    let [x0, x1, y0, y1, size] = [cols, 0, rows, 0, 0];
    const todo = [i];
    full[i] = 2;
    while (todo.length) {
      const at = todo.pop();
      const x = at % cols;
      const y = (at - x) / cols;
      size += 1;
      [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x), Math.min(y0, y), Math.max(y1, y)];
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const n = at + dy * cols + dx;
          if (x + dx < 0 || x + dx >= cols || y + dy < 0 || y + dy >= rows || full[n] !== 1) continue;
          full[n] = 2;
          todo.push(n);
        }
      }
    }
    if (size < least) continue;
    const wide = (x1 - x0 + 1) * 2;
    const step = slice || wide;
    for (let x = 0; x < wide; x += step) pieces.push(new Piece(layer, undefined, x0 * 2 + x, y0 * 2, Math.min(step, wide - x), (y1 - y0 + 1) * 2));
  }
  return pieces;
}

let count = 0;

/** One thing in a world: a tree, a tower, a ship. `at` is when its fate begins. */
export class Piece {
  constructor(layer, tag, sx, sy, w, h) {
    Object.assign(this, { layer, tag, sx, sy, w, h, x: sx - EDGE, y: sy, foot: sy + h, at: Infinity, fate: null, hot: Infinity, seed: ++count % 997 });
    this.beat = this.seed;
    this.mid = this.x + w / 2;
  }

  has(x, y, w, h) {
    for (let j = 0; j < h; j += 2) for (let i = 0; i < w; i += 2) if (this.layer.solid(this.sx + x + i, this.sy + y + j)) return true;
    return false;
  }

  // Where the outline starts in every third column, for the flames to stand on.
  get rim() {
    if (!this.edge) {
      this.edge = [];
      for (let x = 1; x < this.w; x += 3) {
        let y = 0;
        while (y < this.h && !this.layer.solid(this.sx + x, this.sy + y)) y++;
        if (y < this.h) this.edge.push([x, y]);
      }
    }
    return this.edge;
  }

  skin(T) {
    return T > this.hot + 0.5 ? this.layer.burnt : this.layer.loose;
  }

  body(g, x, y, T, t, flames = true) {
    const { sx, sy, w, h } = this;
    g.drawImage(this.layer.loose, sx, sy, w, h, x, y, w, h);
    if (T < this.hot) return;
    // Black from the bottom up, with the fire on top of what is left
    const k = clamp((T - this.hot) / 0.8);
    const burnt = Math.round(h * k);
    if (burnt) g.drawImage(this.layer.burnt, sx, sy + h - burnt, w, burnt, x, y + h - burnt, w, burnt);
    if (flames) this.burn(g, x, y, T, t);
  }

  burn(g, x, y, T, t) {
    const grown = clamp((T - this.hot) / 0.5);
    const tall = (this.fierce ?? 9) * grown * (T > this.hot + 3 ? 0.45 + 0.2 * Math.sin(this.seed) : 1);
    for (const [i, top] of this.rim) {
      const f = tall * (0.55 + 0.45 * Math.sin(t * 11 + i * 1.7 + this.seed) * Math.sin(t * 6.1 + i + this.seed));
      if (f < 1.5) continue;
      const foot = y + Math.max(top, this.h * (1 - (T - this.hot) * 1.6)) + 2;
      rect(g, FIRE[2], x + i - 1, foot - f, 3, f);
      rect(g, FIRE[1], x + i, foot - f * 0.6, 2, f * 0.6);
    }
  }

  draw(g, T, t, quake) {
    const s = T - this.at;
    if (s >= 0 && this.fate) this.fate(g, s, T, t);
    else this.body(g, Math.round(this.x + (quake ? Math.sin(t * 58 + this.beat) * quake : 0)), this.y, T, t);
  }
}

/** Turns what `paint` draws around a point. */
function turned(g, x, y, angle, scale, paint) {
  g.save();
  g.translate(Math.round(x), Math.round(y));
  g.rotate(angle);
  if (scale !== 1) g.scale(scale, scale);
  paint();
  g.restore();
}

// The piece drawn around its own middle
const centred = (p, g, T, t) => p.body(g, -Math.round(p.w / 2), -Math.round(p.h / 2), T, t, false);

/* ---------- What can happen to a piece ---------- */

/** Falls over like a tree, bounces, and breaks where it lands. */
export function topple(p, at, { dir = 1, time = 0.3 + Math.sqrt(p.h) * 0.065, parts = 3, root = p.w / 2, still = 0 } = {}) {
  p.at = at;
  p.lands = at + time;
  const px = p.mid + dir * Math.min(p.w / 2, root);
  p.fate = (g, s, T, t) => {
    const rest = s - time;
    const k = clamp(s / time);
    const a = (Math.PI / 2 - still) * k ** 2.6 - (rest > 0 ? Math.abs(Math.sin(rest * 10)) * Math.exp(-rest * 6) * 0.12 : 0);
    const lies = rest > 0 && parts > 1;
    const size = p.h / parts;
    const src = p.skin(T);
    turned(g, px, p.foot, a * dir, 1, () => {
      for (let i = 0; i < (lies ? parts : 1); i++) {
        const from = lies ? Math.round(p.h - (i + 1) * size) : 0;
        const h = lies ? Math.round(p.h - i * size) - from : p.h;
        const apart = lies ? i * 2.5 * (1 - Math.exp(-rest * 7)) : 0;
        const sag = lies ? Math.round((hash(p.seed + i) - 0.5) * 5) * dir : 0;
        g.drawImage(src, p.sx, p.sy + from, p.w, h, Math.round(p.x - px) + sag, Math.round(p.y - p.foot + from - apart), p.w, h);
      }
    });
    if (T > p.hot && k > 0.3) flames(g, px + (dir < 0 ? -p.h : 0) + 3, p.foot - Math.min(p.w * 0.4, 7), Math.max(6, p.h - 6), 5 + 6 * (T > p.hot + 3 ? 0.4 : 1), t, p.seed);
  };
}

/**
 * Comes down in blocks. from: 'top' | 'bottom' | 'left' | 'right' | 'any' says which go first.
 * keep: share of the height that stays standing as a ragged stump
 * out, up: how hard the blocks are thrown. wind: how far they are all blown.
 */
export function crumble(p, at, { size = 6, from = 'top', span = 0.8, out = 20, up = 8, keep = 0, wind = 0, floor = p.foot, heap = 1 } = {}) {
  p.at = at;
  const { w, h } = p;
  const bits = [];
  let end = 0;
  for (let row = 0; row * size < h; row++) {
    const y = row * size;
    for (let x = row % 2 ? -Math.floor(size / 2) : 0; x < w; x += size) {
      const bx = Math.max(0, x);
      const bw = Math.min(w, x + size) - bx;
      const bh = Math.min(size, h - y);
      if (bw < 1 || !p.has(bx, y, bw, bh)) continue;
      const a = hash(row * 31 + x * 7 + p.seed);
      const b = hash(row * 17 + x * 3 + p.seed + 0.5);
      if (keep && y + bh / 2 > h - keep * h * (0.3 + 0.7 * hash(Math.floor(bx / size / 1.6) + p.seed))) {
        bits.push({ bx, y, bw, bh, wait: Infinity });
        continue;
      }
      const order = { top: y / h, bottom: 1 - y / h, left: bx / w, right: 1 - bx / w, any: b }[from];
      const wait = (order * 0.72 + a * 0.28) * span;
      const side = ((bx + bw / 2) / w) * 2 - 1;
      const vx = (side * 0.6 + (b - 0.5) * 1.5) * out + wind * (0.5 + a);
      const vy = -up * (0.2 + a);
      const land = Math.max(y, floor - p.y - bh - a * a * heap * Math.min(h * 0.24, 14) * (1 - Math.abs(side) * 0.7));
      const fall = (-vy + Math.sqrt(vy * vy + 2 * PULL * (land - y))) / PULL;
      const hop = (vy + PULL * fall) * 0.26;
      end = Math.max(end, wait + fall + (2 * hop) / PULL);
      bits.push({ bx, y, bw, bh, wait, vx, vy, land, fall, hop });
    }
  }
  p.lands = at + end;
  const place = (b, s) => {
    const q = s - b.wait;
    if (!(q > 0)) return [b.bx, b.y];
    if (q < b.fall) return [b.bx + b.vx * q, b.y + b.vy * q + (PULL * q * q) / 2];
    const r = Math.min(q - b.fall, (2 * b.hop) / PULL);
    return [b.bx + b.vx * (b.fall + r * 0.5), b.land - b.hop * r + (PULL * r * r) / 2];
  };
  p.fate = (g, s, T, t) => {
    const src = p.skin(T);
    for (const b of bits) {
      const [x, y] = place(b, s);
      g.drawImage(src, p.sx + b.bx, p.sy + b.y, b.bw, b.bh, Math.round(p.x + x), Math.round(p.y + y), b.bw, b.bh);
    }
    if (T > p.hot && s < span * 0.5) p.burn(g, p.x, p.y, T, t);
    else if (T > p.hot) flames(g, p.x, p.foot - 2, w, 4 + (p.fierce ?? 9) * 0.5, t, p.seed);
  };
}

/** Drops straight down from where it hangs, and bursts on the floor. */
export function drop(p, at, floor, opts = {}) {
  const deep = Math.max(1, floor - p.foot);
  const time = Math.sqrt((2 * deep) / PULL);
  const low = Object.assign(Object.create(Piece.prototype), p, { y: p.y + deep, foot: floor });
  crumble(low, at + time, { size: 5, from: 'any', span: 0.05, out: 70, up: 60, floor, ...opts });
  p.at = at;
  p.lands = at + time;
  p.fate = (g, s, T, t) => {
    if (s < time) p.body(g, p.x, Math.round(p.y + (PULL * s * s) / 2), T, t);
    else low.draw(g, T, t);
  };
}

/** A picture whose nail gives way: it swings on one corner, then falls. */
export function unhook(p, at, floor, { dir = 1, hang = 0.75 } = {}) {
  const a = (s) => dir * 1.15 * (1 - Math.cos(s * 6.5) * Math.exp(-s * 2.4));
  const deep = floor - p.foot + p.h * 0.2;
  const time = Math.sqrt((2 * deep) / PULL);
  p.at = at;
  p.lands = at + hang + time;
  p.fate = (g, s, T, t) => {
    const q = clamp(s - hang, 0, time);
    const lean = a(Math.min(s, hang)) + q * 0.7 * dir;
    turned(g, dir > 0 ? p.x + 2 : p.x + p.w - 2, p.y + 2 + (PULL * q * q) / 2, lean, 1, () => p.body(g, dir > 0 ? -2 : 2 - p.w, -2, T, t, false));
  };
}

/** Comes down floor by floor, each one crushed by what is above it. */
export function pancake(p, at, { floors = 5, step = 0.2, keep = 1 } = {}) {
  p.at = at;
  p.lands = at + step * floors;
  const size = p.h / (floors + keep);
  p.fate = (g, s, T, t) => {
    const n = Math.min(floors, Math.floor(s / step));
    const k = n < floors ? (mod(s, step) / step) ** 2 : 0;
    const gone = Math.round((n + k) * size);
    const src = p.skin(T);
    const left = p.h - gone;
    const rows = Math.max(1, Math.ceil(left / size));
    for (let i = 0; i < rows; i++) {
      const y = Math.round(i * size);
      const h = Math.min(Math.round((i + 1) * size), left) - y;
      if (h < 1) continue;
      const slip = Math.round((hash(p.seed + i) - 0.5) * (n + k) * 3);
      g.drawImage(src, p.sx, p.sy + y, p.w, h, p.x + slip, p.y + gone + y, p.w, h);
    }
    if (T > p.hot) p.burn(g, p.x, p.y + gone, T, t);
    if (n < floors) puffs(g, p.mid, p.foot, mod(s, step) + 0.05, p.w * 0.6, ['#d8c8bc', '#a8968c'], n + p.seed);
  };
}

/** Breaks down the middle, and both halves lean away from each other. */
export function split(p, at, { lean = 0.5 } = {}) {
  p.at = at;
  const half = Math.round(p.w / 2);
  p.fate = (g, s, T) => {
    const src = p.skin(T);
    const a = lean * (1 - Math.cos(Math.min(s, 0.45) * 7) * Math.exp(-s * 5));
    for (const side of [-1, 1]) {
      const [from, w] = side < 0 ? [0, half] : [half, p.w - half];
      turned(g, side < 0 ? p.x - 1 : p.x + p.w + 1, p.foot, side * a, 1, () => g.drawImage(src, p.sx + from, p.sy, w, p.h, side < 0 ? 0 : -w, -p.h, w, p.h));
    }
  };
}

/** Flies through the air end over end, lands on `floor` and stays there. */
export function hurl(p, at, { vx = 60, vy = -110, spin = 5, floor = p.foot, gone = false } = {}) {
  const deep = floor - p.foot + p.h * 0.25;
  const time = (-vy + Math.sqrt(Math.max(0, vy * vy + 2 * PULL * deep))) / PULL;
  p.at = at;
  p.lands = at + time;
  p.fate = (g, s, T, t) => {
    const q = Math.min(s, time);
    if (gone && s > time) return;
    const slide = s > time ? (1 - Math.exp((time - s) * 4)) * vx * 0.12 : 0;
    turned(g, p.mid + vx * q + slide, p.y + p.h / 2 + vy * q + (PULL * q * q) / 2, spin * q, 1, () => centred(p, g, T, t));
  };
  p.path = (s) => [p.mid + vx * s, p.y + p.h / 2 + vy * s + (PULL * s * s) / 2];
}

/** Dives out of the sky to (x, y), burning. */
export function crash(p, at, x, y, { time = 1, spin = 3 } = {}) {
  p.at = at;
  p.lands = at + time;
  const spot = (k) => [lerp(p.mid, x, k), lerp(p.y + p.h / 2, y, k * k)];
  p.fate = (g, s, T, t) => {
    if (s > time) return;
    trail(g, (k) => spot(Math.max(0, s / time - k * 0.32)), 5, FIRE.slice(1), seedOf(p));
    const [px, py] = spot(s / time);
    turned(g, px, py, s * spin, 1, () => centred(p, g, T, t));
  };
}

/** Lets go of the ground and drifts off, turning slowly. */
export function drift(p, at, { vx = 4, rise = 40, spin = 0.5 } = {}) {
  p.at = at;
  p.fate = (g, s, T, t) => {
    const k = 1 - Math.exp(-s * 0.55);
    turned(g, p.mid + vx * s, p.y + p.h / 2 - rise * k - s * 1.4 + Math.sin(t + p.seed) * 1.5, spin * k * 2 + s * spin * 0.12, 1, () => centred(p, g, T, t));
  };
}

/** Runs or flies for its life. */
export function flee(p, at, { vx = 90, vy = 0, hop = 4 } = {}) {
  p.at = at;
  p.fate = (g, s, T, t) => {
    const x = p.x + vx * s * Math.min(1, 0.4 + s);
    if (x > -p.w && x < 2000) p.body(g, Math.round(x), Math.round(p.y + vy * s - Math.abs(Math.sin(s * 11 + p.seed)) * hop), T, t);
  };
}

/** A balloon with a hole in it. */
export function deflate(p, at) {
  p.at = at;
  p.fate = (g, s, T, t) => {
    const k = s / 1.7;
    if (k > 1) return;
    const x = p.mid + Math.sin(s * 8) * (14 + s * 40) + s * 30;
    const y = p.y + p.h / 2 - Math.abs(Math.sin(s * 5.3)) * 36 + s * 26;
    turned(g, x, y, Math.sin(s * 9) * 2.4, Math.max(0.15, 1 - k), () => centred(p, g, T, t));
    for (let i = 1; i < 6; i++) rect(g, '#fdf3dc', x - Math.cos(s * 9) * i * 5, y + 8 + i * 3, 2, 2);
  };
}

/** Sucked up by a whirlwind that stands at axis(T). */
export function whirl(p, at, axis, { time = 1.9 } = {}) {
  p.at = at;
  p.fate = (g, s, T, t) => {
    const k = s / time;
    if (k > 1) return;
    const a = s * 6.5 + p.seed;
    const near = smooth(clamp(s / 0.35));
    const x = lerp(p.mid, axis(T) + Math.cos(a) * (9 + k * 40), near);
    turned(g, x, lerp(p.y + p.h / 2, -p.h - 10, k ** 1.6), s * 5, 1 - k * 0.35 + Math.sin(a) * 0.12, () => centred(p, g, T, t));
  };
}

/** Pulled out of the ground and up into (x, y). */
export function abduct(p, at, x, y, { time = 1.15 } = {}) {
  p.at = at;
  p.fate = (g, s, T, t) => {
    const k = s / time;
    if (k > 1) return;
    const e = k ** 2.4;
    turned(g, lerp(p.mid, x, e) + Math.sin(t * 50 + p.seed) * (1 - k), lerp(p.y + p.h / 2, y, e), Math.sin(s * 5 + p.seed) * 0.35 * k, 1 - e * 0.85, () => centred(p, g, T, t));
  };
}

/** Slides along the ground towards the edge at (x, floor), tips over it and is gone. */
export function swallow(p, at, x, { time = 0.6 } = {}) {
  p.at = at;
  const dir = Math.sign(x - p.mid) || 1;
  p.fate = (g, s, T, t) => {
    const k = clamp(s / time) ** 2;
    const q = Math.max(0, s - time);
    if (q > 1.5) return;
    turned(g, lerp(p.mid, x, k) + dir * q * 16, p.foot + (PULL * q * q) / 2 + q * 20, dir * (k * 0.5 + q * 1.6), 1, () => p.body(g, -Math.round(p.w / 2), -p.h, T, t, false));
  };
}

/** Carried off by a wave or a storm. */
export function sweep(p, at, { v = 130, lift = 16, spin = 2.5, time = 9, sink = 0 } = {}) {
  p.at = at;
  p.fate = (g, s, T, t) => {
    if (s > time) return;
    const x = p.mid + v * s * Math.min(1, 0.35 + s * 1.4);
    if (x < -90 || x > 1200) return;
    turned(g, x, p.y + p.h / 2 - lift * Math.sin(Math.min(1, s / 0.8) * Math.PI * 0.6) + sink * s * s + Math.sin(s * 6 + p.seed) * 2, spin * s * (1 + hash(p.seed) * 0.4), 1, () => centred(p, g, T, t));
  };
}

/** Breaks up into its pixels, a few at a time. */
export function derez(p, at, { size = 5, time = 0.9, colors = ['#5ee6e0', '#ff5cb0', '#ffffff'] } = {}) {
  p.at = at;
  const bits = [];
  for (let y = 0; y < p.h; y += size) {
    for (let x = 0; x < p.w; x += size) {
      const w = Math.min(size, p.w - x);
      const h = Math.min(size, p.h - y);
      if (p.has(x, y, w, h)) bits.push({ x, y, w, h, wait: (hash(x * 3 + y * 11 + p.seed) * 0.6 + (y / p.h) * 0.4) * time });
    }
  }
  p.fate = (g, s) => {
    for (const b of bits) {
      const q = s - b.wait;
      if (q <= 0) g.drawImage(p.layer.loose, p.sx + b.x, p.sy + b.y, b.w, b.h, p.x + b.x, p.y + b.y, b.w, b.h);
      else if (q < 0.55) rect(g, colors[(b.x + b.y) % colors.length], p.x + b.x + 1, p.y + b.y - q * q * 160, Math.max(1, b.w * (1 - q * 1.8)), Math.max(1, b.h * (1 - q * 1.8)));
    }
  };
}

/** Bursts like an egg: jagged parts of a round picture fly apart and keep floating. Returns the hot cracks. */
export function cells(c, x, y, r, n, seed) {
  const size = c.width;
  const px = c.getContext('2d').getImageData(0, 0, size, size).data;
  const seeds = Array.from({ length: n }, (_, i) => {
    const a = i * 2.4 + hash(seed + i);
    const d = r * Math.sqrt((i + 0.3) / n) * 0.95;
    return [size / 2 + Math.cos(a) * d, size / 2 + Math.sin(a) * d];
  });
  const owner = new Int16Array(size * size).fill(-1);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      if (px[(j * size + i) * 4 + 3] < 40) continue;
      let best = Infinity;
      const wx = i + Math.sin(j * 0.7) * 1.6;
      const wy = j + Math.sin(i * 0.6) * 1.6;
      seeds.forEach(([sx, sy], k) => {
        const d = (wx - sx) ** 2 + (wy - sy) ** 2;
        if (d < best) [best, owner[j * size + i]] = [d, k];
      });
    }
  }
  const [cracks, gc] = makeCanvas(size, size);
  const parts = seeds.map(([sx, sy], k) => {
    const [d, g] = makeCanvas(size, size);
    const img = g.createImageData(size, size);
    for (let i = 0; i < owner.length; i++) if (owner[i] === k) for (let ch = 0; ch < 4; ch++) img.data[i * 4 + ch] = px[i * 4 + ch];
    g.putImageData(img, 0, 0);
    return { c: d, sx, sy, a: Math.atan2(sy - size / 2, sx - size / 2), far: Math.hypot(sx - size / 2, sy - size / 2) / r, spin: (hash(seed + k * 3) - 0.5) * 1.6 };
  });
  for (let j = 0; j < size - 1; j++) for (let i = 0; i < size - 1; i++) {
    const o = owner[j * size + i];
    if (o >= 0 && (owner[j * size + i + 1] !== o || owner[(j + 1) * size + i] !== o)) rect(gc, (i + j) % 3 ? '#ffb03c' : '#fff6c8', i, j, 1, 1);
  }
  return {
    cracks,
    size,
    draw(g, s, t, reach) {
      for (const p of parts) {
        const d = reach * (0.45 + p.far * 0.75) * (1 - Math.exp(-s * 1.7)) + s * 1.2;
        turned(g, x + p.sx - size / 2 + Math.cos(p.a) * d, y + p.sy - size / 2 + Math.sin(p.a) * d * 0.8 + Math.sin(t * 0.8 + p.a * 3) * 1.5, p.spin * (1 - Math.exp(-s)) + s * p.spin * 0.1, 1, () => g.drawImage(p.c, -p.sx, -p.sy));
      }
    },
  };
}

/* ---------- Fire, smoke and dust ---------- */

export function flames(g, x, y, w, h, t, seed = 0, pal = FIRE) {
  for (let i = 0; i < w; i += 3) {
    const f = h * (0.35 + 0.65 * Math.sin(((i + 1.5) / (w + 1)) * Math.PI)) * (0.62 + 0.38 * Math.sin(t * 12 + i * 1.3 + seed) * Math.sin(t * 7.3 + i * 0.7 + seed * 2));
    if (f < 1) continue;
    rect(g, pal[3], x + i, y - f, 3, f);
    rect(g, pal[2], x + i, y - f * 0.72, 3, f * 0.72);
    rect(g, pal[1], x + i, y - f * 0.42, 2, f * 0.42);
    rect(g, pal[0], x + i, y - f * 0.16, 2, f * 0.16);
  }
}

/** A column of smoke that keeps rising. grown 0 to 1 */
export function smoke(g, x, y, t, { tall = 70, size = 6, lean = 18, pal = SOOT, grown = 1, seed = 0, n = Math.round(tall / 5) } = {}) {
  const balls = [];
  for (let i = 0; i < n; i++) {
    const k = mod(t * 0.14 + i / n + seed, 1);
    if (k > grown) continue;
    const r = (2.5 + k * size * 1.15) * (0.75 + hash(i * 3 + seed) * 0.5) * Math.min(1, (1 - k) * 2.6);
    balls.push([x + k ** 1.4 * lean + (hash(i * 7 + seed) - 0.5) * (3 + k * size * 1.5) + Math.sin(t + k * 7) * 2 * k, y - k * tall, Math.max(1, r)]);
  }
  cloud(g, balls, pal);
}

/**
 * Balls [x, y, r] that melt together into one cloud: first all of it in the darkest tone, then the parts
 * that catch the light on top. pal: from light to dark.
 */
export function cloud(g, balls, pal) {
  for (let tone = pal.length - 1; tone >= 0; tone--) {
    const up = pal.length - 1 - tone;
    const less = 1 - up * 0.24;
    for (const [x, y, r] of balls) if (r > 0.5 && (up === 0 || r * less > 1)) disc(g, pal[tone], x - r * up * 0.12, y - r * up * 0.2, Math.max(1, Math.round(r * less)));
  }
}

const seedOf = (p) => p.mid * 0.37;

/** A tail of fire that ends in soot. spot(k): where it was, from now (0) back to its far end (1) */
export function trail(g, spot, r, pal = FIRE, seed = 0) {
  for (let i = 21; i >= 0; i--) {
    const k = i / 21;
    const [x, y] = spot(k);
    const off = k * r * 0.7;
    disc(g, k < 0.16 ? pal[0] : k < 0.34 ? pal[1] : k < 0.52 ? pal[2] : SOOT[i % 2], x + (hash(i + seed) - 0.5) * off * 2, y + (hash(i * 3 + seed) - 0.5) * off * 2, Math.max(1, Math.round(r * (1 - k * 0.72))));
  }
}

/** Dust thrown up along the ground. s: seconds since it happened */
export function puffs(g, x, y, s, size, pal = ['#d8c8bc', '#b4a49c'], seed = 0) {
  if (s < 0 || s > 1.1) return;
  const k = 1 - (1 - s / 1.1) ** 2;
  const balls = [];
  for (let i = 0; i < 15; i++) {
    const a = (i / 14) * 2 - 1;
    balls.push([x + a * size * (0.35 + k * 0.8), y - 1 - (1 - a * a) * size * 0.3 * k * (0.4 + hash(i + seed) * 0.8), (1 - k) ** 0.8 * size * 0.22 * (0.65 + hash(i * 3 + seed) * 0.6) * (1 - a * a * 0.4)]);
  }
  cloud(g, balls, pal);
}

/** An explosion: white flash, a ball of fire, smoke, and sparks that fall back. */
export function boom(g, x, y, s, size, pal = FIRE, seed = 0) {
  if (s < 0 || s > 1.2) return;
  if (s < 0.06) disc(g, '#ffffff', x, y, Math.round(size * 0.8));
  else if (s < 0.75) {
    const k = (s - 0.06) / 0.69;
    const balls = [];
    const wide = size * (0.25 + 0.6 * (1 - (1 - k) ** 2));
    for (let i = 0; i < 16; i++) { // spread like the seeds of a sunflower, so the ball has no holes until it thins out
      const a = i * 2.4 + seed;
      const d = wide * Math.sqrt((i + 0.3) / 16);
      balls.push([x + Math.cos(a) * d, y + Math.sin(a) * d * 0.85 - k * size * 0.45, wide * (0.3 + hash(i * 5 + seed) * 0.22) * Math.min(1, (1 - k) * 2.4)]);
    }
    cloud(g, balls, k < 0.22 ? [pal[0], pal[1]] : k < 0.42 ? [pal[0], pal[1], pal[2]] : k < 0.62 ? [pal[1], pal[2], pal[3] ?? SOOT[0]] : SOOT);
  }
  for (let i = 0; i < 16; i++) {
    const v = size * (1.6 + hash(i * 7 + seed) * 2.2);
    const a = hash(i * 3 + seed) * TAU;
    rect(g, pal[i % 3], x + Math.cos(a) * v * s, y + (Math.sin(a) * v - size * 1.3) * s + 110 * s * s, i % 3 ? 1 : 2, i % 3 ? 1 : 2);
  }
}

/** Glowing crumbs that rise, or ash that falls when `up` is negative. */
export function embers(g, w, h, t, n, pal = ['#ffb04c', '#ff7a4c', '#ffe27a'], up = 1) {
  for (let i = 0; i < n; i++) {
    const k = mod(t * (0.09 + hash(i) * 0.1) + hash(i * 5), 1);
    const y = up > 0 ? h * (1 - k) : h * k;
    if (up > 0 && Math.sin(t * 5 + i) < -0.6) continue;
    rect(g, pal[i % pal.length], mod(hash(i * 9) * w + Math.sin(t + i) * 9 + k * 40 * up, w), y, i % 4 ? 1 : 2, i % 4 ? 1 : 2);
  }
}

/** Jagged lightning from (x, 0) down to `y`. */
export function lightning(g, x, y, s, seed) {
  if (s < 0 || s > 0.42 || Math.floor(s * 14) % 3 === 2) return;
  let at = x + (hash(seed) - 0.5) * 60;
  for (let row = 0; row < y; row += 7) {
    const next = row + 7 >= y ? x : lerp(at, x, 0.18) + (hash(seed + row) - 0.5) * 18;
    for (let k = 0; k < 7; k++) {
      rect(g, '#9ab8ff', lerp(at, next, k / 7) - 2, row + k, 6, 1);
      rect(g, '#ffffff', lerp(at, next, k / 7) - 1, row + k, 3, 1);
    }
    if (hash(seed + row * 3) > 0.72) for (let k = 0; k < 16; k++) rect(g, '#cfe0ff', at + (hash(row) > 0.5 ? k : -k), row + k * 0.9, 2, 1);
    at = next;
  }
}

/** Cracks that run over a flat piece of ground, from (x, y) outwards. */
export function fissures(g, x, y, w, h, k, color, seed = 0, n = 7) {
  g.fillStyle = color;
  for (let i = 0; i < n; i++) {
    let px = x;
    let py = y;
    const a = Math.PI * (0.06 + (0.88 * (i + 0.5)) / n);
    const far = Math.round(k * Math.max(w, h) * (0.5 + hash(seed + i) * 0.5));
    for (let d = 0; d < far; d += 2) {
      px += Math.cos(a) * 2 + (hash(seed + i * 50 + d) - 0.5) * 3;
      py += Math.sin(a) * 0.9 + (hash(seed + i * 70 + d) - 0.5) * 1.6;
      if (py > y + h || py < y) break;
      g.fillRect(Math.round(px), Math.round(py), d < far * 0.4 ? 3 : 2, 1);
    }
  }
}

/** Haze over everything between y0 and y1 */
export function veil(g, color, level, w, y0, y1) {
  if (level <= 0.02) return;
  g.fillStyle = color;
  g.globalAlpha = Math.ceil(level * 24) / 24;
  g.fillRect(0, Math.round(y0), w, Math.round(y1 - y0));
  g.globalAlpha = 1;
}

/** Softly rolling hills that rise and bury what is behind them. */
export function mound(g, w, y, h, color, seed, wave = 1) {
  g.fillStyle = color;
  for (let x = 0; x < w; x += 2) {
    const top = y - (Math.sin(x * 0.021 * wave + seed) * 0.5 + Math.sin(x * 0.047 * wave + seed * 2.3) * 0.32 + 0.6) * h;
    g.fillRect(x, Math.round(top), 2, Math.round(y - top) + 2);
  }
}

/** White light over everything for a blink. */
export function flash(g, w, h, s, color = '#ffffff', time = 0.16) {
  if (s < 0 || s > time) return;
  g.fillStyle = color;
  g.globalAlpha = Math.ceil((1 - s / time) * 4) / 5;
  g.fillRect(0, 0, w, h);
  g.globalAlpha = 1;
}

/* ---------- Big letters ---------- */
const FONT = {
  A: '01110 10001 11111 10001 10001', C: '01111 10000 10000 10000 01111', D: '11110 10001 10001 10001 11110', E: '11111 10000 11110 10000 11111',
  G: '01111 10000 10011 10001 01111', I: '111 010 010 010 111', K: '10001 10010 11100 10010 10001', L: '10000 10000 10000 10000 11111', M: '10001 11011 10101 10001 10001',
  N: '10001 11001 10101 10011 10001', O: '01110 10001 10001 10001 01110', P: '11110 10001 11110 10000 10000', R: '11110 10001 11110 10010 10001',
  S: '01111 10000 01110 00001 11110', T: '11111 00100 00100 00100 00100', U: '10001 10001 10001 10001 01110', V: '10001 10001 10001 01010 00100', W: '10001 10001 10101 11011 10001',
  0: '01110 10011 10101 11001 01110', 1: '010 110 010 010 111', 2: '11110 00001 01110 10000 11111', 3: '11110 00001 01110 00001 11110', 4: '10010 10010 11111 00010 00010',
  5: '11111 10000 11110 00001 11110', 6: '01110 10000 11110 10001 01110', 7: '11111 00001 00010 00100 00100', 8: '01110 10001 01110 10001 01110', 9: '01110 10001 01111 00001 01110',
  '!': '1 1 1 0 1', '%': '11001 11010 00100 01011 10011', ' ': '000 000 000 000 000',
};
const glyph = (ch) => FONT[ch].split(' ');
export const wide = (text, s = 1) => [...text].reduce((sum, ch) => sum + (glyph(ch)[0].length + 1) * s, -s);

/** Writes in square letters, five pixels high times `s`. */
export function write(g, text, x, y, s, color, lift = () => 0) {
  g.fillStyle = color;
  [...text].forEach((ch, i) => {
    const rows = glyph(ch);
    const dy = lift(i);
    rows.forEach((row, j) => [...row].forEach((on, k) => on === '1' && g.fillRect(Math.round(x + k * s), Math.round(y + j * s + dy), s, s)));
    x += (rows[0].length + 1) * s;
  });
}

export { INK, TAU, bayer, dither };
