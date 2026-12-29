// The living background: a low-resolution canvas scaled up so that every pixel stays square.
import { WORLDS, ERAS, eraForYear } from './worlds';
import { STRIP, TAU, mod } from './props';
import { bayer, cloud, disc, dither, makeCanvas, paintSky, rect, rng } from '../utils/draw';
import { FLOOD, LIFE, paintFront } from './life';
import { drawHero } from './hero';
import { Runner } from './runner';
import { Doom } from './doom';
import { BREAKS } from './wreckage';
import { fx, onFx, reducedMotion, stage } from '../effects/fx';
import { getSettings } from '../utils/settings';
import { screenSize } from '../utils/phone';

const CONFETTI = ['#ffcf3f', '#ff6259', '#4fd17a', '#58c7f3', '#fdf3dc', '#ff8fab'];
const HOME_ERA_SECONDS = 7;
const BRIEF = 2.05; // seconds a world stays down when only one question was lost
// Clicks on these belong to the interface; anywhere else they land in the scenery.
const INTERFACE = 'button, a, input, select, label, form, table, .panel, .plate, .chip, .meter, .hearts, .fuse, .stake, .combo, .world, .slab, .ledge, .kb, .chess-board-wrap, .ecard, .shelf, .line, .placard, .timeline, .thermo, .trail, .route, .home__games';

const BURSTS = {
  perfect: { life: 2.3, colors: ['#ffcf3f', '#ff8fab', '#58c7f3', '#4fd17a'], spin: 0.55, rays: 16 },
  correct: { life: 1.7, colors: ['#ffe27a', '#ffbf3f'], spin: 0.4, rays: 14 },
  finish: { life: 2.6, colors: ['#ffcf3f', '#ff8fab', '#58c7f3', '#4fd17a'], spin: 0.4, rays: 16 },
  wrong: { life: 1.5, colors: ['#3a1430', '#6d1f3b'], spin: -0.25, rays: 12 },
  timeout: { life: 1.5, colors: ['#3a1430', '#6d1f3b'], spin: -0.25, rays: 12 },
};

export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.t = 0;
    this.last = 0;
    this.gap = 14; // least time between two frames, in ms
    this.cost = 3; // how long a frame takes to draw
    this.beat = 16; // how often the browser lets us draw
    this.cam = 40;
    this.vel = 0;
    this.year = null;
    this.dir = 1;
    this.parts = [];
    this.burst = null;
    this.warp = 0;
    this.shake = 0;
    this.pose = null;
    this.hop = 0;
    this.heroX = null;
    this.bolt = null;
    this.current = this.targetWorld();
    this.previous = null;
    this.mix = 1;
    this.runner = new Runner();
    this.doom = null; // the end of this world, while it lasts
    this.flood = 0;
    this.dusk = 0; // 0 is broad daylight, 1 is nightfall
    this.look = 0; // where the mouse pulls the view, -1 to 1
    this.lookTo = 0;
    this.resize = this.resize.bind(this);
    this.move = this.move.bind(this);
    this.press = this.press.bind(this);
    this.key = this.key.bind(this);
    this.frame = this.frame.bind(this);
    this.resize();
    this.dress();
    window.addEventListener('resize', this.resize);
    window.addEventListener('pointermove', this.move, { passive: true });
    window.addEventListener('pointerdown', this.press);
    window.addEventListener('keydown', this.key);
    this.offFx = onFx((kind, detail) => this.react(kind, detail));
    this.raf = requestAnimationFrame(this.frame);
  }

  get calm() {
    return reducedMotion(); // may change in the settings at any time
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    clearTimeout(this.warming);
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('pointermove', this.move);
    window.removeEventListener('pointerdown', this.press);
    window.removeEventListener('keydown', this.key);
    this.runner.leave();
    this.offFx();
  }

  move(e) {
    if (e.pointerType === 'mouse' && !this.calm) this.lookTo = (e.clientX / window.innerWidth) * 2 - 1;
  }

  // Poke the scenery: the hero hops, the ground coughs up a coin, the sky pops.
  press(e) {
    if (e.button > 0 || !(e.target instanceof Element) || e.target.closest(INTERFACE)) return;
    const x = e.clientX / this.scale;
    const y = e.clientY / this.scale;
    if (stage.world === 'home' && window.scrollY < window.innerHeight * 0.5) {
      this.runner.jump();
      return;
    }
    if (!stage.away && Math.abs(x - this.heroX) < 14 && y > this.heroY - 42 && y < this.heroY + 4) {
      if (this.runner.up <= 0) {
        this.runner.vy = 120;
        this.runner.up = 0.1;
        fx('poke');
      }
    } else if (y > this.G) {
      this.parts.push({ x, y, vx: (Math.random() - 0.5) * 30, vy: -90, grav: 220, drag: 1, life: 0.8, coin: true, c: '#ffcf3f', s: 4 });
      for (let i = 0; i < 6; i++) this.parts.push({ x, y, vx: (i - 2.5) * 9, vy: -14 - Math.random() * 16, grav: 50, drag: 0.94, life: 0.5, c: WORLDS[this.current].ground.top, s: 2 });
      fx('coin');
    } else {
      const c = CONFETTI[Math.floor(Math.random() * 6)];
      for (let i = 0; i < 18; i++) {
        const v = i % 2 ? 40 : 24;
        this.parts.push({ x, y, vx: Math.cos((i / 18) * TAU) * v, vy: Math.sin((i / 18) * TAU) * v, grav: 26, drag: 0.95, life: 0.8, c: i % 2 ? c : '#fff6d8', s: i % 2 ? 2 : 1 });
      }
      fx('pop');
    }
  }

  key(e) {
    if (stage.world !== 'home' || !['Space', 'ArrowUp'].includes(e.code) || window.scrollY > window.innerHeight * 0.5) return;
    if (e.target instanceof Element && e.target.closest('button, a, input, select, textarea')) return;
    e.preventDefault();
    if (!e.repeat) this.runner.jump();
  }

  sparkle(x, y) {
    for (let i = 0; i < 6; i++) this.parts.push({ x, y, vx: Math.cos((i / 6) * TAU) * 30, vy: Math.sin((i / 6) * TAU) * 30 - 10, grav: 40, drag: 0.92, life: 0.35, c: i % 2 ? '#fff4b8' : '#ffcf3f', s: 1 });
  }

  spill(n) {
    this.pose = { name: 'hurt', left: 0.9 };
    this.shake = this.calm ? 0 : 0.25;
    for (let i = 0; i < n; i++) this.parts.push({ x: this.heroX, y: this.heroY - 20, vx: (Math.random() - 0.5) * 120, vy: -70 - Math.random() * 60, grav: 240, drag: 0.99, life: 1.1, coin: true, c: '#ffcf3f', s: 4 });
  }

  resize() {
    const { w: vw, h: vh, low } = screenSize();
    const size = `${vw} ${vh} ${low}`;
    if (size === this.size) return; // a phone reports every slide of its address bar
    this.size = size;
    this.scale = Math.max(2, Math.round(Math.min(vh / 225, vw / 230)));
    this.w = Math.ceil(vw / this.scale);
    this.h = Math.ceil(vh / this.scale);
    this.G = Math.floor((low / this.scale) * 0.74); // where the hero stands, clear of the browser's bars
    this.canvas.width = this.w;
    this.canvas.height = this.h;
    this.canvas.style.width = `${this.w * this.scale}px`;
    this.canvas.style.height = `${this.h * this.scale}px`;
    this.g.imageSmoothingEnabled = false;
    [this.bufA, this.ga] = makeCanvas(this.w, this.h);
    [this.bufB, this.gb] = makeCanvas(this.w, this.h);
    [this.mirror, this.gm] = makeCanvas(this.w, 60);
    [this.rayC, this.rayG] = makeCanvas(this.w, this.G);
    this.rayData = this.rayG.createImageData(this.w, this.G);
    this.rayAngle = new Float32Array(this.w * this.G);
    this.rayDist = new Float32Array(this.w * this.G);
    const cx = this.w / 2;
    const cy = this.G * 0.8;
    const max = Math.hypot(cx, cy);
    for (let y = 0; y < this.G; y++) {
      for (let x = 0; x < this.w; x++) {
        const i = y * this.w + x;
        this.rayAngle[i] = (Math.atan2(y - cy, x - cx) + Math.PI) / TAU;
        this.rayDist[i] = Math.hypot(x - cx, y - cy) / max;
      }
    }
    this.cache = new Map();
    this.edges = new Map();
    if (this.previous instanceof Doom) this.previous = null;
    if (this.doom) this.doom = this.doom.again();
    this.warm();
  }

  // Paints the worlds one by one while nothing else is going on, so travelling never stutters.
  warm() {
    clearTimeout(this.warming);
    const idle = window.requestIdleCallback ?? ((cb) => cb());
    const next = () => {
      const id = Object.keys(WORLDS).find((k) => !this.cache.has(k));
      if (!id) return;
      idle(() => {
        this.art(id);
        this.warming = setTimeout(next, 90);
      });
    };
    this.warming = setTimeout(next, 900);
  }

  // The interface takes its colours from the world on screen.
  dress() {
    document.documentElement.dataset.world = this.current;
  }

  targetWorld() {
    if (stage.world === 'home') return stage.preview || ERAS[Math.floor(this.t / HOME_ERA_SECONDS) % ERAS.length].id;
    if (stage.world === 'era') return eraForYear(this.year ?? stage.year).id;
    return stage.world;
  }

  // Paint a world's sky, clouds, layers and ground once, then reuse the result.
  art(id) {
    if (this.cache.has(id)) return this.cache.get(id);
    const def = WORLDS[id];
    const { w, h, G } = this;
    const r = rng(id.length * 7919 + id.charCodeAt(0) * 31 + id.charCodeAt(1));
    const [sky, gs] = makeCanvas(w, h);
    paintSky(gs, def.sky, w, G + 1);

    const clouds = [];
    if (def.cloud) {
      for (let i = 0; i < 15; i++) {
        const size = i < 7 ? 4 + Math.floor(r() * 2) : 6 + Math.floor(r() * 8); // small, slow ones in the distance
        const [c, gc] = makeCanvas(size * 8, size * 4);
        cloud(gc, def.cloud[0], def.cloud[1], size * 1.6, size * 2.4, size, r);
        clouds.push({ c, x: r() * (w + 140), y: Math.round(G * (i < 7 ? 0.34 + r() * 0.24 : 0.03 + r() * 0.36)) - size, v: 0.4 + size * 0.24 });
      }
    }

    const layers = def.layers.map(([speed, draw]) => {
      const [c, gl] = makeCanvas(STRIP, G);
      draw(gl, G, r);
      return { speed, c };
    });

    const gh = h - G;
    const p = def.ground;
    const [ground, gg] = makeCanvas(STRIP, gh);
    rect(gg, p.body, 0, 0, STRIP, gh);
    if (p.check) {
      for (let y = 0; y < gh; y += 7) for (let x = 0; x < STRIP; x += 32) rect(gg, p.check, x + ((y / 7) % 2) * 16, y, 16, 7);
    }
    gg.fillStyle = dither(gg, p.deep, 0.5);
    gg.fillRect(0, Math.floor(gh * 0.5), STRIP, Math.ceil(gh * 0.2));
    rect(gg, p.deep, 0, gh * 0.68, STRIP, gh);
    if (p.lanes) {
      for (let y = 5; y < gh; y += 9) rect(gg, '#fdf3dc', 0, y, STRIP, 1);
    } else {
      rect(gg, p.road, 0, 6, STRIP, 8);
      rect(gg, p.deep, 0, 14, STRIP, 1);
      if (p.slabs) for (let x = 0; x < STRIP; x += 16) { rect(gg, p.slabs, x, 6, 1, 4); rect(gg, p.slabs, x + 8, 10, 1, 4); rect(gg, p.slabs, x, 10, 16, 1); }
      if (p.carpet) { rect(gg, p.carpet, 0, 6, STRIP, 1); rect(gg, p.carpet, 0, 13, STRIP, 1); for (let x = 0; x < STRIP; x += 12) rect(gg, p.carpet, x + 5, 9, 2, 2); }
      if (p.dash) for (let x = 0; x < STRIP; x += 20) rect(gg, p.dash, x, 9, 10, 1);
    }
    rect(gg, p.top, 0, 0, STRIP, 3);
    for (let x = 0; x < STRIP; x += 5) if (r() < 0.55) rect(gg, p.top, x, 3, 2 + r() * 3, 1);
    for (let i = 0; i < 260; i++) rect(gg, i % 4 ? p.speck : p.top, r() * STRIP, 17 + r() * (gh - 17), 1 + (i % 3), 1);

    const mist = def.mist && this.paintMist(def.mist, r);
    const stars = Array.from({ length: def.stars || 40 }, () => ({ x: Math.floor(r() * w), y: Math.floor(r() * G * 0.75), p: r() * 6, b: r() < 0.14 }));
    const art = { def, day: !def.stars, sky, clouds, layers, ground, mist, stars, front: paintFront(id) };
    this.cache.set(id, art);
    return art;
  }

  // Long dithered wisps of fog that tile along the strip.
  paintMist(color, r) {
    const [c, g] = makeCanvas(STRIP, 26);
    const puffs = Array.from({ length: 9 }, () => ({ x: r() * STRIP, y: 7 + r() * 12, w: 45 + r() * 60, h: 4 + r() * 5 }));
    g.fillStyle = color;
    for (let y = 0; y < 26; y++) {
      for (let x = 0; x < STRIP; x++) {
        let v = 0;
        for (const p of puffs) {
          const dx = Math.abs(mod(x - p.x + STRIP / 2, STRIP) - STRIP / 2) / p.w;
          v = Math.max(v, 1 - Math.hypot(dx, (y - p.y) / p.h));
        }
        if (v * 0.55 > bayer(x, y)) g.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }

  // How far a layer has scrolled. Far layers lean with the mouse, the ground stays put.
  shift(speed) {
    return Math.round(this.cam * speed + this.look * (1 - speed) * 9);
  }

  strip(g, c, speed, y) {
    let x = -mod(this.shift(speed), STRIP);
    for (; x < this.w; x += STRIP) g.drawImage(c, x, y);
  }

  onStrip(x, speed, pad = 40) {
    return mod(x - this.shift(speed) + pad, STRIP) - pad;
  }

  drawWorld(g, id) {
    const art = this.art(id);
    const { def, sky, layers, ground, mist } = art;
    const { w, h, G } = this;
    g.clearRect(0, 0, w, h);
    g.drawImage(sky, 0, 0);
    this.drawStars(g, art);
    this.drawOrb(g, def);
    if (this.burst) this.drawRays(g);
    const life = LIFE[id] || {};
    this.drawClouds(g, art);
    this.drawFlyers(g, def);

    life.sky?.(g, this);
    layers.forEach((l, i) => {
      if (i === 1) life.far?.(g, this);
      if (i === layers.length - 1 && def.train) {
        this.drawRails(g);
        this.drawTrain(g);
      }
      if (i === layers.length - 1) life.mid?.(g, this);
      if (i === (def.smokeAt ?? 1)) {
        this.drawTurbines(g, def);
        for (const [speed, x, hh] of def.smoke || []) this.drawSmoke(g, this.onStrip(x, speed), G - hh);
      }
      this.strip(g, l.c, l.speed, 0);
      if (def.water?.after === i) this.drawWater(g, def);
      if (mist && i < 2) this.drawMist(g, mist, l.speed + 0.05, G - (def.water ? def.water.h + 18 : i ? 24 : 44), i ? 5 : 3);
    });
    life.near?.(g, this);
    this.strip(g, ground, 1, G);
    if (def.ground.grid) this.drawGrid(g, def.ground.grid);
    if (def.gloss) this.reflect(g, G, G + 3, def.gloss, 1, 0.34);
    if (def === WORLDS.finish) this.drawArch(g, Math.round(w * 0.5), G);
  }

  // By day the stars only come out once the clock has nearly run down.
  drawStars(g, { stars, day }) {
    const lit = day ? Math.floor(Math.max(0, this.dusk - 0.5) * 2 * stars.length) : stars.length;
    for (const s of stars.slice(0, lit)) {
      const on = Math.sin(this.t * 1.7 + s.p) > -0.55;
      if (!on) continue;
      rect(g, s.b ? '#ffffff' : '#a9bbea', s.x, s.y, 1, 1);
      if (s.b) { rect(g, '#6f86cc', s.x - 1, s.y, 3, 1); rect(g, '#6f86cc', s.x, s.y - 1, 1, 3); rect(g, '#ffffff', s.x, s.y, 1, 1); }
    }
  }

  // The sun or the moon. paint: other colours for it, `plain` leaves the beams out
  drawOrb(g, def, paint = {}) {
    if (!def.orb) return;
    const { w, G, t } = this;
    const { x, y, r, moon, stripes } = def.orb;
    const sinking = !def.stars && !moon ? this.dusk : 0;
    const color = paint.color ?? (sinking > 0.45 ? '#ffc070' : def.orb.color);
    const halo = paint.halo ?? (sinking > 0.45 ? '#ff8a5c' : def.orb.halo);
    const ox = Math.round(x * w);
    const oy = Math.round(y * G + (G * 0.8 - y * G) * sinking);
    if (!moon && !stripes && !this.calm && !paint.plain) {
      // Long faint beams with shorter, stronger ones inside, so they fade out with distance.
      for (let i = 0; i < 16; i++) {
        g.fillStyle = dither(g, halo, i < 8 ? 0.07 : 0.13);
        const far = w * (i < 8 ? 1.2 : 0.17);
        const a = t * 0.045 + (i / 8) * TAU;
        const wide = 0.12 + Math.sin(t * 0.5 + (i % 8) * 1.7) * 0.05;
        g.beginPath(); g.moveTo(ox, oy); g.lineTo(ox + Math.cos(a - wide) * far, oy + Math.sin(a - wide) * far); g.lineTo(ox + Math.cos(a + wide) * far, oy + Math.sin(a + wide) * far); g.fill();
      }
    }
    g.save();
    g.fillStyle = dither(g, halo, 0.25);
    g.beginPath(); g.arc(ox, oy, r * 2.3 + (Math.floor(t * 1.5) % 2), 0, TAU); g.fill();
    g.restore();
    if (stripes) this.drawStripedSun(g, ox, oy, r);
    else {
      disc(g, halo, ox, oy, r + 3);
      disc(g, color, ox, oy, r);
    }
    if (moon) { rect(g, halo, ox - 4, oy - 3, 3, 2); rect(g, halo, ox + 2, oy + 2, 4, 3); rect(g, halo, ox + 1, oy - 5, 2, 1); }
  }

  drawClouds(g, { clouds }) {
    const span = this.w + 140;
    for (const c of clouds) g.drawImage(c.c, Math.round(mod(c.x + this.t * c.v - this.cam * 0.05, span)) - 100, c.y);
  }

  // Birds, a plane with a banner, drones
  drawFlyers(g, def) {
    const { w, G, t } = this;
    if (def.birds) {
      for (let i = 0; i < 5; i++) {
        const bx = Math.round(mod(t * 13 + i * 17, w + 200)) - 60;
        const by = Math.round(G * 0.3 + Math.sin(t + i) * 3 + (i % 3) * 6);
        const up = Math.floor(t * 5 + i) % 2;
        rect(g, '#2c3a60', bx, by, 1, 1); rect(g, '#2c3a60', bx - 2, by - (up ? 1 : 0), 2, 1); rect(g, '#2c3a60', bx + 1, by - (up ? 1 : 0), 2, 1);
      }
    }
    if (def.plane) this.drawPlane(g, Math.round(mod(t * 26, w + 260)) - 90, Math.round(G * 0.22));
    if (def.drone) {
      for (let i = 0; i < 3; i++) {
        const dx = Math.round(mod(t * (18 + i * 7) + i * 130, w + 80)) - 30;
        const dy = Math.round(G * (0.2 + i * 0.1) + Math.sin(t * 2 + i * 2) * 3);
        rect(g, '#2c3a60', dx, dy, 9, 3); rect(g, i % 2 ? '#ff6259' : '#ffcf3f', dx + 3, dy + 3, 3, 2);
        const spin = Math.floor(t * 14) % 2;
        rect(g, '#ffffff', dx - 3 + spin, dy - 2, 5, 1); rect(g, '#ffffff', dx + 7 - spin, dy - 2, 5, 1);
      }
    }
  }

  drawTurbines(g, def) {
    for (const [speed, x, hh] of def.turbines || []) this.drawTurbine(g, this.onStrip(x, speed), this.G - 16, hh);
  }

  drawMist(g, c, speed, y, drift) {
    for (let x = -mod(this.shift(speed) - Math.round(this.t * drift), STRIP); x < this.w; x += STRIP) g.drawImage(c, x, y);
  }

  // Copies what stands above `line` upside down below `top`, row by row. `ripple` 0 gives a polished floor.
  reflect(g, line, top, rows, stretch, alpha, ripple = 0) {
    const { gm, mirror, w, t } = this;
    const H = mirror.height;
    gm.globalCompositeOperation = 'copy';
    gm.drawImage(g.canvas, 0, line - H, w, H, 0, 0, w, H);
    for (let i = 0; i < rows; i++) {
      const from = H - 1 - Math.floor(i * stretch);
      if (from < 0) break;
      const dx = ripple ? Math.round(Math.sin(t * 2.2 + i * 0.95) * (0.5 + i * ripple)) : 0;
      g.globalAlpha = ripple ? alpha : alpha * (1 - i / rows);
      g.drawImage(mirror, 0, from, w, 1, dx, top + i, w, 1);
    }
    g.globalAlpha = 1;
  }

  drawWater(g, { water, orb }) {
    const { w, t, cam } = this;
    const top = this.G - water.y;
    rect(g, water.tint, 0, top, w, water.h);
    this.reflect(g, top, top, water.h, 1.9, 0.55, 0.09);
    // Sunlight breaking up on the waves
    if (orb) {
      const ox = Math.round(orb.x * w);
      for (let i = 1; i < water.h; i++) {
        const wide = 3 + i * 0.5 + Math.sin(t * 4 + i * 2.3) * 3;
        if (Math.sin(t * 3 - i * 1.4) > -0.35) rect(g, orb.halo, ox - wide / 2 + Math.sin(i * 1.9 + t * 2) * 3, top + i, wide, 1);
      }
    }
    for (let x = -mod(Math.round(cam * 0.1), 23); x < w; x += 23) rect(g, water.shine, x, top, 9 + Math.sin(t + x) * 5, 1);
    for (let i = 0; i < w / 7; i++) {
      const row = 2 + ((i * 7) % (water.h - 2));
      if (Math.sin(t * 1.8 + i * 1.7) < 0.25) continue;
      rect(g, water.shine, mod(i * 41 - cam * (0.1 + row * 0.012) + t * 3, w + 12) - 6, top + row, 2 + (i % 4) + row * 0.15, 1);
    }
  }

  drawStripedSun(g, ox, oy, r) {
    for (let y = -r; y <= r; y++) {
      const k = (y + r) / (r * 2);
      const gapSize = k < 0.42 ? 0 : (k - 0.42) * 6;
      if (mod(y - this.t * 3, 8) < gapSize) continue;
      const half = Math.floor(Math.sqrt(r * r - y * y + r * 0.8));
      rect(g, k < 0.22 ? '#fff0a0' : k < 0.45 ? '#ffd24c' : k < 0.68 ? '#ff9a5c' : k < 0.85 ? '#ff6a8c' : '#ff4fa4', ox - half, oy + y, half * 2 + 1, 1);
    }
  }

  // A neon floor rushing towards the viewer.
  drawGrid(g, color) {
    const { w, h, G, t } = this;
    const deep = h - G;
    const off = mod(this.cam, 26);
    g.fillStyle = color;
    for (let i = -Math.ceil(w / 52) - 1; i <= w / 52 + 1; i++) {
      const at = i * 26 - off;
      for (let y = 1; y < deep; y++) {
        const x = Math.round(w / 2 + at * (1 + (y / deep) * 2.2));
        if (x >= 0 && x < w) g.fillRect(x, G + y, 1, 1);
      }
    }
    for (let i = 0; i < 9; i++) {
      const k = ((i + mod(t * 0.7, 1)) / 9) ** 2;
      g.fillRect(0, G + 1 + Math.round(k * deep), w, 1);
    }
  }

  drawTurbine(g, x, base, hh) {
    rect(g, '#f4fbff', x, base - hh, 2, hh + 16);
    rect(g, '#b7cfe0', x + 1, base - hh, 1, hh + 16);
    for (let b = 0; b < 3; b++) {
      const a = this.t * 1.3 + (b * TAU) / 3;
      for (let i = 1; i < hh * 0.42; i++) rect(g, '#ffffff', x + Math.cos(a) * i, base - hh + Math.sin(a) * i, i < 7 ? 2 : 1, i < 7 ? 2 : 1);
    }
  }

  drawSmoke(g, x, y) {
    for (let i = 0; i < 9; i++) {
      const k = mod(this.t * 0.28 + i / 9, 1);
      disc(g, k < 0.35 ? '#8c7078' : k < 0.7 ? '#a98c8c' : '#c0a094', x + k * 26 + Math.sin(k * 9 + i) * 2, y - 3 - k * 34, Math.round(2 + k * 5 * (k < 0.85 ? 1 : 0.4)));
    }
  }

  drawRails(g) {
    const y = this.G - 5;
    rect(g, '#6f3f3a', 0, y, this.w, 1);
    for (let x = -mod(Math.round(this.cam * 0.4), 6); x < this.w; x += 6) rect(g, '#6f3f3a', x, y + 1, 3, 1);
  }

  drawTrain(g, steam = true) {
    const y = this.G - 5;
    const x = Math.round(mod(this.t * 34, this.w + 420)) - 150;
    for (let i = 0; i < 4; i++) {
      const cx = x - 32 * i - 30;
      rect(g, ['#4d7be0', '#ff6259', '#4fd17a', '#ffcf3f'][i], cx, y - 14, 28, 11);
      rect(g, '#14203c', cx, y - 15, 28, 1); rect(g, '#14203c', cx, y - 4, 28, 2);
      for (let k = 0; k < 3; k++) rect(g, '#fff4c8', cx + 4 + k * 8, y - 11, 4, 4);
      rect(g, '#14203c', cx + 4, y - 3, 4, 3); rect(g, '#14203c', cx + 20, y - 3, 4, 3); rect(g, '#14203c', cx + 28, y - 6, 4, 1);
    }
    rect(g, '#2c3a60', x + 2, y - 13, 28, 10); rect(g, '#14203c', x + 2, y - 4, 30, 2);
    rect(g, '#ff6259', x + 2, y - 20, 11, 17); rect(g, '#14203c', x, y - 21, 15, 2); rect(g, '#fff4c8', x + 5, y - 16, 5, 5);
    rect(g, '#14203c', x + 23, y - 20, 4, 7); rect(g, '#ffcf3f', x + 22, y - 21, 6, 2); rect(g, '#ffcf3f', x + 30, y - 10, 2, 3);
    for (const k of [4, 13, 22]) disc(g, '#14203c', x + k + 2, y - 2, 2);
    for (let i = 0; steam && i < 6; i++) {
      const k = mod(this.t * 0.9 + i / 6, 1);
      disc(g, k < 0.5 ? '#fdf3dc' : '#e8d2c4', x + 24 - k * 34, y - 25 - k * 14, Math.round(2 + k * 3));
    }
  }

  drawPlane(g, x, y) {
    rect(g, '#ff6259', x, y, 22, 5); rect(g, '#c93d4b', x, y + 3, 22, 2); rect(g, '#ff6259', x - 4, y - 4, 4, 6);
    rect(g, '#fdf3dc', x + 5, y - 5, 12, 2); rect(g, '#fdf3dc', x + 5, y + 5, 12, 2); rect(g, '#14203c', x + 7, y - 3, 1, 8); rect(g, '#14203c', x + 14, y - 3, 1, 8);
    rect(g, '#ffcf3f', x + 22, y - (Math.floor(this.t * 16) % 2 ? 4 : 1), 1, Math.floor(this.t * 16) % 2 ? 12 : 6);
    rect(g, '#fdf3dc', x - 12, y + 1, 8, 1);
    for (let i = 0; i < 40; i++) {
      const wy = Math.round(Math.sin(this.t * 6 - i * 0.35) * 1.5);
      rect(g, Math.floor(i / 5) % 2 ? '#ffcf3f' : '#fdf3dc', x - 13 - i, y - 2 + wy, 1, 7);
    }
  }

  // Plants, crates and rocks that rush past close to the viewer. The plants bend in the wind.
  drawFront(g) {
    const { still, plants } = this.art(this.current).front;
    const H = still.height;
    const y = this.h - Math.round(H * 0.72);
    const gust = this.calm ? 0 : 2.4 + Math.sin(this.t * 0.4) * 1.6;
    for (let x = -mod(Math.round(this.cam * 1.6 - this.look * 8), STRIP); x < this.w; x += STRIP) {
      for (let i = 0; i < H; i += 2) {
        const bend = Math.round(Math.sin(this.t * 1.9 + i * 0.07) * gust * (1 - i / H) ** 1.6);
        g.drawImage(plants, 0, i, STRIP, 2, x + bend, y + i, STRIP, 2);
      }
      g.drawImage(still, x, y);
    }
  }

  floodTop() {
    return this.h - (this.h - this.G - 5) * this.flood;
  }

  // The flood climbs from the bottom edge to the hero's ankles as the clock runs out.
  drawFlood(g) {
    if (this.flood < 0.02) return;
    const [crest, surface, body, deep] = FLOOD[this.current];
    const { w, h, t } = this;
    const top = this.floodTop();
    for (let x = 0; x < w; x += 2) {
      const cx = x + this.cam;
      const y = Math.round(top + Math.sin(cx * 0.09 + t * 2.4) * 1.6 + Math.sin(cx * 0.037 - t * 1.5) * 1.8);
      rect(g, crest, x, y, 2, 1); rect(g, surface, x, y + 1, 2, 3); rect(g, body, x, y + 4, 2, h - y);
    }
    const mid = Math.round(top + 12);
    g.fillStyle = dither(g, deep, 0.5);
    g.fillRect(0, mid, w, 6);
    rect(g, deep, 0, mid + 6, w, h - mid);
    for (let i = 0; i < 14; i++) {
      const k = mod(t * (0.3 + (i % 5) * 0.07) + i * 0.31, 1);
      const x = mod(i * 47 - this.cam, w);
      const y = h - k * (h - top);
      if (y > top + 3) rect(g, k > 0.8 ? crest : surface, x + Math.sin(t * 3 + i) * 2, y, i % 3 ? 1 : 2, i % 3 ? 1 : 2);
    }
  }

  // Red closing in from the edges, beating with the heart.
  drawEdge(g) {
    const d = (stage.danger - 0.62) / 0.38;
    if (d <= 0) return;
    const beat = this.calm ? 0.5 : Math.max(0, Math.sin(this.t * (6 + d * 6)));
    const level = Math.min(6, Math.max(1, Math.round((d * 0.75 + beat * 0.3) * 6)));
    if (!this.edges.has(level)) {
      const [c, e] = makeCanvas(this.w, this.h);
      e.fillStyle = '#d3263f';
      for (let y = 0; y < this.h; y++) {
        for (let x = 0; x < this.w; x++) {
          const far = Math.hypot((x / this.w) * 2 - 1, (y / this.h) * 2 - 1);
          if ((far - 1.22 + level * 0.07) * 1.7 > bayer(x, y)) e.fillRect(x, y, 1, 1);
        }
      }
      this.edges.set(level, c);
    }
    g.drawImage(this.edges.get(level), 0, 0);
  }

  drawArch(g, x, G) {
    for (const px of [x - 62, x + 56]) { rect(g, '#14203c', px - 1, G - 46, 8, 48); rect(g, '#fdf3dc', px, G - 45, 6, 46); rect(g, '#b9c4dc', px + 4, G - 45, 2, 46); }
    rect(g, '#14203c', x - 67, G - 59, 134, 18);
    for (let i = 0; i < 33; i++) for (let j = 0; j < 4; j++) rect(g, (i + j) % 2 ? '#fdf3dc' : '#14203c', x - 66 + i * 4, G - 58 + j * 4, 4, 4);
  }

  drawRays(g) {
    const b = this.burst;
    const { colors, spin, rays, life } = BURSTS[b.kind];
    const age = b.age / life;
    const reach = Math.min(1.3, (b.age / 0.35) * 1.3);
    const fade = age > 0.68 ? 1 - (age - 0.68) / 0.32 : 1;
    const rgb = colors.map((c) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16)));
    const d = this.rayData.data;
    const rot = b.age * spin * (this.calm ? 0 : 0.35) + 1;
    for (let y = 0, i = 0; y < this.G; y++) {
      for (let x = 0; x < this.w; x++, i++) {
        const o = i * 4;
        const dist = this.rayDist[i];
        if (dist < reach && bayer(x, y) < fade * 1.02) {
          const c = rgb[Math.floor(mod(this.rayAngle[i] + rot, 1) * rays) % rgb.length];
          const ring = dist > reach - 0.05;
          d[o] = ring ? 255 : c[0]; d[o + 1] = ring ? 255 : c[1]; d[o + 2] = ring ? 255 : c[2]; d[o + 3] = 255;
        } else d[o + 3] = 0;
      }
    }
    this.rayG.putImageData(this.rayData, 0, 0);
    g.drawImage(this.rayC, 0, 0);
  }

  react(kind, detail = {}) {
    if (kind === 'trip' || kind === 'coin') return;
    if (kind === 'mend') {
      this.mend();
      return;
    }
    if (kind === 'land') {
      this.hop = 0.45 + (detail.heat || 0) * 0.4;
      if (detail.heat > 0.8) this.pose = { name: 'cheer', left: 0.9 };
      return;
    }
    if (kind === 'rankdown' || kind === 'danger') {
      this.shake = this.calm ? 0 : Math.max(this.shake, 0.18);
      return;
    }
    const ending = kind === 'timeout' || (kind === 'wrong' && detail.wreck);
    if (ending && this.collapse(kind, detail)) {
      this.pose = { name: 'hurt', left: 1.5 };
      return;
    }
    if (BURSTS[kind]) this.burst = { kind, age: 0 };
    const hx = this.heroX ?? this.heroScreenX();
    const hy = (this.heroY ?? this.G + 9) - 38;
    if (kind === 'perfect' || kind === 'correct' || kind === 'finish') {
      this.pose = { name: 'cheer', left: kind === 'correct' ? 1.4 : 2.1 };
      this.hop = 1;
      this.warp = 0;
      const n = (kind === 'correct' ? 70 : 150) * (this.calm ? 0.3 : 1);
      for (let i = 0; i < n; i++) {
        const left = i % 2;
        this.parts.push({
          x: left ? -4 : this.w + 4, y: this.G - 10 - Math.random() * 30,
          vx: (left ? 1 : -1) * (30 + Math.random() * 130), vy: -60 - Math.random() * 140,
          grav: 130, drag: 0.985, life: 1.6 + Math.random() * 1.2, c: CONFETTI[i % 6], s: 1 + (i % 3 ? 1 : 0), flip: Math.random() * 6,
        });
      }
      for (let i = 0; i < 8; i++) this.parts.push({ x: hx, y: hy, vx: (i - 3.5) * 14, vy: -90 - Math.random() * 40, grav: 220, drag: 1, life: 1.1, coin: true, c: '#ffcf3f', s: 4 });
    } else if (kind === 'step') {
      this.pose = { name: 'cheer', left: 0.5 };
      this.hop = 0.6;
      for (let i = 0; i < 5; i++) this.parts.push({ x: hx, y: hy, vx: (i - 2) * 16, vy: -80, grav: 220, drag: 1, life: 0.9, coin: true, c: '#ffcf3f', s: 4 });
    } else if (kind === 'wrong' || kind === 'timeout') {
      this.pose = { name: 'hurt', left: 1.5 };
      this.shake = this.calm ? 0 : 0.45;
      this.bolt = { age: 0, seed: Math.floor(Math.random() * 999), x: this.w * (0.2 + Math.random() * 0.6) };
      for (let i = 0; i < 110 * (this.calm ? 0.3 : 1); i++) {
        this.parts.push({ x: Math.random() * this.w * 1.2, y: -Math.random() * this.h * 1.2, vx: -36, vy: 230, grav: 0, drag: 1, life: 1.4, c: i % 3 ? '#8fb4e8' : '#d4e6ff', s: 1, rain: true });
      }
    } else if (kind === 'skip') {
      this.warp = 1.1;
    } else if (kind === 'stage' || kind === 'start') {
      this.warp = Math.max(this.warp, 0.75);
    }
  }

  /** A game is lost: the world on screen comes down. False if there is nothing to destroy. */
  collapse(kind, { wreck }) {
    if (['home', 'finish'].includes(stage.world)) return false;
    // It was already falling. Only when the last question of a game ran out does the big one start over.
    if (this.doom && this.doom.back === null && !(this.doom.brief && kind === 'timeout')) return true;
    // One question of three: quick, and undone in time for the next. A whole game: it stays in ruins.
    const brief = kind === 'wrong' && wreck === 'clock' && stage.world === 'era';
    const lead = kind === 'timeout' ? BREAKS : brief ? 0.35 : 0.6;
    this.doom = new Doom(this, this.current, { lead, pace: brief ? 1.35 : 1, calm: this.calm, quiet: kind === 'timeout', brief, home: stage.world });
    this.burst = null;
    this.vel = 0;
    if (this.calm) [this.previous, this.mix] = [this.current, 0];
    else this.shake = Math.max(this.shake, 0.3);
    return true;
  }

  /** Lets go of the ruins: what comes next grows out of them. */
  rise() {
    this.previous = this.doom;
    this.doom = null;
    this.year = null;
    this.current = this.targetWorld();
    this.mix = 0;
    this.dress();
    this.puff();
  }

  watchDoom(dt) {
    const { doom } = this;
    doom.update(dt);
    if (stage.world !== doom.home || doom.done) this.rise();
    else if (doom.brief && doom.age > BRIEF) this.mend();
  }

  /** The game goes on in this world, so it runs back to how it was. */
  mend() {
    if (!this.doom) return;
    if (this.calm) this.rise();
    else this.doom.rewind();
  }

  heroScreenX() {
    if (stage.perch) return Math.round(stage.perch.x / this.scale);
    const spot = { home: 0.5, era: 0.1, moon: 0.735, finish: 0.5 }[stage.world] ?? 0.052;
    return Math.max(14, Math.round(this.w * spot));
  }

  // Glide to a new standing spot, hopping on the way, instead of teleporting.
  moveHero(dt) {
    const x = this.heroScreenX();
    // Someone standing low on the screen is lifted by the flood and bobs on it.
    const y = stage.perch ? Math.min(Math.round(stage.perch.y / this.scale), this.flood < 0.02 ? this.h : this.floodTop() + 7 + Math.sin(this.t * 2.4) * 1.5) : this.G + 9;
    if (this.heroX === null) [this.heroX, this.heroY] = [x, y];
    const k = Math.min(1, dt * 8);
    this.heroX += (x - this.heroX) * k;
    this.heroY += (y - this.heroY) * k;
    this.arc = Math.min(26, Math.abs(x - this.heroX) * 0.35);
  }

  ambient(dt, id) {
    const kind = WORLDS[id].ambient;
    const P = (o) => this.parts.push({ vx: 0, vy: 0, grav: 0, drag: 1, life: 6, s: 1, c: '#fff', ...o });
    const chance = (n) => Math.random() < n * dt * (this.calm ? 0.3 : 1);
    const { w, G } = this;
    if (kind === 'dust' && chance(5)) P({ x: -2, y: G * 0.5 + Math.random() * (this.h - G * 0.5), vx: 26 + Math.random() * 24, c: '#fff0c0', life: 12, s: 1 });
    if (kind === 'leaves' && chance(3)) P({ x: Math.random() * w, y: -2, vx: 10, vy: 13, sway: 14, c: ['#f0b04c', '#e8785a', '#a7d06a'][Math.floor(Math.random() * 3)], life: 14, s: 2 });
    if (kind === 'petals' && chance(3)) P({ x: Math.random() * w, y: -2, vx: 12, vy: 11, sway: 16, c: Math.random() < 0.5 ? '#ffd0dc' : '#fff6f0', life: 16, s: 2 });
    if (kind === 'sakura' && chance(11)) P({ x: Math.random() * w * 1.1, y: -2, vx: -9, vy: 12 + Math.random() * 7, sway: 20, c: ['#ffb0cc', '#ffe0ea', '#ff8fb4'][Math.floor(Math.random() * 3)], life: 16, s: 1 + Math.floor(Math.random() * 2) });
    if (kind === 'snow' && chance(26)) P({ x: Math.random() * w * 1.15, y: -2, vx: -8, vy: 16 + Math.random() * 16, sway: 9, c: Math.random() < 0.7 ? '#ffffff' : '#c8e0f4', life: 14, s: Math.random() < 0.3 ? 2 : 1 });
    if (kind === 'motes' && chance(4)) P({ x: Math.random() * w, y: G * 0.3 + Math.random() * G * 0.6, vx: 3, vy: -2 - Math.random() * 3, sway: 5, c: '#ffe9b0', life: 7, glow: true });
    if (kind === 'embers' && chance(6)) P({ x: Math.random() * w, y: G, vx: 5, vy: -16 - Math.random() * 12, sway: 8, c: Math.random() < 0.5 ? '#ffb04c' : '#ff7a4c', life: 6 });
    if (kind === 'fireflies' && chance(5)) P({ x: Math.random() * w, y: G * 0.55 + Math.random() * G * 0.5, vx: Math.random() * 8 - 4, vy: Math.random() * 6 - 4, sway: 9, c: '#e8ff9a', life: 5, glow: true });
    if (kind === 'meteors' && chance(0.35)) P({ x: Math.random() * w, y: Math.random() * G * 0.4, vx: -90, vy: 42, c: '#ffffff', life: 0.8, tail: true });
    if (id === 'finish' && stage.mood !== 'low' && chance(1.6)) {
      const cx = w * (0.08 + Math.random() * 0.84);
      const cy = G * (0.1 + Math.random() * 0.4);
      const c = CONFETTI[Math.floor(Math.random() * 6)];
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * TAU;
        const v = i % 2 ? 44 : 26;
        P({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, grav: 26, drag: 0.965, life: 1.3, c: i % 2 ? c : '#fff6d8', s: i % 2 ? 2 : 1 });
      }
    }
    if (((id === 'finish' && stage.mood === 'low') || stage.mood === 'dazed') && chance(60)) P({ x: Math.random() * w * 1.2, y: -4, vx: -30, vy: 210, c: '#8fb4e8', life: 1.6, rain: true });
  }

  update(dt) {
    this.t += dt;

    if (this.doom) this.watchDoom(dt);
    const want = this.doom ? this.current : this.targetWorld();
    if (want !== this.current) {
      this.previous = this.current;
      this.current = want;
      this.mix = 0;
      this.dress();
      this.puff();
    }
    const travelling = stage.world === 'era' && this.year !== null && Math.abs(stage.year - this.year) > 25;
    this.mix = Math.min(1, this.mix + dt / (stage.world === 'home' && !stage.preview ? 1.1 : travelling ? 0.16 : 0.5));
    if (this.mix >= 1) this.previous = null;

    // Dragging the year walks the camera through history.
    let push = 0;
    if (this.doom) this.warp = 0;
    else if (stage.world === 'era' && stage.year) {
      if (this.year === null) this.year = stage.year;
      const gap = stage.year - this.year;
      const move = Math.sign(gap) * Math.min(Math.abs(gap), Math.max(40, Math.abs(gap) * 5) * dt);
      this.year += move;
      push = Math.max(-700, Math.min(700, (move / Math.max(dt, 0.001)) * 0.35));
    } else this.year = null;

    this.warp = Math.max(0, this.warp - dt);
    this.look += (this.lookTo - this.look) * Math.min(1, dt * 4);
    let speed = push + stage.push / this.scale + this.runner.speed;
    if (this.doom) speed = 0;
    else if (stage.running) speed += 58;
    if (this.warp > 0) speed += this.calm ? 60 : 420 * Math.min(1, this.warp * 2);
    if (this.calm) speed *= 0.4;
    this.vel += (speed - this.vel) * Math.min(1, dt * 9);
    if (Math.abs(this.vel) < 1) this.vel = 0;
    this.cam += this.vel * dt;
    if (Math.abs(this.vel) > 6) this.dir = this.vel > 0 ? 1 : -1;

    if (this.burst && (this.burst.age += dt) > BURSTS[this.burst.kind].life) this.burst = null;
    if (this.pose && (this.pose.left -= dt) <= 0) this.pose = null;
    if (this.bolt && (this.bolt.age += dt) > 0.4) this.bolt = null;
    this.shake = Math.max(0, this.shake - dt);
    this.hop = Math.max(0, this.hop - dt * 1.1);

    this.moveHero(dt);
    // Back from the screen: drop in where they belong.
    if (this.away && !stage.away) {
      this.puff();
      this.hop = 0.8;
    }
    this.away = stage.away;
    this.runner.update(dt, this);
    this.tide(dt);
    const dark = this.doom ? 0.2 : stage.mood === 'dazed' ? 0.8 : stage.danger; // burning worlds light themselves
    this.dusk += (dark - this.dusk) * Math.min(1, dt * (dark < this.dusk ? 2.2 : 0.9));
    this.dt = dt;
    if (!this.doom) this.ambient(dt, this.current);
    else if (this.doom.rain && !this.calm) for (let i = 0; i < 3; i++) this.parts.push({ x: Math.random() * this.w * 1.2, y: -4, vx: -50, vy: 240, grav: 0, drag: 1, c: '#a8d4e8', life: 1.6, s: 1, rain: true });
    for (const p of this.parts) {
      p.life -= dt;
      p.vy += p.grav * dt;
      if (p.drag !== 1) p.vx *= p.drag ** (dt * 30);
      p.x += (p.vx + (p.sway ? Math.sin(this.t * 2 + p.c.charCodeAt(2) + p.y / 14) * p.sway : 0)) * dt;
      p.y += p.vy * dt;
      if (!p.rain) p.x -= this.vel * dt * 0.5;
    }
    this.parts = this.parts.filter((p) => p.life > 0 && p.y < this.h + 6).slice(-700);
  }

  // A little cloud when the hero changes hats.
  puff() {
    if (this.heroX === null || this.calm) return;
    for (let i = 0; i < 9; i++) this.parts.push({ x: this.heroX, y: this.heroY - 30, vx: Math.cos((i / 9) * TAU) * 34, vy: Math.sin((i / 9) * TAU) * 20 - 12, grav: 0, drag: 0.9, life: 0.4, c: i % 2 ? '#ffffff' : '#ffe894', s: 2 });
  }

  tide(dt) {
    const want = Math.max(0, (stage.danger - 0.28) / 0.72, this.doom?.wet?.(this.doom.T) ?? 0);
    if (this.flood - want > 0.08 && !this.draining) {
      // The clock has stopped: the flood drops away with a splash.
      this.draining = true;
      const [crest, surface] = FLOOD[this.current];
      const top = this.floodTop();
      for (let i = 0; i < 90 * this.flood * (this.calm ? 0.2 : 1); i++) {
        this.parts.push({ x: Math.random() * this.w, y: top, vx: (Math.random() - 0.5) * 40, vy: -50 - Math.random() * 90, grav: 240, drag: 1, life: 0.9, c: i % 3 ? surface : crest, s: 1 + (i % 2) });
      }
    }
    const k = this.draining ? 5 : 1.6;
    this.flood += (want - this.flood) * Math.min(1, dt * k);
    if (Math.abs(this.flood - want) < 0.02) this.draining = false;
  }

  // A world in good order, or one that is falling apart
  paint(g, world) {
    if (world instanceof Doom) world.draw(g);
    else this.drawWorld(g, world);
  }

  render() {
    const { g, w, h, t } = this;
    g.setTransform(1, 0, 0, 1, 0, 0);
    rect(g, '#14203c', 0, 0, w, h);
    if (this.shake > 0 && getSettings().shake) {
      const k = Math.ceil(this.shake * 7);
      g.translate(Math.round(Math.sin(t * 70) * k), Math.round(Math.cos(t * 53) * k * 0.5));
    }
    this.paint(this.ga, this.doom ?? this.current);
    if (this.previous) {
      // One world fades into the other.
      this.paint(this.gb, this.previous);
      g.drawImage(this.bufB, 0, 0);
      g.globalAlpha = this.mix;
    }
    g.drawImage(this.bufA, 0, 0);
    g.globalAlpha = 1;

    // Evening falls over the landscape as the time runs out. Night scenes only dim a little.
    const shade = Math.round(this.dusk * (this.art(this.current).day ? 1 : 0.4) * 12) / 12;
    if (shade > 0) {
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = `rgb(${255 - 118 * shade}, ${255 - 160 * shade}, ${255 - 84 * shade})`;
      g.fillRect(-8, -8, w + 16, h + 16);
      g.globalCompositeOperation = 'source-over';
    }

    const bad = this.burst && (this.burst.kind === 'wrong' || this.burst.kind === 'timeout');
    if (bad) {
      const left = 1 - this.burst.age / BURSTS[this.burst.kind].life;
      g.fillStyle = `rgba(28, 15, 44, ${(Math.ceil(Math.min(1, left * 1.6) * 6) / 6) * 0.5})`;
      g.fillRect(-8, -8, w + 16, h + 16);
    }
    if (this.bolt) this.drawBolt(g);

    this.drawEdge(g);
    for (const p of this.parts) if (!p.coin) this.drawPart(g, p);

    const feet = Math.round(this.heroY);
    const lift = Math.round(this.runner.up + this.arc + Math.abs(Math.sin(this.hop * Math.PI * 2)) * 24 * Math.min(1, this.hop * 1.6));
    const running = Math.abs(this.vel) > 8;
    const pose = this.pose?.name || (this.runner.up > 0 ? 'jump' : running ? 'run' : stage.mood === 'dazed' ? 'hurt' : stage.danger >= 0.7 ? 'panic' : stage.danger >= 0.35 ? 'nervous' : 'idle');
    // In a panic they cannot stand still, and pace faster and wider as the time runs out.
    const fret = pose === 'panic' && !this.calm ? Math.min(1, (stage.danger - 0.66) / 0.14) : 0;
    this.pacing = (this.pacing ?? 0) + this.dt * (5 + fret * 6);
    const hx = Math.round(this.heroX + Math.sin(this.pacing) * 10 * fret);
    const facing = fret ? (Math.cos(this.pacing) > 0 ? 1 : -1) : this.dir;
    this.runner.draw(g, this);
    if (!stage.away) {
      drawHero(g, hx, feet - lift, t, pose, facing, stage.combo, this.current);
      stage.hero.x = hx * this.scale;
      stage.hero.y = (feet - lift - 44) * this.scale;
    }
    if (pose === 'hurt' && !stage.away) {
      for (let i = 0; i < 3; i++) {
        const a = t * 5 + (i * TAU) / 3;
        rect(g, '#ffcf3f', hx + Math.cos(a) * 12, feet - 35 + Math.sin(a) * 3, 2, 2);
      }
    }
    if ((pose === 'panic' || pose === 'nervous') && !stage.away && !this.calm && Math.random() < (pose === 'panic' ? 10 + fret * 12 : (stage.danger - 0.3) * 9) * this.dt) {
      this.parts.push({ x: hx + (Math.random() < 0.5 ? -9 : 9), y: feet - 30, vx: (Math.random() - 0.5) * 50, vy: -34, grav: 150, drag: 1, life: 0.5, c: '#8fe0ff', s: 2 });
    }
    if (pose === 'run' && !stage.away && Math.random() < 15 * this.dt) {
      this.parts.push({ x: hx - 6 * this.dir, y: feet - 1, vx: -12 * this.dir, vy: -9, grav: 10, drag: 0.95, life: 0.35, c: WORLDS[this.current].ground.top, s: 2 });
    }
    for (const p of this.parts) if (p.coin) this.drawPart(g, p);
    if (this.doom) this.doom.drawFront(g);
    else this.drawFront(g);
    this.drawFlood(g);

    if (this.warp > 0 && !this.calm) {
      for (let i = 0; i < 46; i++) {
        const y = (i * 37) % h;
        const len = 24 + ((i * 29) % 70);
        const x = w - mod(t * (500 + ((i * 71) % 400)) + i * 97, w + len + 60);
        rect(g, i % 4 === 0 ? '#ffcf3f' : '#ffffff', x, y, len * Math.min(1, this.warp * 1.6), i % 5 === 0 ? 2 : 1);
      }
    }
  }

  drawBolt(g) {
    if (Math.floor(this.bolt.age * 12) % 3 === 2) return;
    const r = rng(this.bolt.seed);
    let x = this.bolt.x;
    for (let y = 0; y < this.G; y += 7) {
      const nx = x + (r() - 0.5) * 18;
      for (let k = 0; k < 7; k++) {
        const px = x + ((nx - x) * k) / 7;
        rect(g, '#9ab8ff', px - 2, y + k, 6, 1);
        rect(g, '#ffffff', px - 1, y + k, 3, 1);
      }
      x = nx;
    }
  }

  drawPart(g, p) {
    if (p.coin) {
      const wide = [4, 3, 1, 3][Math.floor(this.t * 12 + p.vx) & 3];
      rect(g, '#14203c', p.x - wide / 2 - 1, p.y - 1, wide + 2, 7);
      rect(g, '#ffcf3f', p.x - wide / 2, p.y, wide, 5);
      if (wide > 2) rect(g, '#fff4b8', p.x - wide / 2, p.y, 1, 4);
    } else if (p.rain) rect(g, p.c, p.x, p.y, 1, 6);
    else if (p.tail) for (let i = 0; i < 12; i++) rect(g, i < 3 ? '#ffffff' : '#8fa8ea', p.x + i * 2, p.y - i, 2, 1);
    else if (p.glow) {
      if (Math.sin(p.life * 4) < -0.3) return;
      g.fillStyle = 'rgba(232,255,154,0.3)';
      g.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 3);
      rect(g, p.c, p.x, p.y, 1, 1);
    } else if (p.flip !== undefined) rect(g, p.c, p.x, p.y, p.s, Math.sin(this.t * 12 + p.flip) > 0 ? p.s : 1);
    else rect(g, p.c, p.x, p.y, p.s, p.s);
  }

  frame(now) {
    this.raf = requestAnimationFrame(this.frame);
    this.beat += (Math.min(100, now - (this.asked ?? now)) - this.beat) * 0.05;
    this.asked = now;
    if (now - this.last < this.gap) return;
    const dt = Math.min(0.08, (now - this.last) / 1000);
    this.last = now;
    const started = performance.now();
    this.update(dt);
    this.render();
    // Every frame on machines that keep up, every other one on machines that do not.
    this.cost += (performance.now() - started - this.cost) * 0.05;
    if (this.cost > 7 || this.beat > 21) this.gap = 31;
    else if (this.cost < 4.5 && this.beat < 18) this.gap = 14;
  }
}
