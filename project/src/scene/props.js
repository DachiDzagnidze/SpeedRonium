// Shared pieces of scenery: buildings, trees, crates and small sprites used by several worlds.
import { disc, makeCanvas, peak, rect, ridge } from '../utils/draw';

export const STRIP = 640;
export const INK = '#14203c';
export const TAU = Math.PI * 2;
export const mod = (a, n) => ((a % n) + n) % n;

/* ---------- buildings and plants ---------- */

export function pyramid(g, x, G, h) {
  peak(g, '#f2c878', '#c08a4a', x, G, h, h * 1.25);
  for (let y = 6; y < h; y += 5) {
    const hw = Math.round((y / h) * h * 1.25);
    rect(g, '#dcae60', x - hw + 1, G - h + y, hw - 1, 1);
    rect(g, '#a87338', x, G - h + y, hw - 1, 1);
  }
  peak(g, '#fff1b8', '#ffd76a', x, G - h + 6, 6, 8);
}

export function palm(g, x, G, h) {
  for (let i = 0; i < h; i++) rect(g, i % 3 ? '#8a5a34' : '#6b4226', x + Math.round(Math.sin(i / 9) * 2), G - i, 2, 1);
  const tx = x + Math.round(Math.sin(h / 9) * 2);
  const ty = G - h;
  for (const [dx, dy, len] of [[-1, 0.5, 9], [1, 0.5, 9], [-1, -0.3, 7], [1, -0.3, 7]]) {
    for (let i = 0; i < len; i++) {
      const y = ty + Math.round(dy * i * 0.6 + (i * i) / 18);
      rect(g, i % 2 ? '#3f9158' : '#2d6e48', tx + dx * i, y, 2, 2);
    }
  }
  rect(g, '#c06a30', tx, ty + 1, 2, 2);
}

export function temple(g, x, G, w) {
  const h = 26;
  rect(g, '#cdb793', x - 3, G - 3, w + 6, 3);
  rect(g, '#e9d8b4', x - 1, G - 5, w + 2, 2);
  for (let cx = x + 1; cx < x + w - 3; cx += 7) {
    rect(g, '#f6ead0', cx, G - h, 3, h - 5);
    rect(g, '#c2a97e', cx + 3, G - h, 1, h - 5);
    rect(g, '#e9d8b4', cx - 1, G - h - 1, 6, 2);
  }
  rect(g, '#e9d8b4', x - 2, G - h - 4, w + 4, 3);
  peak(g, '#f6ead0', '#d8c199', x + w / 2, G - h - 4, 8, w / 2 + 3);
}

export function pine(g, x, G, h, lit, dark, trunk = '#4a3226') {
  rect(g, trunk, x - 1, G - 4, 2, 4);
  const tiers = Math.max(2, Math.round(h / 10));
  for (let t = 0; t < tiers; t++) {
    const th = Math.round(h / tiers) + 4;
    const base = G - 3 - Math.round((t * (h - 4)) / tiers);
    peak(g, lit, dark, x, base, th, Math.round((h / 3.1) * (1 - (t / tiers) * 0.55)));
  }
}

export function tower(g, x, G, w, h, wall, shade, roof) {
  rect(g, wall, x, G - h, w, h);
  rect(g, shade, x + w - Math.ceil(w / 3), G - h, Math.ceil(w / 3), h);
  if (roof) {
    peak(g, roof[0], roof[1], x + w / 2, G - h, Math.round(w * 1.2), w / 2 + 2);
    rect(g, '#3a2a3e', x + w / 2, G - h - w * 1.2 - 6, 1, 7);
    rect(g, '#ffcf3f', x + w / 2 + 1, G - h - w * 1.2 - 6, 5, 3);
  } else {
    for (let i = 0; i < w; i += 4) rect(g, i > w * 0.6 ? shade : wall, x + i, G - h - 3, 2, 3);
  }
  rect(g, '#2d3350', x + Math.floor(w / 2) - 1, G - h + 7, 2, 4);
}

export function castle(g, x, G, pal = ['#a9b0c4', '#7c84a0', ['#d9574f', '#a03a44']]) {
  const [wall, shade, roof] = pal;
  rect(g, wall, x, G - 26, 92, 26);
  rect(g, shade, x, G - 6, 92, 6);
  for (let i = 0; i < 92; i += 6) rect(g, wall, x + i, G - 29, 3, 3);
  for (let i = 4; i < 88; i += 11) rect(g, shade, x + i, G - 20 + ((i * 7) % 9), 4, 1);
  tower(g, x - 6, G, 14, 44, wall, shade, roof);
  tower(g, x + 84, G, 14, 40, wall, shade, roof);
  tower(g, x + 28, G, 12, 52, wall, shade, null);
  tower(g, x + 46, G, 18, 66, wall, shade, roof);
  disc(g, '#3a2a3e', x + 72, G - 9, 5);
  rect(g, '#3a2a3e', x + 67, G - 9, 11, 9);
  rect(g, '#5a4152', x + 69, G - 8, 1, 8);
  rect(g, '#5a4152', x + 74, G - 8, 1, 8);
}

export function cottage(g, x, G, roof = '#c4583f', wall = '#f0dfbc') {
  rect(g, wall, x, G - 10, 18, 10);
  rect(g, '#7a4b34', x, G - 10, 1, 10);
  rect(g, '#7a4b34', x + 9, G - 10, 1, 10);
  rect(g, '#7a4b34', x + 17, G - 10, 1, 10);
  peak(g, roof, '#8f3a35', x + 9, G - 9, 9, 12);
  rect(g, '#ffd76a', x + 3, G - 7, 3, 3);
  rect(g, '#5c3a2a', x + 12, G - 7, 4, 7);
}

export function windmill(g, x, G) {
  for (let i = 0; i < 24; i++) rect(g, '#f0e4cc', x - 5 - i / 9, G - 24 + i, 10 + (i / 9) * 2, 1);
  for (let i = 0; i < 24; i++) rect(g, '#c8b594', x + 2, G - 24 + i, 3 + i / 9, 1);
  peak(g, '#a85a44', '#7d3c38', x, G - 23, 7, 7);
  for (let i = 2; i < 15; i++) {
    for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) rect(g, i % 3 ? '#fff6e0' : '#8a6248', x + dx * i, G - 25 + dy * i, 2, 2);
  }
}

export function townhouse(g, x, G, w, h, wall, roof) {
  rect(g, wall, x, G - h, w, h);
  rect(g, 'rgba(40,24,60,0.18)', x + w - 3, G - h, 3, h);
  peak(g, roof, 'rgba(60,20,40,0.55)', x + w / 2, G - h, Math.round(w * 0.55), w / 2 + 1);
  for (let yy = G - h + 4; yy < G - 7; yy += 8) {
    for (let xx = x + 3; xx < x + w - 4; xx += 6) {
      rect(g, '#37456e', xx, yy, 3, 4);
      rect(g, '#fff0c4', xx, yy, 1, 4);
    }
  }
}

export function duomo(g, x, G) {
  rect(g, '#f3e3c6', x, G - 26, 64, 26);
  rect(g, '#d6bd96', x, G - 27, 64, 2);
  for (let i = 5; i < 60; i += 10) {
    rect(g, '#5a6e96', x + i, G - 18, 4, 10);
    disc(g, '#5a6e96', x + i + 1, G - 18, 1);
  }
  rect(g, '#ead6b2', x + 17, G - 38, 32, 12);
  for (let i = 0; i < 22; i++) {
    const half = Math.round(Math.sqrt(1 - ((21 - i) / 22) ** 2) * 16);
    rect(g, '#d9694a', x + 33 - half, G - 60 + i, half, 1);
    rect(g, '#b04a40', x + 33, G - 60 + i, half, 1);
  }
  for (let i = 0; i < 20; i++) rect(g, '#f6dcb6', x + 33, G - 58 + i, 1, 1);
  rect(g, '#f3e3c6', x + 30, G - 67, 6, 8);
  rect(g, '#ffcf3f', x + 32, G - 73, 2, 6);
  rect(g, '#f3e3c6', x + 68, G - 52, 11, 52);
  rect(g, '#d6bd96', x + 76, G - 52, 3, 52);
  peak(g, '#d9694a', '#b04a40', x + 73, G - 52, 9, 7);
  rect(g, '#5a6e96', x + 72, G - 44, 3, 6);
}

export function ship(g, x, y, s = 1) {
  const f = (c, a, b, w, h) => rect(g, c, x + a * s, y + b * s, w * s, h * s);
  f('#6e4430', 0, -6, 34, 4);
  f('#52302a', 3, -2, 28, 3);
  f('#ffcf3f', 1, -6, 32, 1);
  f('#6e4430', -4, -9, 7, 4);
  f('#52302a', 9, -32, 1, 26);
  f('#52302a', 21, -36, 1, 30);
  f('#fff6e0', 4, -29, 11, 9);
  f('#e4cfab', 4, -21, 11, 1);
  f('#fff6e0', 3, -18, 13, 9);
  f('#fff6e0', 16, -33, 12, 11);
  f('#e4cfab', 16, -23, 12, 1);
  f('#fff6e0', 15, -20, 14, 11);
  f('#ff6259', 21, -39, 6, 3);
}

export function factory(g, x, G, w) {
  rect(g, '#8c4a42', x, G - 22, w, 22);
  for (let i = 0; i < w; i += 12) {
    for (let k = 0; k < 8; k++) rect(g, k === 0 ? '#c97a5a' : '#6f3a3e', x + i, G - 30 + k, 2 + k * 1.3, 1);
  }
  for (let yy = G - 18; yy < G - 4; yy += 8) {
    for (let xx = x + 4; xx < x + w - 4; xx += 7) rect(g, (xx * 7 + yy) % 5 < 3 ? '#ffc45c' : '#4a2a38', xx, yy, 4, 4);
  }
}

export function chimney(g, x, G, h) {
  for (let i = 0; i < h; i++) {
    const w = 6 + Math.floor(i / 16);
    rect(g, '#a3584a', x - w / 2, G - h + i, w, 1);
    rect(g, '#6f3a3e', x + w / 2 - 2, G - h + i, 2, 1);
  }
  rect(g, '#f0dfbc', x - 4, G - h + 3, 8, 2);
}

export function clockTower(g, x, G) {
  rect(g, '#d8b078', x, G - 70, 16, 70);
  rect(g, '#a87c54', x + 11, G - 70, 5, 70);
  for (let i = 8; i < 48; i += 9) rect(g, '#5a3c48', x + 5, G - i - 5, 3, 5);
  rect(g, '#ecca92', x - 2, G - 72, 20, 3);
  rect(g, '#d8b078', x - 1, G - 88, 18, 16);
  disc(g, '#5a3c48', x + 8, G - 80, 7);
  disc(g, '#fff6e0', x + 8, G - 80, 5);
  rect(g, '#5a3c48', x + 8, G - 84, 1, 5);
  rect(g, '#5a3c48', x + 8, G - 80, 4, 1);
  peak(g, '#4f7a78', '#345658', x + 8, G - 88, 18, 11);
}

export function skyscraper(g, x, G, w, h, wall, side, lit, r, top) {
  rect(g, wall, x, G - h, w, h);
  rect(g, side, x + w - 4, G - h, 4, h);
  for (let yy = G - h + 4; yy < G - 3; yy += 5) {
    for (let xx = x + 3; xx < x + w - 5; xx += 4) if (r() < 0.55) rect(g, r() < 0.8 ? lit : '#fff6e0', xx, yy, 2, 3);
  }
  if (top === 'deco') {
    rect(g, wall, x + 4, G - h - 8, w - 8, 8);
    rect(g, side, x + w - 7, G - h - 8, 3, 8);
    rect(g, wall, x + 7, G - h - 15, w - 14, 7);
    rect(g, '#fff6e0', x + w / 2, G - h - 27, 1, 12);
    rect(g, '#ff6259', x + w / 2 - 1, G - h - 28, 3, 2);
  } else if (top === 'tank') {
    rect(g, '#5a3a4e', x + 5, G - h - 4, 1, 4);
    rect(g, '#5a3a4e', x + 11, G - h - 4, 1, 4);
    rect(g, '#9a5a4c', x + 4, G - h - 11, 9, 7);
    peak(g, '#7a4444', '#5a3240', x + 8, G - h - 11, 4, 6);
  } else if (top === 'slant') {
    for (let i = 0; i < w; i++) rect(g, i < w - 4 ? wall : side, x + i, G - h - Math.round(i * 0.6), 1, Math.round(i * 0.6));
  }
}

export function sign(g, x, y, c, glyph) {
  rect(g, '#1b1836', x, y, 22, 11);
  rect(g, c, x, y, 22, 1);
  rect(g, c, x, y + 10, 22, 1);
  rect(g, c, x, y, 1, 11);
  rect(g, c, x + 21, y, 1, 11);
  g.fillStyle = c;
  glyph.forEach(([a, b, w, h]) => g.fillRect(x + a, y + b, w, h));
}

export function mesa(g, x, G, w, h) {
  for (let i = 0; i < h; i++) {
    const flare = Math.round((i / h) ** 3 * 14);
    const band = Math.floor(i / 5) % 3;
    rect(g, ['#e8874f', '#d66f45', '#f09a5c'][band], x - flare, G - h + i, w + flare * 2, 1);
    rect(g, ['#b04f42', '#9e4340', '#bd5c46'][band], x + w * 0.68, G - h + i, w * 0.32 + flare, 1);
  }
  rect(g, '#ffc07a', x, G - h, w, 1);
}

export function cactus(g, x, G, h) {
  const c = '#3f8a5a';
  const d = '#2a6148';
  rect(g, c, x, G - h, 4, h);
  rect(g, d, x + 3, G - h, 1, h);
  rect(g, c, x - 5, G - h * 0.55, 5, 3);
  rect(g, c, x - 5, G - h * 0.8, 3, h * 0.28);
  rect(g, c, x + 4, G - h * 0.42, 5, 3);
  rect(g, d, x + 7, G - h * 0.7, 3, h * 0.31);
  rect(g, '#ff8fab', x + 1, G - h - 2, 2, 2);
}

const RUNES = {
  A: ['.##.', '#..#', '####', '#..#', '#..#'],
  W: ['#..#', '#..#', '#..#', '####', '.##.'],
  O: ['.##.', '#..#', '#..#', '#..#', '.##.'],
  R: ['###.', '#..#', '###.', '#.#.', '#..#'],
  D: ['###.', '#..#', '#..#', '#..#', '###.'],
};

export function runeStone(g, x, G, letter) {
  rect(g, '#6f8a94', x, G - 24, 18, 24);
  rect(g, '#8facb2', x + 2, G - 26, 13, 2);
  rect(g, '#8facb2', x, G - 24, 2, 22);
  rect(g, '#4c6474', x + 14, G - 24, 4, 24);
  rect(g, '#4f9a62', x, G - 3, 18, 3);
  rect(g, '#4f9a62', x + 1, G - 25, 5, 2);
  RUNES[letter].forEach((row, j) => [...row].forEach((ch, i) => ch === '#' && rect(g, '#b8ffd9', x + 4 + i * 2, G - 20 + j * 2, 2, 2)));
}

export function mushroom(g, x, G, s) {
  rect(g, '#f6e8d2', x - 1, G - s, 3, s);
  for (let i = 0; i < s; i++) {
    const half = Math.round(Math.sqrt(1 - ((s - 1 - i) / s) ** 2) * (s + 1));
    rect(g, '#e8575f', x - half, G - s * 2 + i, half * 2 + 1, 1);
  }
  rect(g, '#fff3e0', x - s / 2, G - s * 1.5, 2, 2);
  rect(g, '#fff3e0', x + s / 3, G - s * 1.7, 2, 2);
}

// Giant chess pieces standing in the fields.
export function statue(g, x, G, kind, lit, mid, dark) {
  const part = (a, b, w, h) => {
    rect(g, mid, x + a, G - b - h, w, h);
    rect(g, lit, x + a, G - b - h, 2, h);
    rect(g, dark, x + a + w - Math.max(2, Math.round(w * 0.28)), G - b - h, Math.max(2, Math.round(w * 0.28)), h);
  };
  part(-13, 0, 26, 5);
  part(-10, 5, 20, 4);
  if (kind === 'pawn') {
    part(-6, 9, 12, 5);
    part(-4, 14, 8, 12);
    part(-7, 26, 14, 3);
    disc(g, dark, x, G - 35, 7);
    disc(g, mid, x - 1, G - 36, 6);
    disc(g, lit, x - 3, G - 38, 2);
  } else if (kind === 'rook') {
    part(-8, 9, 16, 24);
    part(-11, 33, 22, 5);
    part(-11, 38, 5, 5);
    part(-3, 38, 6, 5);
    part(6, 38, 5, 5);
    rect(g, '#2b2350', x - 2, G - 27, 4, 7);
  } else {
    part(-7, 9, 14, 6);
    part(-5, 15, 10, 20);
    part(-9, 35, 18, 4);
    for (let i = 0; i < 12; i++) part(-5 - i / 2.4, 39 + i, 10 + i / 1.2, 1);
    part(-2, 51, 4, 9);
    part(-5, 54, 10, 3);
  }
}

export function checkHill(g, G, height, amp, seed, a, b) {
  ridge(g, a, STRIP, G, height, amp, seed, 1);
  g.save();
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = b;
  for (let y = 0; y < height + amp; y += 6) {
    for (let x = 0; x < STRIP; x += 20) g.fillRect(x + ((y / 6) % 2) * 10, G - y - 6, 10, 6);
  }
  g.restore();
}

export function crater(g, x, y, w) {
  rect(g, '#8088a8', x, y, w, 2);
  rect(g, '#aab2cc', x + 1, y + 2, w - 2, 1);
  rect(g, '#d6dbea', x - 1, y - 1, w + 2, 1);
}

export function stand(g, x, G, w, r) {
  const crowd = ['#ff6259', '#ffcf3f', '#58c7f3', '#4fd17a', '#fdf3dc', '#ff8fab'];
  // Back row first, so each row's crowd shows above the bench in front.
  for (let row = 5; row >= 0; row--) {
    rect(g, row % 2 ? '#2c3f78' : '#35498a', x + row * 3, G - 8 - row * 6, w - row * 6, 7);
    for (let i = x + row * 3 + 3; i < x + w - row * 3 - 4; i += 5) {
      const c = crowd[Math.floor(r() * crowd.length)];
      if (r() < 0.85) {
        rect(g, '#f0b68c', i, G - 12 - row * 6, 2, 2);
        rect(g, c, i - 1, G - 10 - row * 6, 4, 2);
      }
    }
  }
  rect(g, '#1a2552', x, G - 8, w, 8);
}

export function floodlight(g, x, G) {
  rect(g, '#5b6ea8', x, G - 78, 2, 78);
  rect(g, '#8fa3d8', x - 7, G - 88, 16, 10);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) rect(g, '#fffbe0', x - 6 + i * 4, G - 87 + j * 5, 3, 3);
}

export function balloon(g, x, y, colors, checks) {
  const R = 12;
  for (let j = -R; j <= R + 5; j++) {
    const half = j <= 4 ? Math.round(Math.sqrt(Math.max(0, (R + 0.5) ** 2 - j * j))) : Math.round(11 - (j - 4) * 0.62);
    rect(g, INK, x - half - 1, y + j, half * 2 + 3, 1);
    for (let i = -half; i <= half; i++) {
      const col = Math.floor(((i / (half + 0.5)) * 1.0 + 1) * 2.99);
      g.fillStyle = colors[checks ? (col + Math.floor((j + R) / 5)) % 2 : col % colors.length];
      g.fillRect(x + i, y + j, 1, 1);
    }
  }
  rect(g, 'rgba(255,255,255,0.4)', x - 6, y - 8, 3, 6);
  rect(g, INK, x - 4, y + 18, 1, 5); rect(g, INK, x + 4, y + 18, 1, 5);
  rect(g, INK, x - 5, y + 22, 11, 7); rect(g, '#c98f55', x - 4, y + 23, 9, 5); rect(g, '#96613c', x - 4, y + 25, 9, 1);
}

/* ---------- sprites ---------- */
const PAINT = {
  k: INK, c: '#c98f55', d: '#96613c', t: '#ff6259', w: '#fdf3dc', y: '#ffcf3f', o: '#c77a1e', g: '#7a83a6', l: '#e8ecf6', b: '#4d7be0', s: '#58c7f3',
  n: '#8a5a3c', m: '#5c3a2c', f: '#e8c89a', r: '#e8483c',
};
const cache = new Map();
export function sprite(name, rows, paint = PAINT) {
  if (!cache.has(name)) {
    const [c, g] = makeCanvas(Math.max(...rows.map((r) => r.length)), rows.length);
    rows.forEach((row, y) => [...row].forEach((ch, x) => paint[ch] && rect(g, paint[ch], x, y, 1, 1)));
    cache.set(name, c);
  }
  return cache.get(name);
}

/* ---------- close to the viewer ---------- */
export const tuft = (g, x, H, h, a, b) => {
  for (let i = -3; i <= 3; i++) {
    const hh = h - Math.abs(i) * 2 + ((x + i * 5) % 3);
    for (let k = 0; k < hh; k++) rect(g, k > hh * 0.6 ? b : a, x + i * 2 + Math.round((i * k) / 9), H - k - 1, 2, 1);
  }
};
export const rock = (g, x, H, w, h, [lit, mid, dark]) => {
  for (let i = 0; i < h; i++) {
    const k = Math.sqrt(1 - ((h - i - 1) / h) ** 2);
    const half = Math.round((w / 2) * k);
    rect(g, mid, x - half, H - h + i, half * 2, 1); rect(g, lit, x - half, H - h + i, half * 0.6, 1); rect(g, dark, x + half * 0.4, H - h + i, half * 0.6, 1);
  }
};
export const crate = (g, x, H, s) => {
  rect(g, '#4a2f26', x, H - s, s, s); rect(g, '#9a6a40', x + 1, H - s + 1, s - 2, s - 2); rect(g, '#7a4f32', x + 1, H - s + 1, s - 2, 2); rect(g, '#7a4f32', x + 1, H - 3, s - 2, 2);
  for (let i = 3; i < s - 3; i++) rect(g, '#7a4f32', x + i, H - i - 1, 2, 1);
};
export const barrel = (g, x, H) => {
  rect(g, '#4a2f26', x - 7, H - 18, 14, 18); rect(g, '#a8703f', x - 6, H - 17, 12, 17); rect(g, '#c98f55', x - 4, H - 17, 3, 17); rect(g, '#3a4058', x - 7, H - 14, 14, 2); rect(g, '#3a4058', x - 7, H - 5, 14, 2);
};
export const urn = (g, x, H) => {
  for (let i = 0; i < 16; i++) { const half = i < 3 ? 3 : Math.round(2 + Math.sin(((i - 2) / 14) * Math.PI) * 6); rect(g, '#8a4a34', x - half, H - 16 + i, half * 2, 1); rect(g, i === 6 || i === 9 ? '#f2c878' : '#c4704a', x - half, H - 16 + i, half * 1.3, 1); }
};
export const fence = (g, x, H, n, a, b) => {
  rect(g, b, x, H - 13, n * 9, 3); rect(g, b, x, H - 6, n * 9, 3);
  for (let i = 0; i < n; i++) { rect(g, a, x + 2 + i * 9, H - 18, 4, 18); rect(g, b, x + 5 + i * 9, H - 18, 1, 18); rect(g, a, x + 3 + i * 9, H - 19, 2, 1); }
};
export const flower = (g, x, H, h, c) => { rect(g, '#2f7a4a', x, H - h, 1, h); rect(g, c, x - 2, H - h - 2, 5, 3); rect(g, c, x - 1, H - h - 3, 3, 5); rect(g, '#ffcf3f', x, H - h - 1, 1, 1); };
export const gear = (g, x, y, r, a, b) => {
  for (let i = 0; i < 8; i++) rect(g, a, x + Math.cos((i / 8) * TAU) * r - 2, y + Math.sin((i / 8) * TAU) * r - 2, 5, 5);
  disc(g, a, x, y, r); disc(g, b, x, y, Math.round(r * 0.55)); disc(g, a, x, y, 2);
};
export const crystal = (g, x, H, h, a, b, c) => {
  for (const [dx, k] of [[-6, 0.6], [6, 0.7], [0, 1]]) { const hh = Math.round(h * k); rect(g, a, x + dx - 3, H - hh + 4, 3, hh); rect(g, b, x + dx, H - hh + 4, 3, hh); peak(g, c, b, x + dx, H - hh + 4, 5, 3); }
};
export const fern = (g, x, H, h, a, b) => {
  for (const s of [-1, 1]) for (let k = 0; k < h; k++) { const px = x + s * Math.round((k * k) / h * 0.9); const py = H - Math.round(Math.sin((k / h) * 1.9) * h); rect(g, k % 2 ? a : b, px, py, 2, 2); if (k % 3 === 0) rect(g, a, px - 1, py + 1, 4, 2); }
};
export const cap = (g, x, H, s, a, b) => { rect(g, '#e8f4d8', x - 2, H - s, 4, s); for (let i = 0; i < s; i++) { const half = Math.round(Math.sqrt(1 - ((s - 1 - i) / s) ** 2) * (s + 2)); rect(g, a, x - half, H - s * 2 + i, half * 2 + 1, 1); } rect(g, b, x - s * 0.6, H - s * 1.5, 3, 2); rect(g, b, x + s * 0.3, H - s * 1.7, 2, 2); };
export const hedgePawn = (g, x, H) => { disc(g, '#2f5a4c', x, H - 21, 6); disc(g, '#4f8f62', x - 1, H - 22, 4); rect(g, '#2f5a4c', x - 7, H - 15, 14, 3); for (let i = 0; i < 12; i++) rect(g, i % 3 ? '#3f7556' : '#2f5a4c', x - 4 - i / 3, H - 12 + i, 8 + (i / 3) * 2, 1); };
export const cone = (g, x, H) => { peak(g, '#ff8a4c', '#d9573c', x, H - 2, 14, 6); rect(g, '#fdf3dc', x - 3, H - 9, 7, 2); rect(g, '#d9573c', x - 7, H - 2, 15, 2); };

// Scatters `n` things evenly along the strip.
export const spread = (n, off, fn) => { for (let i = 0; i < n; i++) fn(Math.round(((i + 0.5) * STRIP) / n + ((i * 37 + off) % 23) - 11), i); };

/* ---------- movement ---------- */
export const drift = (e, v, pad, start = 0) => Math.round(mod(e.t * v + start, e.w + pad * 2) - pad);
export const bob = (e, p = 0) => Math.round(Math.sin(e.t * 0.9 + p) * 3);
