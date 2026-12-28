// The landscapes that joined later: seven more eras, and the museum hall for WikiTrivia.
// Each has the same shape as the ones in worlds.js.
import { disc, peak, rect, ridge } from '../utils/draw';
import { INK, STRIP, TAU, crate, flower, palm, pine, rock, runeStone, spread, temple, tuft, urn } from './props';

/* ---------- Rome ---------- */
// An opening with a round top, `w` wide, standing on `base`.
function archway(g, c, cx, base, w, h) {
  const r = Math.floor(w / 2);
  rect(g, c, cx - r, base - h + r, w, h - r);
  for (let i = 0; i < r; i++) {
    const half = Math.round(Math.sqrt(r * r - (r - i) ** 2));
    rect(g, c, cx - half, base - h + i, half * 2 + (w % 2), 1);
  }
}

function aqueduct(g, G, top, wall, shade, step) {
  rect(g, wall, 0, G - top, STRIP, top);
  rect(g, shade, 0, G - top + 3, STRIP, 1);
  g.globalCompositeOperation = 'destination-out';
  for (let x = step / 2; x < STRIP; x += step) {
    archway(g, '#000', x, G, step - 7, top - 22);
    for (const dx of [-step / 4, step / 4]) archway(g, '#000', x + dx, G - top + 18, step / 2 - 4, 12);
  }
  g.globalCompositeOperation = 'source-atop';
  for (let x = 0; x < STRIP; x += step) rect(g, shade, x + 2, G - top + 4, 2, top);
  g.globalCompositeOperation = 'source-over';
}

function colosseum(g, x, G) {
  const W = 128;
  const top = (i) => (i < 74 ? 58 : i < 86 ? 50 : i < 98 ? 42 : 38);
  for (let i = 0; i < W; i++) {
    const k = i / W;
    const edge = Math.sqrt(1 - (k * 2 - 1) ** 2);
    const c = k < 0.3 ? '#f2dcb0' : k < 0.66 ? '#e2c48e' : k < 0.86 ? '#c49c68' : '#a47c54';
    rect(g, c, x + i, G - top(i) + (1 - edge) * 5, 1, top(i));
  }
  for (let tier = 0; tier < 4; tier++) {
    const base = G - 3 - tier * 14;
    for (let n = -6; n <= 6; n++) {
      const a = n * 0.235;
      const cx = Math.round(x + W / 2 + Math.sin(a) * (W / 2 - 3));
      const w = Math.max(2, Math.round(8 * Math.cos(a)));
      if (base - 12 < G - top(cx - x) + 2) continue;
      if (tier < 3) archway(g, n < 3 ? '#7a5344' : '#5c3c3c', cx, base, w, 10);
      else rect(g, '#7a5344', cx - 1, base - 8, 2, 4);
    }
    if (tier) for (let i = 2; i < W - 2; i++) if (top(i) > tier * 14 + 2) rect(g, i < 74 ? '#fff0cc' : '#d8b482', x + i, G - tier * 14, 1, 1);
  }
}

function cypress(g, x, G, h, lit = '#3f8a5c', dark = '#27604a') {
  rect(g, '#5c4034', x, G - 4, 2, 4);
  for (let i = 0; i < h; i++) {
    const half = Math.max(1, Math.round(Math.sin(Math.min(1, (i + 1) / (h * 0.86)) ** 0.8 * Math.PI * 0.62) * (h / 8)));
    rect(g, lit, x + 1 - half, G - 3 - h + i, half, 1);
    rect(g, dark, x + 1, G - 3 - h + i, half, 1);
  }
}

function triumph(g, x, G) {
  rect(g, '#f0dcb4', x, G - 42, 52, 42);
  rect(g, '#c8a878', x + 44, G - 42, 8, 42);
  rect(g, '#fff0cc', x - 2, G - 31, 56, 2);
  rect(g, '#c8a878', x - 1, G - 29, 54, 1);
  archway(g, '#6a4840', x + 26, G, 15, 25);
  archway(g, '#6a4840', x + 9, G, 7, 15);
  archway(g, '#6a4840', x + 43, G, 7, 15);
  for (let i = 0; i < 30; i += 3) rect(g, '#b08a5c', x + 11 + i, G - 38, 2, 3);
  for (const dx of [14, 22, 30]) { rect(g, '#d8983c', x + dx, G - 47, 6, 4); rect(g, '#d8983c', x + dx + 5, G - 50, 3, 4); rect(g, '#b0742c', x + dx, G - 43, 1, 2); rect(g, '#b0742c', x + dx + 4, G - 43, 1, 2); }
}

function column(g, x, G, h, broken) {
  rect(g, '#d8c4a0', x - 2, G - 3, 12, 3);
  rect(g, '#f6e8cc', x, G - h, 8, h - 3);
  for (const dx of [2, 5]) rect(g, '#d8c4a0', x + dx, G - h, 1, h - 3);
  rect(g, '#b89c78', x + 7, G - h, 1, h - 3);
  if (broken) for (let i = 0; i < 8; i++) g.clearRect(x + i, G - h, 1, (i * 5) % 4);
  else { rect(g, '#fff4dc', x - 2, G - h - 3, 12, 3); rect(g, '#d8c4a0', x - 1, G - h, 10, 1); }
}

function standard(g, x, G) {
  rect(g, '#7a5236', x, G - 44, 2, 44);
  rect(g, '#ffcf3f', x - 4, G - 50, 10, 3); rect(g, '#ffcf3f', x - 1, G - 53, 4, 4);
  rect(g, INK, x - 7, G - 43, 16, 21); rect(g, '#c93d4b', x - 6, G - 42, 14, 18); rect(g, '#a02c40', x + 5, G - 42, 3, 18);
  rect(g, '#ffcf3f', x - 6, G - 42, 14, 2); rect(g, '#ffcf3f', x - 6, G - 25, 14, 1);
  rect(g, '#ffcf3f', x - 2, G - 37, 6, 6); rect(g, '#c93d4b', x, G - 35, 2, 2);
}

/* ---------- Silk Road ---------- */
function greatWall(g, G, height, amp, seed) {
  ridge(g, '#9a6a90', STRIP, G, height, amp, seed, 1);
  // Follow the top of the ridge that was just painted.
  const px = g.getImageData(0, 0, STRIP, G).data;
  const crest = Array.from({ length: STRIP }, (_, x) => { let y = 0; while (y < G && px[(y * STRIP + x) * 4 + 3] === 0) y += 1; return y; });
  for (let x = 0; x < STRIP; x++) {
    rect(g, '#d8a488', x, crest[x] - 5, 1, 5);
    rect(g, '#b07c78', x, crest[x] - 2, 1, 3);
    if (x % 4 < 2) rect(g, '#d8a488', x, crest[x] - 7, 1, 2);
  }
  for (let x = 40; x < STRIP; x += 100) {
    const y = crest[x];
    rect(g, '#e4b494', x - 7, y - 17, 14, 18); rect(g, '#b07c78', x + 2, y - 17, 5, 18);
    for (let i = 0; i < 14; i += 4) rect(g, '#e4b494', x - 7 + i, y - 20, 2, 3);
    rect(g, '#6a3f5c', x - 4, y - 12, 3, 4); rect(g, '#6a3f5c', x + 1, y - 12, 3, 4);
  }
}

function pagoda(g, x, G, tiers, w, [wall, shade, roof, tip]) {
  let y = G;
  rect(g, '#8a6a70', x - w / 2 - 3, y - 4, w + 6, 4);
  y -= 4;
  for (let t = 0; t < tiers; t++) {
    const tw = Math.round(w * (1 - t * (0.62 / tiers)));
    const h = 11 - Math.min(3, t);
    rect(g, wall, x - tw / 2, y - h, tw, h); rect(g, shade, x + tw / 4, y - h, tw / 4, h);
    for (let i = 3; i < tw - 3; i += 5) rect(g, t % 2 ? '#ffd76a' : '#ffe9a0', x - tw / 2 + i, y - h + 4, 2, 3);
    const rw = tw + 12;
    for (let i = 0; i < 5; i++) { const half = Math.round(rw / 2 - i * 1.7); rect(g, i < 2 ? tip : roof, x - half, y - h - i, half * 2, 1); }
    for (const s of [-1, 1]) { rect(g, tip, x + s * (rw / 2) - (s > 0 ? 0 : 2), y - h - 2, 2, 2); rect(g, tip, x + s * (rw / 2 + 2) - 1, y - h - 4, 2, 2); }
    y -= h + 4;
  }
  rect(g, tip, x - 1, y - 9, 2, 9); rect(g, '#ffcf3f', x - 2, y - 11, 4, 3);
}

function mosque(g, x, G) {
  rect(g, '#f0d8b0', x, G - 26, 56, 26); rect(g, '#d0b088', x + 46, G - 26, 10, 26);
  rect(g, '#3f9a9c', x, G - 27, 56, 3); rect(g, '#ffcf3f', x, G - 24, 56, 1);
  archway(g, '#2f6f7c', x + 28, G, 17, 23); archway(g, '#1f4a5c', x + 28, G, 11, 17);
  for (const dx of [8, 48]) archway(g, '#8a6a70', x + dx, G - 4, 7, 12);
  rect(g, '#f0d8b0', x + 16, G - 34, 24, 8); rect(g, '#d0b088', x + 34, G - 34, 6, 8);
  for (let i = 0; i < 22; i++) {
    const k = i / 21;
    const half = Math.round(k < 0.45 ? k * 26 + 1 : 12.7 + Math.sin((k - 0.45) * 5) * 1.6);
    rect(g, i % 5 === 4 ? '#7ce0d0' : '#4fc0b8', x + 28 - half, G - 56 + i, half, 1); rect(g, '#2f8f98', x + 28, G - 56 + i, half, 1);
  }
  rect(g, '#ffcf3f', x + 27, G - 62, 2, 6);
  for (const dx of [-9, 60]) {
    rect(g, '#f0d8b0', x + dx, G - 58, 6, 58); rect(g, '#d0b088', x + dx + 4, G - 58, 2, 58);
    for (let i = 0; i < 40; i += 9) rect(g, '#3f9a9c', x + dx, G - 16 - i, 6, 2);
    rect(g, '#fff0cc', x + dx - 2, G - 60, 10, 3); peak(g, '#4fc0b8', '#2f8f98', x + dx + 3, G - 60, 9, 4);
  }
}

function yurt(g, x, G, band) {
  rect(g, '#f6ead8', x, G - 11, 28, 11); rect(g, '#d8c0a8', x + 20, G - 11, 8, 11);
  for (let i = 0; i < 9; i++) { const half = 16 - Math.round((i * i) / 6.5); rect(g, '#fff6e6', x + 14 - half, G - 12 - i, half, 1); rect(g, '#dcc6b0', x + 14, G - 12 - i, half, 1); }
  rect(g, band, x, G - 10, 28, 2); rect(g, band, x + 11, G - 22, 6, 2);
  rect(g, '#8f4a4c', x + 10, G - 8, 8, 8); rect(g, '#ffcf3f', x + 12, G - 5, 1, 2);
}

/* ---------- Vikings ---------- */
function fjord(g, x, G, h, w, seed) {
  for (let i = 0; i < h; i++) {
    const k = i / h;
    const l = Math.round(w * k ** 0.8 * (1 + 0.1 * Math.sin(i * 0.5 + seed)));
    const r = Math.round(w * k ** 1.25 * (1 + 0.1 * Math.sin(i * 0.7 + seed * 2)));
    const snow = i < h * 0.4 + Math.sin(i * 1.7 + seed) * 6;
    rect(g, snow ? '#c8dcec' : '#3f5a7c', x - l, G - h + i, l, 1);
    rect(g, snow ? '#7f9cc0' : '#2b4264', x, G - h + i, r, 1);
    if (!snow && i % 6 === 1) { rect(g, '#5f7c9c', x - Math.round(l * 0.6), G - h + i, 5, 1); rect(g, '#1f3452', x + Math.round(r * 0.4), G - h + i, 6, 1); }
  }
}

function longhouse(g, x, G) {
  rect(g, '#5c4038', x + 3, G - 11, 50, 11);
  for (let i = 0; i < 50; i += 4) rect(g, '#7a5648', x + 3 + i, G - 11, 2, 11);
  for (let i = 0; i < 17; i++) { rect(g, i < 6 ? '#eef6ff' : i % 3 ? '#8a7450' : '#6f5a42', x + Math.round(i > 8 ? 0 : (9 - i) * 0.6), G - 27 + i, 56 - Math.round(i > 8 ? 0 : (9 - i) * 1.2), 1); }
  for (const [px, d] of [[x + 1, -1], [x + 53, 1]]) for (let i = 0; i < 9; i++) rect(g, '#4a3230', px + d * Math.round(i / 2), G - 27 - i, 3, 2);
  rect(g, '#2a1c24', x + 23, G - 10, 10, 10); rect(g, '#ffb03c', x + 25, G - 8, 6, 8); rect(g, '#ffe27a', x + 27, G - 5, 2, 5);
  for (const dx of [9, 42]) { disc(g, INK, x + dx + 2, G - 6, 4); disc(g, dx < 20 ? '#ff6259' : '#58c7f3', x + dx + 2, G - 6, 3); rect(g, '#fdf3dc', x + dx + 2, G - 9, 1, 7); }
}

const snowPine = (g, x, G, h) => {
  pine(g, x, G, h, '#2f6a6c', '#1f4a56', '#3a2c34');
  for (let i = 0; i < 3; i++) { const y = G - 3 - Math.round(h * (0.3 + i * 0.27)); rect(g, '#dcebf8', x - 3 + i, y, 4 - i, 1); rect(g, '#dcebf8', x - 5 + i, y + 1, 5 - i, 1); }
};

/* ---------- Samurai ---------- */
function fuji(g, x, G, h) {
  for (let i = 0; i < h; i++) {
    const half = Math.round(9 + (i / h) ** 1.45 * h * 1.72);
    const snow = i < h * 0.3;
    rect(g, snow ? '#ffffff' : '#7a8ec8', x - half, G - h + i, half + 4, 1);
    rect(g, snow ? '#d4dcf2' : '#5f72b0', x + 4, G - h + i, half - 4, 1);
  }
  // Snow running down the gullies in tongues of different lengths
  const line = Math.round(G - h * 0.7);
  const reach = Math.round(9 + 0.3 ** 1.45 * h * 1.72);
  for (let k = -reach; k < reach; k += 5) {
    const long = 5 + ((k * k + 7 * k + 90) % 11);
    for (let i = 0; i < long; i++) rect(g, k < 3 ? '#ffffff' : '#d4dcf2', x + k + (k * i) / 26 + i / 5, line + i, Math.max(1, 5 - (i / long) * 5), 1);
  }
}

function torii(g, x, G, s = 1) {
  const R = (c, a, b, w, h) => rect(g, c, x + a * s, G - b * s, w * s, h * s);
  R('#a02c40', 5, 28, 4, 28); R('#e8483c', 5, 28, 2, 28); R('#a02c40', 31, 28, 4, 28); R('#e8483c', 31, 28, 2, 28);
  R('#3a2438', 4, 3, 6, 3); R('#3a2438', 30, 3, 6, 3);
  R('#e8483c', 1, 23, 38, 3); R('#a02c40', 1, 21, 38, 1); R('#e8483c', 18, 29, 4, 7);
  R('#e8483c', -2, 32, 44, 3); R('#3a2438', -4, 35, 48, 3); R('#3a2438', -6, 37, 5, 3); R('#3a2438', 41, 37, 5, 3);
}

function sakura(g, x, G, s) {
  for (let i = 0; i < 16; i++) rect(g, i % 4 ? '#6a4450' : '#4f3240', x + Math.round(Math.sin(i / 5) * 2), G - i, 3, 1);
  for (let i = 0; i < 7; i++) { rect(g, '#6a4450', x - i, G - 13 - i, 2, 1); rect(g, '#6a4450', x + 3 + i, G - 12 - i, 2, 1); }
  const puffs = [[-10, 19, 7], [10, 20, 7], [0, 25, 9], [-5, 31, 6], [7, 30, 6]];
  for (const [a, b, r] of puffs) disc(g, '#d8789c', x + a * s, G - b * s, Math.round(r * s));
  for (const [a, b, r] of puffs) disc(g, '#ffb0cc', x + a * s - 1, G - b * s - 2, Math.round(r * s) - 2);
  for (const [a, b, r] of puffs) { rect(g, '#ffe0ea', x + a * s - r / 2, G - (b + r / 2) * s, 3, 1); rect(g, '#ffe0ea', x + a * s - r / 2 - 1, G - (b + r / 2) * s + 1, 2, 1); rect(g, '#e88fb0', x + a * s + 2, G - (b - 2) * s, 2, 1); }
}

function stoneLantern(g, x, G) {
  rect(g, '#8a8fa8', x - 5, G - 3, 11, 3); rect(g, '#a8aec4', x - 2, G - 12, 5, 9); rect(g, '#8a8fa8', x - 5, G - 14, 11, 2);
  rect(g, '#a8aec4', x - 4, G - 20, 9, 6); rect(g, '#ffd76a', x - 2, G - 19, 5, 4); rect(g, '#6f748f', x - 7, G - 22, 15, 2); rect(g, '#8a8fa8', x - 5, G - 24, 11, 2); rect(g, '#6f748f', x - 1, G - 27, 3, 3);
}

function redBridge(g, x, G) {
  for (let i = 0; i <= 66; i++) {
    const y = Math.round(Math.sin((i / 66) * Math.PI) * 13);
    rect(g, '#7a2438', x + i, G - y - 2, 1, 4); rect(g, '#e8483c', x + i, G - y - 4, 1, 2);
    rect(g, '#e8483c', x + i, G - y - 13, 1, 2);
    if (i % 11 === 0) { rect(g, '#c23440', x + i, G - y - 13, 2, 10); rect(g, '#ffcf3f', x + i, G - y - 15, 2, 2); }
  }
}

/* ---------- Belle Époque ---------- */
function eiffel(g, x, G, h) {
  const half = (k) => 1.4 + 24 * k ** 2.7;
  for (let i = 0; i < h; i++) {
    const k = i / h;
    const a = Math.round(half(k));
    const y = G - h + i;
    const t = k < 0.42 ? a * 2 : k < 0.72 ? 4 : 6;
    const lit = (n) => ((i + n) % 5 === 0 ? '#ffd76a' : '#a86a6c');
    if (k < 0.42) { rect(g, '#a86a6c', x - a, y, a * 2 + 1, 1); if (i % 3 === 0 && a > 1) rect(g, '#7a4660', x - a + 1, y, a * 2 - 1, 1); }
    else {
      rect(g, lit(0), x - a, y, t, 1); rect(g, '#7a4660', x + a - t + 1, y, t, 1);
      if (i % 4 === 1) { rect(g, '#7a4660', x - a + 1, y, t - 2, 1); }
    }
  }
  for (const [k, e] of [[0.42, 3], [0.72, 4]]) { const a = Math.round(half(k)) + e; rect(g, '#c98a70', x - a, G - h + h * k, a * 2 + 1, 3); rect(g, '#7a4660', x - a, G - h + h * k + 3, a * 2 + 1, 1); }
  for (let i = -15; i <= 15; i++) rect(g, '#a86a6c', x + i, G - 21 + Math.round(15 - Math.sqrt(225 - i * i)), 1, 2);
  rect(g, '#c98a70', x - 2, G - h - 5, 5, 5); rect(g, '#fff0b0', x - 1, G - h - 4, 3, 2); rect(g, '#a86a6c', x, G - h - 12, 1, 7);
}

// Paris blocks with slate mansard roofs and lit windows.
function mansion(g, x, G, w, h, r) {
  rect(g, '#d8b0a0', x, G - h, w, h); rect(g, '#a87c88', x + w - 4, G - h, 4, h);
  rect(g, '#5a4a7c', x + 1, G - h - 9, w - 2, 9); rect(g, '#6f5f94', x + 2, G - h - 9, w - 6, 2); rect(g, '#f0d0b8', x - 1, G - h - 1, w + 2, 2);
  for (let i = 4; i < w - 5; i += 7) { rect(g, '#f0d0b8', x + i - 1, G - h - 7, 5, 6); rect(g, '#ffe08a', x + i, G - h - 6, 3, 4); }
  for (let y = G - h + 5; y < G - 6; y += 9) for (let i = 4; i < w - 5; i += 7) { rect(g, r() < 0.62 ? '#ffd76a' : '#5a4468', x + i, y, 3, 5); rect(g, '#8a6478', x + i - 1, y + 5, 5, 1); }
  rect(g, '#8a5a6c', x + w * 0.7, G - h - 14, 4, 6);
}

function gaslamp(g, x, G) {
  rect(g, '#2a2044', x, G - 30, 2, 30); rect(g, '#2a2044', x - 2, G - 3, 6, 3); rect(g, '#2a2044', x - 3, G - 31, 8, 1);
  rect(g, '#fff0b0', x - 2, G - 37, 6, 6); rect(g, '#ffd76a', x + 2, G - 37, 2, 6); rect(g, '#2a2044', x - 3, G - 39, 8, 2); rect(g, '#2a2044', x, G - 41, 2, 2);
}

function posterPillar(g, x, G) {
  rect(g, '#2f5a4c', x, G - 24, 13, 24); rect(g, '#ffcf3f', x + 1, G - 20, 6, 8); rect(g, '#ff6259', x + 7, G - 19, 5, 9); rect(g, '#fdf3dc', x + 2, G - 11, 6, 7); rect(g, '#58c7f3', x + 8, G - 9, 4, 5);
  rect(g, INK, x + 3, G - 18, 2, 4); rect(g, '#2f5a4c', x - 2, G - 27, 17, 3); disc(g, '#3f7a62', x + 6, G - 28, 4); rect(g, '#ffcf3f', x + 6, G - 36, 1, 4);
}

/* ---------- Space Age ---------- */
function dish(g, x, G, s) {
  for (let i = 0; i < 12 * s; i++) rect(g, i % 3 ? '#c9d3dc' : '#8a9aa8', x - 1 - i / 4, G - 12 * s + i, 3 + i / 2, 1);
  for (let i = 0; i < 9 * s; i++) { const half = Math.round(Math.sqrt(1 - (i / (9 * s)) ** 2) * 13 * s); const cx = x + i * 0.55; rect(g, '#ffffff', cx - half, G - 21 * s + i, half, 1); rect(g, '#b4c4d0', cx, G - 21 * s + i, half, 1); }
  rect(g, '#6f8090', x - 1, G - 28 * s, 1, 8 * s); rect(g, '#ff6259', x - 2, G - 30 * s, 3, 3);
}

function bigRocket(g, x, G) {
  rect(g, '#7a4a4c', x - 24, G - 92, 9, 92);
  for (let i = 0; i < 92; i += 7) { rect(g, '#b86a58', x - 24, G - 92 + i, 9, 1); for (let k = 0; k < 6; k++) rect(g, '#b86a58', x - 23 + k, G - 91 + i + k, 1, 1); }
  for (const y of [80, 58, 34]) rect(g, '#b86a58', x - 15, G - y, 8, 2);
  rect(g, '#ff6259', x - 21, G - 97, 3, 5);
  const part = (y, h, w, c, d) => { rect(g, c, x - w, G - y - h, w * 2, h); rect(g, d, x + Math.round(w * 0.35), G - y - h, Math.ceil(w * 0.65), h); };
  part(7, 30, 8, '#ffffff', '#c4d0dc'); part(37, 22, 7, '#ffffff', '#c4d0dc'); part(59, 14, 5, '#ffffff', '#c4d0dc');
  rect(g, INK, x - 8, G - 26, 8, 6); rect(g, INK, x, G - 20, 8, 6); rect(g, INK, x - 7, G - 42, 14, 3); rect(g, '#ff6259', x - 7, G - 54, 2, 10); rect(g, INK, x - 5, G - 61, 10, 2);
  peak(g, '#ffffff', '#c4d0dc', x, G - 73, 12, 5); rect(g, '#ff6259', x, G - 91, 1, 7);
  peak(g, '#8a9aa8', '#6f8090', x - 5, G, 8, 4); peak(g, '#8a9aa8', '#6f8090', x + 5, G, 8, 4);
}

function needle(g, x, G) {
  for (let i = 0; i < 70; i++) { const a = Math.round(3 + Math.abs(i - 26) ** 1.5 / 34); rect(g, '#ffffff', x - a, G - 70 + i, 2, 1); rect(g, '#b4c4d0', x + a - 1, G - 70 + i, 2, 1); }
  rect(g, '#c9d3dc', x - 1, G - 70, 3, 70);
  rect(g, '#ff8a5c', x - 18, G - 75, 37, 3); rect(g, '#ffffff', x - 14, G - 78, 29, 3); rect(g, '#ffe08a', x - 11, G - 72, 23, 3); rect(g, '#d9573c', x - 14, G - 69, 29, 2); rect(g, '#ffffff', x - 7, G - 81, 15, 3); rect(g, '#ff6259', x, G - 96, 1, 15);
}

function diner(g, x, G) {
  rect(g, '#e8f4f0', x, G - 19, 66, 19); rect(g, '#ff6259', x, G - 16, 66, 2); rect(g, '#ff6259', x, G - 4, 66, 2);
  for (let i = 0; i < 5; i++) { rect(g, '#2f6f7c', x + 4 + i * 10, G - 13, 8, 7); rect(g, '#ffe08a', x + 5 + i * 10, G - 12, 6, 5); }
  rect(g, '#2f6f7c', x + 55, G - 13, 7, 13); for (let i = 0; i < 74; i++) rect(g, i % 8 < 4 ? '#ff6259' : '#ffffff', x - 4 + i, G - 22, 1, 4);
  // A boomerang sign with a starburst on top.
  rect(g, '#8a9aa8', x + 74, G - 52, 2, 52); rect(g, INK, x + 63, G - 49, 30, 13); rect(g, '#4fc0b8', x + 64, G - 48, 28, 11);
  const L = { D: ['##.', '#.#', '#.#', '#.#', '##.'], I: ['#', '#', '#', '#', '#'], N: ['#.#', '###', '###', '#.#', '#.#'], E: ['##', '#.', '##', '#.', '##'], R: ['##.', '#.#', '##.', '#.#', '#.#'] };
  let cx = x + 68;
  for (const ch of 'DINER') { L[ch].forEach((row, j) => [...row].forEach((v, i) => v === '#' && rect(g, '#fff6d8', cx + i, G - 45 + j, 1, 1))); cx += L[ch][0].length + 2; }
  for (let i = 0; i < 8; i++) for (let k = 0; k < (i % 2 ? 5 : 8); k++) rect(g, k > 5 ? '#ffcf3f' : '#ff8a5c', x + 75 + Math.cos((i / 8) * TAU) * k, G - 59 + Math.sin((i / 8) * TAU) * k, 1, 1);
}

function ranch(g, x, G, wall) {
  rect(g, wall, x, G - 12, 46, 12); for (let i = 0; i < 9; i++) rect(g, i < 1 ? '#ffffff' : '#c4705c', x - 4 + i * 0.6, G - 20 + i, 54 - i * 0.6, 1);
  rect(g, '#2f6f7c', x + 4, G - 9, 14, 6); rect(g, '#c2e8f0', x + 5, G - 8, 5, 4); rect(g, '#c2e8f0', x + 12, G - 8, 5, 4); rect(g, '#ff8a5c', x + 23, G - 9, 6, 9); rect(g, '#ffffff', x + 33, G - 9, 11, 9); for (let i = 0; i < 3; i++) rect(g, '#b4c4d0', x + 33, G - 7 + i * 3, 11, 1);
}

/* ---------- Arcade ---------- */
function wirePeak(g, x, G, h, w, line, fill) {
  for (let i = 0; i < h; i++) { const a = Math.round((i / h) * w); rect(g, fill, x - a, G - h + i, a * 2, 1); rect(g, line, x - a, G - h + i, 1, 1); rect(g, line, x + a, G - h + i, 1, 1); if (i % 9 === 8) rect(g, line, x - a, G - h + i, a * 2, 1); }
  for (const s of [-0.55, 0, 0.5]) for (let i = 0; i < h; i++) rect(g, line, x + (i / h) * w * s, G - h + i, 1, 1);
}

function neonTower(g, x, G, w, h, edge, r) {
  rect(g, '#1c0a3c', x, G - h, w, h); rect(g, edge, x, G - h, w, 1); rect(g, edge, x, G - h, 1, h); rect(g, edge, x + w - 1, G - h, 1, h);
  for (let y = G - h + 5; y < G - 3; y += 5) for (let i = 4; i < w - 4; i += 4) if (r() < 0.42) rect(g, r() < 0.5 ? '#ff8fd0' : '#5ee6e0', x + i, y, 2, 2);
}

function neonPalm(g, x, G, h) {
  for (let i = 0; i < h; i++) rect(g, '#14062c', x + Math.round(Math.sin(i / 12) * 3), G - i, 3, 1);
  const tx = x + Math.round(Math.sin(h / 12) * 3) + 1;
  for (const [dx, k] of [[-1, 0.2], [1, 0.2], [-1, 0.9], [1, 0.9], [-1, -0.5], [1, -0.5]]) for (let i = 0; i < 15; i++) { const y = G - h + Math.round(k * i * 0.5 + (i * i) / 22); rect(g, '#14062c', tx + dx * i, y, 2, 3 - (i > 11 ? 1 : 0)); if (k < 0) rect(g, '#ff5cb0', tx + dx * i, y - 1, 2, 1); }
}

function cabinet(g, x, G, c, d) {
  rect(g, INK, x - 1, G - 41, 24, 41); rect(g, c, x, G - 40, 22, 40); rect(g, d, x + 17, G - 40, 5, 40);
  rect(g, '#fff6d8', x + 1, G - 39, 16, 6); for (let i = 0; i < 4; i++) rect(g, ['#ff5cb0', '#5ee6e0', '#ffcf3f', '#8a5fc4'][i], x + 2 + i * 4, G - 37, 2, 2);
  rect(g, INK, x + 2, G - 32, 14, 12); rect(g, '#14325c', x + 3, G - 31, 12, 10); rect(g, '#4fd17a', x + 5, G - 29, 2, 2); rect(g, '#4fd17a', x + 10, G - 28, 2, 2); rect(g, '#ffcf3f', x + 8, G - 23, 3, 1);
  rect(g, '#2a1c4c', x - 2, G - 19, 22, 4); rect(g, '#ff6259', x + 2, G - 22, 2, 3); rect(g, '#ffcf3f', x + 9, G - 19, 2, 1); rect(g, '#58c7f3', x + 13, G - 19, 2, 1); rect(g, INK, x + 5, G - 11, 8, 6); rect(g, '#ffcf3f', x + 7, G - 9, 1, 3); rect(g, '#ffcf3f', x + 10, G - 9, 1, 3);
}

/* ---------- Museum ---------- */
const WALL = '#6a2f44';
function gallery(g, G) {
  rect(g, WALL, 0, 0, STRIP, G);
  // Damask wallpaper
  for (let y = 4; y < G - 26; y += 12) for (let x = 0; x < STRIP; x += 16) { const o = (y / 12) & 1 ? 8 : 0; rect(g, '#77384c', x + o + 3, y, 2, 6); rect(g, '#77384c', x + o + 1, y + 2, 6, 2); rect(g, '#5e283c', x + o + 3, y + 7, 2, 1); }
  // Tall windows onto the night
  for (let x = 60; x < STRIP; x += 160) {
    archway(g, '#e8c890', x, G - 30, 50, 88); archway(g, '#a8784c', x, G - 32, 44, 83);
    g.globalCompositeOperation = 'destination-out'; archway(g, '#000', x, G - 34, 38, 78); g.globalCompositeOperation = 'source-over';
    for (const dx of [-7, 6]) rect(g, '#a8784c', x + dx, G - 110, 2, 76);
    for (const dy of [54, 76, 96]) rect(g, '#a8784c', x - 19, G - dy, 38, 2);
    rect(g, '#f6dca8', x - 28, G - 34, 57, 4); rect(g, '#a8784c', x - 26, G - 30, 53, 2);
  }
  rect(g, '#4a2230', 0, G - 22, STRIP, 22); rect(g, '#d8a860', 0, G - 24, STRIP, 2); rect(g, '#8a5a44', 0, G - 22, STRIP, 1);
  for (let x = 6; x < STRIP; x += 32) { rect(g, '#5e2f3c', x, G - 18, 22, 14); rect(g, '#381824', x + 1, G - 17, 21, 13); rect(g, '#542938', x + 1, G - 17, 20, 12); }
}

const FACES = [['#f0c49c', '#6a4030'], ['#e0a880', '#2a1c24'], ['#f6d8b8', '#d8a03c']];
export const PORTRAITS = [140, 300, 460, 620].map((x, i) => ({ x, y: 78, face: i % 3 }));
function portrait(g, G, { x, y, face }) {
  const [skin, hair] = FACES[face];
  rect(g, INK, x - 15, G - y - 20, 31, 41); rect(g, '#e8b04c', x - 14, G - y - 19, 29, 39); rect(g, '#b0742c', x - 12, G - y - 17, 25, 35); rect(g, ['#2f5a5c', '#4a3a6a', '#5c4a30'][face], x - 11, G - y - 16, 23, 33);
  rect(g, ['#8f3047', '#2f4a7c', '#3a3a44'][face], x - 8, G - y + 6, 17, 11); rect(g, '#fdf3dc', x - 3, G - y + 5, 7, 5);
  rect(g, hair, x - 6, G - y - 11, 13, 12); rect(g, skin, x - 4, G - y - 7, 9, 12); rect(g, hair, x - 4, G - y - 8, 9, 2);
  rect(g, '#ffffff', x - 3, G - y - 3, 3, 2); rect(g, '#ffffff', x + 2, G - y - 3, 3, 2); rect(g, '#b86a58', x - 1, G - y + 2, 4, 1);
  if (face === 0) rect(g, hair, x - 2, G - y + 1, 6, 1);
}

function marble(g, x, G) {
  rect(g, '#f6ead8', x, 0, 20, G); for (const dx of [3, 8, 13]) rect(g, '#dcc8b4', x + dx, 0, 2, G); rect(g, '#b89c94', x + 17, 0, 3, G); rect(g, '#ffffff', x + 1, 0, 1, G);
  rect(g, '#e8c890', x - 3, G - 10, 26, 3); rect(g, '#f6ead8', x - 4, G - 7, 28, 7); rect(g, '#b89c94', x + 19, G - 7, 5, 7);
}

function knightArmour(g, x, G) {
  rect(g, '#8a5a44', x - 9, G - 5, 19, 5); rect(g, '#c98f55', x - 9, G - 5, 19, 1);
  const s = '#b4c0d4'; const d = '#7886a4';
  rect(g, INK, x - 6, G - 21, 13, 17); rect(g, s, x - 5, G - 20, 4, 15); rect(g, d, x + 2, G - 20, 4, 15); rect(g, INK, x - 8, G - 35, 17, 15); rect(g, s, x - 7, G - 34, 9, 13); rect(g, d, x + 2, G - 34, 6, 13); rect(g, '#ffcf3f', x - 1, G - 30, 3, 5);
  rect(g, INK, x - 5, G - 46, 11, 12); rect(g, s, x - 4, G - 45, 6, 10); rect(g, d, x + 2, G - 45, 3, 10); rect(g, INK, x - 3, G - 41, 8, 2); rect(g, '#ff6259', x - 1, G - 52, 3, 7); rect(g, '#c93d4b', x - 5, G - 51, 4, 4);
  rect(g, '#7a5236', x + 12, G - 56, 2, 56); peak(g, '#e8eef8', '#9aa8c0', x + 13, G - 55, 10, 4); rect(g, s, x + 7, G - 31, 6, 3);
}

function pedestal(g, x, G, top) {
  rect(g, '#f6ead8', x - 9, G - 22, 19, 22); rect(g, '#c8b0a4', x + 5, G - 22, 5, 22); rect(g, '#fff8ec', x - 11, G - 24, 23, 3); rect(g, '#dcc8b4', x - 11, G - 3, 23, 3);
  rect(g, '#d8a860', x - 5, G - 14, 9, 5); top(g, x, G - 24);
}

const rope = (g, x, G) => {
  for (const dx of [0, 34]) { rect(g, '#e8b04c', x + dx, G - 17, 2, 17); disc(g, '#ffcf3f', x + dx, G - 18, 2); rect(g, '#b0742c', x + dx - 2, G - 2, 6, 2); }
  for (let i = 2; i < 34; i++) rect(g, '#d3364a', x + i, G - 15 + Math.round(Math.sin((i / 34) * Math.PI) * 5), 1, 2);
};

const goldMask = (g, x, G) => {
  rect(g, INK, x - 8, G - 19, 17, 19); for (let i = 0; i < 17; i++) rect(g, i % 4 < 2 ? '#ffcf3f' : '#3557b8', x - 7, G - 18 + i, 15, 1);
  rect(g, '#ffcf3f', x - 4, G - 15, 9, 12); rect(g, '#c77a1e', x + 3, G - 15, 2, 12); rect(g, INK, x - 3, G - 11, 2, 1); rect(g, INK, x + 2, G - 11, 2, 1); rect(g, '#c77a1e', x - 1, G - 7, 3, 1); rect(g, '#3557b8', x, G - 4, 1, 4);
};

/* ---------- the worlds ---------- */
export const LANDS = {
  rome: {
    sky: ['#2f7fc4', '#54a4d8', '#86c4e0', '#b8dcdc', '#e8e4c4', '#ffd8a0'],
    orb: { x: 0.22, y: 0.24, r: 12, color: '#fffbe0', halo: '#ffeca8' },
    cloud: ['#fffaf0', '#d8d8dc'],
    ground: { top: '#e8d4a8', body: '#b89470', deep: '#94705a', speck: '#7a5848', road: '#cbb08c', slabs: '#a8886a' },
    ambient: 'petals',
    birds: true,
    view: 60,
    layers: [
      [0.1, (g, G) => { aqueduct(g, G, 46, '#d8bc94', '#b89878', 40); g.globalCompositeOperation = 'destination-over'; ridge(g, '#a4c0b8', STRIP, G, 34, 12, 301); g.globalCompositeOperation = 'source-over'; }],
      [0.26, (g, G) => {
        ridge(g, '#94a86c', STRIP, G, 11, 6, 302);
        colosseum(g, 40, G - 4); triumph(g, 208, G - 4); temple(g, 296, G - 4, 73); colosseum(g, 402, G - 4); triumph(g, 560, G - 4);
        for (const x of [184, 194, 282, 382, 392, 544, 624]) cypress(g, x, G, 34 + (x % 9));
      }],
      [0.5, (g, G) => {
        ridge(g, '#7c9a58', STRIP, G, 4, 3, 303);
        for (const [x, h, b] of [[30, 38, 0], [52, 24, 1], [74, 38, 0], [268, 30, 1], [292, 40, 0], [430, 40, 0], [452, 40, 0], [474, 20, 1], [586, 34, 0]]) column(g, x, G, h, b);
        rect(g, '#fff4dc', 428, G - 47, 38, 4);
        for (const x of [130, 342, 526]) standard(g, x, G);
        for (const x of [104, 160, 226, 390, 404, 500, 612]) cypress(g, x, G, 27 + (x % 11), '#4f9a58', '#2f6e48');
      }],
    ],
  },
  silk: {
    sky: ['#3a3f7c', '#6a5494', '#a86a9c', '#e08a94', '#ffb48c', '#ffdca0'],
    stars: 26,
    orb: { x: 0.66, y: 0.52, r: 17, color: '#fff0b8', halo: '#ffc890' },
    cloud: ['#f0b0a8', '#b47c9c'],
    ground: { top: '#f0bc78', body: '#cc8a5c', deep: '#a86a50', speck: '#8a5044', road: '#dca068' },
    ambient: 'dust',
    view: 120,
    layers: [
      [0.1, (g, G) => greatWall(g, G, 46, 22, 311)],
      [0.24, (g, G) => {
        ridge(g, '#c88468', STRIP, G, 14, 8, 312);
        pagoda(g, 70, G - 8, 5, 34, ['#e0785c', '#b04f50', '#2f6f7c', '#4fa0a0']); mosque(g, 164, G - 8); pagoda(g, 300, G - 8, 4, 28, ['#e0785c', '#b04f50', '#2f6f7c', '#4fa0a0']);
        mosque(g, 420, G - 8); pagoda(g, 556, G - 8, 6, 36, ['#e0785c', '#b04f50', '#2f6f7c', '#4fa0a0']);
      }],
      [0.5, (g, G) => {
        ridge(g, '#e0a468', STRIP, G, 6, 5, 313);
        for (const [x, c] of [[18, '#d9574f'], [196, '#3f9a9c'], [228, '#d9574f'], [398, '#8a5fc4'], [520, '#3f9a9c']]) yurt(g, x, G, c);
        for (const x of [90, 104, 330, 346, 480, 600]) palm(g, x, G, 25 + (x % 9));
        for (const x of [150, 290, 452]) { rect(g, '#6a3f4c', x, G - 32, 2, 32); rect(g, '#6a3f4c', x, G - 32, 9, 2); rect(g, '#ff6259', x + 5, G - 30, 7, 8); rect(g, '#ffcf3f', x + 7, G - 28, 3, 4); rect(g, '#ffcf3f', x + 7, G - 22, 2, 3); }
      }],
    ],
  },
  viking: {
    sky: ['#0a1a3a', '#0f2a50', '#17406a', '#22607c', '#3a8488', '#7cb498'],
    stars: 110,
    cloud: ['#3f6484', '#28466a'],
    ground: { top: '#f4fbff', body: '#8fb0cc', deep: '#6488ac', speck: '#4a6a90', road: '#c4dcec' },
    ambient: 'snow',
    mist: '#8fd0c8',
    view: 90,
    water: { after: 0, y: 26, h: 26, tint: '#1c4a68', shine: '#a8f0dc' },
    smoke: [[0.5, 52, 34], [0.5, 372, 34]],
    smokeAt: 2,
    layers: [
      [0.08, (g, G) => { for (const [x, h, w] of [[60, 84, 74], [180, 62, 60], [280, 96, 80], [410, 70, 62], [520, 90, 76], [620, 58, 50]]) fjord(g, x, G - 26, h, w, x); }],
      [0.3, (g, G) => { for (const x0 of [110, 330, 540]) { for (let i = -34; i < 34; i++) { const h = Math.round(Math.sqrt(1 - (i / 34) ** 2) * 9); rect(g, '#2b4a5c', x0 + i, G - 8 - h, 1, h + 3); rect(g, '#dcebf8', x0 + i, G - 8 - h, 1, 2); } for (let i = 0; i < 5; i++) snowPine(g, x0 - 22 + i * 11, G - 13, 18 + ((i * 7) % 9)); } }],
      [0.5, (g, G) => {
        ridge(g, '#b4cfe2', STRIP, G, 5, 3, 323); ridge(g, '#f4fbff', STRIP, G - 2, 3, 3, 323);
        longhouse(g, 24, G - 2); longhouse(g, 344, G - 2);
        for (const x of [8, 100, 116, 236, 254, 322, 420, 438, 560, 578, 626]) snowPine(g, x, G, 30 + (x % 13));
        for (const [x, l] of [[158, 'O'], [286, 'R'], [500, 'D']]) runeStone(g, x, G, l);
        for (const x of [196, 470]) { rect(g, '#5c4038', x, G - 12, 2, 12); rect(g, '#ff8a3c', x - 2, G - 19, 6, 7); rect(g, '#ffe27a', x - 1, G - 17, 3, 5); }
      }],
    ],
  },
  edo: {
    sky: ['#8a9ae0', '#aab0ec', '#ccc0f0', '#eccce8', '#ffd8d8', '#ffe8cc'],
    orb: { x: 0.74, y: 0.3, r: 17, color: '#ff6a5c', halo: '#ffb0a0' },
    cloud: ['#ffffff', '#f0ccdc'],
    ground: { top: '#a8d878', body: '#6ea868', deep: '#54885c', speck: '#406e50', road: '#dcc8a4' },
    ambient: 'sakura',
    view: 40,
    water: { after: 0, y: 22, h: 22, tint: '#6f9cd8', shine: '#ffffff' },
    layers: [
      [0.07, (g, G) => { ridge(g, '#b4b8e4', STRIP, G - 22, 13, 9, 331); fuji(g, 190, G - 22, 74); ridge(g, '#94a4d0', STRIP, G - 22, 5, 5, 332); }],
      [0.26, (g, G) => {
        torii(g, 60, G - 9, 1); torii(g, 372, G - 9, 1);
        for (const x0 of [180, 500]) { for (let i = -52; i < 52; i++) { const h = Math.round(Math.sqrt(1 - (i / 52) ** 2) * 11); rect(g, '#5f9468', x0 + i, G - 7 - h, 1, h + 4); rect(g, '#8ac07c', x0 + i, G - 7 - h, 1, 2); } pagoda(g, x0, G - 14, 5, 28, ['#fdf3dc', '#d8c0a8', '#4a4468', '#6f6894']); for (const dx of [-38, -28, 30, 40]) pine(g, x0 + dx, G - 11, 17, '#4f8f62', '#356e54'); }
      }],
      [0.5, (g, G) => {
        ridge(g, '#84bc68', STRIP, G, 4, 3, 333);
        redBridge(g, 262, G + 1); redBridge(g, 556, G + 1);
        for (const [x, s] of [[24, 1.1], [118, 0.95], [214, 1.15], [360, 1], [428, 1.2], [524, 1]]) sakura(g, x, G, s);
        for (const x of [70, 168, 392, 480]) stoneLantern(g, x, G);
      }],
    ],
  },
  belle: {
    sky: ['#241c54', '#40297a', '#743c90', '#b4548c', '#f07c7c', '#ffb47c'],
    stars: 50,
    cloud: ['#c8709c', '#7a4488'],
    ground: { top: '#d8bcb0', body: '#7c6488', deep: '#5e4a70', speck: '#48385c', road: '#a88c9c', slabs: '#6c567a' },
    ambient: 'none',
    view: 96,
    water: { after: 1, y: 30, h: 26, tint: '#5a3a7c', shine: '#ffd76a' },
    layers: [
      [0.1, (g, G) => {
        for (let x = 0; x < STRIP; x += 17) rect(g, '#8a4a88', x, G - 42 - ((x * 7) % 15), 17, 46);
        for (const x of [90, 420]) { disc(g, '#9c5894', x, G - 70, 9); rect(g, '#9c5894', x - 9, G - 70, 19, 30); rect(g, '#9c5894', x, G - 86, 1, 8); for (const dx of [-17, 17]) { disc(g, '#9c5894', x + dx, G - 59, 5); rect(g, '#9c5894', x + dx - 5, G - 59, 11, 20); } }
      }],
      [0.26, (g, G, r) => {
        const B = G - 29;
        for (const [x, w, h] of [[2, 38, 32], [40, 31, 38], [71, 31, 29], [236, 38, 34], [274, 31, 40], [430, 31, 36], [461, 38, 30], [499, 31, 38], [604, 34, 33]]) mansion(g, x, B, w, h, r);
        eiffel(g, 168, B, 104);
      }],
      [0.5, (g, G) => {
        rect(g, '#94788c', 0, G - 5, STRIP, 5); rect(g, '#d8bcb0', 0, G - 6, STRIP, 1);
        for (let x = 0; x < STRIP; x += 8) { rect(g, '#c4a4a4', x + 2, G - 13, 3, 7); rect(g, '#94788c', x + 4, G - 13, 1, 7); } rect(g, '#e8d0c0', 0, G - 15, STRIP, 2); rect(g, '#94788c', 0, G - 13, STRIP, 1);
        for (const x of [30, 134, 250, 360, 466, 580]) gaslamp(g, x, G);
        for (const x of [82, 412]) posterPillar(g, x, G);
        for (const x of [190, 304, 520]) { rect(g, '#4a3244', x + 8, G - 16, 3, 16); disc(g, '#4a3a6c', x + 9, G - 25, 11); disc(g, '#6a4f84', x + 6, G - 28, 7); }
      }],
    ],
  },
  space: {
    sky: ['#1f8a94', '#3fb0ac', '#7cccb8', '#b8e0c4', '#f4eac4', '#ffc8a0'],
    orb: { x: 0.18, y: 0.28, r: 12, color: '#fffbe4', halo: '#ffeab0' },
    cloud: ['#fffaf0', '#bcdcd0'],
    ground: { top: '#ffd894', body: '#d89c74', deep: '#b87c64', speck: '#985e54', road: '#5c6c7c', dash: '#ffcf3f' },
    ambient: 'dust',
    view: 130,
    layers: [
      [0.1, (g, G) => { ridge(g, '#e8ac94', STRIP, G, 26, 13, 351); ridge(g, '#d89484', STRIP, G, 13, 7, 352); }],
      [0.26, (g, G) => { ridge(g, '#c88c78', STRIP, G, 6, 4, 353); bigRocket(g, 96, G - 3); dish(g, 190, G - 3, 1); dish(g, 232, G - 3, 1); needle(g, 316, G - 3); dish(g, 400, G - 3, 1); bigRocket(g, 474, G - 3); needle(g, 586, G - 3); }],
      [0.5, (g, G) => {
        diner(g, 24, G); ranch(g, 176, G, '#a8dcd0'); ranch(g, 268, G, '#ffd8b0'); diner(g, 356, G); ranch(g, 498, G, '#f4b8b0');
        for (const x of [138, 152, 242, 338, 470, 566, 608]) palm(g, x, G, 28 + (x % 10));
        for (const x of [236, 330, 560]) { rect(g, '#8a5a44', x, G - 9, 2, 9); rect(g, '#ff6259', x - 3, G - 14, 8, 5); rect(g, '#ffffff', x + 4, G - 16, 1, 4); }
      }],
    ],
  },
  arcade: {
    sky: ['#150a36', '#2c1058', '#54187a', '#92288c', '#d8488c', '#ff8a7c'],
    stars: 90,
    orb: { x: 0.5, y: 0.6, r: 34, color: '#ffd24c', halo: '#ff5cb0', stripes: true },
    cloud: null,
    ground: { top: '#ff5cb0', body: '#1c0a3c', deep: '#150730', speck: '#2c1058', road: '#241048', grid: '#ff3fa4' },
    ambient: 'embers',
    view: 20,
    layers: [
      [0.08, (g, G) => { for (const [x, h, w] of [[40, 48, 56], [130, 34, 44], [226, 56, 60], [424, 58, 62], [520, 38, 46], [610, 48, 52]]) wirePeak(g, x, G, h, w, '#b43cd0', '#2c1058'); }],
      [0.26, (g, G, r) => { [[14, 26, 62], [44, 20, 84], [150, 28, 50], [182, 22, 72], [350, 24, 78], [380, 30, 54], [474, 22, 88], [500, 28, 60], [592, 24, 70]].forEach(([x, w, h], i) => neonTower(g, x, G, w, h, i % 2 ? '#5ee6e0' : '#ff5cb0', r)); }],
      [0.5, (g, G) => {
        for (const x of [16, 128, 244, 322, 452, 560, 626]) neonPalm(g, x, G, 44 + (x % 14));
        for (const [x, c, d] of [[62, '#e8407c', '#a02860'], [88, '#3f8ae0', '#285c9c'], [190, '#ffb03c', '#c07424'], [372, '#4fc0a0', '#2f8070'], [398, '#e8407c', '#a02860'], [506, '#3f8ae0', '#285c9c']]) cabinet(g, x, G, c, d);
      }],
    ],
  },
  museum: {
    sky: ['#0a1230', '#101c48', '#182a60', '#223a78', '#304c8c', '#4460a0'],
    stars: 90,
    orb: { x: 0.62, y: 0.3, r: 13, color: '#fdf3dc', halo: '#5a70b4', moon: true },
    cloud: ['#4460a0', '#2c4480'],
    ground: { top: '#f6e4c4', body: '#4c2838', check: '#d8bca0', deep: '#3c1e2e', speck: '#5e3444', road: '#8a3448', carpet: '#ffcf3f' },
    ambient: 'motes',
    indoor: true,
    gloss: 24,
    view: 200,
    layers: [
      [0.16, gallery],
      [0.3, (g, G) => {
        PORTRAITS.forEach((p) => portrait(g, G, p));
        for (const [x, c] of [[60, '#2f5a7c'], [380, '#8f3047']]) { rect(g, '#e8b04c', x - 12, G - 112, 25, 2); rect(g, c, x - 10, G - 110, 21, 46); rect(g, '#ffcf3f', x - 10, G - 72, 21, 2); peak(g, c, c, x, G - 63, 1, 10); rect(g, '#ffcf3f', x - 4, G - 98, 9, 9); rect(g, c, x - 1, G - 97, 3, 4); rect(g, c, x, G - 94, 3, 1); }
      }],
      [0.5, (g, G) => {
        for (const x of [96, 306, 516]) marble(g, x, G);
        knightArmour(g, 48, G); knightArmour(g, 484, G);
        pedestal(g, 156, G, (q, x, y) => urn(q, x, y)); pedestal(g, 270, G, goldMask); pedestal(g, 364, G, (q, x, y) => { disc(q, '#58c7f3', x, y - 10, 8); disc(q, '#4fd17a', x - 2, y - 12, 4); rect(q, '#4fd17a', x + 2, y - 7, 4, 3); rect(q, '#b0742c', x - 5, y - 2, 11, 2); });
        pedestal(g, 572, G, goldMask);
        for (const x of [190, 398, 598]) rope(g, x, G);
      }],
    ],
  },
};

/* ---------- close to the viewer ---------- */
// `g` holds what stands still, `p` the plants that sway in the wind.
export const LAND_FRONT = {
  rome: (g, H, p) => { ridge(g, '#7c5e4c', STRIP, H, 4, 3, 401); spread(5, 4, (x, i) => { rect(g, '#cbb08c', x, H - 12 - (i % 2) * 6, 13, 18); rect(g, '#9c8068', x + 9, H - 12 - (i % 2) * 6, 4, 18); rect(g, '#e8d4a8', x - 2, H - 14 - (i % 2) * 6, 17, 3); }); spread(6, 13, (x) => urn(g, x + 18, H - 1)); spread(13, 7, (x) => tuft(p, x, H, 12, '#4f7a44', '#84ac58')); },
  silk: (g, H, p) => { ridge(g, '#94583f', STRIP, H, 5, 4, 402); spread(4, 3, (x) => { crate(g, x, H - 2, 16); rect(g, '#d3364a', x + 18, H - 9, 18, 8); rect(g, '#ffcf3f', x + 18, H - 6, 18, 2); disc(g, '#8f2438', x + 36, H - 5, 3); }); spread(9, 11, (x) => tuft(p, x, H, 14, '#8a6a3c', '#c89c54')); },
  viking: (g, H) => { spread(9, 4, (x, i) => { rock(g, x, H, 28 + (i % 3) * 9, 11 + (i % 3) * 3, ['#7f9cb8', '#54708f', '#3a5270']); rect(g, '#f4fbff', x - 7, H - 12 - (i % 3) * 3, 13, 2); }); spread(4, 15, (x) => { rect(g, '#5c4038', x, H - 20, 3, 20); disc(g, INK, x + 1, H - 15, 7); disc(g, '#e8b04c', x + 1, H - 15, 6); disc(g, '#8f3047', x + 1, H - 15, 4); disc(g, '#dcebf8', x + 1, H - 15, 1); }); },
  edo: (g, H, p) => { ridge(g, '#40684c', STRIP, H, 4, 3, 404); spread(5, 5, (x, i) => { for (let k = 0; k < 4; k++) { rect(g, '#5f9450', x + k * 6, H - 26 + ((k * 5 + i) % 8), 3, 30); rect(g, '#8ac068', x + k * 6, H - 26 + ((k * 5 + i) % 8), 1, 30); rect(g, '#3f6e44', x + k * 6, H - 15 + ((k * 5) % 7), 3, 1); } }); spread(14, 9, (x, i) => flower(p, x, H, 11 + (i % 3) * 3, i % 2 ? '#ffb0cc' : '#ffffff')); },
  belle: (g, H, p) => { rect(g, '#33264c', 0, H - 4, STRIP, 4); spread(6, 5, (x) => { rect(g, '#2a2044', x, H - 15, 26, 3); rect(g, '#8a5a44', x + 1, H - 14, 24, 2); rect(g, '#8a5a44', x + 1, H - 21, 24, 2); for (const dx of [2, 22]) rect(g, '#2a2044', x + dx, H - 22, 2, 22); }); spread(7, 14, (x, i) => { rect(g, '#6a3f5c', x + 20, H - 9, 14, 9); rect(g, '#8a5a78', x + 19, H - 10, 16, 2); for (let k = 0; k < 3; k++) flower(p, x + 23 + k * 4, H - 9, 6 + (k % 2) * 3, ['#ff8fab', '#ffcf3f', '#fdf3dc'][(k + i) % 3]); }); },
  space: (g, H) => { rect(g, '#7a5248', 0, H - 3, STRIP, 3); spread(5, 5, (x, i) => { if (i % 2) { rect(g, '#c4d0dc', x, H - 26, 3, 26); rect(g, '#4fc0b8', x - 6, H - 29, 15, 9); rect(g, '#fff6d8', x - 4, H - 27, 11, 5); } else { rect(g, '#d9573c', x, H - 24, 13, 24); rect(g, '#ff8a5c', x, H - 24, 8, 24); rect(g, '#fff6d8', x + 2, H - 20, 8, 6); rect(g, INK, x + 3, H - 18, 5, 1); rect(g, '#fff6d8', x - 1, H - 27, 15, 3); rect(g, INK, x + 13, H - 17, 4, 2); } }); spread(7, 13, (x) => rock(g, x + 24, H, 20, 8, ['#e8ac84', '#b87c64', '#8a5850'])); },
  arcade: (g, H) => { spread(6, 5, (x, i) => { const c = i % 2 ? '#5ee6e0' : '#ff5cb0'; for (let k = 0; k < 22; k++) { const half = Math.round(k * 0.62); rect(g, c, x - half, H - 22 + k, 2, 1); rect(g, c, x + half - 1, H - 22 + k, 2, 1); } }); spread(4, 12, (x) => { rect(g, INK, x, H - 16, 34, 16); rect(g, '#5a5a84', x + 1, H - 15, 32, 14); disc(g, INK, x + 8, H - 7, 5); disc(g, '#ff5cb0', x + 8, H - 7, 2); disc(g, INK, x + 25, H - 7, 5); disc(g, '#5ee6e0', x + 25, H - 7, 2); rect(g, '#ffcf3f', x + 14, H - 12, 6, 3); rect(g, INK, x + 6, H - 20, 22, 2); rect(g, INK, x + 6, H - 20, 2, 5); rect(g, INK, x + 26, H - 20, 2, 5); }); },
  museum: (g, H) => { spread(5, 4, (x) => { rect(g, '#e8b04c', x, H - 25, 4, 25); rect(g, '#b0742c', x + 3, H - 25, 1, 25); disc(g, '#ffcf3f', x + 2, H - 27, 4); rect(g, '#fff4b8', x, H - 30, 2, 2); for (let i = 4; i < 62; i++) rect(g, i % 2 ? '#d3364a' : '#b02840', x + i, H - 22 + Math.round(Math.sin(((i - 4) / 58) * Math.PI) * 9), 1, 4); }); },
};

export const LAND_FLOOD = {
  rome: ['#ffffff', '#a8dcec', '#4f9cc8', '#2f6c9c'],
  silk: ['#fff1c8', '#f2c07c', '#d08a54', '#9c5a48'],
  viking: ['#ffffff', '#8fdce8', '#2f7ca4', '#1a4a74'],
  edo: ['#ffffff', '#b8d8ff', '#5f94dc', '#3a64ac'],
  belle: ['#ffe0a0', '#c87cc0', '#6a3f94', '#3f2468'],
  space: ['#e8ffb0', '#94e85c', '#3fb068', '#1f7058'],
  arcade: ['#ffffff', '#5ee6e0', '#2f8fd0', '#3a2c9c'],
  museum: ['#fff4b8', '#f0b84c', '#c07a2c', '#7a4424'],
};
