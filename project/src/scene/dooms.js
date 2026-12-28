// How each world ends. A plan says how its layers come apart and then gives every piece its fate.
// Times are in seconds; the blow falls at 0. The tools are in ruin.js, the stage is a Doom from doom.js.
import { disc, rect } from '../utils/draw';
import { mod, pine } from './props';
import { FIRE, INK, SOOT, TAU, abduct, bayer, boom, cells, clamp, cloud, crash, crumble, deflate, derez, dither, drift, drop, embers, fissures, flames, flash, flee, hash, hurl, lerp, lightning, mound, pancake, puffs, smoke, smooth, split, swallow, sweep, topple, trail, unhook, veil, whirl, wide, write } from './ruin';
import { triangle } from '../effects/crack';
import { WHEEL, wheel } from './landlife';
import { stage } from '../effects/fx';

const each = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const far = (p, x) => Math.abs(p.mid - x);
const closest = (list, x) => list.reduce((a, b) => (!a || far(b, x) < far(a, x) ? b : a), null);
const row = (xs, x, w, tag, more) => xs.map((at) => ({ x: at + x, w, tag, ...more }));

// Fires that stay on the ground: [at, x, width, height]
function campfires(d, slot, y, list) {
  d.add(slot, (g, T, t) => {
    for (const [at, x, w, h] of list) if (T > at) flames(g, x - w / 2, y, w, h * Math.min(1, (T - at) * 1.6), t, x);
  });
}

function chimneys(d, slot, list, opts) {
  d.add(slot, (g, T, t) => {
    for (const [at, x, y] of list) if (T > at) smoke(g, x, y, t, { seed: x * 0.13, ...opts, grown: clamp((T - at) / 2.4) });
  });
}

/* ---------- what sweeps over a whole land ---------- */

// A wall of dust or snow that rolls over everything and leaves a haze behind.
function storm(d, { at = 0, time = 1.5, tall = 0.8, light, body, dark, leave = 0.3, slot = 'near' }) {
  const { w, G } = d;
  const v = (w + 150) / time;
  const front = (T) => -70 + (T - at) * v;
  d.add(slot, (g, T, t) => {
    const x1 = front(T);
    if (T < at) return;
    const H = G * tall;
    for (let x = 0; x < Math.min(w, x1 - 6); x += 3) {
      const age = (x1 - x) / v;
      const thick = age < 0.45 ? 1 : Math.max(leave, 1 - (age - 0.45) / 1.5);
      const h = H * Math.min(1, 0.7 + age * 2) * (1 - clamp((age - 0.8) / 2) * 0.3) + Math.sin(x * 0.07 + t * 3) * 5 + Math.sin(x * 0.023 - t * 1.7) * 9;
      g.globalAlpha = Math.ceil(thick * 12) / 12;
      rect(g, body, x, G - h, 3, h + 1);
      g.globalAlpha = Math.ceil(thick * 12) / 12 * (0.3 + 0.25 * Math.sin(x * 0.045 - t * 5));
      rect(g, dark, x, G - h * (0.5 + 0.16 * Math.sin(x * 0.08 + t * 4)), 3, h);
    }
    g.globalAlpha = 1;
    if (x1 > w + 190) return;
    // Rolling clouds of it: dark ones deep down, light ones where the front turns over
    for (let i = 0; i < 74; i++) {
      const up = mod(hash(i * 3) + t * 0.22 * (0.4 + hash(i)), 1);
      const back = hash(i * 7) ** 1.5 * 150;
      const lean = Math.sin(up * 2.7) * 30;
      const x = x1 + lean - back - 10 + Math.sin(t * 6 + i) * 3;
      const r = Math.round((7 + hash(i * 5) * 10) * (1 - back / 260) * (0.7 + 0.5 * Math.sin(up * Math.PI)));
      if (x < -20 || x > w + 20 || r < 2) continue;
      const y = G - up * H * 0.95;
      disc(g, dark, x + 1, y + 2, r);
      disc(g, back < 45 && up > 0.35 ? light : body, x - 1, y - 1, Math.max(1, r - 2));
    }
  });
  return { front, v, when: (x) => at + (x + 70) / v };
}

/* ---------- beasts ---------- */

function flip(g, x, y, dir, paint) {
  g.save();
  g.translate(Math.round(x), Math.round(y));
  g.scale(dir, 1);
  paint();
  g.restore();
}

// The dragon, big enough this time. Faces right when dir is 1.
function wyrm(g, x, y, t, dir, open) {
  const flap = Math.sin(t * 7.5);
  flip(g, x, y, dir, () => {
    const at = (i) => [-i * 5.4, Math.sin(t * 3.4 - i * 0.36) * (3 + i * 0.22) + i * 0.3];
    const wing = (skin, bone, back) => {
      const [ax, ay] = at(6);
      const tip = [ax - 18 - back, ay - 44 * flap - 12];
      const mid = [ax - 40 - back, ay - 26 * flap - 2];
      const low = [ax - 46 - back, ay - 8 * flap + 8];
      g.fillStyle = INK;
      triangle(g, [[ax + 12, ay - 4], [tip[0], tip[1] - 2], [mid[0] - 2, mid[1]]]);
      triangle(g, [[ax + 12, ay], [mid[0] - 2, mid[1]], [low[0] - 2, low[1] + 2]]);
      g.fillStyle = skin;
      triangle(g, [[ax + 9, ay - 3], tip, mid]);
      triangle(g, [[ax + 8, ay], mid, low]);
      for (const [bx, by] of [tip, mid, low]) for (let k = 0; k < 22; k++) rect(g, bone, lerp(ax + 6, bx, k / 22), lerp(ay - 2, by, k / 22), 2, 1);
    };
    wing('#8f3047', '#5c2438', -7);
    for (let pass = 0; pass < 2; pass++) for (let i = 25; i >= 1; i--) {
      const [px, py] = at(i);
      const r = i < 5 ? 5 : Math.max(1, Math.round(8 - i * 0.29));
      if (!pass) disc(g, INK, px, py, r + 1);
      else {
        disc(g, '#3fa56c', px, py, r);
        if (r > 3) rect(g, '#d8e88a', px - 2, py + r - 2, 5, 3);
        if (i % 2 && r > 1) { rect(g, INK, px - 2, py - r - 4, 4, 4); rect(g, '#ffcf3f', px - 1, py - r - 3, 2, 3); }
      }
    }
    const [hx, hy] = at(0);
    rect(g, INK, hx - 6, hy - 9, 20, 16); rect(g, INK, hx + 12, hy - 5, 12, 6); rect(g, INK, hx + 8, hy + 1 + open, 15, 5);
    rect(g, '#4cbc7c', hx - 5, hy - 8, 18, 13); rect(g, '#4cbc7c', hx + 11, hy - 4, 12, 4); rect(g, '#3fa56c', hx + 8, hy + 2 + open, 13, 3); rect(g, '#d8e88a', hx - 3, hy + 3, 10, 2);
    for (let i = 0; i < 4; i++) rect(g, '#ffffff', hx + 12 + i * 3, hy, 1, 2);
    rect(g, '#ffcf3f', hx + 3, hy - 6, 5, 4); rect(g, INK, hx + 6, hy - 6, 1, 4); rect(g, INK, hx + 20, hy - 3, 2, 1);
    for (const dx of [-4, 1]) { rect(g, INK, hx + dx - 4, hy - 14, 5, 7); rect(g, '#ffcf3f', hx + dx - 3, hy - 13, 3, 6); }
    wing('#e8575f', '#ffb08a', 0);
  });
}

// The serpent under the sea: a neck from (x, y) to its head at (hx, hy).
function serpent(g, x, y, hx, hy, dir, open, t) {
  const n = 30;
  const spot = (k) => {
    const bend = Math.sin(k * Math.PI) * 26 * -dir;
    return [lerp(x, hx, k * k) + bend + Math.sin(t * 2.6 + k * 6) * 2 * k, lerp(y, hy, 1 - (1 - k) ** 1.5)];
  };
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) {
    const [px, py] = spot(i / (n - 1));
    const r = Math.round(lerp(10, 7, i / n));
    if (!pass) { disc(g, INK, px, py, r + 1); continue; }
    disc(g, i % 2 ? '#2f8c86' : '#277a78', px, py, r);
    rect(g, i % 2 ? '#c8ecc0' : '#a8dcb0', dir > 0 ? px + r - 4 : px - r + 1, py - 1, 4, 3);
    if (i % 3 === 0) { const s = -dir; rect(g, INK, px + s * (r + 1) - 2, py - 4, 5, 6); rect(g, '#ff8a5c', px + s * (r + 1) - 1, py - 3, 3, 4); }
  }
  flip(g, hx, hy, dir, () => {
    rect(g, INK, -11, -13, 27, 20); rect(g, INK, 12, -8, 16, 9); rect(g, INK, 6, 3 + open, 20, 7);
    rect(g, '#36a096', -10, -12, 25, 17); rect(g, '#36a096', 14, -7, 13, 7); rect(g, '#277a78', 7, 4 + open, 18, 5); rect(g, '#a8dcb0', -4, 4, 14, 2);
    if (open > 2) rect(g, '#d3364a', 10, 1, 13, 2 + open);
    for (let i = 0; i < 5; i++) { rect(g, '#ffffff', 13 + i * 3, 0, 2, 3); if (open > 2) rect(g, '#ffffff', 12 + i * 3, 2 + open, 1, 2); }
    rect(g, '#ffe27a', 4, -9, 6, 5); rect(g, INK, 8, -9, 2, 5); rect(g, INK, 2, -11, 9, 2);
    for (let i = 0; i < 4; i++) { rect(g, INK, -13 - i * 2, -15 + i * 5, 6, 5); rect(g, '#ff8a5c', -12 - i * 2, -14 + i * 5, 4, 3); }
  });
}

// The mothership over the city, `half` wide to each side of (x, y)
function mothership(g, x, y, half, t) {
  for (let i = -half; i <= half; i++) {
    const k = Math.sqrt(Math.max(0, 1 - (i / half) ** 2));
    rect(g, INK, x + i, y - 5 * k - 2, 1, 10 * k + 12 * k * k + 4);
    rect(g, Math.abs(i) % 26 < 13 ? '#8a94b8' : '#7a83a6', x + i, y - 5 * k, 1, 8 * k + 2);
    rect(g, '#dfe6f6', x + i, y - 5 * k, 1, 2);
    rect(g, '#4c5478', x + i, y + 4 * k, 1, 12 * k * k);
  }
  const dome = Math.round(half * 0.3);
  for (let i = -dome; i <= dome; i++) {
    const h = Math.sqrt(1 - (i / (dome + 1)) ** 2) * dome * 0.62;
    rect(g, INK, x + i, y - 5 - h, 1, h + 2); rect(g, i < -dome * 0.3 ? '#d8fbff' : '#8fe8ff', x + i, y - 4 - h, 1, h);
  }
  for (let i = 0; i < 13; i++) {
    const a = ((i + 0.5) / 13) * 2 - 1;
    rect(g, Math.floor(t * 8 + i) % 4 === 0 ? '#ffffff' : ['#ff6259', '#ffcf3f', '#4fd17a'][i % 3], x + a * half * 0.93 - 2, y + 2, 4, 3);
  }
  rect(g, INK, x - 15, y + 13, 31, 6); rect(g, '#b8ffd9', x - 13, y + 15, 27, 3);
}

/* ---------- small scenes used by more than one ---------- */

const red = (d, ...sky) => d.newSky(...sky);

// Boulders that come down from above and stay where they land.
function hail(d, slot, list, floor, [lit, body, dark]) {
  const rocks = list.map(([at, x, size]) => ({ at, x, size, time: Math.sqrt((2 * (floor + 20)) / 300) }));
  d.add(slot, (g, T) => {
    for (const { at, x, size, time } of rocks) {
      const s = T - at;
      if (s < 0) continue;
      const y = Math.min(floor - size * 0.5, -20 + 150 * s * s);
      disc(g, INK, x, y, size + 1); disc(g, body, x, y, size); disc(g, dark, x + size * 0.3, y + size * 0.3, Math.max(1, Math.round(size * 0.55))); rect(g, lit, x - size * 0.6, y - size * 0.6, Math.max(1, size * 0.7), 2);
      puffs(g, x, floor, s - time, size * 4, [lit, body], x);
    }
  });
  for (const { at, time, size } of rocks) if (size > 5) d.cue(at + time, 'thud', 0.16);
}

// A ball of fire that is thrown from one place to another and bursts there.
function bomb(d, slot, at, [x0, y0], [x1, y1], { time = 0.95, high = 70, size = 20, pal = FIRE, sound = 'boom' } = {}) {
  const spot = (k) => [lerp(x0, x1, k), lerp(y0, y1, k) - Math.sin(k * Math.PI) * high];
  d.add(slot, (g, T) => {
    const s = T - at;
    if (s < 0) return;
    if (s < time) {
      trail(g, (k) => spot(Math.max(0, s / time - k * 0.24)), 4, pal, x1);
    } else boom(g, x1, y1, s - time, size, pal, x1);
  });
  d.cue(at + time, sound, 0.24);
}

const scatter = (d, list, fate) => list.forEach((p, i) => fate(p, i, d.r()));

/* ---------- the plans ---------- */
export const DOOMS = {
  /* Wordle: lightning sets the wood on fire, the trees fall away from it, and the letters leave their stones. */
  grove: {
    crumbs: ['#17594f', '#ff8a3c', '#2b7274'],
    layers: [{ base: 0, max: 14 }, { base: 0, max: 14 }, {
      max: 24,
      things: [...row([8, 66, 138, 206, 278, 350, 414, 490, 560, 628], -9, 19, 'cap'), ...row([54, 194, 336, 476], -11, 22, 'pine'), ...row(each(9, (i) => 22 + i * 70), -1, 20, 'stone')],
    }],
    fate(d) {
      const { w, h, G } = d;
      red(d, ['#1a0a20', '#3a1230', '#6e1f34', '#b03c2c', '#e8743a', '#ffc05c'], 0, 1.8);
      d.ashes = 0.9;
      d.orb = (g, T) => d.e.drawOrb(g, d.def, T > 0.6 ? { color: '#ffb48c', halo: '#a83a34' } : {});
      const hit = closest(d.seen(d.L[2].pieces, 'pine'), w * 0.7) ?? { mid: w * 0.7, h: 20 };
      const x0 = hit.mid;
      const when = (x) => 0.05 + Math.abs(x - x0) / (w * 0.62);
      d.add('near', (g, T) => {
        lightning(g, x0, G - hit.h, T + 0.02, 11);
        lightning(g, x0 + 5, G - hit.h, T - 0.34, 23);
        flash(g, w, h, T + 0.02);
        flash(g, w, h, T - 0.34, '#cfe0ff', 0.1);
      });
      d.blast('near', 0.02, x0, G - hit.h + 6, 20);
      // Trees that stand so close have to be planted one by one to fall one by one.
      const wood = (n, step, tall, more, thin, colors) => {
        const layer = d.L[n];
        const shift = d.e.shift(d.art.layers[n].speed);
        layer.shown = false;
        layer.pieces = [];
        for (let x = tall.first; x < 640; x += step) {
          const th = tall.base + ((x * tall.by) % more);
          const half = Math.round(th / 3.1) + 1;
          for (let at = mod(x - shift + 60, 640) - 60; at < w + 50; at += 640) layer.pieces.push(d.alone(at - half, half * 2, th + 6, G, (g) => pine(g, half, th + 6, th, ...colors)));
        }
        layer.pieces.sort((a, b) => a.seed - b.seed);
        scatter(d, layer.pieces, (p, i, r) => {
          p.hot = when(p.mid) + (n ? 0.12 : 0.4) + r * 0.2;
          p.fierce = n ? 8 : 6;
          if (r < thin) topple(p, p.hot + 0.75 + r, { dir: p.mid < x0 ? -1 : 1, root: 4, parts: 3 });
          else crumble(p, p.hot + 1 + r * 0.8, { size: 7, keep: 0.62, span: 1.2, out: 10 });
        });
      };
      wood(0, 15, { first: 6, base: 58, by: 7 }, 34, 0.3, ['#2b7274', '#246468', '#1d5458']);
      wood(1, 23, { first: 0, base: 48, by: 11 }, 36, 0.62, ['#1f6460', '#174f54', '#123e46']);
      for (const p of d.L[2].pieces) {
        const at = when(p.mid);
        if (p.tag === 'stone') {
          split(p, at + 0.75, { lean: 0.42 + d.r() * 0.2 });
          d.dust('near', at + 0.75, p.mid, G, 16, ['#8facb2', '#4c6474']);
          const letter = 'WORDAWORD'[mod(Math.round((p.x + 1 + d.e.shift(0.5) - 22) / 70), 9)];
          d.add('ground', (g, T, t) => {
            const s = T - at - 0.8;
            if (s < 0 || s > 3.6) return;
            const y = p.y + 4 - s * 26 - s * s * 5;
            const x = p.mid - 5 + Math.sin(s * 2.4 + p.mid) * 9;
            if (s > 2.4 && Math.sin(s * 30) > 0) return;
            write(g, letter, x + 1, y + 1, 2, '#1b5046');
            write(g, letter, x, y, 2, Math.sin(t * 9 + p.mid) > 0.4 ? '#ffffff' : '#b8ffd9');
            for (let i = 1; i < 6; i++) rect(g, '#7cffb8', x + 4 + Math.sin(i * 2 + s * 5) * 4, y + 12 + i * 4, 1, 2);
          });
        } else if (p.h > 22) {
          p.hot = at;
          p.fierce = 12;
          topple(p, at + 0.8, { dir: p.mid < x0 ? -1 : 1, root: 4 });
        } else {
          p.hot = at + 0.3;
          crumble(p, at + 0.4, { size: 3, out: 50, up: 90, span: 0.1 });
        }
      }
      for (const p of d.life.near) flee(p, -0.1, { vx: x0 > p.mid ? -70 : 70, vy: -46, hop: 5 });
      for (const p of d.F.pieces) { p.hot = when(p.mid) + 0.2; crumble(p, p.hot + 0.9, { size: 4, keep: 0.5, out: 8 }); }
      campfires(d, 'near', G + 1, each(Math.ceil(w / 70), (i) => [0.9 + i * 0.17, 20 + i * 70 + d.r() * 40, 16 + d.r() * 18, 9 + d.r() * 9]));
      chimneys(d, 'a1', each(Math.ceil(w / 95), (i) => [1 + i * 0.2, 34 + i * 95, G - 26]), { tall: G * 0.62, size: 9 });
      d.add('ground', (g, T, t) => { if (T > 0.7) embers(g, w, h, t, 34); });
      d.cue(0, 'zap', 0.4); d.cue(0.34, 'thunder', 0.2); d.cue(0.5, 'fire'); d.cue(1.15, 'crash', 0.2); d.cue(1.7, 'crash', 0.2); d.cue(2.3, 'thud', 0.14);
    },
  },

  /* Chess: the sun goes dark, the pieces fall like dominoes, and the board drops square by square into the lava. */
  kingdom: {
    crumbs: ['#f3e2bf', '#5c3b76', '#ff9a4c'],
    layers: [{ base: 0 }, { things: [...row([64, 394], 0, 105, 'castle', { base: 15 })] }, { things: row([34, 104, 196, 282, 352, 440, 512, 596], -14, 28, 'piece', { base: 0 }) }],
    fate(d) {
      const { w, h, G, e } = d;
      red(d, ['#120824', '#2a1038', '#561a44', '#9c2a48', '#e85c3c', '#ffb04c'], -0.5, 1.6);
      const [sx, sy, sr] = [d.def.orb.x * w, d.def.orb.y * G, d.def.orb.r];
      d.orb = (g, T, t) => {
        const k = clamp((T + d.lead) / (d.lead + 0.35));
        if (k > 0.9) for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; for (let r = sr; r < sr + 9 + Math.sin(t * 7 + i * 2.3) * 5; r += 2) rect(g, r < sr + 5 ? '#fff6c8' : '#ff9a4c', sx + Math.cos(a) * r, sy + Math.sin(a) * r, 2, 2); }
        else e.drawOrb(g, d.def);
        disc(g, '#1a0c2c', sx + (1 - smooth(k)) * 46, sy - (1 - smooth(k)) * 16, sr + 1);
      };
      // Lava runs down the mountains.
      const peaks = d.spots(row([70, 190, 320, 440, 570], 0, 1), 0.1).map(({ x }) => x - 60);
      const peak = [58, 80, 60, 88, 64];
      d.add('a0', (g, T) => peaks.forEach((x, n) => {
        const tall = peak[n % 5];
        const run = clamp((T - 0.4 - n * 0.15) / 1.8);
        let px = x;
        for (let i = 4; i < tall * run; i++) {
          px += Math.round((hash(n * 90 + i) - 0.44) * 3);
          rect(g, '#d3364a', px - 2, G - tall + i, 4 + i / 14, 1); rect(g, i % 5 ? '#ff8a3c' : '#ffe27a', px - 1, G - tall + i, 2 + i / 22, 1);
        }
      }));
      d.L[1].pieces.forEach((p, i) => {
        const at = 0.35 + (i % 2) * 0.55;
        crumble(p, at, { size: 6, from: p.tag ? 'any' : 'top', span: 1.5, keep: 0.26, out: 26, up: 14 });
        for (let k = 0; k < 3; k++) d.dust('a1', at + 0.5 + k * 0.4, p.mid + (k - 1) * 26, p.foot, 34, ['#c98cae', '#a06a98']);
      });
      const men = d.seen(d.L[2].pieces, 'piece').sort((a, b) => a.mid - b.mid);
      men.forEach((p, i) => {
        topple(p, i * 0.24, { dir: 1, parts: 4 });
        d.dust('near', p.lands, p.mid + p.h * 0.7, G, 24, ['#f3e2bf', '#b99ab0']);
        d.cue(p.lands, 'thud', 0.18);
      });
      for (const p of d.life.sky) if (p.h > 25) { p.hot = 0.1 + d.r() * 0.6; crash(p, p.hot + 0.2, p.mid + 50, G - 10, { time: 1.7, spin: 1.2 }); d.blast('a1', p.lands, p.mid + 50, G - 14, 22); } else flee(p, -0.3, { vx: 120, vy: -20 });
      for (const p of d.F.pieces) topple(p, 0.5 + d.r() * 1.4, { dir: d.r() < 0.5 ? -1 : 1 });
      // The board
      const ox = -mod(e.shift(1), 16);
      const safe = stage.perch ? -99 : e.heroScreenX();
      const tiles = [];
      for (let j = 0; j * 7 < h - G; j++) for (let x = ox; x < w; x += 16) {
        const r = hash(x * 1.7 + j * 13.7);
        const stays = Math.abs(x + 8 - safe) < 20 && j < 4;
        tiles.push({ x, y: j * 7, at: stays || r > 0.8 ? Infinity : 0.45 + r * 2.7 + (j === 0 ? 0.5 : 0) });
      }
      d.floor = (g, T, t) => {
        if (T < 0.4) { d.earth(g, T); return; }
        rect(g, '#c8344a', 0, G, w, h - G);
        for (let i = 0; i < 60; i++) rect(g, ['#ff9a4c', '#e8563c', '#ffcf3f', '#94284c'][i % 4], mod(i * 53 + t * (4 + (i % 5) * 3), w + 40) - 20, G + 2 + ((i * 17) % (h - G)), 8 + (i % 4) * 7, 1 + (i % 2));
        for (const { x, y, at } of tiles) {
          const k = (T - at) / 0.8;
          if (k >= 1) continue;
          if (k <= 0) {
            const bob = at === Infinity && T > 2 ? Math.round(Math.sin(t * 1.4 + x) * 0.8) : 0;
            g.drawImage(d.ground, x, y, 16, 7, x, G + y + bob, 16, 7);
            rect(g, '#3a1c40', x, G + y + 6 + bob, 16, 1);
          } else {
            const s = 1 - k * 0.75;
            const tw = Math.max(1, Math.round(16 * s));
            g.drawImage(d.ground, x, y, 16, 7, x + Math.round((16 - tw) / 2), G + y + Math.round(k * k * 16), tw, Math.max(1, Math.round(7 * s)));
          }
        }
      };
      d.add('ground', (g, T, t) => { if (T > 0.6) embers(g, w, h, t, 30); });
      d.add('near', (g, T, t) => { if (T > 1.2) for (let i = 0; i < 4; i++) { const k = mod(t * 0.45 + i * 0.27, 1); const x = hash(i * 3 + Math.floor(t * 0.45 + i * 0.27)) * w; for (let n = 0; n < 7; n++) rect(g, FIRE[1 + (n % 3)], x + (n - 3) * k * 9, G + 14 - Math.sin(k * Math.PI) * (22 + n * 3), 2, 2); } });
      d.cue(0, 'crash', 0.45); d.cue(0.6, 'crash', 0.25); d.cue(1.5, 'sizzle', 0.2); d.cue(2.2, 'fire');
    },
  },

  /* WikiTrivia: the roof of the museum comes down. Chandeliers, portraits, pillars, and then the old bones. */
  museum: {
    crumbs: ['#f6e4c4', '#6a2f44', '#e8b04c'],
    layers: [{ base: 999 }, { base: 0, things: [...row([140, 300, 460, 620], -16, 33, 'portrait'), ...row([60, 380], -13, 27, 'cloth')] }, {
      base: 0, max: 60,
      things: [...row([96, 306, 516], -4, 28, 'pillar'), ...row([48, 484], -9, 28, 'armour'), ...row([156, 270, 364, 572], -11, 24, 'stand'), ...row([190, 398, 598], -2, 38, 'rope')],
    }],
    life: { mid: { slice: 0 } },
    fate(d) {
      const { w, h, G } = d;
      const wall = d.L[0];
      // The wall falls out in blocks and the night looks in.
      const holes = each(Math.ceil(w / 150) + 1, (i) => [i * 150 + 20 + d.r() * 70, G * (0.12 + d.r() * 0.4), 34 + d.r() * 30, 0.35 + i * 0.4 + d.r() * 0.3]);
      const bricks = [];
      for (let y = 0; y < G - 22; y += 8) for (let x = (y / 8) % 2 ? -6 : 0; x < w; x += 12) {
        for (const [hx, hy, r, at] of holes) {
          const away = Math.hypot(x + 6 - hx, (y + 4 - hy) * 0.9) + hash(x * 3 + y) * 11;
          if (away > r) continue;
          const deep = G - 6 - hash(x + y * 5) * 10 - y;
          bricks.push({ x, y, at: at + away / 42, time: Math.sqrt(deep / 150), deep, vx: (hash(x * 7 + y) - 0.5) * 30 });
          break;
        }
      }
      wall.paint = (g, T) => {
        g.drawImage(wall.rest, -60, 0);
        for (const b of bricks) if (T > b.at) g.drawImage(d.art.sky, Math.max(0, b.x), b.y, 12, 8, Math.max(0, b.x), b.y, 12, 8);
        for (const b of bricks) if (T > b.at) { rect(g, '#381824', b.x, b.y - 1, 12, 1); if (hash(b.x * b.y) > 0.93) rect(g, '#fdf3dc', b.x + 5, b.y + 3, 1, 1); }
        for (const b of bricks) {
          const s = Math.min(T - b.at, b.time);
          if (s > 0) g.drawImage(wall.rest, b.x + 60, b.y, 12, 8, Math.round(b.x + b.vx * s), Math.round(b.y + 150 * s * s), 12, 8);
        }
      };
      for (const p of d.L[1].pieces) {
        if (p.tag === 'portrait') {
          unhook(p, 0.25 + d.r() * 1.3, G - 2, { dir: d.r() < 0.5 ? -1 : 1 });
          d.dust('a1', p.lands, p.mid, G, 20);
          d.cue(p.lands, 'thud', 0.12);
        } else sweep(p, 0.7 + d.r(), { v: 6, lift: 0, spin: 0.4, sink: 42 });
      }
      const lean = [1, -1, 1];
      d.L[2].pieces.forEach((p, i) => {
        if (p.tag === 'pillar') {
          const at = 0.7 + (i % 3) * 0.55;
          if (i % 2) topple(p, at, { dir: lean[i % 3], parts: 5, time: 1 });
          else crumble(p, at, { size: 12, from: 'top', span: 0.7, out: 34, keep: 0.24, heap: 1.6 });
          for (let k = 0; k < 3; k++) d.dust('near', p.lands - 0.3 + k * 0.12, p.mid + (i % 2 ? lean[i % 3] * k * 40 : (k - 1) * 14), G, 34, ['#f6ead8', '#b89c94']);
          d.cue(p.lands - 0.15, 'boom', 0.34);
        } else if (p.tag === 'armour') crumble(p, 1 + d.r() * 0.8, { size: 5, from: 'bottom', span: 0.3, out: 34, up: 30 });
        else topple(p, 0.5 + d.r() * 1.5, { dir: d.r() < 0.5 ? -1 : 1, parts: p.tag === 'stand' ? 3 : 1 });
      });
      // The bones hold out the longest.
      const bones = d.life.mid.filter((p) => p.w > 30);
      for (const p of bones) { crumble(p, 1.5, { size: 5, from: 'left', span: 0.9, out: 16, up: 26, heap: 1.8 }); d.cue(1.55, 'bones'); d.dust('a2', 2.6, p.mid, G, 44, ['#f6e8cc', '#c4a888']); }
      d.life.mid = bones;
      d.life.far = [];
      d.life.near.sort((a, b) => a.mid - b.mid).forEach((p, i) => {
        drop(p, i * 0.42, G - 2, { size: 4 });
        d.cue(p.lands, 'glass', 0.3);
        d.dust('near', p.lands, p.mid, G, 30, ['#ffe9b0', '#e8b04c']);
        d.add('near', (g, T, t) => { if (T > p.lands + 0.1) flames(g, p.mid - 14, G + 1, 28, 11 * Math.min(1, T - p.lands), t, p.mid); });
      });
      hail(d, 'near', each(Math.ceil(w / 34), (i) => [0.3 + d.r() * 2.6, i * 34 + d.r() * 30, 3 + Math.round(d.r() * 6)]), G + 2, ['#8a4a5c', '#5e2f3c', '#381824']);
      d.add('ground', (g, T, t) => {
        if (T > 0) fissures(g, w * 0.5, G + 4, w * 0.6, h - G, clamp(T / 1.4), '#2a1420', 5, 9);
        // Dust trickles from the ceiling the whole time.
        for (let i = 0; i < 9; i++) { const x = hash(i * 7) * w; for (let k = 0; k < 14; k++) { const y = mod(t * 90 + k * 23 + i * 31, G); if (T > -d.lead + i * 0.12) rect(g, k % 2 ? '#d8bca0' : '#a8848c', x + Math.sin(k + y * 0.05) * 2, y, 1, 2); } }
        veil(g, '#8a6470', 0.16 * clamp((T - 0.6) / 1.5) * clamp((7 - T) / 3), w, 0, G);
      });
      for (const p of d.F.pieces) topple(p, 0.3 + d.r(), { dir: d.r() < 0.5 ? -1 : 1 });
      d.cue(0.3, 'crash', 0.3); d.cue(1.9, 'crash', 0.24); d.cue(2.6, 'thud', 0.2);
    },
  },

  /* Globle: a rock from space cracks the globe like an egg, and with it goes the gravity. */
  moon: {
    crumbs: ['#58c7f3', '#4fd17a', '#ffb03c'],
    layers: [{}, {}, { things: [...row([90, 330, 560], -1, 16, 'flag'), ...row([180, 440], -5, 33, 'lander')] }],
    fate(d) {
      const { w, h, G, e } = d;
      const shot = stage.globe?.();
      const home = shot ? { x: shot.x / e.scale, y: shot.y / e.scale, r: shot.r / e.scale } : { x: w * 0.83, y: G * 0.27, r: 20 };
      const { x, y, r } = home;
      const size = Math.ceil(r * 2 + 6);
      const ball = d.canvas(size, size, (g) => {
        if (shot) g.drawImage(shot.c, 0, 0, shot.c.width, shot.c.height, 3, 3, r * 2, r * 2);
        else for (const p of d.life.sky) g.drawImage(p.layer.loose, p.sx, p.sy, p.w, p.h, Math.round(p.x - x + size / 2), Math.round(p.y - y + size / 2), p.w, p.h);
      });
      const shell = cells(ball, x, y, r, shot ? 19 : 11, 5);
      const pops = 0.85;
      const from = [x + r * 3.4, y - r * 3];
      const hit = [x + r * 0.55, y - r * 0.55];
      const planet = d.life.sky;
      d.life.sky = shot ? planet : [];
      d.add('last', (g, T, t) => {
        const s = T - pops;
        if (s < 0) {
          const shake = T > 0 ? 2.4 : 0.6 * d.quake;
          const [px, py] = [x + Math.sin(t * 61) * shake, y + Math.cos(t * 47) * shake];
          g.drawImage(ball, Math.round(px - size / 2), Math.round(py - size / 2));
          if (T > 0) {
            // The cracks run out from where the rock went in.
            g.save();
            g.beginPath();
            g.arc(hit[0], hit[1], Math.max(1, (T / pops) * r * 2.7), 0, TAU);
            g.clip();
            g.drawImage(shell.cracks, Math.round(px - size / 2), Math.round(py - size / 2));
            if (Math.sin(t * 40) > 0.2) g.drawImage(shell.cracks, Math.round(px - size / 2) + 1, Math.round(py - size / 2));
            g.restore();
          } else {
            const k = clamp((T + d.lead) / d.lead) ** 2;
            const [rx, ry] = [lerp(from[0], hit[0], k), lerp(from[1], hit[1], k)];
            for (let i = 14; i > 0; i--) disc(g, i < 4 ? FIRE[0] : i < 8 ? FIRE[1] : i < 11 ? FIRE[2] : FIRE[3], rx + i * r * 0.1, ry - i * r * 0.085, Math.max(1, Math.round((15 - i) * 0.055 * r * 0.5)));
            disc(g, INK, rx, ry, Math.round(r * 0.24) + 1); disc(g, '#8a6a64', rx, ry, Math.round(r * 0.24)); disc(g, '#5c4448', rx + 2, ry + 1, Math.round(r * 0.12));
          }
          boom(g, hit[0], hit[1], T, r * 0.55);
          return;
        }
        // Out of the middle of it: light, a ring that races away, and what is left of the core.
        if (s < 1.1) {
          const k = s / 1.1;
          const ring = r * (0.6 + 5.5 * (1 - (1 - k) ** 2));
          for (let i = 0; i < 260; i++) { const a = (i / 260) * TAU; if (bayer(i, Math.round(k * 9)) > 1 - k * 0.8) continue; rect(g, i % 3 ? '#ffe27a' : '#ffffff', x + Math.cos(a) * ring, y + Math.sin(a) * ring * 0.3, 3, 2); }
        }
        const core = r * (s < 0.12 ? 1.5 : 0.24 + 0.75 * Math.exp(-s * 2.4)) + Math.sin(t * 6) * 0.8;
        disc(g, '#d3364a', x, y, Math.round(core * 1.2)); disc(g, '#ff8a3c', x, y, Math.round(core)); disc(g, '#ffe27a', x, y, Math.round(core * 0.72)); if (s < 0.5) disc(g, '#ffffff', x, y, Math.round(core * 0.5));
        shell.draw(g, s, t, r * 1.25);
        for (let i = 0; i < 40; i++) {
          const a = hash(i) * TAU;
          const far2 = r * (0.8 + hash(i * 3) * 2.6) * (1 - Math.exp(-s * (0.9 + hash(i * 5))));
          rect(g, ['#4fd17a', '#58c7f3', '#c98f55', '#ffcf3f'][i % 4], x + Math.cos(a + s * 0.05) * far2, y + Math.sin(a + s * 0.05) * far2 * 0.8, 1 + (i % 3), 1 + (i % 2));
        }
        flash(g, w, h, s, '#ffffff', 0.22);
      });
      // Nothing weighs anything any more.
      for (const p of [...d.L[2].pieces, ...d.life.near, ...d.F.pieces]) drift(p, pops + d.r() * 0.9, { vx: (p.mid - x) * 0.03, rise: 30 + d.r() * G * 0.4, spin: (d.r() - 0.5) * 1.6 });
      for (const p of d.life.mid) flee(p, -0.2, { vx: -150, vy: -60, hop: 0 });
      if (shot) for (const p of planet) drift(p, 1.6, { vx: 3, rise: 10, spin: 0.3 });
      const safe = e.heroScreenX();
      const slabs = [];
      for (let at = -8; at < w;) {
        const wide2 = 22 + Math.round(d.r() * 26);
        const hero = !stage.perch && safe > at - 6 && safe < at + wide2 + 6;
        slabs.push({ x: at, w: wide2, rise: hero ? 0 : (d.r() - 0.25) * 22, deep: 13 + d.r() * 18, at: pops + 0.1 + Math.abs(at - x) / 420, p: d.r() * 6 });
        at += wide2;
      }
      const lift = (s, T, t) => (T < s.at ? 0 : -s.rise * (1 - Math.exp((s.at - T) * 1.3)) + (s.rise ? Math.sin(t * 0.7 + s.p) * 1.6 : 0) * clamp(T - s.at));
      d.L.slice(0, 2).forEach((layer, n) => {
        layer.paint = (g, T, t) => {
          for (const s of slabs) g.drawImage(layer.rest, s.x + 60, 0, s.w, G, s.x, Math.round(lift(s, T - 0.3 - n * 0.2, t + n * 2) * (0.5 + n * 0.3)), s.w, G);
        };
      });
      d.L[2].paint = (g, T, t) => { for (const s of slabs) g.drawImage(d.L[2].rest, s.x + 60, 0, s.w, G, s.x, Math.round(lift(s, T, t)), s.w, G); };
      d.floor = (g, T, t) => {
        if (T < pops) { d.earth(g, T); if (T > 0) fissures(g, w * 0.5, G + 2, w * 0.7, h - G, T / pops, '#3a4468', 3, 11); return; }
        rect(g, '#0a0f2a', 0, G + 2, w, h - G);
        for (let i = 0; i < 40; i++) if (Math.sin(t * 1.7 + i) > -0.5) rect(g, i % 5 ? '#a9bbea' : '#ffffff', hash(i) * w, G + 4 + hash(i * 3) * (h - G), 1, 1);
        for (const s of slabs) {
          const k = clamp((T - s.at) / 1.1);
          const y0 = G + Math.round(lift(s, T, t));
          for (let i = 0; i < s.w; i += 3) {
            const edge = 1 - Math.abs((i / s.w) * 2 - 1) ** 2.4;
            const deep = Math.round(lerp(h - G + 20, s.deep * (0.45 + edge * 0.7) + hash(i + s.x) * 5, smooth(k)));
            const part = Math.min(3, s.w - i);
            g.drawImage(d.ground, s.x + i, 0, part, Math.min(deep, h - G), s.x + i, y0, part, Math.min(deep, h - G));
            if (k > 0.3) rect(g, '#5a6694', s.x + i, y0 + deep - 3, part, 3);
          }
        }
      };
      const rain = each(7, (i) => [1.2 + i * 0.5 + d.r() * 0.3, d.r() * w, G * (0.3 + d.r() * 0.6)]);
      d.add('near', (g, T, t) => {
        for (const [at, rx, ry] of rain) {
          const s = T - at;
          if (s > 0 && s < 0.4) for (let i = 0; i < 9; i++) rect(g, FIRE[i >> 2], lerp(rx + 150, rx, s / 0.4) + i * 4, lerp(ry - 130, ry, s / 0.4) - i * 3.5, 3, 2);
          boom(g, rx, ry, s - 0.4, 13);
        }
        if (T > 3) for (let i = 0; i < 2; i++) { const k = mod(t * 0.4 + i * 0.5, 1); if (k < 0.3) for (let n = 0; n < 12; n++) rect(g, n < 3 ? '#ffffff' : '#8fa8ea', w * (1.1 - hash(i) * 0.4) - k * 420 + n * 2, G * hash(i * 4) * 0.5 + k * 190 - n, 2, 1); }
      });
      d.cue(-d.lead * 0.7, 'fallin'); d.cue(0, 'crash', 0.4); d.cue(0.4, 'glass', 0.3); d.cue(pops, 'planet', 0.75); d.cue(1.9, 'thud', 0.12); d.cue(2.9, 'thud', 0.12);
    },
  },

  /* Ancient world: a sandstorm wears the pyramids down and buries the temples. */
  ancient: {
    crumbs: ['#f7d489', '#e0ae62', '#a97238'],
    layers: [{}, { reach: 60, things: [...row([90], -78, 156, 'pyramid', { base: 19 }), ...row([340], -93, 186, 'pyramid', { base: 19 }), ...row([560], -70, 140, 'pyramid', { base: 19 }), ...row([432], 0, 48, 'pyramid', { base: 19 })] }, { reach: 40, max: 74, things: [...row([30], -4, 60, 'temple'), ...row([250], -4, 74, 'temple'), ...row([470], -4, 53, 'temple')] }],
    fate(d) {
      const { w, h, G } = d;
      red(d, ['#5c3c2c', '#80542f', '#a8733a', '#c8904c', '#dcac64', '#ecc680'], -0.3, 1.2, { color: '#f4dca0', halo: '#b8843f' });
      const wind = storm(d, { time: 1.7, tall: 0.92, light: '#f7dc9c', body: '#dcaa62', dark: '#a87440', leave: 0.26 });
      for (const p of d.L[1].pieces) {
        const at = wind.when(p.x) + 0.1;
        if (p.tag) crumble(p, at, { size: 6, from: 'top', span: 1.7, keep: 0.34, wind: 34, out: 14, up: 20 });
        else whirl(p, at, (T) => wind.front(T) - 10, { time: 1 });
      }
      for (const p of d.L[2].pieces) {
        const at = wind.when(p.x);
        if (p.tag) { crumble(p, at + 0.1, { size: 5, from: 'left', span: 0.9, keep: 0.34, wind: 60, out: 18, up: 26 }); d.dust('a2', at + 0.5, p.mid, G, 36, ['#f7dc9c', '#c89454']); d.cue(at + 0.4, 'crash', 0.24); }
        else sweep(p, at, { v: 190, lift: 60, spin: 5 });
      }
      for (const p of d.life.mid) sweep(p, wind.when(p.x), { v: 150, lift: 26, spin: 2 });
      for (const p of d.life.near) flee(p, -0.45, { vx: 150, hop: 5 });
      for (const p of d.life.sky) flee(p, -0.4, { vx: 140, vy: -10, hop: 0 });
      for (const p of d.F.pieces) sweep(p, wind.when(p.x) + 0.05, { v: 170, lift: 22, spin: 6 });
      d.add('near', (g, T, t) => {
        const k = smooth(clamp((T - 0.7) / 2.2));
        if (!k) return;
        mound(g, w, G + 26 * (1 - k), 24, '#cf9850', 1.7);
        mound(g, w, G + 22 * (1 - k), 13, '#e6ba70', 4.2, 1.6);
        for (let i = 0; i < 26; i++) rect(g, '#fff1c4', mod(i * 71 + t * (150 + (i % 5) * 40), w + 60) - 30, G * (0.3 + hash(i) * 0.75), 12 + (i % 4) * 6, 1);
      });
      d.add('ground', (g, T) => { if (T > 1) { rect(g, '#e6ba70', 0, G, w, Math.round(clamp((T - 1) / 1.2) * 16)); veil(g, '#dcaa62', 0.2 * clamp((T - 0.5) / 1), w, 0, h); } });
      d.cue(-d.lead + 0.05, 'wind'); d.cue(0, 'crash', 0.4); d.cue(1.3, 'wind', 0.2);
    },
  },

  /* Roman Empire: the aqueduct breaks arch by arch, the columns knock each other over, and the city burns. */
  rome: {
    crumbs: ['#f2dcb0', '#c49c68', '#ff8a3c'],
    layers: [{ base: 26, max: 20 }, { reach: 50, max: 60, things: [...row([40, 402], -1, 130, 'arena', { base: 6 }), ...row([208, 560], -3, 58, 'arch', { base: 6 }), ...row([296], -4, 81, 'temple', { base: 6 })] }, {
      things: [...row([30, 52, 74, 268, 292, 430, 452, 474, 586], -3, 14, 'column', { base: 0 }), ...row([130, 342, 526], -8, 18, 'standard', { base: 0 })],
    }],
    life: { mid: { slice: 12 } },
    fate(d) {
      const { w, h, G } = d;
      red(d, ['#1c1030', '#4a1a38', '#8c2c34', '#cc5030', '#f48c3c', '#ffd06c'], 0, 1.6);
      d.ashes = 1.4;
      for (const p of d.L[0].pieces) {
        const at = 0.1 + p.mid / (w * 0.62);
        crumble(p, at, { size: 6, from: 'top', span: 0.5, out: 12, floor: G - 14 });
        d.add('b1', (g, T, t) => { // the water it carried
          const s = T - at;
          if (s < 0 || s > 2.6 || p.seed % 2) return;
          for (let i = 0; i < 22; i++) { const k = i / 21; if (k * 0.5 < s) rect(g, i % 3 ? '#8fdcf0' : '#ffffff', p.mid - 3 + Math.sin(t * 12 + i) * 1.5, G - 44 + k * 34, 5 * clamp(2.6 - s), 2); }
        });
      }
      d.L[1].pieces.forEach((p) => {
        const at = 0.3 + clamp(p.mid / w) * 1.3;
        if (p.tag === 'arena') { crumble(p, at, { size: 7, from: 'right', span: 1.5, keep: 0.62, out: 20, up: 10 }); p.hot = at + 0.6; for (let k = 0; k < 4; k++) d.dust('a1', at + 0.5 + k * 0.35, p.x + p.w * (0.85 - k * 0.22), G - 4, 30, ['#f2dcb0', '#b08a5c']); d.cue(at + 0.7, 'crash', 0.3); }
        else if (p.tag) { p.hot = at; crumble(p, at + 0.5, { size: 6, from: 'any', span: 1, keep: 0.5 }); d.dust('a1', at + 1.2, p.mid, G - 4, 34, ['#f2dcb0', '#b08a5c']); }
        else { p.hot = at - 0.1; topple(p, at + 0.8, { dir: d.r() < 0.5 ? -1 : 1, root: 3 }); }
      });
      d.seen(d.L[2].pieces).sort((a, b) => a.mid - b.mid).forEach((p) => {
        const at = 0.05 + clamp(p.mid / w) * 1.7;
        if (p.tag === 'column') { topple(p, at, { dir: 1, parts: 4 }); d.dust('near', p.lands, p.mid + p.h * 0.7, G, 18, ['#f6e8cc', '#c8a878']); d.cue(p.lands, 'thud', 0.16); }
        else { p.hot = at; p.fierce = 11; topple(p, at + 0.7 + d.r() * 0.5, { dir: 1, root: 3 }); }
      });
      d.life.mid.forEach((p, i) => flee(p, -0.3 + (i % 5) * 0.05, { vx: 105 + (i % 4) * 16, hop: 6 }));
      for (const p of d.life.sky) flee(p, -0.4, { vx: 130, vy: -14, hop: 0 });
      for (const p of d.F.pieces) topple(p, 0.4 + d.r() * 1.3, { dir: d.r() < 0.5 ? -1 : 1 });
      campfires(d, 'a1', G - 3, each(Math.ceil(w / 56), (i) => [0.7 + i * 0.13, 18 + i * 56 + d.r() * 24, 22 + d.r() * 20, 14 + d.r() * 13]));
      chimneys(d, 'a0', each(Math.ceil(w / 100), (i) => [0.9 + i * 0.2, 30 + i * 100, G - 24]), { tall: G * 0.7, size: 10 });
      d.add('ground', (g, T, t) => { if (T > 0.6) embers(g, w, h, t, 36); });
      d.cue(0, 'crash', 0.4); d.cue(0.6, 'fire'); d.cue(1.3, 'splash', 0.14);
    },
  },

  /* Silk Road: a whirlwind walks through the camp and takes the tents with it. */
  silk: {
    crumbs: ['#f0bc78', '#d9574f', '#a86a50'],
    layers: [{ base: 18, max: 18 }, { reach: 60, things: [...row([70, 300, 556], -26, 52, 'pagoda', { base: 11 }), ...row([164, 420], -11, 80, 'dome', { base: 11 })] }, { things: [...row([18, 196, 228, 398, 520], -3, 34, 'yurt', { base: 3 }), ...row([150, 290, 452], -1, 14, 'lamp', { base: 0 })] }],
    fate(d) {
      const { w, h, G } = d;
      red(d, ['#4a3040', '#7c4c44', '#a86c48', '#cc9058', '#e0ac6c', '#f0c888'], -0.3, 1.4);
      const axis = (T) => (T < 0 ? w * 1.1 : lerp(w * 1.1, w * 0.16, smooth(clamp(T / 3.4)))) + Math.sin(T * 1.7) * 12 + (T > 3.4 ? Math.sin((T - 3.4) * 0.4) * w * 0.1 : 0);
      const when = (x) => { for (let T = 0; T < 3.4; T += 0.05) if (axis(T) <= x + 20) return T; return 3.3; };
      d.add('near', (g, T, t) => {
        if (T < 0) return;
        const x = axis(T);
        const calm = T > 4.5 ? 0.75 : 1;
        for (let y = 0; y < G + 2; y += 2) {
          const k = 1 - y / G; // 1 at the top
          const half = (4 + k ** 1.5 * 44 * calm) * (0.88 + 0.12 * Math.sin(y * 0.3 - t * 14));
          const cx = x + Math.sin(y * 0.045 - t * 2.6) * 12 * (0.3 + k) + k * 16;
          const stripe = mod(Math.floor(y / 5 + t * 9), 4);
          rect(g, ['#9a6444', '#7c4c3a', '#b47c50', '#6c4034'][stripe], cx - half, y, half * 2, 2);
          rect(g, '#e8bc80', cx - half + mod(t * 80 + y * 3, half * 2) * 0.8, y, half * 0.3, 1);
          rect(g, '#54302c', cx + half * 0.45, y, half * 0.55, 1);
        }
        for (let i = 0; i < 34; i++) {
          const k = mod(t * 0.4 + hash(i), 1);
          const a = t * 8 + i;
          rect(g, ['#8a5a44', '#f6ead8', '#d9574f', '#6a3f4c'][i % 4], x + Math.cos(a) * (12 + k * 60) + k * 16, G - k * G * 0.95, 2 + (Math.sin(a) > 0 ? 1 : 0), 2);
        }
        cloud(g, each(13, (i) => [x + Math.sin(t * 9 + i * 2) * 26, G - 2 - (i % 3) * 4, 5 + (i % 4)]), ['#ecc592', '#d6a26c', '#a87450']);
      });
      for (const p of d.L[2].pieces) whirl(p, when(p.mid) - 0.1 + d.r() * 0.15, axis, { time: 1.7 });
      for (const p of d.L[1].pieces) {
        const at = when(p.mid) + 0.1;
        if (p.tag === 'pagoda') { pancake(p, at, { floors: 6, step: 0.17, keep: 1.2 }); d.cue(at + 0.2, 'crash', 0.24); d.dust('a1', p.lands, p.mid, G - 8, 44, ['#e8c090', '#b87c58']); } else { crumble(p, at, { size: 6, from: 'right', span: 1.1, keep: 0.26, wind: -20, up: 40, out: 24 }); d.cue(at + 0.5, 'crash', 0.2); }
      }
      for (const p of d.L[0].pieces) crumble(p, when(p.mid) + 0.35, { size: 5, from: 'top', span: 0.5, out: 22, up: 30, wind: -14, keep: 0.2 });
      for (const p of d.life.sky) if (p.w > 40) flee(p, 0, { vx: -160, vy: -60, hop: 12 }); else whirl(p, when(p.mid) - 0.3 + d.r() * 0.3, axis, { time: 1.4 });
      for (const p of d.F.pieces) sweep(p, when(p.mid) + 0.1, { v: -150, lift: 60, spin: 6 });
      d.add('ground', (g, T, t) => {
        for (let i = 0; i < 24; i++) if (T > 0) rect(g, '#f6d8a4', w + 30 - mod(i * 71 + t * (160 + (i % 5) * 40), w + 60), G * (0.35 + hash(i) * 0.9), 10 + (i % 4) * 6, 1);
        veil(g, '#c88e5c', 0.16 * clamp(T / 1.5), w, 0, h);
      });
      d.cue(-d.lead + 0.05, 'wind'); d.cue(0, 'wind', 0.3); d.cue(1.4, 'wind', 0.14); d.cue(2.6, 'wind');
    },
  },

  /* Viking Age: the World Serpent comes up out of the fjord. Ragnarök, more or less. */
  viking: {
    crumbs: ['#f4fbff', '#2f8c86', '#7a5648'],
    layers: [{}, { max: 14 }, { reach: 30, things: [...row([24, 344], -5, 66, 'hall', { base: 3 }), ...row([158, 286, 500], -1, 20, 'stone')] }],
    live: ['sky'],
    fate(d) {
      const { w, h, G } = d;
      red(d, ['#1a0a24', '#34103a', '#5c1a4c', '#8c2c54', '#c04c58', '#f08c6c'], 0.1, 1.6);
      const sea = G - 26;
      const x0 = w * 0.64;
      const x1 = w * 0.36;
      const strike = 1.45;
      const head = (T) => {
        if (T < 0.75) { const k = 1 - (1 - clamp(T / 0.75)) ** 2; return [x0 - 10 * k, lerp(sea + 26, G * 0.24, k), 3]; }
        if (T < strike) { const k = smooth((T - 0.75) / (strike - 0.75)); return [x0 - 10 + 34 * k, G * 0.24 - 10 * k, 3 + k * 8]; }
        const k = clamp((T - strike) / 0.2) ** 2;
        if (T < strike + 0.75) return [lerp(x0 + 24, x1, k), lerp(G * 0.24 - 10, G - 12, k), k < 1 ? 11 : 2];
        const back = smooth(clamp((T - strike - 0.75) / 1.3));
        return [lerp(x1, x0 - 26, back) + Math.sin(T) * 4 * back, lerp(G - 12, G * 0.36, back) + Math.sin(T * 1.3) * 5 * back, back < 1 ? 2 : 3 + Math.max(0, Math.sin(T * 0.9)) * 7];
      };
      d.add('a0', (g, T, t) => { // coils in the water, and the wash around them
        if (T < 0) return;
        for (let i = 0; i < 3; i++) {
          const up = Math.sin(t * 0.9 + i * 1.9) * 7 + 5;
          const cx = x0 + 52 + i * 44;
          for (let a = 0; a <= 12; a++) { const b = (a / 12) * Math.PI; disc(g, a % 2 ? '#2f8c86' : '#277a78', cx + Math.cos(b) * 17, Math.min(sea + 5, sea + 9 - Math.sin(b) * (14 + up)), 5); }
          rect(g, '#a8f0dc', cx - 26, sea + 8, 52, 2); rect(g, '#1c4a68', cx - 26, sea + 10, 52, 9);
        }
      });
      d.add('b2', (g, T, t) => {
        if (T < 0) return;
        const [hx, hy, open] = head(T);
        serpent(g, x0 + 22, sea + 14, hx, hy, -1, Math.round(open), t);
        for (let i = 0; i < 26; i++) { // the splash as it breaks through
          const s = T - hash(i) * 0.25;
          if (s > 0 && s < 1.2) rect(g, i % 3 ? '#a8f0dc' : '#ffffff', x0 + 14 + (hash(i * 3) - 0.5) * 110 * s, sea + 8 - (60 + hash(i * 7) * 90) * s + 130 * s * s, 2, 3);
        }
        for (let i = 0; i < 7; i++) rect(g, '#e8fff8', x0 - 4 + i * 8 + Math.sin(t * 5 + i) * 2, sea + 13 + (i % 2), 7, 2);
      });
      const blow = strike + 0.2;
      d.blast('near', blow, x1, G - 6, 30, ['#ffffff', '#dcebf8', '#8fb0cc']);
      for (let i = -2; i <= 2; i++) d.dust('near', blow + Math.abs(i) * 0.1, x1 + i * 40, G, 40, ['#ffffff', '#c8dcec']);
      d.add('near', (g, T) => fissures(g, x1, G - 1, w * 0.3, 6, clamp((T - blow) / 0.5), '#4a6a90', 9, 9));
      d.add('ground', (g, T) => { if (T > blow) fissures(g, x1, G + 2, w * 0.7, h - G, clamp((T - blow) / 0.8), '#3a5a80', 9, 13); });
      for (const p of [...d.L[2].pieces, ...d.L[1].pieces]) {
        const at = blow + Math.abs(p.mid - x1) / 330;
        const dir = p.mid < x1 ? -1 : 1;
        if (p.tag === 'hall') { p.hot = at + 0.5; crumble(p, at, { size: 5, from: dir > 0 ? 'left' : 'right', span: 0.6, out: 60, up: 90, wind: dir * 20, keep: 0.22 }); d.cue(at + 0.2, 'crash', 0.2); } else if (p.tag === 'stone') split(p, at);
        else if (far(p, x1) < 50) hurl(p, at, { vx: dir * (40 + d.r() * 50), vy: -150 - d.r() * 60, spin: dir * 5 });
        else topple(p, at, { dir, root: 4 });
      }
      d.life.mid.forEach((p, i) => { hurl(p, 0.12 + i * 0.16, { vx: p.mid < x0 ? -46 : 46, vy: -150, spin: p.mid < x0 ? -2.6 : 2.6, floor: sea + 22 }); d.cue(p.lands, 'splash', 0.14); });
      for (const p of d.F.pieces) hurl(p, blow + 0.1 + d.r() * 0.3, { vx: (p.mid - x1) * 0.25, vy: -70 - d.r() * 60, spin: 4, floor: 50 });
      // The mountains let go of their snow.
      const slides = each(Math.ceil(w / 11), (i) => [i * 11 + d.r() * 12, blow + 0.35 + d.r() * 1.2, 16 + d.r() * 40]);
      d.add('a0', (g, T) => {
        const balls = [];
        for (const [x, at, high] of slides) {
          const s = T - at;
          if (s <= 0 || s > 1.6) continue;
          for (let k = 0; k < 6; k++) {
            const y = sea - high + s * s * 44 - k * 3.2 * Math.min(1, s * 2);
            if (y < sea + 4) balls.push([x + Math.sin(k * 2.2 + high) * (1 + s * 7), y, (1.5 + Math.min(1, s * 1.8) * 4.5 - k * 0.5) * (1 - Math.max(0, s - 1.1) * 1.6)]);
          }
        }
        cloud(g, balls, ['#ffffff', '#e2effa', '#a9c4dc']);
      });
      d.add('near', (g, T) => { const k = smooth(clamp((T - blow - 0.7) / 1.8)); if (k) { mound(g, w, G + 20 * (1 - k), 13, '#c8dcec', 2.4); mound(g, w, G + 16 * (1 - k), 7, '#f4fbff', 5.1, 1.7); } });
      campfires(d, 'near', G - 5, each(Math.ceil(w / 120), (i) => [blow + 0.6 + i * 0.2, 40 + i * 120 + d.r() * 30, 20, 13]));
      d.cue(0, 'splash', 0.4); d.cue(0.7, 'roar', 0.3); d.cue(blow, 'boom', 0.65); d.cue(blow + 0.6, 'crash', 0.2); d.cue(4.4, 'roar', 0.1);
    },
  },

  /* Middle Ages: the dragon that always flew past has had enough. */
  medieval: {
    crumbs: ['#a9b0c4', '#c4583f', '#ff8a3c'],
    layers: [{}, { reach: 60, things: row([54, 374], -1, 108, 'castle', { base: 9 }) }, { max: 24, things: [...row([230, 254, 560], -3, 24, 'cottage'), ...row([300, 596], -16, 33, 'mill')] }],
    fate(d) {
      const { w, h, G } = d;
      red(d, ['#1c1030', '#40183c', '#7c2838', '#b84830', '#e8803c', '#ffc468'], 0.2, 1.8);
      d.ashes = 1.2;
      d.life.sky = d.life.sky.filter((p) => p.w < 24); // the birds; the dragon is on its way
      for (const p of d.life.sky) flee(p, -0.5, { vx: 150, vy: -18, hop: 0 });
      const v = (w + 190) / 1.9;
      const place = (T) => [w + 70 - (T + 0.25) * v, G * 0.34 + Math.sin(T * 2.4) * 8];
      const when = (x) => (w + 70 - 74 - x) / v - 0.25 + 0.08;
      d.add('near', (g, T, t) => {
        const [x, y] = place(T);
        if (T > -0.3 && x > -170) {
          if (T > -0.05 && x > 0) {
            const reach = G + 4 - y;
            for (let i = 0; i < 46; i++) {
              const k = mod(t * 2.6 + i / 46, 1);
              const spread = Math.sin(i * 2.4 + t * 20) * k * 15;
              disc(g, k < 0.3 ? FIRE[0] : k < 0.6 ? FIRE[1] : k < 0.85 ? FIRE[2] : FIRE[3], x - 22 - k * 54 + spread * 0.6, y + 6 + k * reach + spread * 0.3, Math.round(1 + k * 7));
            }
          }
          wyrm(g, x, y, t, -1, 5);
        } else if (T > 3) { // and it comes back to look at its work
          const k = mod((T - 3) / 9, 1);
          wyrm(g, lerp(-160, w + 190, k), G * 0.2 + Math.sin(T * 1.1) * 9, t, 1, 0);
        }
      });
      for (const p of d.L[2].pieces) {
        const at = when(p.mid);
        p.hot = at;
        p.fierce = 13;
        if (p.tag === 'cottage') crumble(p, at + 0.7, { size: 4, from: 'top', span: 0.8, keep: 0.24 });
        else if (p.tag === 'mill') { crumble(p, at + 0.8, { size: 5, from: 'top', span: 0.7, keep: 0.4, out: 40, up: 40 }); d.dust('a2', at + 1.4, p.mid, G, 30, ['#f0e4cc', '#a8968c']); } else topple(p, at + 0.7 + d.r() * 0.6, { dir: -1, root: 4 });
      }
      for (const p of d.L[1].pieces) {
        const at = when(p.mid) + 0.15;
        p.hot = at;
        p.fierce = 15;
        crumble(p, at + 0.6, { size: 6, from: 'any', span: 1.4, keep: 0.3, out: 24, up: 14 });
        for (let k = 0; k < 3; k++) { d.dust('a1', at + 1 + k * 0.35, p.mid + (k - 1) * 30, G - 6, 34, ['#c8c8d0', '#7c84a0']); d.blast('a1', at + k * 0.18, p.mid + (1 - k) * 30, G - 34 - k * 6, 17); }
        d.cue(at + 1.1, 'crash', 0.34);
      }
      for (const p of d.F.pieces) { p.hot = when(p.mid) + 0.1; crumble(p, p.hot + 0.7, { size: 4, keep: 0.5 }); }
      campfires(d, 'near', G + 1, each(Math.ceil(w / 52), (i) => [when(i * 52 + 20) + 0.1, 20 + i * 52 + d.r() * 20, 22 + d.r() * 18, 12 + d.r() * 10]));
      chimneys(d, 'a1', each(Math.ceil(w / 90), (i) => [when(i * 90 + 30) + 0.5, 30 + i * 90, G - 20]), { tall: G * 0.66, size: 10 });
      d.add('ground', (g, T, t) => { if (T > 0.3) embers(g, w, h, t, 36); });
      d.cue(-d.lead + 0.05, 'roar', 0.15); d.cue(0, 'fire', 0.4); d.cue(0.8, 'fire', 0.16); d.cue(3.4, 'roar');
    },
  },

  /* Age of Sail: the sea draws back, and returns as one wave. */
  sail: {
    crumbs: ['#dff6ff', '#8fe0f0', '#d9694a'],
    layers: [{}, { base: 0, things: row([70, 250, 420, 560], -5, 36, 'ship') }, { base: 0, max: 26, things: [...row([106, 460], -1, 82, 'duomo')] }],
    fate(d) {
      const { w, h, G } = d;
      red(d, ['#14202c', '#1f3848', '#2f5668', '#4c7c84', '#7ca49c', '#b4c8b0'], -0.6, 1.2, { color: '#a8c4bc', halo: '#4c7c84' });
      d.wet = (T) => clamp((T - 1.3) / 0.8);
      d.rain = true;
      const time = 2;
      const v = (w + 160) / time;
      const front = (T) => w + 40 - T * v;
      const crest = G * 0.8;
      const level = 15;
      const top = (x, T, t) => {
        const k = x - front(T);
        if (k < 0) return 0;
        const swell = Math.sin(x * 0.05 + t * 2.4) * 2 + Math.sin(x * 0.021 - t * 1.5) * 3;
        return (k < 16 ? crest * smooth(k / 16) : lerp(crest, level, smooth(clamp((k - 16) / (w * 0.62))))) + swell;
      };
      const when = (x) => (w + 40 - x) / v;
      const wave = (g, T, t) => {
        if (T <= 0) return;
        for (let x = 0; x < w; x += 2) {
          const y = Math.round(top(x, T, t));
          if (y < 2) continue;
          const [k, up] = [x - front(T), G - y];
          rect(g, '#1f6a9c', x, up, 2, y + 1);
          rect(g, '#2f8fc0', x, up, 2, Math.max(6, y * 0.55)); rect(g, '#6fc8e4', x, up, 2, Math.max(3, y * 0.2)); rect(g, '#ffffff', x, up, 2, k < 60 ? 4 : 1);
          if (Math.sin(x * 0.4 + t * 7) > 0.3) rect(g, '#a8e4f4', x, up + 6 + mod(x * 7 + t * 30, Math.max(4, y * 0.7)), 2, 2);
        }
        const x = front(T);
        if (x > -40) for (let i = 0; i < 24; i++) { // the lip, curling over
          const k = i / 23;
          disc(g, i % 3 ? '#ffffff' : '#c8f0fc', x + 14 - Math.sin(k * 2.7) * 30 + Math.sin(t * 13 + i) * 2, G - crest + 4 + k * 40 - Math.sin(k * 3) * 7, 7 - Math.round(k * 4));
        }
        for (let i = 0; i < 30; i++) { const s = mod(t * 1.3 + hash(i), 1); if (x > -30) rect(g, '#ffffff', x + 6 - s * 50 * hash(i * 3), G - crest * hash(i * 7) - 18 * Math.sin(s * 3), 2, 2); }
      };
      for (const p of d.L[1].pieces) { // ships ride up the face of it
        const at = when(p.mid) - 0.12;
        p.at = at;
        p.fate = (g, s, T, t) => {
          const x = p.mid - Math.min(s, 1.6) * 40;
          const y = Math.max(16, top(x, T, t)) + 5;
          g.save(); g.translate(Math.round(x), Math.round(G - y)); g.rotate(-Math.sin(Math.min(1, s / 1.5) * Math.PI) * 0.9 + Math.sin(t * 1.7 + p.seed) * 0.12 + (p.seed % 2 ? clamp((s - 1.2) / 1) * 2.6 : 0)); p.body(g, -Math.round(p.w / 2), -p.h + 8, T, t); g.restore();
        };
      }
      d.L[2].pieces.forEach((p, i) => {
        const at = when(p.mid) - 0.04;
        if (p.tag === 'duomo') { crumble(p, at + 0.1, { size: 7, from: 'right', span: 0.9, keep: 0.42, wind: -70, up: 30, out: 20 }); return; }
        if (i % 3) { crumble(p, at, { size: 6, from: 'any', span: 0.25, wind: -90, up: 50, out: 30, keep: 0.12 }); return; }
        p.at = at; // some float away in one piece
        const lean = (d.r() - 0.5) * 1.2;
        p.fate = (g, s, T, t) => {
          const x = p.mid - 70 * (1 - Math.exp(-s)) - s * 1.5;
          g.save(); g.translate(Math.round(x), Math.round(G - Math.max(0, top(x, T, t)) + 6 + Math.sin(t * 1.4 + p.seed) * 2)); g.rotate(lean * Math.min(1, s * 1.4) + Math.sin(t + p.seed) * 0.08); p.body(g, -Math.round(p.w / 2), -Math.round(p.h * 0.72), T, t); g.restore();
        };
      });
      for (const p of d.life.sky) if (p.h > 25) deflate(p, 0.4); else flee(p, -0.6, { vx: -170, vy: -14, hop: 0 });
      d.life.mid = [];
      for (const p of d.F.pieces) sweep(p, when(p.mid) + 0.1, { v: -120, lift: 16, spin: -4 });
      d.add('b2', wave);
      const floats = each(Math.ceil(w / 34), (i) => [i * 34 + d.r() * 22, d.r()]);
      d.add('near', (g, T, t) => { // the flooded streets, in front of what still stands
        if (T <= 0.1) return;
        for (let x = 0; x < w; x += 2) {
          const k = x - front(T) - 20;
          if (k < 0) continue;
          const y = Math.round(Math.min(lerp(crest * 0.62, level - 3, clamp(k / (w * 0.5))), crest * 0.62) + Math.sin(x * 0.06 + t * 2.1) * 2);
          rect(g, '#2f8fc0', x, G - y, 2, y + 2); rect(g, '#dff6ff', x, G - y, 2, k < 40 ? 4 : 1); rect(g, '#6fc8e4', x, G - y + 1, 2, 2);
        }
        for (const [x, r] of floats) {
          if (front(T) > x - 40) continue;
          const y = G - level + 4 + Math.sin(t * 1.6 + x) * 2;
          const px = x + Math.sin(t * 0.3 + r * 6) * 6;
          if (r < 0.35) { rect(g, '#6e4430', px, y, 16, 3); rect(g, '#a8744a', px, y, 16, 1); } else if (r < 0.7) { rect(g, INK, px - 1, y - 5, 10, 9); rect(g, '#a8703f', px, y - 4, 8, 7); rect(g, '#3a4058', px, y - 2, 8, 1); } else for (let k = 0; k < 6; k++) rect(g, '#d9694a', px - k * 2, y - 6 + k, 4 + k * 4, 1);
        }
      });
      d.floor = (g, T, t) => {
        d.earth(g, T);
        const x = Math.max(0, front(T) + 6);
        if (T <= 0) return;
        for (let y = 0; y < h - G; y += 2) {
          const edge = front(T) + 6 - y * 1.1 + Math.sin(y * 0.5 + t * 8) * 4 + Math.sin(y * 0.17 - t * 5) * 7;
          if (edge > w) continue;
          rect(g, '#1f6a9c', Math.max(0, edge), G + y, w - Math.max(0, edge), 2);
          if (edge > -8) { rect(g, '#8fe0f0', edge + 4, G + y, 7, 2); rect(g, '#ffffff', edge - 1, G + y, 6, 2); }
        }
        for (let i = 0; i < 46; i++) { const px = mod(i * 47 - t * (8 + (i % 4) * 5), w + 20) - 10; if (px > x) rect(g, i % 3 ? '#2f8fc0' : '#8fe0f0', px, G + 2 + ((i * 13) % (h - G)), 6 + (i % 5) * 3, 1); }
      };
      d.add('ground', (g, T) => { if (T > 1.6) { lightning(g, w * 0.26, G * 0.6, mod(T - 1.6, 4.4), 5 + Math.floor(T / 4.4)); } });
      d.cue(-d.lead + 0.05, 'wind'); d.cue(0, 'splash', 0.4); d.cue(0.7, 'splash', 0.5); d.cue(1.3, 'crash', 0.4); d.cue(1.7, 'thunder', 0.12); d.cue(2.2, 'splash', 0.16);
    },
  },

  /* Samurai Age: Mount Fuji wakes up. */
  edo: {
    crumbs: ['#ff8a3c', '#4a4468', '#ffb0cc'],
    layers: [{}, { reach: 70, things: [...row([180, 500], -24, 48, 'pagoda', { base: 16 }), ...row([60, 372], -7, 54, 'gate', { base: 8 })] }, { max: 30, things: [...row([262, 556], -1, 70, 'bridge'), ...row([24, 118, 214, 360, 428, 524], -18, 36, 'tree', { base: 3 }), ...row([70, 168, 392, 480], -8, 16, 'lamp', { base: 2 })] }],
    fate(d) {
      const { w, h, G } = d;
      red(d, ['#160a20', '#341230', '#6c1f38', '#ac3830', '#e8703c', '#ffb45c'], 0, 1.4);
      d.ashes = 1.5;
      const x0 = d.spots([{ x: 190, w: 1 }], 0.07).map(({ x }) => x - 60).sort((a, b) => Math.abs(a - w / 2) - Math.abs(b - w / 2))[0] ?? w + 60;
      const y0 = G - 96;
      const streams = each(7, (i) => ({ lean: (i - 3) * 0.52 + (d.r() - 0.5) * 0.3, at: 0.25 + d.r() * 0.7, long: 0.6 + d.r() * 0.4 }));
      d.add('a0', (g, T, t) => {
        if (T < 0) { if (T > -d.lead * 0.7) smoke(g, x0, y0, t, { tall: 34, size: 4, grown: 1, n: 8 }); return; }
        // The top is gone.
        rect(g, '#2a1428', x0 - 13, y0 - 1, 26, 5); rect(g, '#ff8a3c', x0 - 10, y0 + 1, 20, 3); rect(g, '#ffe27a', x0 - 6, y0 + 2, 12, 2);
        for (const { lean, at, long } of streams) {
          const run = clamp((T - at) / 2.4) * 74 * long;
          for (let i = 0; i < run; i++) {
            const k = i / 74;
            const px = x0 + lean * (6 + k ** 1.3 * 74) + Math.sin(i * 0.4 + lean * 9) * 1.5;
            rect(g, '#d3364a', px - 2, y0 + 2 + i, 4 + k * 3, 1); rect(g, mod(i - Math.floor(t * 14), 7) < 2 ? '#ffe27a' : '#ff8a3c', px - 1, y0 + 2 + i, 2 + k * 2, 1);
          }
        }
        const force = T < 2.6 ? 1 : 0.55;
        for (let i = 0; i < 46; i++) {
          const k = mod(t * (0.55 + hash(i) * 0.3) + hash(i * 3), 1);
          if (T < k * 1.4) continue;
          const vx = (hash(i * 7) - 0.5) * 120;
          rect(g, FIRE[Math.min(3, Math.floor(k * 4))], x0 + vx * k, y0 - (150 * k - 190 * k * k) * force * (0.6 + hash(i * 9) * 0.6), i % 3 ? 2 : 3, i % 3 ? 2 : 3);
        }
        const n = Math.round(clamp(y0 / 2.4, 26, 72)); // the longer the way up, the more it takes
        const ash = [];
        for (let i = 0; i < n; i++) { // ash that spreads under the sky
          const k = mod(t * 0.13 + i / n, 1);
          if (k > T * 0.5) continue;
          const up = 1 - (1 - k) ** 2;
          ash.push([x0 + Math.sin(i * 2.4) * (5 + k * k * w * 0.34), y0 - 6 - up * (y0 - 4), 6 + k * 13]);
        }
        cloud(g, ash, SOOT);
      });
      d.blast('a0', 0, x0, y0 - 4, 44);
      d.add('ground', (g, T) => flash(g, w, h, T, '#fff0d0', 0.2));
      // Every building gets a stone from the mountain.
      const seen = [...d.seen(d.L[1].pieces, 'pagoda'), ...d.seen(d.L[1].pieces, 'gate'), ...d.seen(d.L[2].pieces, 'bridge'), ...d.seen(d.L[2].pieces, 'tree')];
      seen.sort((a, b) => far(a, x0) - far(b, x0)).forEach((p, i) => {
        const at = 0.12 + i * 0.17;
        const hit = at + 0.95;
        bomb(d, p.layer === d.L[1] ? 'a1' : 'near', at, [x0, y0], [p.mid, p.foot - p.h * 0.5], { high: 40 + (i % 3) * 22, size: p.tag === 'tree' ? 14 : 20 });
        p.hot = hit;
        p.fierce = 12;
        if (p.tag === 'pagoda') { pancake(p, hit + 0.35, { floors: 6, step: 0.2, keep: 1.2 }); d.dust('a1', p.lands, p.mid, p.foot, 40); } else if (p.tag === 'gate') topple(p, hit + 0.1, { dir: p.mid < x0 ? -1 : 1, parts: 4 });
        else if (p.tag === 'bridge') crumble(p, hit, { size: 5, from: 'any', span: 0.5, out: 30, up: 50 });
        else crumble(p, hit + 1, { size: 5, keep: 0.45, span: 1.2, out: 14 });
      });
      for (const p of [...d.L[1].pieces, ...d.L[2].pieces]) {
        if (p.fate) continue;
        const at = 1 + far(p, x0) / 300;
        if (p.tag === 'lamp') topple(p, at, { dir: p.mid < x0 ? -1 : 1 });
        else { p.hot = at; topple(p, at + 0.8, { dir: p.mid < x0 ? -1 : 1, root: 3 }); }
      }
      for (const p of d.life.sky) flee(p, -0.4, { vx: x0 < w / 2 ? 170 : -170, vy: -12, hop: 0 });
      d.life.mid = [];
      for (const p of d.F.pieces) { p.hot = 1.2 + d.r() * 0.9; crumble(p, p.hot + 0.8, { size: 4, keep: 0.4 }); }
      campfires(d, 'near', G + 1, each(Math.ceil(w / 66), (i) => [1.3 + i * 0.16, 22 + i * 66 + d.r() * 24, 18 + d.r() * 16, 10 + d.r() * 9]));
      d.add('ground', (g, T, t) => { if (T > 0.5) { embers(g, w, h, t, 26, ['#ffb0cc', '#ff8a3c', '#ffcf3f'], 1); embers(g, w, h, t + 40, 34, ['#8a7884', '#5c4a58'], -1); } });
      d.cue(0, 'planet', 0.7); d.cue(0.5, 'fire'); d.cue(2.4, 'crash', 0.24);
    },
  },

  /* Steam Age: too much pressure. One boiler sets off the next. */
  steam: {
    crumbs: ['#8a6a54', '#c97a5a', '#ffb03c'],
    layers: [{ base: 12, max: 24 }, { base: 0, max: 30, things: [...row([190, 460], -4, 24, 'clock'), ...row([78, 104, 338, 366, 560], -5, 11, 'stack')] }, { base: 0, max: 26, things: row([0, 152, 250, 420, 500, 612], 31, 8, 'lamp') }],
    life: { mid: { slice: 32 } },
    fate(d) {
      const { w, h, G, e } = d;
      red(d, ['#1a1420', '#38222c', '#6a3030', '#a84c30', '#e07c38', '#ffb85c'], 0.1, 1.6);
      d.ashes = 0.8;
      const works = d.spots(row([50, 310, 536], 0, 84), 0.28).map(({ x }) => x - 60).filter((x) => x > -80 && x < w + 10).sort((a, b) => a - b);
      const booms = works.flatMap((x, i) => [[i * 0.62, x + 20], [i * 0.62 + 0.24, x + 58]]);
      if (!booms.length) booms.push([0, w * 0.4], [0.5, w * 0.8]);
      booms.forEach(([at, x], i) => {
        d.blast('a1', at, x, G - 16, 40);
        d.blast('near', at + 0.12, x + 14, G - 30, 22);
        d.cue(at, 'boom', 0.45);
        // Cogs roll out of the smoke.
        for (let k = 0; k < 3; k++) {
          const v = (d.r() - 0.5) * 220;
          const up = 130 + d.r() * 70;
          const r = 4 + Math.round(d.r() * 5);
          d.add('ground', (g, T) => {
            const s = T - at - 0.05;
            if (s < 0) return;
            const land = up / 150;
            const q = Math.min(s, land);
            const roll = s > land ? (1 - Math.exp((land - s) * 1.6)) * v * 0.5 : 0;
            const y = G + 6 - r - (up * q - 150 * q * q);
            const px = x + v * q + roll;
            const a = (v * q + roll) / r;
            for (let n = 0; n < 8; n++) rect(g, '#5a4450', px + Math.cos(a + (n / 8) * TAU) * r - 1, y + Math.sin(a + (n / 8) * TAU) * r - 1, 3, 3);
            disc(g, '#5a4450', px, y, r); disc(g, i % 2 ? '#c98f55' : '#8a6a54', px, y, Math.round(r * 0.6)); disc(g, '#3a2c36', px, y, 1);
          });
        }
      });
      const hit = (p) => { const [at, x] = booms.reduce((a, b) => (Math.abs(b[1] - p.mid) < Math.abs(a[1] - p.mid) ? b : a)); return [at + Math.abs(x - p.mid) / 260, Math.sign(p.mid - x) || 1]; };
      for (const p of d.L[1].pieces) {
        const [at, dir] = hit(p);
        p.hot = at + 0.1;
        if (p.tag === 'stack') topple(p, at + 0.2, { dir, parts: 5 });
        else if (p.tag === 'clock') { topple(p, at + 0.7, { dir, parts: 4, time: 1.1 }); d.cue(p.lands, 'clank', 0.4); d.dust('a1', p.lands, p.mid + dir * 60, G, 40); } else crumble(p, at, { size: 6, from: 'any', span: 0.12, out: 120, up: 130, keep: 0.2 });
      }
      for (const p of d.L[2].pieces) {
        const [at, dir] = hit(p);
        if (p.tag === 'lamp') topple(p, at + 0.1, { dir, parts: 2 });
        else { p.hot = at + 0.2; crumble(p, at + 0.8, { size: 5, span: 0.8, keep: 0.3, wind: dir * 10 }); }
      }
      for (const p of d.L[0].pieces) { p.hot = 0.5 + d.r() * 1.4; p.fierce = 6; crumble(p, p.hot + 0.7, { size: 6, keep: 0.5 }); }
      // The train jumps the rails, coach after coach.
      d.life.mid.sort((a, b) => b.mid - a.mid).forEach((p, i) => { const [at] = hit(p); hurl(p, Math.max(0.1, at) + i * 0.1, { vx: 46 + d.r() * 40, vy: -100 - d.r() * 60, spin: (d.r() - 0.4) * 4 }); });
      for (const p of d.life.sky) deflate(p, 0.6 + d.r() * 0.4);
      for (const p of d.F.pieces) hurl(p, hit(p)[0] + 0.1, { vx: (d.r() - 0.5) * 120, vy: -80 - d.r() * 60, spin: 5, floor: 50 });
      d.add('b1', (g, T) => { if (T < 0.15) for (const [speed, x, hh] of d.def.smoke) e.drawSmoke(g, e.onStrip(x, speed), G - hh); });
      d.add('ground', (g, T, t) => { // steam from every crack
        if (T > 0) fissures(g, w * 0.5, G + 3, w * 0.7, h - G, clamp(T / 1.2), '#2a1c24', 4, 9);
        for (let i = 0; i < 6; i++) if (T > 0.5 + i * 0.3) smoke(g, (i + 0.4) * (w / 6), G + 10, t * 2.2, { tall: 40 + hash(i * 5) * 44, size: 6 + hash(i * 3) * 5, lean: hash(i * 7) * 34 - 10, pal: ['#fdf3dc', '#e8d2c4', '#d0b8b0'], seed: i * 0.31 });
        if (T > 0.4) embers(g, w, h, t, 34);
      });
      campfires(d, 'a1', G, booms.map(([at, x]) => [at + 0.4, x, 40, 20]));
      chimneys(d, 'a1', booms.map(([at, x]) => [at + 0.4, x, G - 14]), { tall: G * 0.8, size: 13 });
      d.cue(-d.lead + 0.08, 'steam'); d.cue(1.6, 'clank', 0.2);
    },
  },

  /* Wild West: the ground opens under the railway. */
  canyon: {
    crumbs: ['#ffba74', '#d9774a', '#93443c'],
    layers: [{ reach: 70, base: 0, things: [...row([30, 190, 330, 500], -14, 118, 'mesa', { base: 0 })] }, { base: 0, things: [...row([90], -14, 82, 'mesa'), ...row([270], -14, 62, 'mesa'), ...row([390], -14, 98, 'mesa'), ...row([560], -14, 68, 'mesa')] }, { max: 24 }],
    life: { mid: { slice: 32 } },
    fate(d) {
      const { w, h, G } = d;
      red(d, ['#3a2440', '#6a3448', '#a04c44', '#d0743c', '#f0a04c', '#ffcc7c'], 0, 1.8);
      const x0 = w * 0.55;
      const open = (T) => (T < 0 ? 0 : w * 0.21 * (1 - Math.exp(-T * 1.15)));
      const jag = each(h, (y) => Math.round(Math.sin(y * 0.5) * 3 + (hash(y >> 2) - 0.5) * 9));
      // Down there: walls in layers, and a river of fire far below
      d.add('b2', (g, T, t) => {
        const half = open(T);
        if (half < 1) return;
        const top = G - 6;
        for (let y = top; y < h; y++) {
          const k = (y - top) / (h - top);
          const inset = half * (0.12 + 0.5 * k);
          const band = Math.floor((y + 2) / 6) % 3;
          rect(g, ['#7a3638', '#5c2834', '#6c3038'][band], x0 - half - 9, y, half * 2 + 18, 1);
          rect(g, k > 0.72 ? '#ff8a3c' : k > 0.6 ? '#a8323c' : '#1c0f1c', x0 - half + inset + jag[y % h] * 0.4, y, Math.max(0, (half - inset) * 2), 1);
        }
        for (let i = 0; i < 12; i++) rect(g, '#ffe27a', x0 - half * 0.4 + mod(i * 13 + t * 8, half * 0.8 + 1), h - 3 - (i % 4) * 3, 4, 1);
      });
      const halves = (g, c, y, sy, T, from) => {
        const half = open(T);
        const slip = half * 0.34;
        const tall = c.height;
        if (half < 1) { g.drawImage(c, -from, y); return; }
        for (let r = sy; r < tall; r += 2) {
          const j = jag[r % h];
          const left = Math.round(x0 - half + j);
          const right = Math.round(x0 + half + j);
          // Each side is pushed outwards and keeps its torn edge.
          g.drawImage(c, from + slip, r, left + 2, 2, 0, y + r, left + 2, 2);
          g.drawImage(c, from + right - slip, r, w - right + slip, 2, right, y + r, w - right + slip, 2);
        }
      };
      d.L[2].paint = (g, T) => halves(g, d.L[2].rest, 0, G - 14, T, 60);
      d.floor = (g, T) => {
        halves(g, d.ground, G, 0, T, 0);
        const half = open(T);
        if (half > 1) for (let y = 0; y < h - G; y += 2) { rect(g, '#5c2834', x0 - half + jag[y] - 2, G + y, 4, 2); rect(g, '#ffd09c', x0 + half + jag[y] - 1, G + y, 2, 2); }
        if (T > -0.3) for (const s of [-1, 1]) fissures(g, x0 + s * (half + 6), G + 2, w * 0.34, h - G, clamp((T + 0.3) / 1.4), '#7a3638', s + 5, 7);
      };
      const reach = (x) => { for (let T = 0; T < 4; T += 0.05) if (open(T) > Math.abs(x - x0) - 12) return T; return Infinity; };
      for (const p of d.L[2].pieces) { const at = reach(p.mid); if (at < 4) swallow(p, at, x0 + Math.sign(p.mid - x0) * open(at + 0.5) * 0.7, { time: 0.4 }); else topple(p, 0.9 + d.r() * 1.6, { dir: Math.sign(x0 - p.mid) || 1, parts: 2 }); }
      // The locomotive has no brakes.
      const here = d.seen(d.life.mid).sort((a, b) => Math.abs(a.mid - x0) - Math.abs(b.mid - x0));
      const line = here.length > 2 ? here : d.train(-12).sort((a, b) => b.mid - a.mid);
      line.forEach((p, i) => (here.length > 2 ? swallow(p, 0.25 + i * 0.26, x0 + Math.sign(p.mid - x0 || 1) * 16, { time: 0.5 + Math.abs(p.mid - x0) / 260 }) : swallow(p, -0.2, x0 - w * 0.1, { time: 1.45 + i * 0.2 })));
      d.life.mid = line;
      d.L[1].pieces.forEach((p, i) => {
        const at = 0.4 + i * 0.45;
        if (far(p, x0) < w * 0.2 + p.w / 2) { swallow(p, 0.9, x0, { time: 1.2 }); d.cue(2.1, 'boom', 0.4); d.dust('near', 2.1, x0, G, 60, ['#ffc07a', '#b55a42']); } else { crumble(p, at, { size: 8, from: p.mid < x0 ? 'right' : 'left', span: 1.4, keep: 0.42, out: 22 }); for (let k = 0; k < 3; k++) d.dust('a1', at + 0.6 + k * 0.4, p.mid + (k - 1) * 22, G, 36, ['#ffc07a', '#b55a42']); d.cue(at + 0.7, 'crash', 0.26); }
      });
      d.L[0].pieces.forEach((p) => crumble(p, 1.1 + d.r() * 1.2, { size: 8, from: 'top', span: 1.6, keep: 0.55, out: 12 }));
      for (const p of d.life.sky) if (p.h > 25) deflate(p, 0.7); else flee(p, -0.4, { vx: 150, vy: -14, hop: 0 });
      for (const p of d.F.pieces) hurl(p, Math.min(2.4, 0.3 + far(p, x0) / 160), { vx: (x0 - p.mid) * 0.4, vy: -60, spin: 4, floor: 60 });
      d.add('ground', (g, T, t) => { if (T > 1.2) for (let i = 0; i < 3; i++) smoke(g, x0 + (i - 1) * open(T) * 0.6, h - 6, t, { tall: h * 0.6, size: 9, lean: 8, seed: i * 0.33, pal: ['#a8605c', '#8a4a48', '#5c3038'], grown: clamp((T - 1.2) / 2) }); if (T > 1) embers(g, w, h, t, 18); });
      d.cue(0, 'crash', 0.65); d.cue(0.4, 'whistle'); d.cue(1, 'thud', 0.3); d.cue(2.4, 'boom', 0.24);
    },
  },

  /* Belle Époque: the big wheel breaks loose, and the tower goes over. */
  belle: {
    crumbs: ['#d8b0a0', '#5a4a7c', '#ffcf3f'],
    layers: [{ base: 20, max: 18 }, { base: 29, max: 34, things: row([168], -27, 55, 'tower', { base: 29 }) }, { base: 16, things: [...row([30, 134, 250, 360, 466, 580], -4, 10, 'lamp', { base: 0 }), ...row([82, 412], -3, 19, 'pillar', { base: 0 })] }],
    fate(d) {
      const { w, h, G, e } = d;
      red(d, ['#1a1034', '#38184c', '#6c2454', '#a83c50', '#e8704c', '#ffb468'], 0.1, 1.8);
      const B = G - 29;
      d.life.far = [];
      const wx = e.onStrip(362, 0.26, 90);
      const seen = wx > -WHEEL && wx < w + WHEEL;
      const from = seen ? wx : w + 60;
      const dir = from > w * 0.5 ? -1 : 1;
      const floor = G - WHEEL - 1;
      const loose = 0.25;
      const roll = (T) => { const s = Math.max(0, T - loose - 0.3); return from + dir * (70 * s + 62 * s * s); };
      const when = (x) => { const m = (x - from) * dir; return m < -20 ? Infinity : loose + 0.3 + (-70 + Math.sqrt(4900 + 248 * Math.max(0, m - WHEEL * 0.8))) / 124; };
      d.add('b2', (g, T, t) => {
        const x = roll(T);
        const s = clamp((T - loose) / 0.3);
        const y = lerp(G - 70, floor, s * s) - Math.abs(Math.sin((x - from) * 0.05)) * 7 * (s === 1 ? 1 : 0);
        if (seen) for (let i = 0; i < 42; i++) for (const k of [-1, 1]) rect(g, '#7a4660', wx + k * Math.round(i * 0.5), G - 70 + i, 2, 1);
        if (x < -90 || x > w + 90) return;
        wheel(g, x, y, e.t * 0.02 + (x - from) / WHEEL, t, T > loose);
        if (s === 1) for (let i = 0; i < 9; i++) rect(g, FIRE[i % 3], x - dir * (6 + mod(t * 90 + i * 9, 30)), G - 2 - mod(t * 60 + i * 7, 14), 2, 1);
      });
      const tower = closest(d.seen(d.L[1].pieces, 'tower'), w / 2);
      const falls = 0.9;
      const lean = tower && tower.mid < w * 0.5 ? 1 : -1;
      if (tower) {
        topple(tower, falls, { dir: lean, parts: 5, time: 1.35, root: 20 });
        for (let k = 0; k < 5; k++) d.dust('a1', tower.lands + k * 0.05, tower.mid + lean * (20 + k * 24), B, 32, ['#d8b0a0', '#8a6478']);
        d.cue(falls, 'creak', 0.16); d.cue(tower.lands, 'boom', 0.7); d.cue(tower.lands + 0.12, 'clank', 0.2);
      }
      for (const p of d.L[1].pieces) {
        if (p === tower) continue;
        const under = tower && (p.mid - tower.mid) * lean > 0 && (p.mid - tower.mid) * lean < 130;
        const at = Math.min(when(p.mid), under ? tower.lands - 0.05 : Infinity, 2.2 + d.r());
        crumble(p, at, { size: 6, from: 'top', span: 0.8, keep: 0.24, out: 24, up: 16 });
        p.hot = at + 0.5;
        d.dust('a1', at + 0.5, p.mid, B, 26, ['#d8b0a0', '#8a6478']);
      }
      for (const p of d.L[2].pieces) topple(p, Math.min(when(p.mid), 2.6 + d.r()), { dir, parts: 3, root: p.tag ? undefined : 4 });
      for (const p of d.L[0].pieces) { p.hot = 1 + d.r() * 1.5; p.fierce = 6; crumble(p, p.hot + 0.6, { size: 7, keep: 0.5 }); }
      for (const p of d.life.mid) { p.at = 0.8; p.fate = (g, s, T, t) => { const k = s / 3; if (k > 1.6) return; g.save(); g.beginPath(); g.rect(0, 0, w, G - 8); g.clip(); g.translate(Math.round(p.mid), Math.round(p.foot + k * 34)); g.rotate(Math.min(k, 1) * 0.7); p.body(g, -Math.round(p.w / 2), -p.h, T, t); g.restore(); }; }
      for (const p of d.life.sky) if (p.h > 25) deflate(p, 0.5); else { p.at = 0; p.fate = () => {}; }
      for (const p of d.F.pieces) hurl(p, Math.min(when(p.mid), 2 + d.r()), { vx: dir * 60, vy: -110, spin: dir * 5, floor: 50 });
      // Someone has set off all the fireworks at once.
      const shots = each(17, (i) => [d.r() * 3.4 - 0.1, d.r() * w, G * (0.1 + d.r() * 0.62), i]);
      const inks = [['#ffffff', '#ffcf3f', '#ff8fab'], ['#ffffff', '#58c7f3', '#8a6fe0'], ['#ffffff', '#4fd17a', '#ffcf3f'], ['#ffffff', '#ff6259', '#ffb03c']];
      d.add('a1', (g, T) => { for (const [at, x, y, i] of shots) { const s = T - at; if (s > 0 && s < 0.25) for (let k = 0; k < 7; k++) rect(g, inks[i % 4][k % 3], lerp(w * 0.5, x, s / 0.25) - k * Math.sign(x - w / 2) * 4, lerp(G - 20, y, s / 0.25) + k * 3, 2, 2); boom(g, x, y, s - 0.25, 18, inks[i % 4], i); } });
      shots.slice(0, 7).forEach(([at]) => d.cue(Math.max(0.05, at + 0.25), 'pop'));
      campfires(d, 'a1', B + 2, each(Math.ceil(w / 60), (i) => [1.9 + i * 0.12, 20 + i * 60 + d.r() * 20, 22, 14]));
      chimneys(d, 'a0', each(Math.ceil(w / 110), (i) => [1.6 + i * 0.2, 30 + i * 110, B]), { tall: G * 0.6, size: 9 });
      d.add('ground', (g, T, t) => { if (T > 1) embers(g, w, h, t, 26); });
      d.cue(0, 'creak', 0.3); d.cue(loose + 0.3, 'clank', 0.4); d.cue(1.2, 'crash', 0.2); d.cue(1.8, 'crash', 0.2);
    },
  },

  /* Jazz Age: that little saucer was only the scout. */
  neon: {
    crumbs: ['#2f3270', '#ffc45c', '#b8ffd9'],
    layers: [{ base: 8, max: 18 }, { base: 0, max: 34, things: [[16, 24], [46, 30], [84, 22], [120, 26], [176, 32], [216, 24], [280, 28], [318, 30], [360, 24], [410, 26], [450, 32], [494, 24], [540, 28], [586, 30]].map(([x, w]) => ({ x, w, tag: 'tower' })) }, { base: 0, max: 60 }],
    fate(d) {
      const { w, h, G } = d;
      red(d, ['#06142a', '#0c2c3c', '#14504c', '#2c7c60', '#5cb07c', '#b0e8a0'], -0.4, 1.6);
      const half = Math.round(Math.min(w * 0.44, 190));
      const cx = Math.round(w / 2);
      const cy = (T) => lerp(-40, G * 0.17, smooth(clamp((T + d.lead * 0.8) / (d.lead * 0.8 + 0.5))));
      const mouth = G * 0.17 + 18;
      const taken = d.seen(d.L[1].pieces).sort((a, b) => far(a, cx) - far(b, cx));
      taken.forEach((p, i) => { p.take = 0.45 + i * 0.19; abduct(p, p.take, cx, mouth, { time: 1.15 }); d.dust('a1', p.take, p.mid, G, 26, ['#6a6d96', '#3f4270']); if (i % 2 === 0) d.cue(p.take, 'beam', 0.13); });
      const shops = d.L[2].pieces;
      shops.forEach((p, i) => { p.take = 0.9 + taken.length * 0.19 + i * 0.22; p.hot = 0.8 + d.r(); abduct(p, p.take, cx, mouth, { time: 1.1 }); });
      d.L[0].pieces.forEach((p) => { p.hot = 1.5 + d.r() * 2; p.fierce = 6; crumble(p, p.hot + 0.6, { size: 6, up: 60, keep: 0.42, out: 20 }); });
      for (const p of d.life.sky) if (p.w > 40) { crash(p, 0.5, p.mid + 90, G - 8, { time: 1.5, spin: 2 }); d.blast('near', p.lands, p.mid + 90, G - 10, 26); d.cue(p.lands, 'boom', 0.3); } else flee(p, -0.4, { vx: (cx - p.mid) * 0.8, vy: -70, hop: 0 });
      d.life.mid = [];
      d.add('b1', (g, T, t) => { // light from the ship, wherever it is taking something
        const beams = [...taken, ...shops].filter((p) => T > p.take - 0.25 && T < p.take + 0.9);
        const spots = beams.length ? beams.map((p) => [p.mid, p.w * 0.7]) : T > 2 ? [[cx + Math.sin(t * 0.7) * w * 0.32, 20], [cx - Math.sin(t * 0.53 + 1) * w * 0.36, 16]] : [];
        const soft = dither(g, '#b8ffd9', 0.32);
        const core = dither(g, '#eafff4', 0.44);
        const y0 = cy(T) + 16;
        for (const [x, wide2] of spots) for (let y = Math.round(y0); y < G; y++) {
          const k = (y - y0) / (G - y0);
          const mid = lerp(cx, x, k);
          const r = lerp(9, wide2, k);
          g.fillStyle = soft; g.fillRect(Math.round(mid - r), y, Math.round(r * 2), 1);
          g.fillStyle = core; g.fillRect(Math.round(mid - r * 0.4), y, Math.round(r * 0.8), 1);
        }
      });
      d.add('near', (g, T, t) => {
        if (T < -d.lead * 0.8) return;
        for (const p of taken) if (T > p.take + 0.1) { // what is left of a building: a hole with bare pipes
          rect(g, '#14153a', p.x + 1, G - 4, p.w - 2, 4); rect(g, '#2f3270', p.x + 2, G - 7 - (p.seed % 3), 3, 7); rect(g, '#23255a', p.x + p.w - 6, G - 9, 3, 9); rect(g, '#5a3a4e', p.x + p.w * 0.45, G - 11, 1, 11);
          if (Math.sin(t * 13 + p.seed * 7) > 0.75) { rect(g, '#ffffff', p.x + p.w * 0.45 - 1, G - 13, 3, 3); rect(g, '#5ee6e0', p.x + p.w * 0.45 + 2, G - 11, 2, 1); }
        }
        mothership(g, cx, Math.round(cy(T) + Math.sin(t * 1.3) * 2), half, t);
      });
      for (const p of d.F.pieces) abduct(p, 1.4 + d.r() * 2.4, cx, -d.frontY + mouth, { time: 1.2 });
      d.add('ground', (g, T, t) => {
        if (T > 0.3) fissures(g, cx, G + 3, w * 0.6, h - G, clamp((T - 0.3) / 2), '#1a1c3c', 8, 9);
        for (let i = 0; i < 26; i++) { const k = mod(t * 0.35 + hash(i), 1); if (T > 0.5) rect(g, ['#ffc45c', '#6a6d96', '#b8ffd9'][i % 3], lerp(hash(i * 3) * w, cx, k ** 2), lerp(G + 6, mouth, k), 2 - (i % 2), 2 - (i % 2)); }
      });
      d.cue(-d.lead + 0.1, 'hum'); d.cue(0, 'thunder', 0.4); d.cue(2.4, 'hum');
    },
  },

  /* Space Age: both rockets lift off. Neither of them straight. */
  space: {
    crumbs: ['#ffffff', '#ff6259', '#ffb03c'],
    layers: [{}, { reach: 50, things: [...row([96, 474], -9, 21, 'rocket', { base: 6 }), ...row([96, 474], -26, 17, 'gantry', { base: 6 }), ...row([190, 232, 400], -15, 36, 'dish', { base: 6 }), ...row([316, 586], -19, 39, 'needle', { base: 6 })] }, { base: 0, max: 50, things: [...row([24, 356], -5, 98, 'diner'), ...row([176, 268, 498], -5, 55, 'house'), ...row([138, 152, 242, 338, 470, 566, 608], -10, 20, 'palm')] }],
    fate(d) {
      const { w, h, G } = d;
      red(d, ['#201430', '#4a2040', '#8c3440', '#d05c38', '#f49848', '#ffd078'], 0.7, 1.6);
      d.ashes = 1.6;
      const ships = d.seen(d.L[1].pieces, 'rocket');
      const time = 1.7;
      const blows = [];
      ships.forEach((p, i) => {
        const at = i * 0.55;
        const dir = p.mid < w / 2 ? 1 : -1;
        const a = [p.mid, p.foot - p.h / 2];
        const b = [p.mid + dir * 14, -G * 0.95];
        const c = [clamp(p.mid + dir * w * 0.34, 30, w - 30), G - 8];
        const spot = (k) => { const m = 1 - k; return [m * m * a[0] + 2 * m * k * b[0] + k * k * c[0], m * m * a[1] + 2 * m * k * b[1] + k * k * c[1]]; };
        blows.push([at + time, c[0]]);
        p.at = at;
        d.add('near', (g, T, t) => {
          const s = T - at;
          if (s < -0.3 || s > time + 1.6) return;
          const white = [];
          const hot = [];
          for (let n = 0; n < 70; n++) { // its trail hangs in the air
            const k = n / 70;
            if (k * time > s) break;
            const [x, y] = spot(k ** 1.5);
            const old = s - k * time;
            if (old < 1.6) (old < 0.2 ? hot : white).push([x + Math.sin(n * 2.1) * (1 + old * 5), y + 10 + old * 7, (3 + old * 5) * (1 - old / 1.7)]);
          }
          cloud(g, white, ['#fdf3dc', '#e8d6cc', '#c4aeb0']);
          cloud(g, hot, FIRE.slice(0, 3));
          if (s < 0 || s > time) return;
          const k = (s / time) ** 1.5;
          const [x, y] = spot(k);
          const [nx, ny] = spot(Math.min(1, k + 0.02));
          g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(Math.atan2(ny - y, nx - x) + Math.PI / 2 + Math.sin(s * 14) * 0.12);
          p.body(g, -Math.round(p.w / 2), -Math.round(p.h / 2), T, t);
          const f = 12 + Math.sin(t * 40) * 5;
          rect(g, FIRE[3], -6, p.h / 2 - 2, 12, f + 6); rect(g, FIRE[2], -5, p.h / 2 - 2, 10, f); rect(g, FIRE[1], -3, p.h / 2 - 2, 6, f * 0.7); rect(g, FIRE[0], -1, p.h / 2 - 2, 3, f * 0.4);
          g.restore();
        });
        p.fate = () => {};
        for (let n = -2; n <= 2; n++) d.dust('a1', at + Math.abs(n) * 0.08, p.mid + n * 22, G - 3, 34, ['#fdf3dc', '#d8c0b8']);
        d.blast('near', at + time, c[0], c[1] - 8, 56);
        d.blast('near', at + time + 0.2, c[0] + dir * 24, c[1] - 16, 30);
        d.add('near', (g, T) => { const s = T - at - time; if (s > 0 && s < 0.7) for (const m of [-1, 1]) for (let n = 0; n < 5; n++) rect(g, n % 2 ? '#fff6c8' : '#ffb03c', c[0] + m * (s * 420 + n * 5), G - 18 + n * 4, 5, 4); });
        d.cue(at, 'launch', 0.4); d.cue(at + time, 'planet', 0.7);
      });
      if (!blows.length) { blows.push([0.6, w * 0.5]); d.blast('near', 0.6, w * 0.5, G - 14, 56); d.cue(0.6, 'planet', 0.7); }
      const struck = (p) => { const [at, x] = blows.reduce((a, b) => (b[0] + Math.abs(b[1] - p.mid) / 420 < a[0] + Math.abs(a[1] - p.mid) / 420 ? b : a)); return [at + Math.abs(x - p.mid) / 420, Math.sign(p.mid - x) || 1, Math.abs(x - p.mid)]; };
      for (const p of [...d.L[1].pieces, ...d.L[2].pieces]) {
        if (p.tag === 'rocket') continue;
        const [at, dir, away] = struck(p);
        if (p.tag === 'needle') { topple(p, at, { dir, parts: 5, time: 1.1 }); d.dust('a1', p.lands, p.mid + dir * 60, G - 3, 40, ['#ffd894', '#b87c64']); d.cue(p.lands, 'clank', 0.3); } else if (p.tag === 'palm') { p.hot = at; topple(p, at + 0.1, { dir, root: 3 }); } else if (p.tag === 'dish' || p.tag === 'gantry') topple(p, at, { dir, parts: 3 });
        else { crumble(p, at, { size: 5, from: dir > 0 ? 'left' : 'right', span: 0.35, out: 60, up: 70, wind: dir * Math.max(8, 70 - away * 0.4), keep: 0.2 }); p.hot = at + 0.3; }
      }
      for (const p of d.life.sky) { crash(p, 0.5, w * 0.8, G - 10, { time: 1.9, spin: 3 }); d.blast('a1', p.lands, w * 0.8, G - 12, 22); d.cue(p.lands, 'boom', 0.2); }
      for (const p of d.life.near) { const [at, dir] = struck(p); hurl(p, at, { vx: dir * 60, vy: -150, spin: dir * 5 }); }
      for (const p of d.F.pieces) { const [at, dir] = struck(p); hurl(p, at, { vx: dir * 90, vy: -90, spin: dir * 6, floor: 50 }); }
      campfires(d, 'near', G + 1, blows.flatMap(([at, x]) => [[at + 0.3, x, 54, 26], [at + 0.6, x - 60, 24, 13], [at + 0.7, x + 66, 28, 15]]));
      chimneys(d, 'near', blows.map(([at, x]) => [at + 0.3, x, G - 14]), { tall: G * 0.86, size: 14, n: 14 });
      d.add('ground', (g, T, t) => { for (const [at, x] of blows) if (T > at) fissures(g, x, G + 2, w * 0.35, h - G, clamp((T - at) / 0.5), '#7a4440', x, 9); if (T > blows[0][0]) embers(g, w, h, t, 34); });
    },
  },

  /* Arcade Age: the invaders win. Game over. */
  arcade: {
    crumbs: ['#5ee6e0', '#ff5cb0', '#ffcf3f'],
    layers: [{ base: 0, max: 60 }, { base: 0, max: 30 }, { base: 0, things: [...row([62, 88, 190, 372, 398, 506], -3, 26, 'cabinet'), ...row([16, 128, 244, 322, 452, 560, 626], -17, 36, 'palm')] }],
    life: { sky: { slice: 18, least: 6 } },
    fate(d) {
      const { w, h, G, e } = d;
      red(d, ['#050208', '#0c0418', '#180828', '#280a34', '#3c0c38', '#50103c'], 0.5, 2);
      const bugs = d.life.sky;
      const step = (T) => Math.max(0, Math.floor(T * 5));
      bugs.forEach((p, i) => {
        p.at = 0;
        p.fate = (g, s, T, t) => {
          const n = step(T);
          const x = p.x + Math.sin(n * 0.9) * 16 + (p.mid - w / 2) * Math.min(1.1, n * 0.05);
          p.body(g, Math.round(x), Math.round(p.y + Math.min(n * 3, G * 0.36)) + (n + i) % 2, T, t);
        };
      });
      const guns = (x) => bugs.length ? closest(bugs, x) : { mid: x, foot: 0 };
      const shoot = (p, at) => {
        const gun = guns(p.mid);
        d.add('near', (g, T) => { const s = T - at + 0.22; if (s < 0 || s > 0.22) return; const k = s / 0.22; const y = lerp(gun.foot + 10, p.y + 4, k); rect(g, '#ffffff', p.mid - 1, y - 14, 2, 14); rect(g, '#5ee6e0', p.mid - 2, y - 8, 4, 8); });
        d.blast('near', at, p.mid, p.y + 6, 13, ['#ffffff', '#5ee6e0', '#ff5cb0']);
      };
      const all = [...d.seen(d.L[2].pieces), ...d.seen(d.L[1].pieces)].map((p) => [d.r(), p]).sort((a, b) => a[0] - b[0]).map(([, p]) => p);
      all.forEach((p, i) => { const at = 0.05 + i * (2.5 / all.length); derez(p, at, { size: p.layer === d.L[1] ? 6 : 4 }); shoot(p, at); if (i % 3 === 0) d.cue(at, 'laser', 0.12); });
      d.L[0].pieces.forEach((p, i) => derez(p, 1.4 + i * 0.12, { size: 7 }));
      for (const p of d.F.pieces) derez(p, 0.6 + d.r() * 1.8, { size: 4 });
      for (const p of d.life.near) { derez(p, 0.3, { size: 5 }); }
      // The sun sinks in slices that no longer fit together.
      const sun = d.def.orb;
      d.orb = (g, T) => {
        const k = clamp((T - 0.5) / 3);
        const y0 = Math.round(sun.y * G + k * k * G * 0.62);
        for (let y = -sun.r; y <= sun.r; y++) {
          const at = (y + sun.r) / (sun.r * 2);
          if (mod(y, 8) < Math.max(0, (at - 0.42) * 6)) continue;
          const half = Math.floor(Math.sqrt(sun.r * sun.r - y * y + sun.r * 0.8));
          const slip = T > 0 ? Math.round((hash((y >> 2) * 7 + step(T)) - 0.5) * 40 * k) : 0;
          rect(g, at < 0.22 ? '#fff0a0' : at < 0.45 ? '#ffd24c' : at < 0.68 ? '#ff9a5c' : at < 0.85 ? '#ff6a8c' : '#ff4fa4', sun.x * w - half + slip, y0 + y, half * 2 + 1, 1);
        }
      };
      d.floor = (g, T, t) => {
        d.earth(g, T);
        const on = T < 0.3 ? 1 : hash(Math.floor(t * 14)) > clamp(T / 3.2) * 0.92 ? 1 : 0;
        if (on) e.drawGrid(g, T < 1.2 ? d.def.ground.grid : '#8a1f4c');
        for (let i = 0; i < 40; i++) { const at = 0.4 + hash(i) * 2.6; if (T > at) { const y = G + 4 + hash(i * 3) * (h - G - 8); rect(g, '#050208', hash(i * 5) * w - 10, y, 14 + hash(i * 7) * 30, 3 + hash(i * 9) * 6); } }
      };
      const text = 'GAME OVER';
      const size = Math.max(2, Math.min(7, Math.floor((w * 0.8) / wide(text))));
      const fits = !d.quiet;
      d.add('ground', (g, T, t) => {
        if (T < 1.5 || !fits) return;
        const x = Math.round((w - wide(text, size)) / 2);
        const y = Math.round(G * 0.13);
        const lift = (i) => { const s = T - 1.5 - i * 0.07; return s < 0 ? -300 : Math.round(-Math.abs(Math.cos(Math.min(s, 0.75) * 6.3)) * 60 * Math.exp(-s * 5)); };
        write(g, text, x + size - 1, y + size - 1, size, '#7a1450', lift);
        write(g, text, x, y, size, Math.floor(t * 3) % 2 ? '#ffcf3f' : '#ff5cb0', lift);
        const left = 9 - Math.floor(clamp((T - 2.6) / 12) * 9.99);
        const more = left > 0 ? `CONTINUE ${left}` : 'INSERT COIN';
        if (T > 2.6 && Math.floor(t * 2.5) % 3) write(g, more, Math.round((w - wide(more, 2)) / 2), y + size * 7, 2, '#5ee6e0');
      });
      // The picture itself tears.
      d.after = (g, T, t) => {
        const wild = T < 0 ? 0.25 : clamp(1 - T / 5) * 0.8 + 0.1;
        const beat = Math.floor(t * 12);
        if (hash(beat) > wild) return;
        for (let i = 0; i < 6; i++) { const y = Math.round(hash(beat + i * 3) * h); const rows = 2 + Math.round(hash(beat + i * 5) * 12); g.drawImage(g.canvas, 0, y, w, rows, Math.round((hash(beat + i * 7) - 0.5) * 30), y, w, rows); }
      };
      d.cue(0, 'glitch', 0.3); d.cue(1.2, 'glitch', 0.14); d.cue(1.6, 'gameover', 0.3);
    },
  },

  /* Internet Age: connection lost. The world is being deleted. */
  now: {
    crumbs: ['#3f5fd0', '#ffffff', '#ff6259'],
    layers: [{}, { base: 0, max: 34, things: [[20, 26], [52, 22], [82, 28], [200, 24], [230, 30], [268, 22], [330, 28], [470, 26], [502, 30], [540, 24]].map(([x, w]) => ({ x, w, tag: 'tower' })) }, { base: 0, things: row([8, 40, 128, 160, 300, 316, 380, 450, 590, 624], -3, 18, 'tree') }],
    fate(d) {
      const { w, h, G } = d;
      const chess = (g, x, y, a, b) => { for (let j = 0; j < b; j += 4) for (let i = 0; i < a; i += 4) rect(g, (i + j) % 8 ? '#cdd6e4' : '#f4f7fb', x + i, y + j, Math.min(4, a - i), Math.min(4, b - j)); };
      // A picture that will not load: its outline, a cross, a torn little image
      const gone = (p, at) => {
        p.at = at;
        const stay = 1.1 + d.r() * 1.6;
        p.fate = (g, s) => {
          if (s < 0.12) { rect(g, '#ffffff', p.x, p.y, p.w, p.h); return; }
          if (s > stay && (s > stay + 0.4 || Math.floor(s * 16) % 2)) return;
          rect(g, '#5c6c8c', p.x, p.y, p.w, p.h); rect(g, '#dfe6f2', p.x + 1, p.y + 1, p.w - 2, p.h - 2);
          for (let i = 0; i < p.h; i += 2) { rect(g, '#aab6cc', p.x + (i / p.h) * p.w, p.y + i, 1, 1); rect(g, '#aab6cc', p.x + p.w - 1 - (i / p.h) * p.w, p.y + i, 1, 1); }
          const [cx, cy] = [p.x + 3, p.y + 3];
          rect(g, '#ffffff', cx, cy, 9, 8); rect(g, '#58c7f3', cx + 1, cy + 1, 7, 4); rect(g, '#4fb57c', cx + 1, cy + 4, 4, 3); rect(g, '#ff6259', cx + 5, cy + 4, 3, 3);
        };
      };
      const stack = [...d.seen(d.L[1].pieces), ...d.seen(d.L[2].pieces)];
      stack.map((p) => [d.r(), p]).sort((a, b) => a[0] - b[0]).forEach(([, p], i) => { gone(p, 0.1 + i * (2.4 / stack.length)); if (i % 4 === 0) d.cue(p.at, 'blip', 0.06); });
      for (const p of d.life.far) gone(p, 0.4 + d.r() * 1.6);
      for (const p of d.life.sky) if (p.h > 25) gone(p, 0.5 + d.r()); else { crash(p, 0.1 + d.r() * 0.8, p.mid + 20, G, { time: 0.9, spin: 7 }); d.blast('near', p.lands, p.mid + 20, G - 3, 9); }
      for (const p of d.F.pieces) gone(p, 0.9 + d.r() * 2);
      // Squares of the sky and the ground go missing.
      const holes = [];
      for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) { const r = hash(x * 1.3 + y * 7.1); if (r < 0.42 && !(y > G - 8 && x < 60)) holes.push([x, y, 0.8 + r * 7 + hash(x + y) * 0.7]); }
      d.add('b0', (g, T) => { for (const [x, y, at] of holes) if (T > at && y < G) { if (T < at + 0.09) rect(g, '#58c7f3', x, y, 16, 16); else chess(g, x, y, 16, 16); } });
      d.L[0].paint = (g, T) => { for (let x = 0; x < w; x += 16) if (T < 1.6 + hash(x * 3.3) * 2.2) g.drawImage(d.L[0].rest, x + 60, 0, 16, G, x, 0, 16, G); };
      d.add('ground', (g, T) => { for (const [x, y, at] of holes) if (T > at && y >= G) chess(g, x, y, 16, 16); });
      // Windows, windows, windows
      const words = ['ERROR', '404', 'OOPS!', 'NO SIGNAL', 'LOST', 'ERROR'];
      const popups = [];
      const trail = (n, x, y, at, dx, dy, word) => { for (let i = 0; i < n; i++) popups.push([at + i * 0.075, x + i * dx, y + i * dy, word]); };
      const big = w > 300;
      trail(big ? 9 : 6, w * 0.04, G * 0.12, 0.5, 9, 9, 0); trail(big ? 9 : 6, w * 0.8, G * 0.16, 1.2, -8, 10, 1); if (big) trail(8, w * 0.1, G * 0.72, 2, 11, -6, 3);
      for (let i = 0; i < (big ? 12 : 6); i++) popups.push([1.4 + i * 0.22, d.r() * (w - 60), d.r() * G * 0.9, 1 + (i % 5)]);
      popups.sort((a, b) => a[0] - b[0]);
      popups.forEach(([at], i) => i % 4 === 0 && d.cue(at, 'error'));
      const pane = (g, x, y, a, b, title) => { rect(g, INK, x - 1, y - 1, a + 2, b + 2); rect(g, '#dfe6f2', x, y, a, b); rect(g, '#ffffff', x, y, a, 1); rect(g, '#aab6cc', x, y + b - 1, a, 1); rect(g, title, x + 1, y + 1, a - 2, 7); rect(g, '#ff6259', x + a - 8, y + 2, 6, 5); rect(g, '#ffffff', x + a - 6, y + 4, 2, 1); };
      d.add('ground', (g, T, t) => {
        for (const [at, px, py, word] of popups) {
          if (T < at) continue;
          const [x, y] = [Math.round(px), Math.round(py)];
          pane(g, x, y, Math.max(64, wide(words[word]) + 26), 34, '#3f5fd0');
          rect(g, '#ff6259', x + 5, y + 12, 9, 9); rect(g, '#ffffff', x + 9, y + 14, 1, 3); rect(g, '#ffffff', x + 9, y + 18, 1, 1);
          write(g, words[word], x + 18, y + 14, 1, INK);
          rect(g, '#aab6cc', x + 24, y + 25, 18, 6); rect(g, '#f4f7fb', x + 25, y + 26, 16, 4);
        }
        if (T > 0.2 && !d.quiet) { // how far along it is
          const a = Math.min(170, w - 20);
          const [x, y] = [Math.round((w - a) / 2), Math.round(G * 0.1)];
          const k = clamp((T - 0.2) / 4.4);
          pane(g, x, y, a, 40, '#c93d4b');
          write(g, 'DELETING WORLD', x + 8, y + 13, 1, INK); write(g, `${Math.round(k * 100)}%`, x + a - 26, y + 13, 1, INK);
          rect(g, INK, x + 7, y + 23, a - 14, 10); rect(g, '#ffffff', x + 8, y + 24, a - 16, 8);
          for (let i = 0; i < Math.floor(((a - 18) / 6) * k); i++) rect(g, '#4fb57c', x + 9 + i * 6, y + 25, 5, 6);
        }
        if (T > 0) { // the pointer waits
          const [x, y] = [w * 0.5 + Math.sin(t * 0.7) * w * 0.2, G * 0.6 + Math.sin(t * 1.1) * 16];
          for (let i = 0; i < 8; i++) rect(g, mod(Math.floor(t * 10) - i, 8) < 3 ? '#3f5fd0' : '#aebfe8', x + Math.cos((i / 8) * TAU) * 6 - 1, y + Math.sin((i / 8) * TAU) * 6 - 1, 3, 3);
        }
      });
      d.after = (g, T, t) => { const beat = Math.floor(t * 9); if (T > 0 && hash(beat) < 0.3) for (let i = 0; i < 3; i++) { const y = Math.round(hash(beat + i) * h); g.drawImage(g.canvas, 0, y, w, 5, Math.round((hash(beat + i * 3) - 0.5) * 22), y, w, 5); } };
      d.cue(0, 'glitch', 0.4); d.cue(0.5, 'error'); d.cue(1.9, 'glitch', 0.2); d.cue(3, 'glitch', 0.12);
    },
  },

  /* Anywhere else: an earthquake. */
  quake: {
    crumbs: ['#8a94b4', '#5a6694', '#fdf3dc'],
    fate(d) {
      const { w, h, G } = d;
      for (const layer of d.L) for (const p of layer.pieces) crumble(p, d.r() * 1.6, { keep: 0.3, span: 0.9 });
      for (const part of Object.values(d.life)) for (const p of part) flee(p, 0, { vx: 140, vy: -30 });
      for (const p of d.F.pieces) topple(p, d.r() * 1.2);
      d.add('ground', (g, T) => { if (T > 0) fissures(g, w * 0.5, G + 2, w * 0.7, h - G, clamp(T / 1.2), INK, 2, 11); });
      d.cue(0, 'crash', 0.5); d.cue(1, 'crash', 0.24);
    },
  },
};

