// The two things that break when a game is lost: an alarm clock when the time is up, a heart when the chances are.
import { disc, makeCanvas, rect } from '../utils/draw';

export const W = 84;
export const H = 78;
export const LANDS = 0.28; // seconds until it hits the ground
export const BREAKS = 1.25; // and until it falls apart

const INK = '#14203c';
const CX = 42;
const CY = 51;

// How far above its resting place it still is: a fall, then one small bounce.
function drop(t) {
  if (t < LANDS) return Math.round((1 - (t / LANDS) ** 2) * 84);
  const k = (t - LANDS) / 0.16;
  return k < 1 ? Math.round(Math.sin(k * Math.PI) * 4) : 0;
}

const puffs = (g, t, x, y) => {
  for (let i = 0; i < 2; i++) {
    const age = (t * 0.42 + i / 2) % 1;
    const r = 1 + Math.round(age * 2.4);
    if (age > 0.86) continue;
    disc(g, age < 0.45 ? '#fdf3dc' : '#aebfe4', x + Math.round(Math.sin(t * 1.7 + i * 2.1) * 3), y - Math.round(age * 24), r);
  }
};

const crossEyes = (g, y, gap = 7) => {
  for (const ex of [CX - gap, CX + gap]) {
    for (let k = -2; k <= 2; k++) {
      rect(g, INK, ex + k, y + k, 2, 1);
      rect(g, INK, ex + k, y - k, 2, 1);
    }
  }
};

/* ---------- The alarm clock ---------- */
function bell(g, x, y, r = 9) {
  for (const [c, size] of [[INK, r + 1], ['#ffcf3f', r]]) {
    for (let i = 0; i <= size; i++) {
      const half = Math.round(Math.sqrt(size * size - i * i));
      rect(g, c, x - half, y - i, half * 2 + 1, 1);
    }
  }
  rect(g, '#c77a1e', x - r, y - 1, r * 2 + 1, 2);
  rect(g, '#fff4b8', x - Math.round(r * 0.5), y - Math.round(r * 0.7), 3, 2);
  rect(g, INK, x - r - 1, y + 1, r * 2 + 3, 1);
}

// The spring that shoots out of the top, with the winding knob still on its end.
function spring(g, t) {
  const since = t - BREAKS;
  const sway = Math.sin(since * 9) * (1 + 7 * Math.exp(-since * 2.2));
  const tall = 17 + Math.round(Math.sin(since * 13) * 9 * Math.exp(-since * 2.6));
  const base = CY - 21;
  for (let i = 0; i < tall; i++) {
    const x = CX + Math.round((sway * i) / tall) + [-4, -1, 2, 4, 2, -1][i % 6];
    rect(g, INK, x - 1, base - i - 1, 5, 3);
  }
  for (let i = 0; i < tall; i++) {
    const x = CX + Math.round((sway * i) / tall) + [-4, -1, 2, 4, 2, -1][i % 6];
    rect(g, i % 6 < 3 ? '#e6eefc' : '#8fa3cf', x, base - i, 3, 1);
  }
  const top = CX + Math.round(sway);
  rect(g, INK, top - 5, base - tall - 6, 11, 7);
  rect(g, '#ffcf3f', top - 4, base - tall - 5, 9, 5);
  rect(g, '#fff4b8', top - 4, base - tall - 5, 9, 1);
}

// Kept clear of the eyes: one crack from the top of the case, one from the lower left.
const CRACKS = [
  [[7, -21], [9, -18], [7, -15], [10, -12], [12, -9], [10, -7]],
  [[-17, 8], [-14, 9], [-12, 7], [-10, 10], [-8, 12]],
];

function drawClock(g, t) {
  const broken = t >= BREAKS;
  const ringing = t >= LANDS && !broken;
  g.save();
  g.translate(ringing ? (Math.floor(t * 30) % 2 ? 2 : -1) : 0, -drop(t));

  if (broken) {
    // Both bells fly off, tumbling away to the sides.
    const s = t - BREAKS;
    for (const side of [-1, 1]) {
      const x = CX + side * (14 + s * 62);
      const y = CY - 24 - s * 74 + s * s * 190;
      if (y < H + 12) bell(g, Math.round(x), Math.round(y), 8);
    }
    puffs(g, t, CX - 13, CY - 22);
    puffs(g, t + 1.3, CX + 14, CY - 22);
    spring(g, t);
  } else {
    const strike = ringing ? (Math.floor(t * 26) % 2 ? 5 : -5) : 0;
    rect(g, INK, CX - 2, CY - 34, 5, 14);
    rect(g, INK, CX - 5 + strike, CY - 40, 11, 8);
    rect(g, '#c3cfe2', CX - 4 + strike, CY - 39, 9, 6);
    rect(g, '#ffffff', CX - 4 + strike, CY - 39, 9, 1);
    bell(g, CX - 15, CY - 20);
    bell(g, CX + 15, CY - 20);
  }

  // Feet
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) rect(g, INK, CX + side * (12 + i) - 3, CY + 17 + i, 7, 2);
    for (let i = 0; i < 5; i++) rect(g, '#ffcf3f', CX + side * (12 + i) - 1, CY + 17 + i, 3, 2);
  }

  // Case and face
  disc(g, INK, CX, CY, 22);
  disc(g, '#a32c42', CX, CY, 21);
  disc(g, '#ff6259', CX - 1, CY - 1, 19);
  rect(g, '#ffc4bb', CX - 14, CY - 13, 3, 4);
  rect(g, '#ffc4bb', CX - 11, CY - 16, 4, 3);
  disc(g, INK, CX, CY, 16);
  disc(g, broken ? '#e6d9bd' : '#fff9e8', CX, CY, 15);
  for (const [a, b, w, h] of [[-1, -14, 3, 3], [12, -1, 3, 3], [-1, 12, 3, 3], [-14, -1, 3, 3]]) rect(g, '#b9a88c', CX + a, CY + b, w, h);

  if (broken) {
    crossEyes(g, CY - 3);
    for (let i = 0; i < 9; i++) rect(g, INK, CX - 4 + i, CY + 6 + [1, 0, 0, 1, 1, 0, 0, 1, 1][i], 1, 2);
    rect(g, INK, CX + 1, CY + 8, 5, 5);
    rect(g, '#ff8fab', CX + 2, CY + 8, 3, 4);
    for (const crack of CRACKS) {
      for (const [x, y] of crack) {
        rect(g, '#ffffff', CX + x - 1, CY + y, 1, 3);
        rect(g, INK, CX + x, CY + y, 2, 3);
      }
    }
    rect(g, INK, CX + 11, CY - 14, 4, 1);
  } else {
    // The minute hand races up to twelve.
    const k = Math.min(1, t / (LANDS + 0.35));
    const a = -Math.PI / 2 - (1 - k) * 9;
    for (let i = 0; i < 12; i++) rect(g, i < 4 ? '#b9a88c' : '#c93d4b', CX + Math.cos(a) * i, CY - 1 + Math.sin(a) * i, 2, 2);
    for (const ex of [CX - 8, CX + 4]) {
      rect(g, INK, ex - 1, CY - 6, 7, 8);
      rect(g, '#ffffff', ex, CY - 5, 5, 6);
      rect(g, INK, ex + 2, CY - 3, 2, 3);
    }
    const shout = ringing && Math.floor(t * 15) % 2 ? 6 : 4;
    rect(g, INK, CX - 4, CY + 5, 9, shout + 1);
    rect(g, '#c93d4b', CX - 3, CY + 6, 7, shout - 1);
  }
  g.restore();

  // Lines of noise on both sides
  if (ringing) {
    const beat = Math.floor(t * 15) % 3;
    for (const side of [-1, 1]) {
      for (let i = 0; i <= beat; i++) {
        const x = CX + side * (29 + i * 5);
        rect(g, INK, x - 1, CY - 21 - i * 3, 4, 12 + i * 6);
        rect(g, '#ffcf3f', x, CY - 20 - i * 3, 2, 10 + i * 6);
      }
    }
  }
}

/* ---------- The heart ---------- */
const R = 23;
const inHeart = (x, y) => {
  const a = x / R;
  const b = -(y - 1) / R;
  const c = a * a + b * b - 0.62;
  return c * c * c - a * a * b * b * b * 1.15 < 0;
};
const JAG = [0, 2, 4, 5, 3, 1, -1, -3, -4, -2, 0, 2, 4, 3, 1];
const seam = (y) => JAG[(((Math.floor(y / 2) + 20) % JAG.length) + JAG.length) % JAG.length];

let halves = null;

// Two halves with a jagged edge, drawn once.
function cutHeart() {
  if (halves) return halves;
  halves = [-1, 1].map((side) => {
    const [c, g] = makeCanvas(W, H);
    for (let y = -32; y <= 32; y++) {
      for (let x = -34; x <= 34; x++) {
        const mine = side < 0 ? x < seam(y) : x >= seam(y);
        if (!mine) continue;
        if (!inHeart(x, y)) {
          if (inHeart(x - 1, y) || inHeart(x + 1, y) || inHeart(x, y - 1) || inHeart(x, y + 1)) rect(g, INK, CX + x, CY - 8 + y, 1, 1);
          continue;
        }
        const low = !inHeart(x + 4, y + 4);
        const lit = !inHeart(x - 3, y - 3) && inHeart(x + 3, y + 3);
        rect(g, low ? '#a32c42' : lit ? '#ff9d8f' : '#ff6259', CX + x, CY - 8 + y, 1, 1);
      }
    }
    rect(g, '#ffe1dc', CX - 15, CY - 24, side < 0 ? 6 : 0, 3);
    rect(g, '#ffe1dc', CX - 17, CY - 21, side < 0 ? 3 : 0, 5);
    return c;
  });
  return halves;
}

function drawHeart(g, t) {
  const [left, right] = cutHeart();
  const s = Math.max(0, t - BREAKS);
  const lift = drop(t);
  const beat = t > LANDS && t < BREAKS ? (Math.floor((t - LANDS) * 9) % 3 === 0 ? -2 : 0) : 0;
  const gap = s > 0 ? Math.round(5 + 2 * Math.exp(-s * 5) * Math.sin(s * 30)) : 0;
  const sag = s > 0 ? Math.min(5, Math.round(s * 22)) : 0;
  g.drawImage(left, -gap, beat - lift + sag);
  g.drawImage(right, gap, beat - lift + Math.round(sag * 0.3));
  if (s === 0) {
    // Worried, and it knows why
    const y = CY - 12 + beat - lift;
    for (const ex of [CX - 10, CX + 6]) {
      rect(g, INK, ex, y, 5, 6);
      rect(g, '#ffffff', ex + 1, y + 1, 2, 2);
    }
    rect(g, INK, CX - 3, y + 11, 7, 2);
    rect(g, INK, CX - 4, y + 12, 2, 2);
    rect(g, INK, CX + 3, y + 12, 2, 2);
    return;
  }
  crossEyes(g, CY - 6, 13);
  // Tears that drip from both halves
  for (const [x, late] of [[CX - 18, 0], [CX + 19, 0.5]]) {
    const age = (s * 0.8 + late) % 1;
    if (s < late) continue;
    rect(g, INK, x - 1, CY - 1 + age * 24, 4, 5);
    rect(g, '#8fe0ff', x, CY + age * 24, 2, 3);
  }
}

export const DRAW = { clock: drawClock, heart: drawHeart };
