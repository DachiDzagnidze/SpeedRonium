// The end of a world. When a game is lost, the scenery of that game is taken apart and destroyed; how depends
// on what stands in it (dooms.js). T is the time of the collapse: it starts below zero, trembling, and at zero
// the blow falls. Everything is drawn from T alone, so the collapse can also be played backwards.
import { WORLDS } from './worlds';
import { LIFE } from './life';
import { makeCanvas, paintSky, rect, rng } from '../utils/draw';
import { STRIP, mod } from './props';
import { DOOMS } from './dooms';
import { burst } from '../effects/front';
import { fx } from '../effects/fx';
import { EDGE, Layer, Piece, Sheet, boom, clamp, pickUp, puffs, tinted } from './ruin';

const LAST = 9; // by now everything lies still, apart from the fires
const BACK = 0.75; // seconds a collapse takes to run backwards

export class Doom {
  /**
   * lead: seconds of trembling before the blow. pace: how fast it goes
   * calm: nothing moves, the ruins are simply there. quiet: leave the middle free for words
   * brief: it will be undone. home: the game it belongs to, as in stage.world
   */
  constructor(e, world, { lead = 0.55, pace = 1, calm = false, quiet = false, brief = false, home } = {}) {
    Object.assign(this, { e, world, lead, pace, calm, quiet, brief, home, w: e.w, h: e.h, G: e.G, def: WORLDS[world], art: e.art(world), cam: e.cam, look: e.look });
    this.r = rng(Math.floor(e.t * 1000) + 7);
    this.age = calm ? LAST : 0;
    this.back = null;
    this.acts = {};
    this.cues = [];
    this.plan = DOOMS[world] ?? DOOMS.quake;

    const { layers = [], front = {}, life = {}, live = [] } = this.plan;
    this.L = this.art.layers.map((l, i) => {
      const { things = [], ...how } = layers[i] ?? {};
      return new Layer(this.crop(l.c, e.shift(l.speed), this.G), { ...how, things: this.spots(things, l.speed) });
    });
    this.life = {};
    this.live = live;
    for (const part of ['sky', 'far', 'mid', 'near']) this.life[part] = live.includes(part) ? [] : this.catch(part, life[part]);
    const [near, gn] = makeCanvas(this.w + EDGE * 2, this.art.front.still.height);
    const rush = Math.round(this.cam * 1.6 - this.look * 8);
    for (const c of [this.art.front.plants, this.art.front.still]) gn.drawImage(this.crop(c, rush, near.height), 0, 0);
    this.F = new Layer(near, { base: 5, max: 26, ...front });
    this.frontY = this.h - Math.round(near.height * 0.72);
    this.ground = this.crop(this.art.ground, e.shift(1), this.h - this.G, 0);
    this.plan.fate(this);
  }

  // A strip as it lies on the screen, with a margin on both sides
  crop(c, shift, h, edge = EDGE) {
    const [d, g] = makeCanvas(this.w + edge * 2, h);
    for (let x = -mod(shift - edge, STRIP); x < d.width; x += STRIP) g.drawImage(c, x, 0);
    return d;
  }

  // Known things of a strip, each at every place where it shows
  spots(things, speed) {
    const shift = this.e.shift(speed) - EDGE;
    return things.flatMap((thing) => {
      const list = [];
      for (let x = mod(thing.x - shift, STRIP) - STRIP; x < this.w + EDGE * 2; x += STRIP) if (x + thing.w > 0) list.push({ ...thing, x });
      return list;
    });
  }

  // Creatures and machines stop where they are and become pieces too.
  catch(part, how) {
    const { e, def } = this;
    const [c, g] = makeCanvas(this.w + EDGE * 2, this.G);
    g.translate(EDGE, 0);
    LIFE[this.world]?.[part]?.(g, e);
    if (part === 'sky') e.drawFlyers(g, def);
    if (part === 'far') e.drawTurbines(g, def);
    if (part === 'mid' && def.train) e.drawTrain(g, false);
    return pickUp(c, how);
  }

  // The same collapse at the same moment, for a window of another size
  again() {
    const next = new Doom(this.e, this.world, this);
    Object.assign(next, { age: this.age, back: this.back, haste: this.haste });
    return next;
  }

  /* ---------- for the plans in dooms.js ---------- */
  canvas(w, h, paint) {
    const [c, g] = makeCanvas(w, h);
    paint(g);
    return c;
  }

  /** One thing painted on its own, for places where they stand too close together to be told apart */
  alone(x, w, h, foot, paint) {
    const p = new Piece(new Sheet(this.canvas(w, h, paint)), undefined, 0, 0, w, h);
    return Object.assign(p, { x, y: foot - h, foot, mid: x + w / 2 });
  }

  /** Draws in between. slot: 'sky', 'b0' to 'b2' behind a layer, 'a0' to 'a2' in front of it, 'near', 'ground', 'last', and past the hero 'front', 'top' */
  add(slot, draw) {
    (this.acts[slot] ??= []).push(draw);
  }

  /** A sound, and a shake of the screen */
  cue(at, sound, shake = 0) {
    this.cues.push({ at, sound, shake });
  }

  dust(slot, at, x, y, size, pal) {
    const seed = this.r() * 99;
    this.add(slot, (g, T) => puffs(g, x, y, T - at, size, pal, seed));
  }

  blast(slot, at, x, y, size, pal) {
    const seed = this.r() * 99;
    this.add(slot, (g, T) => boom(g, x, y, T - at, size, pal, seed));
  }

  /** Another sky, that takes the clouds and the sun with it */
  newSky(colors, from = 0, time = 1.4, sun = { color: '#ffab7a', halo: colors[2] }) {
    const [c, g] = makeCanvas(this.w, this.h);
    paintSky(g, colors, this.w, this.G + 1);
    this.sky = { c, from, time, sun: { ...sun, plain: true }, clouds: this.art.clouds.map((one) => ({ ...one, c: tinted(one.c, colors[1], 0.78) })) };
  }

  /** The train, coach by coach, with its engine up to x */
  train(x) {
    const { e } = this;
    const now = e.t;
    const at = this.w - 60;
    e.t = (at + 150) / 34;
    const [c, g] = makeCanvas(this.w + EDGE * 2 + 40, this.G);
    g.translate(EDGE, 0);
    e.drawTrain(g, false);
    e.t = now;
    const list = pickUp(c, { slice: 32 });
    for (const p of list) for (const k of ['x', 'mid']) p[k] += x - at - 34;
    return list;
  }

  /** Pieces that are on the screen */
  seen(list, tag) {
    return list.filter((p) => p.mid > -EDGE && p.mid < this.w + EDGE && (tag === undefined || p.tag === tag));
  }

  /* ---------- time ---------- */
  get T() {
    return this.back === null ? this.age * this.pace - this.lead : this.back;
  }

  // Which way the pieces shiver: strongest around the blow, gone when all is over
  get quake() {
    const { T } = this;
    if (this.calm || this.back !== null) return 0;
    return T < 0 ? 0.4 + clamp(1 + T / this.lead) * 0.8 : Math.max(0, 1.2 - T * 0.35);
  }

  get done() {
    return this.back !== null && this.back <= -this.lead;
  }

  /** Starts running back to the moment before. */
  rewind() {
    if (this.back !== null) return;
    this.back = Math.min(this.T, 4.5); // nothing much moves after that
    this.haste = (this.back + this.lead) / BACK;
    fx('doom', { sound: 'rewind' });
  }

  update(dt) {
    if (this.calm) return;
    if (this.back !== null) {
      this.back = Math.max(-this.lead, this.back - this.haste * dt);
      return;
    }
    const was = this.T;
    this.age += dt;
    const { T } = this;
    if (was <= -this.lead) fx('doom', { sound: 'rumble', time: this.lead / this.pace + 1.2 });
    for (const { at, sound, shake } of this.cues) {
      if (at <= was || at > T) continue;
      if (sound || shake) fx('doom', { sound, shake });
      if (shake) this.e.shake = Math.max(this.e.shake, shake);
    }
    // The first blow also throws crumbs over the interface.
    if (was < 0 && T >= 0) for (let i = 0; i < 9; i++) burst(((i + 0.5) / 9) * window.innerWidth, -10, { colors: this.plan.crumbs, count: 7, speed: 26, lift: 0, grav: 190, size: 3, life: 1.5, delay: this.r() * 0.7 });
  }

  /* ---------- drawing ---------- */
  run(slot, g, T, t) {
    for (const draw of this.acts[slot] ?? []) draw(g, T, t);
  }

  draw(g) {
    const { e, art, def, w, h, G, quake } = this;
    const T = this.T;
    const t = this.calm ? e.t * 0.25 : e.t;
    const pieces = (list) => {
      for (const p of list) p.draw(g, T, t, quake);
    };
    g.clearRect(0, 0, w, h);
    g.drawImage(art.sky, 0, 0);
    const fallen = this.sky ? Math.ceil(clamp((T - this.sky.from) / this.sky.time) * 8) / 8 : 0;
    const over = (paint) => {
      if (!fallen) return;
      g.globalAlpha = fallen;
      paint();
      g.globalAlpha = 1;
    };
    over(() => g.drawImage(this.sky.c, 0, 0));
    e.drawStars(g, art);
    if (this.orb) this.orb(g, T, t);
    else e.drawOrb(g, def, fallen > 0.4 && !def.orb?.moon ? this.sky.sun : {});
    this.run('sky', g, T, t);
    if (fallen < 1) e.drawClouds(g, art);
    over(() => e.drawClouds(g, this.sky));
    if (this.live.includes('sky')) LIFE[this.world].sky(g, e);
    pieces(this.life.sky);
    this.L.forEach((layer, i) => {
      if (i === 1) pieces(this.life.far);
      if (i === this.L.length - 1 && def.train) e.drawRails(g);
      this.run(`b${i}`, g, T, t);
      if (i === this.L.length - 1) pieces(this.life.mid);
      if (layer.paint) layer.paint(g, T, t);
      else if (layer.shown) this.land(g, layer, T);
      pieces(layer.pieces);
      if (def.water?.after === i && !this.dry) e.drawWater(g, def);
      this.run(`a${i}`, g, T, t);
    });
    pieces(this.life.near);
    this.run('near', g, T, t);
    if (this.floor) this.floor(g, T, t);
    else this.earth(g, T);
    if (def.gloss) e.reflect(g, G, G + 3, def.gloss, 1, 0.34);
    this.run('ground', g, T, t);
    this.run('last', g, T, t);
    this.after?.(g, T, t);
    if (this.back !== null) this.tape(g, t);
  }

  land(g, layer, T, x = -EDGE) {
    g.drawImage(layer.rest, x, 0);
    if (!this.ashes) return;
    g.globalAlpha = Math.ceil(clamp((T - this.ashes) / 1.6) * 6) / 6;
    g.drawImage(layer.ash, x, 0);
    g.globalAlpha = 1;
  }

  earth(g, T) {
    g.drawImage(this.ground, 0, this.G);
    if (!this.ashes) return;
    this.black ??= tinted(this.ground, '#241826', 0.62);
    g.globalAlpha = Math.ceil(clamp((T - this.ashes) / 1.6) * 6) / 6;
    g.drawImage(this.black, 0, this.G);
    g.globalAlpha = 1;
  }

  // Lines of a tape that is being wound back
  tape(g, t) {
    const { w, h } = this;
    for (let i = 0; i < 5; i++) {
      const y = Math.round(mod(h * 0.23 * i - t * 260, h));
      const rows = 3 + ((i * 5) % 7);
      g.drawImage(g.canvas, 0, y, w, rows, i % 2 ? 7 : -9, y, w, rows);
      rect(g, '#ffffff', mod(i * 97 + t * 900, w) - 30, y + 1, 46, 1);
      rect(g, '#cfeaff', mod(i * 61 - t * 700, w) - 30, y + rows - 1, 26, 1);
    }
  }

  drawFront(g) {
    const T = this.T;
    const t = this.calm ? this.e.t * 0.25 : this.e.t;
    this.run('front', g, T, t);
    g.save();
    g.translate(0, this.frontY);
    if (this.F.shown) this.land(g, this.F, T);
    for (const p of this.F.pieces) p.draw(g, T, t, this.quake);
    g.restore();
    this.run('top', g, T, t);
  }
}
