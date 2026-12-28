// What moves in the newer landscapes. The hooks are explained next to LIFE in life.js.
import { disc, dither, peak, rect } from '../utils/draw';
import { INK, TAU, balloon, bob, drift, mod, sprite } from './props';
import { PORTRAITS } from './lands';

/* ---------- Ancient: boats on the Nile ---------- */
export function feluccas(g, e) {
  for (let i = 0; i < 3; i++) {
    const x = drift(e, 5 + i * 1.7, 40, i * 150);
    const y = e.G - 8 - (i % 2) * 4 + (Math.floor(e.t * 1.4 + i) % 2);
    rect(g, INK, x - 1, y - 4, 27, 5); rect(g, '#8a5236', x, y - 3, 25, 3); rect(g, '#c98f55', x, y - 4, 25, 1); rect(g, INK, x - 4, y - 7, 4, 4); rect(g, '#8a5236', x - 3, y - 6, 3, 3);
    rect(g, '#5c3a2c', x + 11, y - 26, 1, 22);
    for (let k = 0; k < 21; k++) { const w = Math.round(k * 0.62 + Math.sin(e.t * 1.5 + i + k * 0.1)); rect(g, '#fdf3dc', x + 12, y - 27 + k, w, 1); rect(g, '#e4cfab', x + 12 + w - 2, y - 27 + k, 2, 1); }
  }
}

/* ---------- Rome: a legion on the march ---------- */
function legion(g, e) {
  const lead = mod(e.t * 11 + 160, e.w + 330) - 60;
  for (let i = 13; i >= 0; i--) {
    const x = Math.round(lead - i * 12);
    const step = Math.floor(e.t * 5 + (i % 2)) % 2;
    const y = e.G - 1 - step;
    const chief = i === 0;
    rect(g, INK, x - 1, e.G - 4, 2, 4 - step); rect(g, INK, x + 3, e.G - 4, 2, 3 + step - 1);
    rect(g, INK, x - 3, y - 15, 9, 12); rect(g, chief ? '#fdf3dc' : '#c93d4b', x - 2, y - 14, 7, 10);
    rect(g, INK, x - 2, y - 22, 7, 8); rect(g, '#e8b04c', x - 1, y - 21, 5, 3); rect(g, '#f0c49c', x, y - 18, 4, 3); rect(g, '#ff6259', x - 1, y - 24, 5, 2);
    if (chief) { rect(g, '#7a5236', x + 7, y - 36, 1, 32); rect(g, INK, x + 3, y - 41, 9, 6); rect(g, '#ffcf3f', x + 4, y - 40, 7, 2); rect(g, '#ffcf3f', x + 6, y - 38, 3, 3); }
    else { rect(g, '#5c4034', x - 3, y - 31, 1, 27); rect(g, '#dfe6f2', x - 3, y - 34, 1, 3); rect(g, INK, x + 1, y - 14, 7, 11); rect(g, '#d3364a', x + 2, y - 13, 5, 9); rect(g, '#ffcf3f', x + 4, y - 10, 1, 3); rect(g, '#ffcf3f', x + 3, y - 9, 3, 1); }
  }
}

/* ---------- Silk Road: lanterns rising, a kite on the wind ---------- */
function lanterns(g, e) {
  for (let i = 0; i < 16; i++) {
    const k = mod(e.t * (0.022 + (i % 4) * 0.005) + i * 0.137, 1);
    const near = i % 3 === 0;
    const x = Math.round(mod(i * 73 + e.t * 2 + Math.sin(e.t * 0.6 + i) * 6 - e.cam * 0.1, e.w + 20) - 10);
    const y = Math.round(e.G * (0.92 - k * 1.02));
    const s = near ? 7 : 5;
    const glow = Math.sin(e.t * 5 + i * 2) > -0.2;
    g.fillStyle = 'rgba(255, 190, 90, 0.22)';
    g.fillRect(x - 3, y - 3, s + 6, s + 8);
    rect(g, '#c4503c', x, y, s, s + 2); rect(g, glow ? '#ffd76a' : '#ff9d4c', x + 1, y + 1, s - 2, s); rect(g, '#fff6c8', x + Math.floor(s / 2), y + s - 1, 1, 2);
  }
}

function kite(g, e) {
  const x = Math.round(e.w * 0.3 + Math.sin(e.t * 0.5) * 22);
  const y = Math.round(e.G * 0.26 + Math.sin(e.t * 0.9) * 7);
  for (let i = 0; i < 34; i++) rect(g, ['#ff6259', '#ffcf3f', '#4fc0b8'][Math.floor(i / 4) % 3], x - 6 - i * 2, y + 3 + Math.sin(e.t * 4 - i * 0.4) * Math.min(5, i / 3), 2, 5 - Math.floor(i / 9));
  rect(g, INK, x - 6, y - 5, 16, 14); rect(g, '#ff6259', x - 5, y - 4, 14, 12); rect(g, '#fdf3dc', x + 1, y - 2, 4, 4); rect(g, INK, x + 3, y - 1, 2, 2); rect(g, '#ffcf3f', x + 4, y + 4, 6, 2); rect(g, '#ffcf3f', x - 4, y - 8, 2, 4); rect(g, '#ffcf3f', x + 2, y - 8, 2, 4);
}

/* ---------- Vikings: northern lights and longships ---------- */
function aurora(g, e) {
  const paint = [['#2f9c8c', '#4fe0a8', '#b0ffd8'], ['#4a5cc0', '#8a6fe0', '#e0a8ff']].map((c) => [dither(g, c[0], 0.25), dither(g, c[1], 0.5), dither(g, c[1], 0.75), dither(g, c[2], 0.75)]);
  paint.forEach((p, n) => {
    for (let x = 0; x < e.w; x += 2) {
      const u = x + n * 190 + e.cam * 0.04;
      const y = Math.round(e.G * (0.2 + n * 0.13) + Math.sin(u * 0.021 + e.t * 0.3) * 13 + Math.sin(u * 0.05 - e.t * 0.45) * 6);
      // Each curtain thins out towards its ends.
      const body = Math.min(1, (Math.sin(u * 0.013 - e.t * 0.12 + n * 2) + 0.75) * 1.6);
      if (body <= 0) continue;
      const h = Math.round((26 + Math.sin(u * 0.11 + e.t * 0.8) * 8 + Math.sin(u * 0.033 - e.t * 0.5) * 9) * body);
      if (h < 3) continue;
      g.fillStyle = p[0]; g.fillRect(x, y - h, 2, h * 0.4);
      g.fillStyle = p[1]; g.fillRect(x, Math.round(y - h * 0.6), 2, Math.round(h * 0.35));
      g.fillStyle = p[2]; g.fillRect(x, Math.round(y - h * 0.25), 2, Math.round(h * 0.25));
      g.fillStyle = p[3]; g.fillRect(x, y, 2, 2);
    }
  });
}

function longships(g, e) {
  for (let i = 0; i < 2; i++) {
    const x = drift(e, 7 + i * 3, 70, 60 + i * 210);
    const y = e.G - 7 - i * 6 + (Math.floor(e.t * 1.6 + i) % 2);
    const oar = Math.floor(e.t * 2.6 + i) % 2;
    for (let k = 0; k < 6; k++) rect(g, '#c98f55', x + 6 + k * 6 - (oar ? 2 : 0), y - 2, 1, 5 - oar);
    rect(g, INK, x - 1, y - 8, 46, 8); rect(g, '#7a4a34', x, y - 7, 44, 5); rect(g, '#5c3428', x + 3, y - 3, 38, 2); rect(g, '#c98f55', x, y - 7, 44, 1);
    for (let k = 0; k < 6; k++) { disc(g, INK, x + 6 + k * 6, y - 6, 3); disc(g, ['#ff6259', '#ffcf3f', '#58c7f3'][k % 3], x + 6 + k * 6, y - 6, 2); }
    for (let k = 0; k < 11; k++) { rect(g, INK, x + 43 + Math.round(k * 0.45), y - 8 - k, 5, 2); rect(g, '#7a4a34', x + 44 + Math.round(k * 0.45), y - 8 - k, 3, 2); if (k < 8) rect(g, '#7a4a34', x - 2 - Math.round(k * 0.4), y - 8 - k, 3, 2); }
    rect(g, INK, x + 47, y - 23, 9, 6); rect(g, '#7a4a34', x + 48, y - 22, 7, 4); rect(g, '#ffcf3f', x + 51, y - 21, 1, 1);
    rect(g, '#4a3230', x + 21, y - 38, 2, 31); rect(g, INK, x + 7, y - 37, 30, 21);
    for (let k = 0; k < 28; k++) rect(g, Math.floor(k / 4) % 2 ? '#fdf3dc' : '#d3364a', x + 8 + k, y - 36 + (k > 20 ? 1 : 0), 1, 19 + Math.round(Math.sin(e.t * 2 + k * 0.2)));
  }
}

/* ---------- Samurai: cranes and jumping koi ---------- */
const CRANE = [
  ['......................', '...ww.................', '....wwww..............', '.....wwwww............', 'kk....wwwwww..........', 'kkwwwwwwwwwwwwwww.....', '..wwwwwwwwwww...wwwkr.', '................ww.oo.'],
  ['kk....................', 'kkww..................', '..wwwwwwwwwww.........', 'k.wwwwwwwwwwwwwww.....', '...wwwwwwwww....wwwkr.', '....wwwwww......ww.oo.', '...wwww...............', '..www.................'],
];
function cranes(g, e) {
  const lead = mod(e.t * 17, e.w + 230) - 50;
  for (let i = 0; i < 5; i++) {
    const side = i % 2 ? 1 : -1;
    const n = Math.ceil(i / 2);
    const f = Math.floor(e.t * 3.4 + i * 0.6) % 2;
    g.drawImage(sprite(`crane${f}`, CRANE[f]), Math.round(lead - n * 22), Math.round(e.G * 0.2 + n * 11 * side * 0.8 + n * 8 + Math.sin(e.t * 1.3 + i) * 2));
  }
}

function koi(g, e) {
  for (let i = 0; i < 2; i++) {
    const beat = mod(e.t + i * 3.1, 6.2) / 1.1;
    if (beat > 1.3) continue;
    const base = e.w * (0.24 + 0.5 * mod(Math.floor((e.t + i * 3.1) / 6.2) * 0.618 + i * 0.4, 1));
    const sea = e.G - 7;
    if (beat < 1) {
      const x = Math.round(base + beat * 30);
      const y = Math.round(sea - Math.sin(beat * Math.PI) * 24);
      const tip = Math.round((beat - 0.5) * 9);
      rect(g, INK, x - 6, y - 3 - tip / 2, 13, 7); rect(g, '#fdf3dc', x - 5, y - 2 - tip / 2, 11, 5); rect(g, '#ff7a3c', x - 2, y - 2 - tip / 2, 5, 3); rect(g, '#ff7a3c', x - 10, y - 2 - tip, 4, 5); rect(g, INK, x + 4, y - 1 - tip / 2, 1, 1);
    }
    for (const [at, dx] of [[0, 0], [1, 30]]) {
      const k = (beat - at) * 3;
      if (k > 0 && k < 1) { rect(g, '#ffffff', base + dx - 3 - k * 7, sea, 6 + k * 14, 1); for (const s of [-1, 1]) rect(g, '#ffffff', base + dx + s * (2 + k * 8), sea - Math.sin(k * Math.PI) * 9, 2, 2); }
    }
  }
}

/* ---------- Belle Époque: big wheel, river boat, fireworks ---------- */
export const WHEEL = 38; // from its hub to the bottom of a cabin
export function wheel(g, x, y, a0, t) {
  for (let i = 0; i < 140; i++) { const a = (i / 140) * TAU; rect(g, '#c98a70', x + Math.cos(a) * 34, y + Math.sin(a) * 34, 2, 2); if (i % 2) rect(g, '#7a4660', x + Math.cos(a) * 29, y + Math.sin(a) * 29, 1, 1); }
  for (let i = 0; i < 12; i++) {
    const a = a0 + (i / 12) * TAU;
    for (let k = 3; k < 33; k += 2) rect(g, '#a86a6c', x + Math.cos(a) * k, y + Math.sin(a) * k, 1, 1);
    const cx = x + Math.cos(a) * 34;
    const cy = y + Math.sin(a) * 34;
    rect(g, INK, cx - 3, cy, 8, 8); rect(g, ['#ff6259', '#ffcf3f', '#58c7f3', '#4fd17a'][i % 4], cx - 2, cy + 1, 6, 6); rect(g, '#fff6c8', cx - 1, cy + 2, 4, 2);
    rect(g, Math.floor(t * 4 + i) % 3 ? '#ffd76a' : '#ffffff', cx, cy - 1, 1, 1);
  }
  disc(g, '#ffcf3f', x, y, 3);
}

function bigWheel(g, e) {
  const x = e.onStrip(362, 0.26, 90);
  const y = e.G - 70;
  for (let i = 0; i < 42; i++) for (const s of [-1, 1]) rect(g, '#7a4660', x + s * Math.round(i * 0.5), y + i, 2, 1);
  wheel(g, x, y, e.t * 0.22, e.t);
}

function riverBoat(g, e) {
  const x = drift(e, 10, 70, 30);
  const y = e.G - 10;
  rect(g, INK, x - 1, y - 8, 62, 8); rect(g, '#f6ead8', x, y - 7, 60, 5); rect(g, '#d3364a', x, y - 3, 60, 2); rect(g, INK, x + 8, y - 17, 40, 10); rect(g, '#6a3f5c', x + 9, y - 16, 38, 8);
  for (let i = 0; i < 6; i++) rect(g, '#ffe08a', x + 11 + i * 6, y - 14, 4, 4);
  rect(g, INK, x + 5, y - 19, 46, 2); for (let i = 0; i < 12; i++) rect(g, Math.floor(e.t * 3 + i) % 2 ? '#ffcf3f' : '#ff8fab', x + 6 + i * 4, y - 20, 1, 1);
  rect(g, INK, x + 38, y - 30, 6, 12); rect(g, '#d3364a', x + 39, y - 27, 4, 3);
  for (let i = 0; i < 6; i++) { const k = mod(e.t * 0.5 + i / 6, 1); disc(g, k < 0.5 ? '#e8d0dc' : '#b48cac', x + 40 - k * 30, y - 33 - k * 14, Math.round(1 + k * 4)); }
}

function fireworks(g, e) {
  for (let i = 0; i < 3; i++) {
    const cycle = 3.4 + i * 0.7;
    const n = Math.floor((e.t + i * 1.3) / cycle);
    const k = mod(e.t + i * 1.3, cycle) / 1.9;
    if (k > 1) continue;
    const x = e.w * (0.12 + 0.76 * mod(n * 0.618 + i * 0.37, 1));
    const y = e.G * (0.14 + 0.24 * mod(n * 0.37 + i * 0.2, 1));
    const c = ['#ffcf3f', '#ff8fab', '#58c7f3', '#4fd17a', '#ff6259'][mod(n + i, 5)];
    if (k < 0.28) { rect(g, '#fff6d8', x, e.G * 0.75 + (y - e.G * 0.75) * (k / 0.28), 1, 4); continue; }
    const b = (k - 0.28) / 0.72;
    const r = 30 * (1 - (1 - b) ** 3);
    for (let ring = 0; ring < 2; ring++) for (let p = 0; p < 18; p++) {
      const a = (p / 18) * TAU + ring * 0.17;
      const d = r * (ring ? 0.58 : 1);
      if (b > 0.7 && (p + Math.floor(e.t * 12)) % 3 === 0) continue;
      rect(g, ring ? '#fff6d8' : c, x + Math.cos(a) * d, y + Math.sin(a) * d + b * b * 9, b > 0.75 ? 1 : 2, b > 0.75 ? 1 : 2);
      if (!ring && b < 0.7) rect(g, c, x + Math.cos(a) * d * 0.8, y + Math.sin(a) * d * 0.8 + b * b * 7, 1, 1);
    }
  }
}

/* ---------- Space Age: a satellite and tail-finned cars ---------- */
function satellite(g, e) {
  const x = drift(e, 15, 60, 120);
  const y = Math.round(e.G * 0.17 + Math.sin(x / e.w * Math.PI) * -12);
  for (const [dx, dy] of [[-1, -0.5], [-1, 0], [-1, 0.45], [-0.9, 0.85]]) for (let i = 5; i < 24; i++) rect(g, '#e8f4f0', x + dx * i, y + dy * i, 1, 1);
  disc(g, INK, x, y, 6); disc(g, '#c4d0dc', x, y, 5); disc(g, '#ffffff', x - 2, y - 2, 2); rect(g, '#7a8ea0', x + 1, y + 2, 3, 2);
  const k = mod(e.t * 0.8, 1);
  for (let i = 0; i < 20; i++) { const a = -0.7 + (i / 20) * 1.4; for (const o of [0, 0.5]) { const r = 9 + mod(k + o, 1) * 16; if (i % 2) rect(g, '#fff6d8', x + Math.cos(a) * r, y + Math.sin(a) * r, 1, 1); } }
}

function finCar(g, x, G, [a, b], t) {
  rect(g, INK, x - 1, G - 10, 44, 9); rect(g, a, x, G - 9, 42, 6); rect(g, b, x, G - 5, 42, 2); rect(g, '#ffffff', x + 2, G - 6, 36, 1);
  rect(g, INK, x + 11, G - 17, 21, 8); rect(g, '#fff6e8', x + 12, G - 17, 18, 2); rect(g, '#8fe0f0', x + 12, G - 15, 8, 5); rect(g, '#8fe0f0', x + 22, G - 15, 8, 5);
  peak(g, a, a, x + 3, G - 9, 6, 3); rect(g, '#ff6259', x - 1, G - 9, 2, 3); rect(g, '#fff6c8', x + 41, G - 8, 2, 3); rect(g, '#c4d0dc', x + 38, G - 3, 6, 2);
  for (const dx of [8, 33]) { disc(g, INK, x + dx, G - 2, 4); disc(g, '#ffffff', x + dx, G - 2, 2); rect(g, INK, x + dx + (Math.floor(t * 12) % 2 ? 0 : -1), G - 3, 1, 1); }
}

function traffic(g, e) {
  finCar(g, drift(e, 40, 60, 20), e.G, ['#ff8a9c', '#d95a78'], e.t);
  finCar(g, drift(e, 31, 60, 260), e.G, ['#4fc0b8', '#2f8f98'], e.t);
}

/* ---------- Arcade: invaders and a car trailing light ---------- */
const BUGS = [
  ['.....a.....', '...aaaaa...', '..aaaaaaa..', '.a..aaa..a.', '.a..aaa..a.', '.aaaaaaaaa.', '..a.a.a.a..', '.a..a.a..a.'],
  ['.....a.....', '...aaaaa...', '..aaaaaaa..', '.a..aaa..a.', '.a..aaa..a.', '.aaaaaaaaa.', '..a.a.a.a..', '...a.a.a...'],
];
const tinted = new Map();
function bug(f, color) {
  const key = f + color;
  if (!tinted.has(key)) tinted.set(key, sprite(`bug${key}`, BUGS[f], { a: color }));
  return tinted.get(key);
}
function invaders(g, e) {
  const step = Math.floor(e.t * 1.7);
  const sweep = mod(step, 22);
  const x0 = Math.round(e.w * 0.5 - 74 + (sweep < 11 ? sweep : 22 - sweep) * 6 - 33);
  const y0 = Math.round(e.G * 0.1);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 8; i++) {
    if (mod(i * 3 + row * 5 + Math.floor(step / 22), 9) === 4) continue;
    g.drawImage(bug(step % 2, ['#5ee6e0', '#ffcf3f', '#ff8fd0'][row]), x0 + i * 18, y0 + row * 13);
  }
  const k = mod(e.t, 1.7) / 1.7;
  const col = mod(Math.floor(e.t / 1.7) * 5, 8);
  if (k < 0.8) rect(g, '#ffffff', x0 + col * 18 + 5, y0 + 40 + k * e.G * 0.62, 1, 5);
}

function lightCar(g, e) {
  const x = Math.round(mod(e.t * 86, e.w + 420) - 100);
  const y = e.G - 1;
  for (let i = 0; i < 90; i++) { if (i > 40 && i % 3 === 0) continue; rect(g, i < 50 ? '#ff5cb0' : '#92288c', x - i, y - 6, 1, 2); rect(g, i < 40 ? '#5ee6e0' : '#2f8fd0', x - i, y - 3, 1, 1); }
  rect(g, INK, x - 1, y - 9, 46, 8); rect(g, '#e8eef8', x, y - 8, 44, 4); rect(g, '#9aa8c0', x, y - 5, 44, 3);
  for (let i = 0; i < 7; i++) { rect(g, INK, x + 9 + i, y - 9 - i, 26 - i * 2, 1); if (i) rect(g, '#5ee6e0', x + 11 + i, y - 8 - i, 20 - i * 2, 1); }
  rect(g, '#ff3f5c', x - 1, y - 7, 2, 3); rect(g, '#fff6c8', x + 43, y - 7, 3, 2);
  for (const dx of [9, 35]) { disc(g, INK, x + dx, y - 1, 4); disc(g, '#9aa8c0', x + dx, y - 1, 1); }
}

/* ---------- Museum: the bones wake up ---------- */
function rex(g, e) {
  const x = e.onStrip(220, 0.3, 120);
  const G = e.G - 3;
  const bone = '#f6e8cc';
  const shade = '#c4a888';
  const B = (a, b, w, h, c = bone) => { rect(g, INK, x + a - 1, G - b - 1, w + 2, h + 2); return [c, x + a, G - b, w, h]; };
  const later = [];
  const add = (...r) => later.push(B(...r));
  rect(g, '#5c3a3c', x - 52, G - 1, 122, 4); rect(g, '#d8a860', x - 52, G - 1, 122, 1); rect(g, '#4a3230', x + 6, G - 34, 2, 34);
  const wag = (i) => Math.round(Math.sin(e.t * 1.1 - i * 0.35) * i * 0.35);
  for (let i = 15; i >= 0; i--) add(-10 - i * 3, 36 - i * 0.4 + wag(i), 3, i < 9 ? 4 : 2);
  for (let i = 0; i < 9; i++) add(-6 + i * 4, 38 + i * 1.1, 4, 4);
  for (let i = 0; i < 6; i++) { add(0 + i * 4, 34 + i, 1, 12 - Math.abs(i - 2)); add(1 + i * 4, 23 + i + Math.abs(i - 2), 2, 1); }
  add(-10, 36, 10, 6); add(-8, 31, 5, 13); add(-4, 19, 4, 4, shade); add(-9, 17, 4, 15); add(-10, 3, 10, 3); add(2, 31, 4, 12, shade); add(5, 20, 3, 17, shade); add(5, 3, 9, 3, shade);
  add(23, 36, 2, 6); add(24, 31, 5, 1); add(28, 32, 1, 3);
  const nod = Math.round(Math.sin(e.t * 0.8) * 2);
  for (let i = 0; i < 4; i++) add(29 + i * 3, 48 + i * 4 + (nod * i) / 4, 4, 4);
  const roar = mod(e.t, 7) < 1.1;
  const jaw = roar ? 7 : Math.sin(e.t * 1.7) > 0.4 ? 2 : 1;
  const hy = 68 + nod;
  add(39, hy, 11, 12); add(48, hy - 2, 17, 8); add(41, hy - 14 - jaw / 2, 7, 4, shade); add(46, hy - 13 - jaw, 17, 3, shade);
  for (const [c, a, b, w, h] of later) rect(g, c, a, b, w, h);
  const H = (a, b, w, h, c) => rect(g, c, x + a, G - b, w, h);
  H(42, hy - 3, 4, 4, INK); H(60, hy - 3, 2, 2, INK); H(51, hy - 3, 4, 2, INK);
  if (roar) H(43, hy - 4, 2, 2, '#ff6259');
  for (let i = 0; i < 6; i++) { H(49 + i * 3, hy - 10, 1, 2, '#ffffff'); H(48 + i * 3, hy - 11 - jaw, 1, 2, '#ffffff'); }
}

// The people in the paintings follow the mouse with their eyes.
function watchers(g, e) {
  const look = Math.round(e.look * 1.4);
  for (const { x, y } of PORTRAITS) {
    const px = e.onStrip(x, 0.3);
    const blink = mod(e.t + x, 4.3) < 0.15;
    for (const dx of [-3, 2]) {
      if (blink) rect(g, '#c98f70', px + dx, e.G - y - 3, 3, 2);
      else rect(g, INK, px + dx + 1 + Math.max(-1, Math.min(1, look)), e.G - y - 3, 1, 2);
    }
  }
}

function moonbeams(g, e) {
  g.fillStyle = dither(g, '#8fa8e8', 0.13);
  for (let i = 0; i < 4; i++) {
    const x = e.onStrip(60 + i * 160, 0.16, 120);
    for (let y = e.G - 108; y < e.G; y++) { const k = (y - e.G + 108) / 108; g.fillRect(Math.round(x - 18 + k * 46), y, 36 + Math.round(k * 10), 1); }
  }
}

const candle = (e, i) => (Math.floor(e.t * 9 + i * 3) % 4 ? '#ffe27a' : '#fff6c8');
function chandeliers(g, e) {
  for (let i = 0; i < 3; i++) {
    const sway = Math.sin(e.t * 0.7 + i * 2);
    const x0 = e.onStrip(40 + i * 213, 0.42, 60);
    const x = Math.round(x0 + sway * 2);
    const y = Math.round(e.G * 0.16);
    for (let k = 0; k < y; k++) rect(g, '#b0742c', x0 + (sway * 2 * k) / y, k, 1, 1);
    g.fillStyle = 'rgba(255, 214, 120, 0.12)'; g.beginPath(); g.arc(x, y + 5, 27, 0, TAU); g.fill();
    rect(g, INK, x - 19, y + 5, 39, 5); rect(g, '#e8b04c', x - 18, y + 6, 37, 2); rect(g, '#b0742c', x - 18, y + 8, 37, 1); rect(g, '#e8b04c', x - 3, y, 7, 13); rect(g, '#ffcf3f', x - 1, y + 13, 3, 3);
    for (let k = -3; k <= 3; k++) { rect(g, '#fdf3dc', x + k * 6 - 1, y, 2, 6); rect(g, candle(e, k + i), x + k * 6 - 1, y - 4, 2, 4); }
  }
}

export const LAND_LIFE = {
  rome: { mid: legion },
  silk: { sky: (g, e) => { kite(g, e); lanterns(g, e); } },
  viking: { sky: aurora, mid: longships },
  edo: { sky: cranes, mid: koi },
  belle: { far: bigWheel, mid: riverBoat, sky: (g, e) => { fireworks(g, e); balloon(g, drift(e, 4, 30, 90), Math.round(e.G * 0.3) + bob(e), ['#ff6259', '#fdf3dc', '#58c7f3', '#fdf3dc']); } },
  space: { sky: satellite, near: traffic },
  arcade: { sky: invaders, near: lightCar },
  museum: { far: moonbeams, mid: (g, e) => { watchers(g, e); rex(g, e); }, near: chandeliers },
};
