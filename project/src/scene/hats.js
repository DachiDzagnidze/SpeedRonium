// The hero dresses for the world they are in. Hats sit on a round head of radius 9 at (x, y).
import { INK, TAU } from './props';
import { disc, dither, rect } from '../utils/draw';

// Centred rows of [half width, colour, shade], drawn with an ink outline.
function shape(g, x, y, rows) {
  rows.forEach(([w], i) => rect(g, INK, x - w - 1, y + i, w * 2 + 3, 1));
  const [top] = rows[0];
  const [low] = rows[rows.length - 1];
  rect(g, INK, x - top, y - 1, top * 2 + 1, 1);
  rect(g, INK, x - low, y + rows.length, low * 2 + 1, 1);
  rows.forEach(([w, c, d], i) => {
    rect(g, c, x - w, y + i, w * 2 + 1, 1);
    if (d) rect(g, d, x + Math.ceil(w * 0.45), y + i, w - Math.ceil(w * 0.45) + 1, 1);
  });
}
const many = (n, row) => Array.from({ length: n }, () => row);

const Y = '#ffcf3f';
const T = '#c77a1e';
const B = '#3557b8';
const R = '#e8483c';
const W = '#fdf3dc';

const bubble = (g, x, y, t) => {
  for (let i = 0; i < 84; i++) { const a = (i / 84) * TAU; rect(g, i > 42 && i < 62 ? '#ffffff' : '#a8d8f0', x + Math.cos(a) * 13, y + Math.sin(a) * 13, 1, 1); }
  g.fillStyle = dither(g, '#c8f0ff', 0.12); g.beginPath(); g.arc(x, y, 12, 0, TAU); g.fill();
  rect(g, '#ffffff', x - 8, y - 8, 2, 4); rect(g, '#ffffff', x - 6, y - 10, 3, 2);
  rect(g, '#c4d0dc', x - 7, y + 11, 15, 3); rect(g, '#7a8ea0', x - 7, y + 13, 15, 1); rect(g, '#c4d0dc', x + 12, y - 9, 1, 8); rect(g, Math.floor(t * 3) % 2 ? '#ff6259' : '#ffcf3f', x + 11, y - 12, 3, 3);
};

const HATS = {
  ancient: (g, x, y) => {
    shape(g, x, y - 14, [[4, Y], [6, B], [8, Y], [9, B], [10, Y], [10, B], [11, Y], [10, Y]]);
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const a = s < 0 ? x - 13 : x + 10; rect(g, INK, a - 1, y - 6 + i, 6, 1); rect(g, i % 3 === 2 ? B : Y, a, y - 6 + i, 4, 1); }
    rect(g, INK, x - 2, y - 19, 5, 6); rect(g, Y, x - 1, y - 18, 3, 5); rect(g, R, x, y - 17, 1, 2);
  },
  rome: (g, x, y) => {
    shape(g, x, y - 20, [[3, R], [7, R], [9, R, '#a02c40'], [10, R, '#a02c40'], [10, '#a02c40']]);
    for (let i = -9; i < 10; i += 3) rect(g, '#a02c40', x + i, y - 18, 1, 3);
    shape(g, x, y - 14, [[7, Y, T], [9, Y, T], [9, Y, T], [10, Y, T], [10, Y, T], [11, T]]);
    for (const s of [-1, 1]) { rect(g, INK, x + (s < 0 ? -12 : 8), y - 7, 5, 12); rect(g, s < 0 ? Y : T, x + (s < 0 ? -11 : 9), y - 7, 3, 10); }
  },
  silk: (g, x, y, t) => {
    shape(g, x, y - 17, [[4, W], [7, W, '#d8c4a8'], [9, W, '#d8c4a8'], [10, '#e8d8bc'], [10, W, '#d8c4a8'], [11, W, '#d8c4a8'], [11, '#e8d8bc'], [10, W, '#d8c4a8'], [10, '#e8d8bc'], [9, W]]);
    rect(g, INK, x - 3, y - 15, 7, 7); rect(g, Y, x - 2, y - 14, 5, 5); rect(g, R, x - 1, y - 13, 3, 3);
    for (let i = 0; i < 8; i++) rect(g, i % 2 ? '#4fc0b8' : '#8fe8d8', x + Math.round(Math.sin(t * 3 + i * 0.3) * i * 0.18), y - 15 - i, i > 4 ? 3 : 2, 1);
  },
  viking: (g, x, y) => {
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const a = x + s * (10 + Math.round(Math.sin(i / 3.2) * 4)); const w = i > 6 ? 1 : i > 3 ? 2 : 3; rect(g, INK, a - 1 - (s < 0 ? w - 1 : 0), y - 9 - i, w + 2, 1); rect(g, i > 5 ? '#ffffff' : '#f0dcb8', a - (s < 0 ? w - 1 : 0), y - 9 - i, w, 1); }
    shape(g, x, y - 15, [[5, '#c4d0e0', '#8494b0'], [7, '#c4d0e0', '#8494b0'], [8, '#c4d0e0', '#8494b0'], [9, '#c4d0e0', '#8494b0'], [10, '#c4d0e0', '#8494b0'], [10, '#c4d0e0', '#8494b0'], [10, Y, T], [10, Y, T]]);
    rect(g, Y, x - 1, y - 15, 3, 9); rect(g, Y, x, y - 7, 1, 4);
  },
  medieval: (g, x, y, t, dir) => {
    shape(g, x, y - 15, [[3, '#4fa05c'], [6, '#4fa05c', '#2f7048'], [8, '#4fa05c', '#2f7048'], [9, '#4fa05c', '#2f7048'], [9, '#4fa05c', '#2f7048'], [10, '#8a5236'], [12, '#4fa05c', '#2f7048'], [10, '#2f7048']]);
    for (let i = 0; i < 12; i++) rect(g, i < 9 ? R : '#ffb0a0', x - dir * (6 + Math.round(i * 0.9)), y - 12 - Math.round(i * 0.8), 2, 3);
  },
  sail: (g, x, y) => {
    shape(g, x, y - 17, [[3, '#2c2a48'], [6, '#2c2a48'], [8, '#2c2a48'], [10, '#2c2a48'], [11, '#2c2a48'], [12, '#2c2a48'], [13, '#2c2a48'], [13, Y], [11, '#1c1a34']]);
    rect(g, W, x - 3, y - 15, 7, 4); rect(g, W, x - 2, y - 11, 5, 2); rect(g, INK, x - 2, y - 14, 2, 2); rect(g, INK, x + 1, y - 14, 2, 2);
  },
  edo: (g, x, y) => shape(g, x, y - 18, [[1, '#f0d48c'], [3, '#f0d48c', '#c49a54'], [4, '#dcb468'], [6, '#f0d48c', '#c49a54'], [7, '#f0d48c', '#c49a54'], [9, '#dcb468'], [10, '#f0d48c', '#c49a54'], [12, '#f0d48c', '#c49a54'], [13, '#dcb468'], [14, '#f0d48c', '#c49a54'], [14, '#a87c3c']]),
  steam: (g, x, y) => {
    shape(g, x, y - 21, [...many(9, [7, '#3a3450', '#28243c']), [7, R], [7, R], [7, '#3a3450'], [12, '#3a3450', '#28243c'], [12, '#28243c']]);
    rect(g, '#5a5474', x - 6, y - 20, 2, 8);
    for (const dx of [-4, 4]) { disc(g, INK, x + dx, y - 10, 3); disc(g, T, x + dx, y - 10, 2); rect(g, '#8fe0f0', x + dx - 1, y - 11, 2, 2); }
  },
  canyon: (g, x, y) => {
    for (const s of [-1, 1]) { rect(g, INK, x + s * 14 - 2, y - 12, 4, 6); rect(g, '#a8683c', x + s * 14 - 1, y - 11, 2, 4); }
    shape(g, x, y - 18, [[4, '#c4804c'], [6, '#c4804c', '#8a5236'], [6, '#c4804c', '#8a5236'], [7, '#c4804c', '#8a5236'], [7, '#c4804c', '#8a5236'], [7, '#c4804c', '#8a5236'], [7, R], [7, R], [14, '#c4804c', '#8a5236'], [13, '#8a5236']]);
    rect(g, '#8a5236', x - 1, y - 18, 3, 3); rect(g, Y, x - 1, y - 12, 3, 2);
  },
  belle: (g, x, y) => shape(g, x, y - 15, [[8, '#fbe8b0', '#dcc07c'], [8, '#fbe8b0', '#dcc07c'], [8, '#fbe8b0', '#dcc07c'], [8, B], [8, R], [8, B], [13, '#fbe8b0', '#dcc07c'], [13, '#dcc07c']]),
  neon: (g, x, y) => {
    shape(g, x, y - 17, [[5, '#5a5a8a'], [7, '#5a5a8a', '#3c3c68'], [8, '#5a5a8a', '#3c3c68'], [8, '#5a5a8a', '#3c3c68'], [8, '#5a5a8a', '#3c3c68'], [8, W], [8, W], [13, '#5a5a8a', '#3c3c68'], [12, '#3c3c68']]);
    rect(g, '#3c3c68', x - 2, y - 17, 5, 1); rect(g, '#ff6f91', x + 5, y - 15, 2, 4);
  },
  space: bubble,
  arcade: (g, x, y) => {
    rect(g, INK, x - 10, y - 10, 21, 5); rect(g, '#ff5cb0', x - 9, y - 9, 19, 1); rect(g, W, x - 9, y - 8, 19, 1); rect(g, '#5ee6e0', x - 9, y - 7, 19, 1);
    rect(g, INK, x - 8, y - 4, 17, 6); rect(g, '#ff5cb0', x - 7, y - 3, 6, 4); rect(g, '#ff5cb0', x + 2, y - 3, 6, 4); rect(g, '#ffcf3f', x - 7, y - 1, 6, 1); rect(g, '#ffcf3f', x + 2, y - 1, 6, 1); rect(g, '#ffffff', x - 6, y - 3, 2, 1); rect(g, '#ffffff', x + 3, y - 3, 2, 1);
  },
  now: (g, x, y, t) => {
    for (let i = -10; i <= 10; i++) { const h = Math.round(Math.sqrt(1 - (i / 11.5) ** 2) * 13); rect(g, INK, x + i, y - h - 1, 1, 4); rect(g, i < 3 ? '#f4fbff' : '#b7cfe0', x + i, y - h, 1, 2); }
    for (const s of [-1, 1]) { const a = s < 0 ? x - 14 : x + 9; rect(g, INK, a, y - 6, 6, 11); rect(g, '#58c7f3', a + 1, y - 5, 4, 9); rect(g, '#2a6fae', a + 1, y + 2, 4, 2); }
    if (Math.floor(t * 2.2) % 2) { rect(g, '#ffffff', x + 17, y - 14, 1, 5); rect(g, '#ffffff', x + 15, y - 10, 2, 2); rect(g, '#ffffff', x + 18, y - 14, 2, 1); }
  },
  grove: (g, x, y, t) => {
    const P = '#7a5fc4';
    const D = '#533c94';
    shape(g, x, y - 23, [[1, P], [2, P], [2, P], [3, P, D], [4, P, D], [4, P, D], [5, P, D], [6, P, D], [6, P, D], [7, P, D], [7, P, D], [8, P, D], [8, Y, T], [8, Y, T], [14, P, D], [13, D]]);
    rect(g, INK, x + 1, y - 26, 5, 4); rect(g, P, x + 2, y - 25, 3, 2);
    for (const [a, b] of [[-3, -14], [2, -17], [4, -12]]) rect(g, Math.sin(t * 4 + a) > 0 ? '#fff6c8' : Y, x + a, y + b, 2, 2);
  },
  kingdom: (g, x, y, t) => {
    for (const [dx, h] of [[-9, 6], [-5, 4], [0, 8], [4, 4], [8, 6]]) { rect(g, INK, x + dx - 1, y - 11 - h, 4, h + 2); rect(g, Y, x + dx, y - 10 - h, 2, h + 2); rect(g, dx ? '#58c7f3' : R, x + dx, y - 11 - h, 2, 2); }
    shape(g, x, y - 12, [[10, Y, T], [10, Y, T], [10, Y, T], [10, Y, T], [10, T]]);
    for (const dx of [-6, 0, 6]) rect(g, dx ? '#4fd17a' : R, x + dx - 1, y - 11, 3, 2);
    if (Math.floor(t * 1.4) % 3 === 0) { rect(g, '#ffffff', x - 8, y - 15, 1, 5); rect(g, '#ffffff', x - 10, y - 13, 5, 1); }
  },
  museum: (g, x, y, t, dir) => {
    shape(g, x, y - 16, [[7, '#3f5a9c', '#2c407c'], [10, '#3f5a9c', '#2c407c'], [11, '#3f5a9c', '#2c407c'], [10, '#3f5a9c', '#2c407c'], [8, INK], [9, INK]]);
    rect(g, INK, x + (dir > 0 ? -2 : -11), y - 10, 14, 4); rect(g, '#28243c', x + (dir > 0 ? -1 : -10), y - 9, 12, 2);
    rect(g, Y, x - 2, y - 16, 5, 5); rect(g, T, x - 1, y - 14, 3, 2); rect(g, W, x, y - 15, 1, 1);
  },
  moon: bubble,
  finish: (g, x, y) => {
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a = 1.0 + i * 0.27; const px = x + s * Math.sin(a) * 11; const py = y - Math.cos(a - 0.35) * 11; rect(g, INK, px - 2, py - 1, 5, 4); rect(g, i % 2 ? '#ffcf3f' : '#ffe27a', px - 1, py, 3, 2); }
    rect(g, INK, x - 3, y - 14, 7, 5); rect(g, R, x - 2, y - 13, 5, 3);
  },
};

export function drawHat(g, world, x, y, t, dir) {
  HATS[world]?.(g, x, y, t, dir);
}
