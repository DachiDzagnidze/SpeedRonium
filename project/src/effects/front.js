// Particles that fly in front of the interface: sparks, crumbs of points, coins for the score.
import { reducedMotion } from './fx';
import { bayer } from '../utils/draw';

const PX = 4;
let canvas = null;
let g = null;
let raf = 0;
let last = 0;
let parts = [];
let cover = null; // the blocks that close over the screen between two pages

function size() {
  if (!canvas) return;
  canvas.width = Math.ceil(window.innerWidth / PX);
  canvas.height = Math.ceil(window.innerHeight / PX);
}

export function mountFront(el) {
  canvas = el;
  g = el.getContext('2d');
  size();
  window.addEventListener('resize', size);
  return () => {
    window.removeEventListener('resize', size);
    cancelAnimationFrame(raf);
    raf = 0;
    parts = [];
    cover = null;
    canvas = null;
  };
}

function wake() {
  if (raf || !canvas) return;
  last = performance.now();
  raf = requestAnimationFrame(tick);
}

function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  g.clearRect(0, 0, canvas.width, canvas.height);
  for (const p of parts) {
    p.age += dt;
    if (p.age < 0) continue;
    if (p.to) {
      // Coins pop out first, then home in on their target.
      const k = Math.min(1, p.age / p.life);
      const e = k * k * (3 - 2 * k);
      p.x = p.x0 + (p.to.x - p.x0) * e + p.vx * Math.sin(k * Math.PI);
      p.y = p.y0 + (p.to.y - p.y0) * e + p.vy * Math.sin(k * Math.PI);
      if (k >= 1 && p.onLand) p.onLand();
      const wide = [5, 3, 1, 3][Math.floor(p.age * 16) & 3];
      g.fillStyle = '#14203c';
      g.fillRect(Math.round(p.x - wide / 2) - 1, Math.round(p.y) - 3, wide + 2, 8);
      g.fillStyle = '#ffcf3f';
      g.fillRect(Math.round(p.x - wide / 2), Math.round(p.y) - 2, wide, 6);
      g.fillStyle = '#fff4b8';
      if (wide > 2) g.fillRect(Math.round(p.x - wide / 2), Math.round(p.y) - 2, 1, 5);
      continue;
    }
    p.vy += p.grav * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const s = p.age > p.life * 0.65 ? Math.max(1, p.s - 1) : p.s;
    g.fillStyle = p.c;
    g.fillRect(Math.round(p.x), Math.round(p.y), s, s);
  }
  parts = parts.filter((p) => p.age < p.life);
  if (cover) drawCover(dt);
  if (parts.length || cover) raf = requestAnimationFrame(tick);
  else {
    g.clearRect(0, 0, canvas.width, canvas.height);
    raf = 0;
  }
}

const BLOCK = 8;
const SHUT = 0.2; // seconds to close
const OPEN = 0.3; // seconds to open again

function drawCover(dt) {
  cover.age += dt;
  if (cover.age >= SHUT && cover.then) {
    cover.then();
    cover.then = null;
    cover.age = SHUT; // the new page may take a moment to appear
  }
  const closing = cover.age < SHUT;
  const k = closing ? cover.age / SHUT : (cover.age - SHUT) / OPEN;
  const cols = Math.ceil(canvas.width / BLOCK);
  const rows = Math.ceil(canvas.height / BLOCK);
  g.fillStyle = '#14203c';
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      // A diagonal front with a ragged edge
      const turn = ((x / cols + y / rows) / 2) * 0.62 + bayer(x, y) * 0.38;
      if (closing ? turn <= k : turn > k) g.fillRect(x * BLOCK, y * BLOCK, BLOCK, BLOCK);
    }
  }
  if (k >= 1 && !closing) cover = null;
}

/** Closes the screen with pixel blocks, runs `then` while nothing can be seen, and opens it again. */
export function wipe(then) {
  if (!canvas || cover || reducedMotion() || document.hidden) {
    then();
    return;
  }
  cover = { age: 0, then };
  wake();
}

/** Throws little squares from a point given in CSS pixels. */
export function burst(x, y, { colors = ['#ffcf3f', '#fdf3dc'], count = 10, speed = 40, lift = 20, grav = 130, size: s = 2, life = 0.6, delay = 0 } = {}) {
  if (!canvas) return;
  const n = reducedMotion() ? Math.ceil(count / 4) : count;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.65);
    parts.push({ x: x / PX, y: y / PX, vx: Math.cos(a) * v, vy: Math.sin(a) * v - lift, grav, c: colors[i % colors.length], s, age: -delay, life: life * (0.6 + Math.random() * 0.4) });
  }
  if (parts.length > 900) parts = parts.slice(-900);
  wake();
}

/** The same, scattered over an element. */
export function burstFrom(el, opts = {}) {
  if (!el) return;
  const b = el.getBoundingClientRect();
  const spots = opts.spots ?? 4;
  for (let i = 0; i < spots; i++) {
    burst(b.left + Math.random() * b.width, b.top + Math.random() * b.height, { ...opts, count: Math.ceil((opts.count ?? 16) / spots) });
  }
}

/** Sends coins from one element to another; onLand runs for each one that arrives. */
export function flyCoins(from, to, count, onLand) {
  if (!canvas || !from || !to || reducedMotion()) return;
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  for (let i = 0; i < count; i++) {
    const x0 = (a.left + a.width / 2) / PX;
    const y0 = (a.top + a.height / 2) / PX;
    parts.push({
      x: x0, y: y0, x0, y0, vx: (Math.random() - 0.5) * 70, vy: 10 + Math.random() * 40,
      to: { x: (b.left + b.width / 2) / PX, y: (b.top + b.height / 2) / PX }, age: -i * 0.07, life: 0.75, onLand,
    });
  }
  wake();
}
